import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { HttpError } from "./validation";
import type { Account, Store } from "./store";
import type { User } from "../model";
const derive = promisify(scrypt);
const hash = (v: string) => createHash("sha256").update(v).digest("hex");
const COOKIE = "catalog_session";
export async function passwordHash(password: string) {
  let salt = randomBytes(16).toString("hex");
  let key = (await derive(password, salt, 64)) as Buffer;
  return salt + ":" + key.toString("hex");
}
export async function passwordMatches(password: string, stored: string) {
  try {
    let [salt, key] = stored.split(":");
    let expected = Buffer.from(key, "hex");
    let actual = (await derive(password, salt, 64)) as Buffer;
    return (
      expected.length === actual.length && timingSafeEqual(expected, actual)
    );
  } catch {
    return false;
  }
}
export function publicUser(a: Account): User {
  return { id: a.id, name: a.name, email: a.email, brand: a.brand };
}
export function cookieToken(request: Request) {
  return (
    (request.headers.get("cookie") || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(COOKIE + "="))
      ?.slice(COOKIE.length + 1) || ""
  );
}
export async function requestUser(store: Store, r: Request) {
  const t = cookieToken(r);
  if (!/^[a-f0-9]{64}$/.test(t)) return null;
  const s = await store.session(hash(t));
  return s ? await store.findUser(s.owner) : null;
}
export async function requireUser(store: Store, r: Request) {
  const u = await requestUser(store, r);
  if (!u) throw new HttpError(401, "Sign in to continue.");
  return u;
}
const maxAge = 60 * 60 * 24 * 14;
function cookie(value: string, age: number, r: Request) {
  const secure =
    process.env.VERCEL === "1" || new URL(r.url).protocol === "https:";
  return (
    COOKIE +
    "=" +
    value +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
    age +
    (secure ? "; Secure" : "")
  );
}
export async function createSession(store: Store, owner: string, r: Request) {
  const token = randomBytes(32).toString("hex");
  await store.createSession({
    hash: hash(token),
    owner,
    expiresAt: Date.now() + maxAge * 1000,
  });
  return cookie(token, maxAge, r);
}
export async function clearSession(store: Store, r: Request) {
  const t = cookieToken(r);
  if (t) await store.deleteSession(hash(t));
  return cookie("", 0, r);
}
export function verifyOrigin(r: Request) {
  const origin = r.headers.get("origin");
  if (!origin) throw new HttpError(403, "Missing request origin.");
  let expected = new URL(r.url).origin;
  if (origin !== expected) {
    const forwardedHost = r.headers.get("x-forwarded-host"),
      proto = r.headers.get("x-forwarded-proto");
    if (!forwardedHost || !proto || origin !== proto + "://" + forwardedHost)
      throw new HttpError(403, "Cross-site requests are not allowed.");
  }
}
export async function authRate(
  store: Store,
  r: Request,
  email: string,
  kind: string,
) {
  const ip = (
    r.headers.get("x-forwarded-for") ||
    r.headers.get("x-real-ip") ||
    "local"
  )
    .split(",")[0]
    .trim();
  const window = 15 * 60 * 1000;
  const keys = [hash(kind + "ip" + ip), hash(kind + "email" + email)];
  for (let i = 0; i < keys.length; i++)
    if (!(await store.bumpRate(keys[i], window, i === 0 ? 30 : 9)))
      throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");
}
