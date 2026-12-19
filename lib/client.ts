"use client";
import { isDataImage, type Catalogue, type Brand, safeImage } from "./model";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  });
  let result;
  try {
    result = await r.json();
  } catch {
    throw new ApiError(r.status, "The server returned an unexpected response.");
  }
  if (!r.ok) throw new ApiError(r.status, result.error || "Request failed.");
  return result as T;
}
export type LocalDraft = {
  doc: Catalogue;
  owner: string | null;
  dirty: boolean;
};
const DB = "catalog-studio-v1";
let dbPromise: Promise<IDBDatabase> | undefined;
function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("drafts", { keyPath: "doc.id" });
        r.result.createObjectStore("settings");
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    dbPromise.catch(() => {
      dbPromise = undefined;
    });
  }
  return dbPromise;
}
async function idb<T>(
  store: string,
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    let tx = d.transaction(store, mode),
      req = run(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
export async function localDrafts() {
  return idb<LocalDraft[]>("drafts", "readonly", (s) => s.getAll());
}
export async function putLocal(
  doc: Catalogue,
  owner: string | null,
  dirty = true,
) {
  await idb("drafts", "readwrite", (s) =>
    s.put({ doc: structuredClone(doc), owner, dirty }),
  );
}
export async function removeLocal(id: string) {
  await idb("drafts", "readwrite", (s) => s.delete(id));
}
export async function getLocalBrand(): Promise<Brand | undefined> {
  return idb("settings", "readonly", (s) => s.get("guest-brand"));
}
export async function setLocalBrand(brand: Brand) {
  await idb("settings", "readwrite", (s) => s.put(brand, "guest-brand"));
}
export async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw Error("Choose a valid image.");
  if (file.size > 25 * 1024 * 1024)
    throw Error("Please choose an image under 25 MB.");
  const url = URL.createObjectURL(file),
    img = new Image();
  try {
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () =>
        rej(Error("This image format could not be opened. Try JPEG or PNG."));
      img.src = url;
    });
    let scale = Math.min(1, 1100 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (let quality = 0.86; quality >= 0.25; quality -= 0.1) {
      let result = canvas.toDataURL("image/jpeg", quality);
      if (result.length < 410000) return result;
    }
    // Further scale down unusually complex photos.
    let smaller = document.createElement("canvas");
    smaller.width = Math.round(canvas.width * 0.65);
    smaller.height = Math.round(canvas.height * 0.65);
    smaller
      .getContext("2d")!
      .drawImage(canvas, 0, 0, smaller.width, smaller.height);
    const result = smaller.toDataURL("image/jpeg", 0.6);
    if (result.length >= 410000)
      throw Error("Unable to compress image. Try a smaller photo.");
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function uploadImage(image: string): Promise<string> {
  if (!isDataImage(image)) return safeImage(image);
  return (await api<{ url: string }>("media", "POST", { data: image })).url;
}
export async function prepareCloud(d: Catalogue): Promise<Catalogue> {
  const data = structuredClone(d),
    memo = new Map<string, string>();
  const upload = async (s: string) => {
    if (!isDataImage(s)) return safeImage(s);
    if (memo.has(s)) return memo.get(s)!;
    const url = await uploadImage(s);
    memo.set(s, url);
    return url;
  };
  data.brand.logo = await upload(data.brand.logo);
  // Upload each image separately to stay below serverless request and database document limits.
  for (const p of data.products) p.image = await upload(p.image);
  return data;
}
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export async function copyText(text: string) {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const t = document.createElement("textarea");
  t.value = text;
  document.body.append(t);
  t.select();
  if (!document.execCommand("copy")) throw Error("Copy manually.");
  t.remove();
}
