"use client";

import {
  type Catalogue,
  type Product,
  hasCustomDesign,
  money,
  readableColour,
  resolveCustomDesign,
  safeImage,
  slug,
  templateFor,
} from "./model";

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const PHOTOCARD_WIDTH = 1080;
export const PHOTOCARD_HEIGHT = 1350;

/** Only use image references already allowed by Catalog Studio. */
export async function fetchProductPhoto(
  src: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const url = safeImage(src);
  if (!url) throw Error("This product does not have a photograph.");
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw Error("The photograph could not be opened. Please try again.");
  const blob = await response.blob();
  if (!blob.size || !MIME_EXT[blob.type]) {
    throw Error("The photograph is not in a supported image format.");
  }
  return blob;
}

export function photoFileName(p: Product, d: Catalogue, blob: Blob) {
  return [slug(d.brand.name), slug(p.name)].join("-") + "." + (MIME_EXT[blob.type] || "jpg");
}
export function photocardFileName(p: Product, d: Catalogue) {
  return [slug(d.brand.name), slug(p.name), "photocard"].join("-") + ".png";
}

/** Respect the catalogue owner's visibility settings, including hidden prices/codes. */
export function photocardDetails(p: Product, d: Catalogue) {
  const price = d.showPrice && p.price !== "" ? money(p, d) : "";
  const meta = [
    d.showCodes && p.code ? p.code : "",
    d.showCategory && p.category ? p.category : "",
    d.showAvailability && p.availability !== "Available" ? p.availability : "",
  ].filter(Boolean).join(" · ");
  const contacts = [
    d.brand.instagram ? "@" + d.brand.instagram.replace(/^@/, "") : "",
    d.brand.phone ? "WhatsApp: " + d.brand.phone : "",
    d.brand.email || "",
  ].filter(Boolean);
  return { price, meta, contacts };
}

function imageFromBlob(blob: Blob, signal?: AbortSignal): Promise<HTMLImageElement> {
  if (signal?.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    const cleanup = () => {
      URL.revokeObjectURL(url);
      signal?.removeEventListener("abort", abort);
      img.onload = img.onerror = null;
    };
    const abort = () => {
      cleanup();
      reject(new DOMException("Aborted", "AbortError"));
    };
    img.onload = () => {
      cleanup();
      if (img.naturalWidth && img.naturalHeight) resolve(img);
      else reject(Error("Could not read the image."));
    };
    img.onerror = () => {
      cleanup();
      reject(Error("Could not read the image."));
    };
    signal?.addEventListener("abort", abort, { once: true });
    img.src = url;
  });
}

function roundFill(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number, y: number, w: number, h: number, radius = 24,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
  ctx.fill();
}

/** Contain, never crop, so all of the uploaded photograph remains visible. */
function drawContained(
  ctx: CanvasRenderingContext2D, img: HTMLImageElement,
  x: number, y: number, w: number, h: number,
) {
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const width = img.naturalWidth * scale, height = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - width) / 2, y + (h - height) / 2, width, height);
}

function fitLine(
  ctx: CanvasRenderingContext2D, value: string, maxWidth: number,
) {
  const text = value.trim().replace(/\s+/g, " ");
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length && ctx.measureText(chars.join("") + "…").width > maxWidth) chars.pop();
  return chars.join("") + "…";
}

function wrappedLines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const result: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const candidate = line ? line + " " + word : word;
    if (ctx.measureText(candidate).width <= width) {
      line = candidate;
    } else {
      if (line) result.push(line);
      line = "";
      for (const letter of Array.from(word)) {
        if (line && ctx.measureText(line + letter).width > width) {
          result.push(line);
          line = letter;
        } else line += letter;
      }
    }
  }
  if (line) result.push(line);
  return result;
}

function drawFitted(
  ctx: CanvasRenderingContext2D, value: string,
  x: number, y: number, width: number,
  color: string, family: string, weight: number,
  maxSize: number, minSize: number, maxLines = 1,
  align: CanvasTextAlign = "left",
) {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  let size = maxSize;
  let lines: string[] = [];
  for (; size >= minSize; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    lines = wrappedLines(ctx, value, width);
    if (lines.length <= maxLines || size === minSize) break;
  }
  size = Math.max(size, minSize);
  ctx.font = `${weight} ${size}px ${family}`;
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = fitLine(ctx, lines[maxLines - 1] + "…", width);
  }
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * size * 1.10));
  return lines.length * size * 1.10;
}

