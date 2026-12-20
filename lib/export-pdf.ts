"use client";

import {
  type Catalogue, type Product, money, slug, safeImage, resolveCustomDesign,
  readableColour, hasCustomDesign, productLayoutFor,
} from "./model";

const PAGE_W = 210, PAGE_H = 297, MARGIN = 12;
const CONTENT_W = PAGE_W - MARGIN * 2;
const PAD = 3;
type Raster = { data: string; width: number; height: number; format: "JPEG" | "PNG" };
type PDFAssets = {
  font: (url: string) => Promise<string>;
  image: (src: string, logo?: boolean) => Promise<Raster | null>;
};

/** Export the whole photograph. Resizing is proportional, never a crop. */
async function loadImage(src: string, logo = false): Promise<Raster | null> {
  if (!safeImage(src)) return null;
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("Image unavailable")), 10000);
      img.onload = () => { clearTimeout(timer); resolve(); };
      img.onerror = () => { clearTimeout(timer); reject(Error("Image unavailable")); };
      img.src = src;
    });
    const maxSide = logo ? 500 : 1050;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    if (!logo) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return {
      data: c.toDataURL(logo ? "image/png" : "image/jpeg", 0.91),
      width: c.width, height: c.height, format: logo ? "PNG" : "JPEG",
    };
  } catch {
    return null;
  }
}

async function bytesAsBase64(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw Error("Unable to load PDF font.");
  const b = new Uint8Array(await r.arrayBuffer());
  let s = "";
  for (let i = 0; i < b.length; i += 8192)
    s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}

