import { MongoClient, Db } from "mongodb";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { type Brand, type Catalogue, type User, asSummary } from "../model";
import { HttpError } from "./validation";
export type Account = User & { passwordHash: string; createdAt: number };
export type Session = { hash: string; owner: string; expiresAt: number };
export type Media = {
  id: string;
  owner: string;
  mime: string;
  data: string;
  createdAt: number;
};
export type RecordDoc = {
  id: string;
  owner: string;
  draft: Catalogue;
  published: Catalogue | null;
};
type Rate = { key: string; count: number; until: number };
type LocalData = {
  users: Account[];
  sessions: Session[];
  catalogues: RecordDoc[];
  media: Media[];
  rates: Rate[];
};
export interface Store {
  findUserByEmail(email: string): Promise<Account | null>;
  findUser(id: string): Promise<Account | null>;
  addUser(a: Account): Promise<void>;
  updateBrand(owner: string, b: Brand): Promise<void>;
  createSession(s: Session): Promise<void>;
  session(hash: string): Promise<Session | null>;
  deleteSession(hash: string): Promise<void>;
  bumpRate(key: string, windowMs: number, limit: number): Promise<boolean>;
  list(owner: string): Promise<ReturnType<typeof asSummary>[]>;
  get(id: string): Promise<RecordDoc | null>;
  save(owner: string, d: Catalogue): Promise<Catalogue>;
  publish(owner: string, id: string): Promise<Catalogue>;
  unpublish(owner: string, id: string): Promise<void>;
  remove(owner: string, id: string): Promise<void>;
  putMedia(m: Media): Promise<void>;
  media(id: string): Promise<Media | null>;
  ownsMedia(owner: string, ids: string[]): Promise<boolean>;
  isMediaPublic(path: string): Promise<boolean>;
}
function own(r: RecordDoc | null, owner: string): RecordDoc {
  if (!r || r.owner !== owner) throw new HttpError(404, "Catalogue not found.");
  return r;
}
function nextDraft(d: Catalogue, old: RecordDoc | null) {
  if (old && d.revision !== old.draft.revision)
    throw new HttpError(
      409,
      "This catalogue changed on another device. Return to My catalogues and reopen the latest version.",
    );
  if (!old && d.revision !== 0)
    throw new HttpError(
      409,
      "This catalogue no longer exists. Duplicate your draft to create a new copy.",
    );
  return {
    ...d,
    revision: (old?.draft.revision || 0) + 1,
    updatedAt: Date.now(),
    publishedAt: old?.published?.publishedAt ?? null,
  };
}
const GLOBAL = globalThis as typeof globalThis & {
  catalogMongo?: Promise<MongoClient>;
  catalogStore?: Promise<Store>;
  localQueue?: Promise<unknown>;
};
async function mongo(): Promise<Db> {
  if (!GLOBAL.catalogMongo) {
    const c = new MongoClient(process.env.MONGODB_URI!, {
      maxPoolSize: 8,
      serverSelectionTimeoutMS: 8000,
    });
    GLOBAL.catalogMongo = c.connect().catch((e) => {
      GLOBAL.catalogMongo = undefined;
      throw e;
    });
  }
  return (await GLOBAL.catalogMongo).db(
    process.env.MONGODB_DB || "catalog_studio",
  );
}
async function mongoStore(): Promise<Store> {
  const db = await mongo(),
    users = db.collection<Account>("users"),
    sessions = db.collection<Session>("sessions"),
    cats = db.collection<RecordDoc>("catalogues"),
    media = db.collection<Media>("media"),
    rates = db.collection<Rate>("rate_limits");
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    users.createIndex({ id: 1 }, { unique: true }),
    sessions.createIndex({ hash: 1 }, { unique: true }),
    sessions.createIndex({ owner: 1 }),
    cats.createIndex({ id: 1 }, { unique: true }),
    cats.createIndex({ owner: 1, "draft.updatedAt": -1 }),
    media.createIndex({ id: 1 }, { unique: true }),
    cats.createIndex({ "published.products.image": 1 }),
    cats.createIndex({ "published.brand.logo": 1 }),
    rates.createIndex({ key: 1 }, { unique: true }),
  ]);
  return {
    findUserByEmail: (email) => users.findOne({ email }),
    findUser: (id) => users.findOne({ id }),
    async addUser(a) {
      try {
        await users.insertOne(a);
      } catch (e) {
        if ((e as { code?: number }).code === 11000)
          throw new HttpError(
            409,
            "An account already exists for this email. Sign in instead.",
          );
        throw e;
      }
    },
    async updateBrand(owner, b) {
      await users.updateOne({ id: owner }, { $set: { brand: b } });
    },
    async createSession(s) {
      await sessions.deleteMany({
        owner: s.owner,
        expiresAt: { $lt: Date.now() },
      });
      await sessions.insertOne(s);
    },
    session: (hash) =>
      sessions.findOne({ hash, expiresAt: { $gt: Date.now() } }),
    async deleteSession(hash) {
      await sessions.deleteOne({ hash });
    },
    async bumpRate(key, windowMs, limit) {
      const now = Date.now();
      try {
        await rates.updateOne(
          { key },
          [
            {
              $set: {
                key,
                count: {
                  $cond: [
                    { $lt: [{ $ifNull: ["$until", 0] }, now] },
                    1,
                    { $add: [{ $ifNull: ["$count", 0] }, 1] },
                  ],
                },
                until: {
                  $cond: [
                    { $lt: [{ $ifNull: ["$until", 0] }, now] },
                    now + windowMs,
                    "$until",
                  ],
                },
              },
            },
          ],
          { upsert: true },
        );
      } catch (e) {
        if ((e as { code?: number }).code === 11000) return false;
        throw e;
      }
      let r = await rates.findOne({ key });
      return !!r && r.count <= limit;
    },
    async list(owner) {
      return (
        await cats
          .find({ owner }, { projection: { draft: 1, _id: 0 } })
          .sort({ "draft.updatedAt": -1 })
          .toArray()
      ).map((r) => asSummary(r.draft));
    },
    get: (id) => cats.findOne({ id }),
    async save(owner, d) {
      let old = await cats.findOne({ id: d.id });
      if (old) own(old, owner);
      const draft = nextDraft(d, old);
      if (old) {
        let r = await cats.updateOne(
          { id: d.id, owner, "draft.revision": d.revision },
          { $set: { draft } },
        );
        if (!r.matchedCount)
          throw new HttpError(
            409,
            "Catalogue changed. Reopen the latest version.",
          );
      } else
        try {
          await cats.insertOne({ id: d.id, owner, draft, published: null });
        } catch (e) {
          if ((e as { code?: number }).code === 11000)
            throw new HttpError(
              409,
              "Catalogue already exists. Reopen the latest version.",
            );
          throw e;
        }
      return draft;
    },
    async publish(owner, id) {
      const r = own(await cats.findOne({ id }), owner);
      const published = {
        ...r.draft,
        revision: r.draft.revision + 1,
        publishedAt: Date.now(),
      };
      const draft = { ...published };
      const result = await cats.updateOne(
        { id, owner, "draft.revision": r.draft.revision },
        { $set: { published, draft } },
      );
      if (!result.matchedCount)
        throw new HttpError(409, "Save the latest version and try again.");
      return draft;
    },
    async unpublish(owner, id) {
      own(await cats.findOne({ id }), owner);
      await cats.updateOne(
        { id, owner },
        {
          $set: { published: null, "draft.publishedAt": null },
          $inc: { "draft.revision": 1 },
        },
      );
    },
    async remove(owner, id) {
      own(await cats.findOne({ id }), owner);
      await cats.deleteOne({ id, owner });
    },
    async putMedia(m) {
      await media.insertOne(m);
    },
    media: (id) => media.findOne({ id }),
    async ownsMedia(owner, ids) {
      return (
        (await media.countDocuments({ owner, id: { $in: ids } })) === ids.length
      );
    },
    async isMediaPublic(path) {
      return !!(await cats.findOne(
        {
          $or: [
            { "published.products.image": path },
            { "published.brand.logo": path },
          ],
        },
        { projection: { id: 1 } },
      ));
    },
  };
}
const makeLocal = (): LocalData => ({
  users: [],
  sessions: [],
  catalogues: [],
  media: [],
  rates: [],
});
function localStore(): Store {
  const dir = resolve(
      /*turbopackIgnore: true*/ process.env.CATALOG_DATA_DIR || ".catalog-data",
    ),
    file = resolve(dir, "database.json");
  async function load(): Promise<LocalData> {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return makeLocal();
      throw e;
    }
  }
  async function tx<T>(
    update: (d: LocalData) => T | Promise<T>,
    write = true,
  ): Promise<T> {
    const previous = GLOBAL.localQueue || Promise.resolve();
    const next = previous
      .catch(() => {})
      .then(async () => {
        const d = await load(),
          r = await update(d);
        if (write) {
          await mkdir(dir, { recursive: true });
          const tmp = file + "." + randomUUID() + ".tmp";
          await writeFile(tmp, JSON.stringify(d), { mode: 0o600 });
          await rename(tmp, file);
        }
        return structuredClone(r);
      });
    GLOBAL.localQueue = next.catch(() => {});
    return next;
  }
  return {
    findUserByEmail: (email) =>
      tx((d) => d.users.find((x) => x.email === email) || null, false),
    findUser: (id) =>
      tx((d) => d.users.find((x) => x.id === id) || null, false),
    addUser: (a) =>
      tx((d) => {
        if (d.users.some((x) => x.email === a.email))
          throw new HttpError(
            409,
            "An account already exists for this email. Sign in instead.",
          );
        d.users.push(a);
      }),
    updateBrand: (owner, b) =>
      tx((d) => {
        const u = d.users.find((x) => x.id === owner);
        if (u) u.brand = b;
      }),
    createSession: (s) =>
      tx((d) => {
        d.sessions = d.sessions.filter((x) => x.expiresAt > Date.now());
        d.sessions.push(s);
      }),
    session: (hash) =>
      tx(
        (d) =>
          d.sessions.find((x) => x.hash === hash && x.expiresAt > Date.now()) ||
          null,
        false,
      ),
    deleteSession: (hash) =>
      tx((d) => {
        d.sessions = d.sessions.filter((x) => x.hash !== hash);
      }),
    bumpRate: (key, windowMs, limit) =>
      tx((d) => {
        let now = Date.now();
        d.rates = d.rates.filter((x) => x.until > now);
        let r = d.rates.find((x) => x.key === key);
        if (!r) {
          r = { key, until: now + windowMs, count: 0 };
          d.rates.push(r);
        }
        r.count++;
        return r.count <= limit;
      }),
    list: (owner) =>
      tx(
        (d) =>
          d.catalogues
            .filter((x) => x.owner === owner)
            .map((x) => asSummary(x.draft))
            .sort((a, b) => b.updatedAt - a.updatedAt),
        false,
      ),
    get: (id) =>
      tx((d) => d.catalogues.find((x) => x.id === id) || null, false),
    save: (owner, c) =>
      tx((d) => {
        let r = d.catalogues.find((x) => x.id === c.id) || null;
        if (r) own(r, owner);
        let draft = nextDraft(c, r);
        if (r) r.draft = draft;
        else d.catalogues.push({ id: c.id, owner, draft, published: null });
        return draft;
      }),
    publish: (owner, id) =>
      tx((d) => {
        let r = own(d.catalogues.find((x) => x.id === id) || null, owner);
        r.draft.publishedAt = Date.now();
        r.draft.revision++;
        r.published = structuredClone(r.draft);
        return r.draft;
      }),
    unpublish: (owner, id) =>
      tx((d) => {
        let r = own(d.catalogues.find((x) => x.id === id) || null, owner);
        r.published = null;
        r.draft.publishedAt = null;
        r.draft.revision++;
      }),
    remove: (owner, id) =>
      tx((d) => {
        own(d.catalogues.find((x) => x.id === id) || null, owner);
        d.catalogues = d.catalogues.filter((x) => x.id !== id);
      }),
    putMedia: (m) =>
      tx((d) => {
        d.media.push(m);
      }),
    media: (id) => tx((d) => d.media.find((x) => x.id === id) || null, false),
    ownsMedia: (owner, ids) =>
      tx(
        (d) =>
          ids.every((id) =>
            d.media.some((x) => x.id === id && x.owner === owner),
          ),
        false,
      ),
    isMediaPublic: (path) =>
      tx(
        (d) =>
          d.catalogues.some(
            (x) =>
              x.published &&
              (x.published.brand.logo === path ||
                x.published.products.some((p) => p.image === path)),
          ),
        false,
      ),
  };
}
export async function getStore(): Promise<Store> {
  if (process.env.MONGODB_URI) {
    if (!GLOBAL.catalogStore)
      GLOBAL.catalogStore = mongoStore().catch((e) => {
        GLOBAL.catalogStore = undefined;
        throw e;
      });
    return GLOBAL.catalogStore;
  }
  if (process.env.VERCEL === "1")
    throw new HttpError(
      503,
      "MongoDB is not configured. Add MONGODB_URI in the Vercel project environment variables.",
    );
  return localStore();
}
