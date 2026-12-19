import { randomUUID } from "node:crypto";
import { defaultBrand, type Catalogue, type Brand } from "../model";
import { getStore, type Store } from "./store";
import {
  HttpError,
  validId,
  parseCredentials,
  validateCatalogue,
  brandInput,
  parseImage,
} from "./validation";
import {
  passwordHash,
  passwordMatches,
  publicUser,
  requestUser,
  requireUser,
  createSession,
  clearSession,
  verifyOrigin,
  authRate,
} from "./auth";
const id = () => randomUUID().replace(/-/g, "");
const json = (data: unknown, status = 200, headers?: HeadersInit) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
async function body(r: Request, max = 600000) {
  const len = Number(r.headers.get("content-length") || 0);
  if (len > max) throw new HttpError(413, "Request is too large.");
  const reader = r.body?.getReader();
  if (!reader) throw new HttpError(400, "Request body required.");
  let total = 0;
  const parts: Uint8Array[] = [];
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    total += chunk.value.byteLength;
    if (total > max) {
      await reader.cancel();
      throw new HttpError(413, "Request is too large.");
    }
    parts.push(chunk.value);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    throw new HttpError(400, "Invalid JSON request.");
  }
}
function mediaIds(images: string[]): string[] {
  return [
    ...new Set(
      images
        .filter((x) => x.startsWith("/api/media/"))
        .map((x) => x.slice("/api/media/".length)),
    ),
  ];
}
async function validateMedia(store: Store, owner: string, images: string[]) {
  const ids = mediaIds(images);
  if (ids.length && !(await store.ownsMedia(owner, ids)))
    throw new HttpError(
      403,
      "One or more images do not belong to this account.",
    );
}
export async function handle(r: Request, path: string[]): Promise<Response> {
  const method = r.method.toUpperCase(),
    [section, key, action] = path;
  try {
    if (!["GET", "HEAD"].includes(method)) verifyOrigin(r);
    if (section === "health" && method === "GET")
      return json({
        ok: true,
        storage: process.env.MONGODB_URI
          ? "mongodb"
          : process.env.VERCEL === "1"
            ? "unconfigured"
            : "local",
      });
    const store = await getStore();
    if (section === "auth") {
      if (key === "me" && method === "GET") {
        const u = await requestUser(store, r);
        return json({ user: u ? publicUser(u) : null });
      }
      if (key === "logout" && method === "POST")
        return json({ ok: true }, 200, {
          "Set-Cookie": await clearSession(store, r),
        });
      if ((key === "register" || key === "login") && method === "POST") {
        const { email, password, name } = parseCredentials(
          await body(r, 20000),
          key === "register",
        );
        await authRate(store, r, email, key);
        let u = await store.findUserByEmail(email);
        if (key === "register") {
          if (u)
            throw new HttpError(
              409,
              "An account already exists for this email. Sign in instead.",
            );
          u = {
            id: id(),
            email,
            name,
            passwordHash: await passwordHash(password),
            createdAt: Date.now(),
            brand: { ...defaultBrand, name: name + " Studio" },
          };
          await store.addUser(u);
        } else {
          const match = await passwordMatches(
            password,
            u?.passwordHash ||
              "aabbccddeeff00112233445566778899:" + "00".repeat(64),
          );
          if (!u || !match)
            throw new HttpError(401, "Incorrect email or password.");
        }
        if (!u) throw new HttpError(401, "Incorrect email or password.");
        // Invalidate any previous session from this browser before creating a new one.
        await clearSession(store, r);
        return json({ user: publicUser(u) }, key === "register" ? 201 : 200, {
          "Set-Cookie": await createSession(store, u.id, r),
        });
      }
    }
    if (section === "brand" && method === "PUT") {
      const u = await requireUser(store, r);
      const b = brandInput(await body(r, 30000));
      await validateMedia(store, u.id, [b.logo]);
      await store.updateBrand(u.id, b);
      return json({ brand: b });
    }
    if (section === "media") {
      if (!key && method === "POST") {
        const u = await requireUser(store, r);
        if (!(await store.bumpRate("upload:" + u.id, 60 * 60 * 1000, 300)))
          throw new HttpError(429, "Upload limit reached. Try again later.");
        const img = parseImage(await body(r, 450000)),
          mid = id();
        await store.putMedia({
          id: mid,
          owner: u.id,
          createdAt: Date.now(),
          ...img,
        });
        return json({ url: "/api/media/" + mid }, 201);
      }
      if (key && validId(key) && method === "GET") {
        const item = await store.media(key);
        if (!item) throw new HttpError(404, "Image not found.");
        const u = await requestUser(store, r);
        const canRead =
          u?.id === item.owner ||
          (await store.isMediaPublic("/api/media/" + key));
        if (!canRead) throw new HttpError(404, "Image not found.");
        return new Response(Buffer.from(item.data, "base64"), {
          headers: {
            "Content-Type": item.mime,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
    }
    if (section === "public" && key && validId(key) && method === "GET") {
      const record = await store.get(key);
      if (!record?.published)
        throw new HttpError(
          404,
          "This catalogue is not published or is no longer available.",
        );
      return json({ catalogue: record.published });
    }
    if (section === "catalogues") {
      const u = await requireUser(store, r);
      if (!key && method === "GET")
        return json({ catalogues: await store.list(u.id) });
      if (!validId(key)) throw new HttpError(404, "Catalogue not found.");
      if (method === "PUT" && !action) {
        const d = validateCatalogue(await body(r, 400000), key);
        await validateMedia(store, u.id, [
          d.brand.logo,
          ...d.products.map((p) => p.image),
        ]);
        return json({ catalogue: await store.save(u.id, d) });
      }
      const record = await store.get(key);
      if (!record || record.owner !== u.id)
        throw new HttpError(404, "Catalogue not found.");
      if (method === "GET" && !action) return json({ catalogue: record.draft });
      if (method === "POST" && action === "publish") {
        if (!record.draft.products.length)
          throw new HttpError(
            400,
            "Add at least one product before publishing.",
          );
        return json({ catalogue: await store.publish(u.id, key) });
      }
      if (method === "POST" && action === "unpublish") {
        await store.unpublish(u.id, key);
        return json({ catalogue: (await store.get(key))!.draft });
      }
      if (method === "DELETE" && !action) {
        await store.remove(u.id, key);
        return json({ ok: true });
      }
    }
    throw new HttpError(404, "Route not found.");
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(
      "[Catalog Studio]",
      e instanceof Error ? e.message : "Unknown failure",
    );
    return json(
      {
        error:
          "The server could not complete this request. Check database configuration and try again.",
      },
      500,
    );
  }
}