export async function createPhotocard(
  d: Catalogue, p: Product, photo: Blob, signal?: AbortSignal,
): Promise<Blob> {
  const productImage = await imageFromBlob(photo, signal);
  let logo: HTMLImageElement | null = null;
  if (safeImage(d.brand.logo)) {
    try {
      logo = await imageFromBlob(await fetchProductPhoto(d.brand.logo, signal), signal);
    } catch {
      // A missing logo must not prevent customers from downloading the product.
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    }
  }
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const canvas = document.createElement("canvas");
  const W = canvas.width = PHOTOCARD_WIDTH;
  const H = canvas.height = PHOTOCARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Your browser could not create the photocard.");
  const custom = hasCustomDesign(d) ? resolveCustomDesign(d) : null;
  const paper = d.paper, accent = d.brand.accent, secondary = custom?.secondary ?? accent;
  const headerBg = custom?.headerStyle === "filled" ? custom.headerBg
    : d.template === "bold" ? accent : paper;
  const headerText = readableColour(custom?.headerText ?? (d.template === "bold" ? "#ffffff" : accent), headerBg);
  const cardBg = custom?.cardStyle === "filled" ? custom.cardBg : paper;
  const nameText = readableColour(custom?.nameText ?? "#292239", cardBg);
  const priceText = readableColour(custom?.priceText ?? accent, cardBg);
  const detailText = readableColour(custom?.detailText ?? "#524c5a", cardBg);
  const footerText = readableColour(custom?.footerText ?? "#524c5a", paper);
  const typeface = templateFor(d.template).font === "serif" ? "Georgia, serif" : "Arial, sans-serif";
  const sans = "Arial, sans-serif";
  const { price, meta, contacts } = photocardDetails(p, d);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);
  roundFill(ctx, headerBg, 44, 42, 992, 144, 24);
  roundFill(ctx, secondary, 72, 177, 936, 7, 3);
  if (logo) {
    drawContained(ctx, logo, 74, 59, 112, 105);
  }
  const brandX = logo ? 211 : W / 2;
  const brandWidth = logo ? 780 : 916;
  const align = logo ? "left" : "center";
  drawFitted(ctx, d.brand.name || "Your brand", brandX, 65, brandWidth,
    headerText, typeface, 700, 48, 24, 1, align);
  drawFitted(ctx, d.title, brandX, 137, brandWidth, headerText, sans, 500, 25, 19, 1, align);
  // The stored photo is shown in full, on a theme-coloured background.
  roundFill(ctx, d.productBg, 56, 210, 968, 745, 26);
  drawContained(ctx, productImage, 76, 230, 928, 705);

  roundFill(ctx, cardBg, 56, 979, 968, 245, 22);
  // A small accent line ties the card back to the catalogue palette.
  roundFill(ctx, accent, 82, 998, 64, 7, 3);
  drawFitted(ctx, p.name, 82, 1020, 916, nameText, typeface, 700, 50, 28, 2);
  if (price) drawFitted(ctx, price, 82, 1135, 916, priceText, sans, 700, 44, 28);
  if (meta) drawFitted(ctx, meta, 82, price ? 1186 : 1148, 916, detailText, sans, 500, 25, 19);
  // Contact information is included only if the business has chosen to publish it.
  if (contacts.length) {
    ctx.fillStyle = secondary;
    ctx.fillRect(56, 1241, 968, 3);
    const line = contacts.join("  ·  ");
    drawFitted(ctx, line, W / 2, 1260, 968, footerText, sans, 500, 27, 19, 2, "center");
  }
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (signal?.aborted) reject(new DOMException("Aborted", "AbortError"));
      else if (blob) resolve(blob);
      else reject(Error("The photocard could not be generated."));
    }, "image/png");
  });
}
