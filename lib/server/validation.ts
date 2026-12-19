import {
  isImageRef,
  TEMPLATES,
  type Brand,
  type Catalogue,
  type Product,
  type Stock,
  type TemplateId,
  type CustomDesign,
  defaultCustomDesign,
  isPaletteTemplate, templateFor, PRODUCT_LAYOUTS, type ProductLayout,
} from "../model";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const invalid = (message: string): never => {
  throw new HttpError(400, message);
};
export const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{32}$/.test(id);
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    invalid("Invalid request data.");
  return value as Record<string, unknown>;
}
export function str(value: unknown, max: number, required = false): string {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim())
  )
    invalid("A required field is invalid or too long.");
  return (value as string).trim();
}
function image(v: unknown): string {
  if (!isImageRef(v)) invalid("Upload the image before saving.");
  return v as string;
}
const color = (v: unknown): string => {
  if (typeof v !== "string" || !/^#[a-f0-9]{6}$/i.test(v))
    invalid("Invalid theme colour.");
  return v as string;
};
const bool = (v: unknown): boolean => {
  if (typeof v !== "boolean") invalid("Invalid catalogue setting.");
  return v as boolean;
};
export function brandInput(v: unknown): Brand {
  const b = object(v);
  return {
    name: str(b.name, 120, true),
    logo: image(b.logo),
    phone: str(b.phone, 30),
    email: str(b.email, 150),
    instagram: str(b.instagram, 80),
    footer: str(b.footer, 220),
    currency: str(b.currency, 8, true),
    accent: color(b.accent),
  };
}
function customDesignInput(value: unknown): CustomDesign {
  const design = object(value);
  if (!["filled", "outline", "minimal"].includes(design.headerStyle as string)) invalid("Invalid header style.");
  if (!["center", "left"].includes(design.alignment as string)) invalid("Invalid header alignment.");
  if (!["plain", "filled", "outlined"].includes(design.cardStyle as string)) invalid("Invalid product card style.");
  if (!["cover", "contain"].includes(design.imageFit as string)) invalid("Invalid image fit.");
  return {
    headerBg: color(design.headerBg),
    headerText: color(design.headerText),
    text: color(design.text),
    secondary: color(design.secondary),
    cardBg: color(design.cardBg),
    ...Object.fromEntries(["nameText","priceText","detailText","footerText","badgeBg","badgeText"].filter(k => design[k] !== undefined).map(k => [k,color(design[k])])) ,
    headerStyle: design.headerStyle as CustomDesign["headerStyle"],
    alignment: design.alignment as CustomDesign["alignment"],
    cardStyle: design.cardStyle as CustomDesign["cardStyle"],
    imageFit: design.imageFit as CustomDesign["imageFit"],
  };
}
export function validateCatalogue(v: unknown, id: string): Catalogue {
  const d = object(v);
  if (!validId(d.id) || d.id !== id) invalid("Invalid catalogue ID.");
  if (!TEMPLATES.some((t) => t.id === d.template)) invalid("Invalid template.");
  if (![1, 2, 3].includes(d.columns as number))
    invalid("Choose one, two or three columns.");
  if (d.productLayout !== undefined && !PRODUCT_LAYOUTS.some(x => x.id === d.productLayout)) invalid("Invalid product arrangement.");
  if (!Array.isArray(d.products) || d.products.length > 120)
    invalid("A catalogue supports up to 120 products.");
  const seen = new Set<string>();
  const products = (d.products as unknown[]).map((item): Product => {
    const p = object(item);
    if (!validId(p.id) || seen.has(p.id as string))
      invalid("Invalid or duplicate product ID.");
    seen.add(p.id as string);
    const price = str(p.price, 15);
    if (
      price !== "" &&
      (!/^\d+(?:\.\d{1,2})?$/.test(price) || Number(price) > 1e10)
    )
      invalid("Enter a valid positive price (up to two decimal places).");
    if (
      !["Available", "Made to order", "Sold out"].includes(
        p.availability as string,
      )
    )
      invalid("Invalid availability.");
    return {
      id: p.id as string,
      name: str(p.name, 120, true),
      price,
      code: str(p.code, 40),
      category: str(p.category, 70),
      description: str(p.description, 800),
      availability: p.availability as Stock,
      image: image(p.image),
      featured: bool(p.featured),
    };
  });
  if (!Number.isInteger(d.revision) || Number(d.revision) < 0)
    invalid("Invalid revision.");
  return {
    id,
    title: str(d.title, 150, true),
    subtitle: str(d.subtitle, 220),
    brand: brandInput(d.brand),
    template: d.template as TemplateId,
    paper: color(d.paper),
    productBg: color(d.productBg),
    ...(d.template === "custom" || isPaletteTemplate(d.template as TemplateId) ? {
      customDesign: d.customDesign === undefined ? (templateFor(d.template as TemplateId).design ?? defaultCustomDesign({ paper: color(d.paper), productBg: color(d.productBg), brand: brandInput(d.brand) })) : customDesignInput(d.customDesign),
    } : {}),
    productLayout: (d.productLayout ?? "grid") as ProductLayout,
    columns: d.columns as 1 | 2 | 3,
    showCodes: bool(d.showCodes),
    showDescription: bool(d.showDescription),
    showPrice: bool(d.showPrice),
    showCategory: bool(d.showCategory),
    showAvailability: bool(d.showAvailability),
    products,
    revision: Number(d.revision),
    updatedAt: 0,
    publishedAt: null,
  };
}
export function parseCredentials(v: unknown, register: boolean) {
  const d = object(v),
    email = str(d.email, 254, true).toLowerCase(),
    password = typeof d.password === "string" ? d.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    invalid("Enter a valid email address.");
  if (password.length < 8 || password.length > 128)
    invalid("Use a password between 8 and 128 characters.");
  return { email, password, name: register ? str(d.name, 80, true) : "" };
}
export const parseImage = (v: unknown) => {
  const d = object(v),
    data = str(d.data, 440000, true);
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
    data,
  );
  if (!m) invalid("Upload a valid JPEG, PNG or WebP image.");
  const type = m![1],
    bytes = Buffer.from(m![2], "base64");
  if (bytes.length > 320000 || bytes.length < 16)
    invalid("Image exceeds the 320 KB compressed image limit.");
  let mimeOK =
    type === "jpeg"
      ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : type === "png"
        ? bytes
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : bytes.toString("ascii", 0, 4) === "RIFF" &&
          bytes.toString("ascii", 8, 12) === "WEBP";
  if (!mimeOK) invalid("Image file contents do not match the file type.");
  return { mime: "image/" + type, data: m![2] };
};
