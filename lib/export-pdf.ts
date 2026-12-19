"use client";
import { type Catalogue, type Product, money, slug, safeImage, resolveCustomDesign, readableColour, hasCustomDesign, productLayoutFor } from "./model";

const PAGE_W = 210,
  PAGE_H = 297,
  MARGIN = 15;
async function dataURL(
  src: string,
  w: number,
  h: number,
  contain = false,
  background = "#ffffff",
): Promise<string | null> {
  if (!safeImage(src)) return null;
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      const timer = setTimeout(() => rej(Error("Image unavailable")), 10000);
      img.onload = () => {
        clearTimeout(timer);
        res();
      };
      img.onerror = () => {
        clearTimeout(timer);
        rej(Error("Image unavailable"));
      };
      img.src = src;
    });
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale,
      sh = h / scale;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    if (contain) {
      const fit = Math.min(w / img.width, h / img.height);
      const dw = img.width * fit,
        dh = img.height * fit;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      ctx.drawImage(
        img,
        (img.width - sw) / 2,
        (img.height - sh) / 2,
        sw,
        sh,
        0,
        0,
        w,
        h,
      );
    }
    return c.toDataURL("image/jpeg", 0.88);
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
export async function exportPDF(d: Catalogue, publicUrl?: string) {
  const [{ jsPDF }, qr] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
  ]);
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  const [normal, bold] = await Promise.all([
    bytesAsBase64("/fonts/DejaVuSans.ttf"),
    bytesAsBase64("/fonts/DejaVuSans-Bold.ttf"),
  ]);
  pdf.addFileToVFS("DejaVuSans.ttf", normal);
  pdf.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  pdf.addFileToVFS("DejaVuSans-Bold.ttf", bold);
  pdf.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");
  pdf.setProperties({
    title: d.title,
    author: d.brand.name,
    subject: "Product catalogue",
    creator: "Catalog Studio",
  });
  const continuations: { name: string; text: string }[] = [];
  const custom = hasCustomDesign(d) ? resolveCustomDesign(d) : null;
  const arrangement = productLayoutFor(d.productLayout);
  const layout = arrangement.id;
  const horizontal = layout === "list" || layout === "alternating";
  const accent = d.brand.accent,
    ruleColor = custom?.secondary ?? accent,
    cardBg = custom?.cardStyle === "filled" ? custom.cardBg : d.paper,
    nameColor = custom ? readableColour(custom.nameText, cardBg) : "#302b37",
    detailColor = custom ? readableColour(custom.detailText, cardBg) : "#716977",
    descriptionColor = custom ? readableColour(custom.text, cardBg) : "#504955",
    bodyText = custom ? readableColour(custom.footerText, d.paper) : "#68616e",
    priceColor = custom ? readableColour(custom.priceText, cardBg) : accent,
    headerBg = custom?.headerStyle === "filled" ? custom.headerBg : d.paper,
    headerText = custom ? readableColour(custom.headerText, headerBg) : "#252535",
    cardPad = custom && custom.cardStyle !== "plain" ? 3 : 0,
    cols = arrangement.columns ? d.columns : 1,
    gap = layout === "compact" ? 4 : 6,
    footerTop = publicUrl ? 262 : 267;
  const logo = await dataURL(d.brand.logo, 360, 160, true);
  const qrImage = publicUrl
    ? await qr.toDataURL(publicUrl, {
        width: 180,
        margin: 2,
        errorCorrectionLevel: "M",
      })
    : null;
  const lineH = (pt: number) => pt * 0.43;
  const font = (
    size: number,
    style: "normal" | "bold" = "normal",
    color = "#302b37",
  ) => {
    pdf.setFont("DejaVu", style);
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  };
  const lines = (
    value: string,
    width: number,
    size: number,
    style: "normal" | "bold" = "normal",
  ) => {
    font(size, style);
    return value ? (pdf.splitTextToSize(value, width) as string[]) : [];
  };
  const drawLines = (
    ls: string[],
    x: number,
    y: number,
    size: number,
    style: "normal" | "bold" = "normal",
    color = "#302b37",
    align: "left" | "center" = "left",
  ) => {
    font(size, style, color);
    ls.forEach((line, i) => pdf.text(line, x, y + i * lineH(size), { align }));
    return y + ls.length * lineH(size);
  };
  let titleSize = 22;
  let titleLines = lines(d.title, 180, titleSize, "bold");
  if (titleLines.length > 3) {
    titleSize = 18;
    titleLines = lines(d.title, 180, titleSize, "bold");
  }
  const brandLines = lines(d.brand.name, 180, 10, "bold");
  const subtitleLines = lines(d.subtitle, 170, 9);
  const brandY = logo ? 30 : 15;
  const titleY = brandY + brandLines.length * lineH(10) + 10;
  const headerBottom =
    titleY +
    titleLines.length * lineH(titleSize) +
    subtitleLines.length * lineH(9) +
    8;
  // Each arrangement has real card/photo geometry in the PDF, not just a web CSS class.
  const maxRowH = footerTop - (headerBottom + 6) - 3;
  const geometry = (index: number) => {
    const hero = layout === "featured" && index === 0;
    const rowCols = hero ? 1 : cols;
    const width = (PAGE_W - 2 * MARGIN - gap * (rowCols - 1)) / rowCols;
    const contentW = width - 2 * cardPad;
    const photoW = horizontal ? contentW * 0.4 : contentW;
    const textW = horizontal ? contentW - photoW - 5 : contentW;
    let desired = Math.min(contentW * 0.75, rowCols === 1 ? 72 : rowCols === 2 ? 59 : 43);
    if (layout === "square") desired = Math.min(photoW, 112);
    if (layout === "portrait") desired = Math.min(photoW * 1.25, 120);
    if (layout === "compact") desired = Math.min(photoW * 0.5625, 74);
    if (horizontal) desired = photoW;
    if (hero || layout === "lookbook") desired = Math.min(photoW * 0.625, hero ? 95 : 110);
    const photoH = Math.max(22, Math.min(desired, maxRowH - (horizontal ? 10 : 72)));
    return {
      width, photoW, photoH, textW, horizontal,
      reverse: layout === "alternating" && index % 2 === 1,
      nameSize: hero || layout === "lookbook" ? 14 : rowCols === 3 || layout === "compact" ? 10 : 12,
      bodySize: rowCols === 3 || layout === "compact" ? 8 : 9,
    };
  };
  const specs = d.products.map((_, i) => geometry(i));
  const photos = await Promise.all(d.products.map((p,i)=>dataURL(p.image,
    Math.round(specs[i].photoW * 5), Math.round(specs[i].photoH * 5),
    custom?.imageFit === "contain", custom ? d.productBg : "#ffffff")));
  function pageHeader() {
    pdf.setFillColor(d.paper);
    pdf.rect(0, 0, PAGE_W, PAGE_H, "F");
    const boldHeader = d.template === "bold";
    if (boldHeader || custom?.headerStyle === "filled") {
      pdf.setFillColor(boldHeader ? accent : headerBg);
      if (custom) pdf.roundedRect(MARGIN - 4, 4, PAGE_W - 2 * (MARGIN - 4), headerBottom - 4, 3, 3, "F");
      else pdf.rect(0, 0, PAGE_W, headerBottom - 4, "F");
    }
    if (custom?.headerStyle === "outline") {
      pdf.setDrawColor(ruleColor);
      pdf.setLineWidth(0.5);
      pdf.roundedRect(MARGIN - 4, 4, PAGE_W - 2 * (MARGIN - 4), headerBottom - 4, 3, 3, "S");
    }
    const alignment = custom?.alignment ?? "center";
    const headerX = alignment === "left" ? MARGIN : PAGE_W / 2;
    const tc = custom ? headerText : boldHeader ? "#ffffff" : accent;
    if (logo) {
      pdf.addImage(logo, "JPEG", alignment === "left" ? MARGIN : PAGE_W / 2 - 19, 7, 38, 17);
    }
    drawLines(brandLines, headerX, brandY, 10, "bold", tc, alignment);
    let y = drawLines(
      titleLines, headerX, titleY, titleSize, "bold",
      custom ? headerText : boldHeader ? "#ffffff" : "#252535", alignment,
    );
    drawLines(
      subtitleLines, headerX, y + 2, 9, "normal",
      custom ? headerText : boldHeader ? "#ffffff" : "#68616e", alignment,
    );
    pdf.setDrawColor(ruleColor);
    pdf.setLineWidth(custom ? 0.65 : 0.3);
    pdf.line(MARGIN, headerBottom, PAGE_W - MARGIN, headerBottom);
    return headerBottom + 6;
  }
  type Spec = ReturnType<typeof geometry>;
  function details(p: Product, g: Spec) {
    const name = lines(p.name, g.textW, g.nameSize, "bold"),
      meta = [
        !custom && p.featured ? "Featured" : "",
        d.showCodes ? p.code : "",
        d.showCategory ? p.category : "",
        d.showAvailability && p.availability !== "Available" && (!custom || p.availability !== "Sold out") ? p.availability : "",
      ].filter(Boolean).join(" · "),
      tags = lines(meta, g.textW, g.bodySize),
      description = d.showDescription ? lines(p.description, g.textW, g.bodySize) : [],
      price = d.showPrice && p.price !== "" ? lines(money(p, d), g.textW, g.nameSize, "bold") : [];
    return { name, tags, description, price };
  }
  type Detail = ReturnType<typeof details>;
  const textHeight = (de:Detail,g:Spec) => 10 +
    (de.name.length + de.price.length) * lineH(g.nameSize) +
    (de.tags.length + de.description.length) * lineH(g.bodySize);
  const cardHeight = (de:Detail,g:Spec) => 2*cardPad +
    (g.horizontal ? Math.max(g.photoH,textHeight(de,g)) : g.photoH+textHeight(de,g));

  function drawProduct(p:Product,i:number,x:number,y:number,de:Detail,g:Spec) {
    const height = cardHeight(de,g);
    if (cardPad) {
      pdf.setFillColor(cardBg);
      pdf.setDrawColor(ruleColor);
      pdf.setLineWidth(0.4);
      pdf.roundedRect(x, y, g.width, height, 2.5, 2.5, custom?.cardStyle === "outlined" ? "S" : "F");
    }
    x += cardPad; y += cardPad;
    const innerH = height - 2*cardPad;
    const px = g.horizontal && g.reverse ? x+g.textW+5 : x;
    const py = y+(g.horizontal ? Math.max(0,(innerH-g.photoH)/2) : 0);
    const tx = g.horizontal && !g.reverse ? x+g.photoW+5 : x;
    let yy = g.horizontal ? y+Math.max(0,(innerH-textHeight(de,g))/2)+5 : y+g.photoH+5;
    pdf.setFillColor(d.productBg);
    if (d.template === "playful" || custom) pdf.roundedRect(px, py, g.photoW, g.photoH, 2, 2, "F");
    else pdf.rect(px, py, g.photoW, g.photoH, "F");
    if (photos[i]) pdf.addImage(photos[i]!, "JPEG", px, py, g.photoW, g.photoH, undefined, "FAST");
    else {
      font(9, "normal", custom ? readableColour(custom.text, d.productBg) : accent);
      pdf.text("Product photo", px+g.photoW/2, py+g.photoH/2, {align:"center"});
    }
    if (custom) {
      const badge = (label:string, top:number) => {
        font(7,"bold",readableColour(custom.badgeText,custom.badgeBg));
        const w = Math.min(g.photoW-4,pdf.getTextWidth(label)+4);
        pdf.setFillColor(custom.badgeBg);
        pdf.roundedRect(px+2,top,w,5,1,1,"F");
        pdf.text(label,px+4,top+3.5);
      };
      if (p.featured) badge("Featured",py+2);
      if (d.showAvailability && p.availability === "Sold out") badge("Sold out",py+g.photoH-7);
    }
    yy = drawLines(de.name, tx, yy, g.nameSize, "bold", nameColor);
    yy = drawLines(de.price, tx, yy, g.nameSize, "bold", priceColor);
    if (custom && de.price.length) {
      pdf.setDrawColor(accent); pdf.setLineWidth(0.55);
      const underlineY = yy-lineH(g.nameSize)+1;
      pdf.line(tx,underlineY,tx+Math.min(12,g.textW),underlineY);
    }
    yy = drawLines(de.tags, tx, yy, g.bodySize, "normal", detailColor);
    drawLines(de.description, tx, yy, g.bodySize, "normal", descriptionColor);
  }
  let y = pageHeader();
  for (let i=0;i<d.products.length;) {
    const count = layout === "featured" && i===0 ? 1 : cols;
    const group = d.products.slice(i,i+count);
    const gs = specs.slice(i,i+count);
    const ds = group.map((p,j)=>details(p,gs[j]));
    const desiredHeight = Math.max(...ds.map((de,j)=>cardHeight(de,gs[j])));
    if (y+desiredHeight > footerTop-3 && y>headerBottom+6) {
      pdf.addPage(); y=pageHeader();
    }
    const available = footerTop-y-3;
    let rowHeight = 0;
    for (let j=0;j<group.length;j++) {
      const de=ds[j],g=gs[j];
      const fixedText=10+(de.name.length+de.price.length)*lineH(g.nameSize)+de.tags.length*lineH(g.bodySize);
      const maxDescription = Math.max(0,Math.floor((available-2*cardPad-(g.horizontal?0:g.photoH)-fixedText)/lineH(g.bodySize)));
      if (de.description.length>maxDescription) {
        continuations.push({ name:group[j].name,text:de.description.slice(maxDescription).join(" ") });
        de.description = de.description.slice(0,maxDescription);
      }
      drawProduct(group[j],i+j,MARGIN+j*(g.width+gap),y,de,g);
      rowHeight = Math.max(rowHeight,cardHeight(de,g));
    }
    y += rowHeight+gap;
    i += count;
  }
  if (!d.products.length) {
    font(12, "normal", custom ? bodyText : "#79727e");
    pdf.text("No products yet", PAGE_W / 2, y + 18, { align: "center" });
  }
  for (const rest of continuations.splice(0)) {
    pdf.addPage();
    let yy = pageHeader();
    yy = drawLines(
      lines(rest.name + " — continued", 180, 12, "bold"),
      MARGIN,
      yy + 4,
      12,
      "bold",
      custom ? bodyText : "#302b37",
    );
    const text = lines(rest.text, 180, 10);
    while (text.length) {
      let take = text.splice(0, Math.max(1, Math.floor((footerTop - yy - 5) / lineH(10))));
      drawLines(take, MARGIN, yy + 4, 10, "normal", custom ? bodyText : "#302b37");
      if (text.length) {
        pdf.addPage();
        yy = pageHeader();
      }
    }
  }
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setDrawColor(ruleColor);
    pdf.setLineWidth(custom ? 0.65 : 0.3);
    pdf.line(MARGIN, footerTop, PAGE_W - MARGIN, footerTop);
    let x = MARGIN,
      width = qrImage ? 148 : 180;
    let footer = [
      d.brand.footer,
      d.brand.instagram ? "@" + d.brand.instagram.replace(/^@/, "") : "",
      d.brand.phone,
      d.brand.email,
    ]
      .filter(Boolean)
      .join(" · ");
    let ls = lines(footer, width, 8);
    drawLines(ls.slice(0, 6), x, footerTop + 5, 8, "normal", bodyText);
    if (qrImage) {
      pdf.addImage(qrImage, "PNG", PAGE_W - MARGIN - 23, footerTop + 2, 23, 23);
      font(7, "normal", custom ? readableColour(accent, d.paper) : accent);
      pdf.text("Scan for catalogue", PAGE_W - MARGIN - 11.5, footerTop + 29, {
        align: "center",
      });
      pdf.link(PAGE_W - MARGIN - 23, footerTop + 2, 23, 23, {
        url: publicUrl!,
      });
    }
    font(8, "normal", custom ? bodyText : "#77717f");
    pdf.text(i + " / " + pages, PAGE_W / 2, PAGE_H - 5, { align: "center" });
  }
  pdf.save(slug(d.title) + ".pdf");
}