/** Build separately from saving so the exact PDF layout can be tested. */
export async function buildCataloguePDF(
  d: Catalogue,
  _publicUrl?: string,
  assets: PDFAssets = { font: bytesAsBase64, image: loadImage },
) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const [normal, bold, logo] = await Promise.all([
    assets.font("/fonts/DejaVuSans.ttf"),
    assets.font("/fonts/DejaVuSans-Bold.ttf"),
    assets.image(d.brand.logo, true),
  ]);
  pdf.addFileToVFS("DejaVuSans.ttf", normal);
  pdf.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  pdf.addFileToVFS("DejaVuSans-Bold.ttf", bold);
  pdf.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");
  pdf.setProperties({ title: d.title, author: d.brand.name, subject: "Product catalogue", creator: "Catalog Studio" });

  const custom = hasCustomDesign(d) ? resolveCustomDesign(d) : null;
  const arrangement = productLayoutFor(d.productLayout);
  const layout = arrangement.id;
  const horizontal = layout === "list" || layout === "alternating";
  const cols = arrangement.columns ? d.columns : 1;
  const gap = layout === "compact" ? 3.5 : 5;
  const accent = d.brand.accent, rule = custom?.secondary ?? accent;
  const cardBg = custom?.cardStyle === "filled" ? custom.cardBg : d.paper;
  const nameColor = readableColour(custom?.nameText ?? "#302b37", cardBg);
  const priceColor = readableColour(custom?.priceText ?? accent, cardBg);
  const detailColor = readableColour(custom?.detailText ?? "#716977", cardBg);
  const descriptionColor = readableColour(custom?.text ?? "#504955", cardBg);
  const bodyText = readableColour(custom?.footerText ?? "#68616e", d.paper);
  const headerBg = custom?.headerStyle === "filled" ? custom.headerBg : d.template === "bold" ? accent : d.paper;
  const headerText = readableColour(custom?.headerText ?? (d.template === "bold" ? "#ffffff" : "#302b37"), headerBg);
  type Weight = "normal" | "bold";
  const lineH = (pt: number) => pt * 0.435;
  function font(size: number, style: Weight = "normal", color = nameColor) {
    pdf.setFont("DejaVu", style);
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  }
  function lines(value: string, width: number, size: number, style: Weight = "normal"): string[] {
    font(size, style);
    return value ? pdf.splitTextToSize(value, Math.max(5, width)) as string[] : [];
  }
  function drawLines(ls: string[], x: number, top: number, size: number, style: Weight, color: string, align: "center" | "left" = "left") {
    font(size, style, color);
    ls.forEach((line, i) => pdf.text(line, x, top + i * lineH(size) + size * 0.34, { align }));
    return top + ls.length * lineH(size);
  }
  function placeImage(asset: Raster, x: number, y: number, w: number, h: number) {
    const ratio = Math.min(w / asset.width, h / asset.height);
    const iw = asset.width * ratio, ih = asset.height * ratio;
    pdf.addImage(asset.data, asset.format, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, undefined, "FAST");
  }
  // The header is a low, compact band. Long brand names or titles can wrap.
  const alignment = custom?.alignment ?? "center";
  const headerL = MARGIN + 4 + (logo ? 30 : 0);
  const headerR = PAGE_W - MARGIN - 4;
  const headerW = headerR - headerL;
  const headerX = alignment === "left" ? headerL : (headerL + headerR) / 2;
  const sameName = d.brand.name.trim().toLowerCase() === d.title.trim().toLowerCase();
  const brandLines = sameName ? [] : lines(d.brand.name, headerW, 9, "bold");
  const titleSize = 21;
  const titleLines = lines(d.title || d.brand.name, headerW, titleSize, "bold");
  const subtitleLines = lines(d.subtitle, headerW, 9);
  const headerContentH = brandLines.length * lineH(9) + (brandLines.length ? 1 : 0)
    + titleLines.length * lineH(titleSize) + (subtitleLines.length ? 1.5 + subtitleLines.length * lineH(9) : 0);
  const headerH = Math.max(27, headerContentH + 8, logo ? 30 : 0);
  const contentTop = 9 + headerH + 5;
  // Only the full header is unique to page one. Every footer contains the
  // saved business name and contact details; leave room for page numbering.
  const footerW = CONTENT_W - 22;
  const footerBrand = lines(d.brand.name || d.title, footerW, 9, "bold");
  const footerContacts = lines([
    d.brand.instagram ? "@" + d.brand.instagram.replace(/^@/, "") : "",
    d.brand.phone ? "WhatsApp: " + d.brand.phone : "",
    d.brand.email,
  ].filter(Boolean).join(" · "), footerW, 8);
  const footerTextH = footerBrand.length * lineH(9) +
    (footerContacts.length ? 1 + footerContacts.length * lineH(8) : 0);
  const footerH = Math.max(13, footerTextH + 6);
  const footerTop = PAGE_H - 8 - footerH;
  const bodyH = footerTop - contentTop;

  function pageHeader() {
    pdf.setFillColor(d.paper);
    pdf.rect(0, 0, PAGE_W, PAGE_H, "F");
    // Continuation pages start directly with products, without a repeated title, logo or subtitle.
    if (pdf.getNumberOfPages() > 1) return MARGIN;
    if (d.template === "bold" || custom?.headerStyle === "filled") {
      pdf.setFillColor(headerBg);
      pdf.roundedRect(MARGIN, 9, CONTENT_W, headerH, 3, 3, "F");
    } else if (custom?.headerStyle === "outline") {
      pdf.setDrawColor(rule); pdf.setLineWidth(0.45);
      pdf.roundedRect(MARGIN, 9, CONTENT_W, headerH, 3, 3, "S");
    }
    if (logo) placeImage(logo, MARGIN + 4, 12, 25, headerH - 6);
    let y = 9 + (headerH - headerContentH) / 2;
    y = drawLines(brandLines, headerX, y, 9, "bold", headerText, alignment);
    if (brandLines.length) y += 1;
    y = drawLines(titleLines, headerX, y, titleSize, "bold", headerText, alignment);
    if (subtitleLines.length) drawLines(subtitleLines, headerX, y + 1.5, 9, "normal", headerText, alignment);
    pdf.setDrawColor(rule); pdf.setLineWidth(0.65);
    pdf.line(MARGIN + 3, 9 + headerH, PAGE_W - MARGIN - 3, 9 + headerH);
    return contentTop;
  }

  // Resolve the actual geometry before paginating. Keep two normal rows on
  // an A4 page (three for a three-column grid), with adaptive room for text.
  function geometry(index: number) {
    const hero = layout === "featured" && index === 0;
    const rowCols = hero ? 1 : cols;
    const width = (CONTENT_W - gap * (rowCols - 1)) / rowCols;
    const innerW = width - 2 * PAD;
    const textGap = 5;
    const nameSize = hero || layout === "lookbook" ? 13 : rowCols === 3 ? 10.5 : 12;
    const bodySize = rowCols === 3 ? 8 : 8.5;
    const ratio = layout === "square" ? 1 : layout === "portrait" ? 1.25
      : layout === "compact" ? 0.5625 : hero || layout === "lookbook" ? 0.625 : 0.81;
    const rowsPerPage = rowCols === 3 ? 3 : 2;
    const rowBudget = (bodyH - gap * (rowsPerPage - 1)) / rowsPerPage;
    const cap = Math.max(20, Math.min(rowBudget - 24, 101));
    const photoW = horizontal ? Math.min(innerW * 0.39, 66) : Math.min(innerW, cap / ratio);
    const photoH = horizontal ? photoW : photoW * ratio;
    const textW = horizontal ? innerW - photoW - textGap : innerW;
    return { width, innerW, photoW, photoH, textW, textGap, nameSize, bodySize,
      horizontal, reverse: layout === "alternating" && index % 2 === 1 };
  }
  type Geometry = ReturnType<typeof geometry>;
  function details(p: Product, g: Geometry) {
    const price = d.showPrice && p.price !== "" ? money(p, d) : "";
    font(g.nameSize, "bold");
    const priceW = price ? pdf.getTextWidth(price) : 0;
    const nameW = pdf.getTextWidth(p.name);
    const sideBySide = !!price && priceW + nameW + 4 <= g.textW;
    const names = lines(p.name, g.textW, g.nameSize, "bold");
    const prices = sideBySide ? [] : lines(price, g.textW, g.nameSize, "bold");
    const tags = lines([
      d.showCodes ? p.code : "",
      d.showCategory ? p.category : "",
      d.showAvailability && p.availability === "Made to order" ? p.availability : "",
    ].filter(Boolean).join(" · "), g.textW, g.bodySize);
    const desc = d.showDescription ? lines(p.description, g.textW, g.bodySize) : [];
    return { names, prices, price, sideBySide, tags, desc };
  }
  type Detail = ReturnType<typeof details>;
  function textHeight(de: Detail, g: Geometry) {
    return (de.names.length + de.prices.length) * lineH(g.nameSize)
      + (de.tags.length ? 1 + de.tags.length * lineH(g.bodySize) : 0)
      + (de.desc.length ? 1.5 + de.desc.length * lineH(g.bodySize) : 0);
  }
  function cardHeight(de: Detail, g: Geometry) {
    return 2 * PAD + (g.horizontal
      ? Math.max(g.photoH, textHeight(de,g))
      : g.photoH + 3.5 + textHeight(de,g));
  }
  function card(p: Product, g: Geometry, de: Detail, photo: Raster | null, x: number, y: number, h: number) {
    if (custom?.cardStyle === "filled") {
      pdf.setFillColor(cardBg);
      pdf.roundedRect(x, y, g.width, h, 2.5, 2.5, "F");
    } else if (custom?.cardStyle === "outlined") {
      pdf.setDrawColor(rule); pdf.setLineWidth(0.3);
      pdf.roundedRect(x, y, g.width, h, 2.5, 2.5, "S");
    }
    const ix = x + PAD, iy = y + PAD;
    const px = g.horizontal ? ix + (g.reverse ? g.textW + g.textGap : 0) : ix + (g.innerW - g.photoW) / 2;
    const py = iy;
    const tx = g.horizontal && !g.reverse ? ix + g.photoW + g.textGap : ix;
    const ty = g.horizontal ? iy + Math.max(0, (h - 2 * PAD - textHeight(de,g)) / 2) : py + g.photoH + 3.5;
    pdf.setFillColor(d.productBg);
    pdf.roundedRect(px, py, g.photoW, g.photoH, 1.8, 1.8, "F");
    // A small inset is deliberate: even tall photos and dangling charms
    // stay completely inside the image frame, with no cropping or stretching.
    if (photo) {
      const inset = Math.min(1, g.photoW / 10, g.photoH / 10);
      placeImage(photo, px + inset, py + inset, g.photoW - 2 * inset, g.photoH - 2 * inset);
    }
    else {
      font(8.5, "normal", readableColour(detailColor, d.productBg));
      pdf.text("No photo", px + g.photoW / 2, py + g.photoH / 2, { align: "center" });
    }
    function badge(label: string, top: number) {
      const bg = custom?.badgeBg ?? d.paper;
      font(7.5, "bold", readableColour(custom?.badgeText ?? nameColor, bg));
      const w = pdf.getTextWidth(label) + 4;
      if (w > g.photoW - 3) return;
      pdf.setFillColor(bg); pdf.roundedRect(px + 1.5, top, w, 5, 1.3, 1.3, "F");
      pdf.text(label, px + 3.5, top + 3.5);
    }
    if (p.featured) badge("Featured", py + 1.5);
    if (d.showAvailability && p.availability === "Sold out") badge("Sold out", py + g.photoH - 6.5);
    let yy = drawLines(de.names, tx, ty, g.nameSize, "bold", nameColor);
    if (de.sideBySide) {
      font(g.nameSize, "bold", priceColor);
      pdf.text(de.price, tx + g.textW, ty + g.nameSize * 0.34, { align: "right" });
    } else yy = drawLines(de.prices, tx, yy, g.nameSize, "bold", priceColor);
    if (de.tags.length) yy = drawLines(de.tags, tx, yy + 1, g.bodySize, "normal", detailColor);
    if (de.desc.length) drawLines(de.desc, tx, yy + 1.5, g.bodySize, "normal", descriptionColor);
  }

  let pageTop = pageHeader();
  let y = pageTop;
  const overflow: { name: string; text: string }[] = [];
  for (let i = 0; i < d.products.length;) {
    const count = layout === "featured" && i === 0 ? 1 : cols;
    const group = d.products.slice(i, i + count);
    const gs = group.map((_, j) => geometry(i + j));
    const ds = group.map((p, j) => details(p, gs[j]));
    const desiredH = Math.max(...ds.map((de,j) => cardHeight(de,gs[j])));
    if (y + desiredH > footerTop - 2 && y > pageTop + 0.1) {
      pdf.addPage(); pageTop = pageHeader(); y = pageTop;
    }
    const available = footerTop - 2 - y;
    // Usually an entire row fits. If an exceptionally long description
    // cannot fit even on a fresh page, preserve its remainder in an appendix.
    for (let j = 0; j < group.length; j++) {
      const de = ds[j], g = gs[j];
      const rest = de.desc.splice(0);
      if (2 * PAD + (g.horizontal ? textHeight(de,g) : g.photoH + 3.5 + textHeight(de,g)) > available) {
        // Protect unusual long metadata/header combinations by reducing the
        // picture rather than clipping the product information.
        const textNeed = 2 * PAD + textHeight(de,g) + (g.horizontal ? 0 : 3.5);
        g.photoH = Math.max(8, Math.min(g.photoH, available - textNeed));
      }
      // Add only as many lines as the actual card geometry will accommodate.
      while (rest.length) {
        de.desc.push(rest.shift()!);
        if (cardHeight(de,g) > available + 0.001) {
          rest.unshift(de.desc.pop()!); break;
        }
      }
      if (rest.length) overflow.push({ name: group[j].name, text: rest.join(" ") });
    }
    const rowH = Math.max(...ds.map((de,j) => cardHeight(de,gs[j])));
    // Process a row at a time rather than retaining every full-resolution photo.
    const images = await Promise.all(group.map(p => assets.image(p.image)));
    group.forEach((p,j) => card(p,gs[j],ds[j],images[j],MARGIN+j*(gs[j].width+gap),y,rowH));
    y += rowH + gap;
    i += group.length;
  }
  if (!d.products.length) {
    font(12, "normal", bodyText);
    pdf.text("No products yet", PAGE_W/2, contentTop+15, {align:"center"});
  }
  // Long descriptions are retained, not silently cut off.
  if (overflow.length) {
    pdf.addPage(); y = pageHeader();
    for (const entry of overflow) {
      const heading = lines(entry.name + " - continued", CONTENT_W, 11, "bold");
      if (y + heading.length * lineH(11) + 10 > footerTop) { pdf.addPage(); y = pageHeader(); }
      y = drawLines(heading, MARGIN, y, 11, "bold", bodyText) + 2;
      const ls = lines(entry.text, CONTENT_W, 9);
      while (ls.length) {
        const n = Math.floor((footerTop - 3 - y) / lineH(9));
        if (n < 1) { pdf.addPage(); y = pageHeader(); continue; }
        y = drawLines(ls.splice(0,n), MARGIN, y, 9, "normal", bodyText) + 4;
        if (ls.length) { pdf.addPage(); y = pageHeader(); }
      }
      y += 3;
    }
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    // No QR code in PDFs. The website's own QR sharing feature is separate.
    pdf.setDrawColor(rule); pdf.setLineWidth(0.45);
    pdf.line(MARGIN, footerTop, PAGE_W-MARGIN, footerTop);
    const contactTop = drawLines(footerBrand, MARGIN, footerTop+3, 9, "bold", bodyText);
    if (footerContacts.length) drawLines(footerContacts, MARGIN, contactTop+1, 8, "normal", bodyText);
    font(8, "normal", bodyText);
    pdf.text(page + " / " + pages, PAGE_W-MARGIN, PAGE_H - 8, {align:"right"});
  }
  return pdf;
}

export async function exportPDF(d: Catalogue, publicUrl?: string) {
  const pdf = await buildCataloguePDF(d, publicUrl);
  pdf.save(slug(d.title || d.brand.name) + ".pdf");
}
