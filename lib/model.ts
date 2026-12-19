export type TemplateId =
  | "minimal"
  | "editorial"
  | "playful"
  | "bold"
  | "boutique"
  | "fresh"
  | "custom"
  | `palette-${string}`;
export const PRODUCT_LAYOUTS = [
  { id: "grid", name: "Classic grid", desc: "Your current arrangement", columns: true },
  { id: "square", name: "Square gallery", desc: "Equal square photos", columns: true },
  { id: "portrait", name: "Portrait cards", desc: "Tall photos and elegant cards", columns: true },
  { id: "compact", name: "Compact catalogue", desc: "Wide, shorter photos and tighter rows", columns: true },
  { id: "list", name: "Side-by-side", desc: "Photo left, product details right", columns: false },
  { id: "alternating", name: "Editorial alternation", desc: "Alternate photos left and right", columns: false },
  { id: "featured", name: "Featured first", desc: "First product full width, then a grid", columns: true },
  { id: "lookbook", name: "Full-width lookbook", desc: "One large photo per row", columns: false },
] as const;
export type ProductLayout = (typeof PRODUCT_LAYOUTS)[number]["id"];
export const productLayoutFor = (id?: ProductLayout) => PRODUCT_LAYOUTS.find(x => x.id === id) ?? PRODUCT_LAYOUTS[0];
export type Stock = "Available" | "Made to order" | "Sold out";
export type Product = {
  id: string;
  name: string;
  price: string;
  code: string;
  category: string;
  description: string;
  availability: Stock;
  image: string;
  featured: boolean;
};
export type Brand = {
  name: string;
  logo: string;
  phone: string;
  email: string;
  instagram: string;
  footer: string;
  currency: string;
  accent: string;
};
export type CustomDesign = {
  headerBg: string;
  headerText: string;
  text: string;
  secondary: string;
  cardBg: string;
  nameText?: string;
  priceText?: string;
  detailText?: string;
  footerText?: string;
  badgeBg?: string;
  badgeText?: string;
  headerStyle: "filled" | "outline" | "minimal";
  alignment: "center" | "left";
  cardStyle: "plain" | "filled" | "outlined";
  imageFit: "cover" | "contain";
};
export type Catalogue = {
  id: string;
  title: string;
  subtitle: string;
  brand: Brand;
  template: TemplateId;
  paper: string;
  productBg: string;
  customDesign?: CustomDesign;
  columns: 1 | 2 | 3;
  productLayout?: ProductLayout;
  showCodes: boolean;
  showDescription: boolean;
  showPrice: boolean;
  showCategory: boolean;
  showAvailability: boolean;
  products: Product[];
  revision: number;
  updatedAt: number;
  publishedAt: number | null;
};
export type Summary = {
  id: string;
  title: string;
  brand: string;
  count: number;
  updatedAt: number;
  publishedAt: number | null;
  revision: number;
  template: TemplateId;
  accent: string;
  paper: string;
  cover: string;
};
export type User = { id: string; name: string; email: string; brand: Brand };
export const BASE_TEMPLATES = [
  {
    id: "minimal",
    name: "Modern Minimal",
    desc: "Clean typography, neutral backgrounds",
    accent: "#7655d4",
    paper: "#ffffff",
    productBg: "#f1edf8",
    font: "sans",
  },
  {
    id: "editorial",
    name: "Editorial",
    desc: "Editorial elegance and warm tones",
    accent: "#806044",
    paper: "#fffdf8",
    productBg: "#f3ebe1",
    font: "serif",
  },
  {
    id: "playful",
    name: "Pink Pop",
    desc: "Rounded images and soft colours",
    accent: "#a74b8f",
    paper: "#fffafd",
    productBg: "#f9e6f3",
    font: "sans",
  },
  {
    id: "bold",
    name: "Bold & Bright",
    desc: "Colour-filled header, high contrast",
    accent: "#245ab7",
    paper: "#ffffff",
    productBg: "#e9f0ff",
    font: "sans",
  },
  {
    id: "boutique",
    name: "Maison Boutique",
    desc: "Sophisticated dark accents and gold",
    accent: "#4d3b2a",
    paper: "#fcfaf4",
    productBg: "#ece6da",
    font: "serif",
  },
  {
    id: "fresh",
    name: "Studio Fresh",
    desc: "Organic greens and spacious layouts",
    accent: "#316b54",
    paper: "#fafffc",
    productBg: "#e4f2e8",
    font: "sans",
  },
  {
    id: "custom",
    name: "Custom Design",
    desc: "Choose every colour yourself",
    accent: "#7655d4",
    paper: "#ffffff",
    productBg: "#f1edf8",
    font: "sans",
  },
] as const;
export type ColourPalette = {
  id: string;
  name: string;
  note: string;
  accent: string;
  paper: string;
  productBg: string;
  design: CustomDesign;
};
const makePalette = (
  id: string, name: string, note: string,
  accent: string, paper: string, productBg: string,
  headerBg: string, text: string, secondary: string, cardBg: string,
  layout: Partial<Pick<CustomDesign, "headerStyle" | "alignment" | "cardStyle" | "imageFit" | "headerText">> = {},
): ColourPalette => ({
  id, name, note, accent, paper, productBg,
  design: { headerBg, headerText: layout.headerText ?? text, text, secondary, cardBg,
    headerStyle: "filled", alignment: "center", cardStyle: "filled", imageFit: "cover", ...layout },
});
export const COLOUR_PALETTES: ColourPalette[] = [
  makePalette("candy-pop", "Candy Pop", "Lilac, hot pink, lime, butter and cream", "#FF75A8", "#FCFAF4", "#EADFFF", "#C6ACFF", "#292239", "#D6F36A", "#FFF0AA", { cardStyle: "filled" }),
  makePalette("black-forest", "Black Forest & Blush", "Buraunī & Chokorēto original", "#693B4C", "#F9F6F4", "#F0DEE2", "#442B35", "#4B2E2B", "#A66B7B", "#E8D5D9", { headerText: "#F9F6F4", cardStyle: "filled" }),
  makePalette("sakura", "Sakura & Cocoa", "Bakery · dusty rose and cocoa", "#7B4650", "#F8EDEB", "#F5E4E5", "#F2DEDF", "#4B2E2B", "#D98F9D", "#EAD4D1"),
  makePalette("strawberry", "Strawberry Milk", "Pink, cherry and ivory", "#D64C73", "#FFF9F5", "#F9DCE6", "#F1A9BC", "#552B39", "#FFD4E0", "#FFFFFF", { cardStyle: "outlined" }),
  makePalette("lavender", "Lavender & Honey", "Lavender, butter and plum", "#7452B8", "#FFFCF1", "#E8DFFF", "#D8C5FD", "#392D56", "#F5CE70", "#FFF1C5"),
  makePalette("ice-blue", "Ice Blue & Pearl", "Icy blue, white and navy", "#396E9F", "#F8FCFF", "#DBEEFF", "#C5E4F8", "#233C55", "#BDE8DF", "#FFFFFF", { cardStyle: "outlined" }),
  makePalette("peach-sage", "Peach & Sage", "Soft peach and botanical green", "#527B69", "#FFFCF5", "#FFE1D2", "#CDDCC9", "#314C41", "#EBAF99", "#F7EEE5"),
  makePalette("berry", "Berry & Champagne", "Wine, mauve and pale gold", "#843957", "#FFF9F0", "#EED7E8", "#752B49", "#4A2739", "#DEB572", "#FCEEDF", { headerText: "#FFF9F0" }),
  makePalette("mocha", "Mocha & Caramel", "Warm brown and caramel", "#97603C", "#FBF6ED", "#EBD5BE", "#6A4638", "#3D241C", "#D6A86E", "#F4E3CD", { headerText: "#FBF6ED" }),
  makePalette("ocean", "Ocean & Mint", "Deep teal, mint and seafoam", "#167F86", "#F5FEFC", "#D5EFE9", "#0C5961", "#173E45", "#80D8C0", "#E8F8F3", { headerText: "#FFFFFF" }),
  makePalette("black-gold", "Midnight & Gold", "Black, champagne and ivory", "#B48B42", "#FBF7EE", "#EEE6D7", "#24212A", "#26212B", "#DDB86D", "#FFFFFF", { headerText: "#F4DA9B", cardStyle: "outlined" }),
  makePalette("sunset", "Sunset Coral", "Coral, apricot and terracotta", "#B74F3D", "#FFF8F1", "#FFD8C9", "#F7BC91", "#542C22", "#F4C86B", "#FFF0DF"),
  makePalette("olive", "Olive & Linen", "Earthy olive and stone", "#536847", "#F9F7EF", "#E6E8D5", "#D0D9BF", "#303B2C", "#C8A879", "#FFFFFF", { cardStyle: "outlined" }),
  makePalette("monochrome", "Studio Monochrome", "Ink, white and cool grey", "#30323B", "#FFFFFF", "#F0F1F4", "#E5E7ED", "#252733", "#B8BDC8", "#FFFFFF", { headerStyle: "outline", cardStyle: "outlined", alignment: "left" }),
];
export type TemplateDefinition = {
  id: TemplateId; name: string; desc: string; accent: string;
  paper: string; productBg: string; font: "sans" | "serif";
  design?: CustomDesign;
};
export const PALETTE_TEMPLATES: TemplateDefinition[] = COLOUR_PALETTES.map(p => ({
  id: `palette-${p.id}`, name: p.name, desc: p.note,
  accent: p.accent, paper: p.paper, productBg: p.productBg,
  font: "sans", design: p.design,
}));
export const TEMPLATES: readonly TemplateDefinition[] = [...BASE_TEMPLATES, ...PALETTE_TEMPLATES];
export const templateFor = (id: TemplateId) => TEMPLATES.find(t => t.id === id) ?? TEMPLATES[0];
export const isPaletteTemplate = (id: TemplateId) => PALETTE_TEMPLATES.some(t => t.id === id);
export const hasCustomDesign = (d: Pick<Catalogue, "template">) => d.template === "custom" || isPaletteTemplate(d.template);
export function defaultCustomDesign(d?: Pick<Catalogue, "paper" | "productBg" | "brand">): CustomDesign {
  return {
    headerBg: d?.productBg ?? "#f1edf8", headerText: "#292239",
    text: "#292239", secondary: d?.brand.accent ?? "#7655d4",
    cardBg: d?.paper ?? "#ffffff", headerStyle: "filled",
    alignment: "center", cardStyle: "plain", imageFit: "cover",
  };
}
export function resolveCustomDesign(d: Catalogue): Required<CustomDesign> {
  const values = { ...defaultCustomDesign(d), ...templateFor(d.template).design, ...d.customDesign };
  return {
    ...values,
    nameText: values.nameText ?? values.text,
    priceText: values.priceText ?? d.brand.accent,
    detailText: values.detailText ?? values.text,
    footerText: values.footerText ?? values.text,
    badgeBg: values.badgeBg ?? values.secondary,
    badgeText: values.badgeText ?? values.text,
  };
}
export function applyPalette(d: Catalogue, palette: ColourPalette): Catalogue {
  return {
    ...d, template: `palette-${palette.id}`, brand: { ...d.brand, accent: palette.accent },
    paper: palette.paper, productBg: palette.productBg, customDesign: { ...palette.design },
  };
}
function luminance(hex: string) {
  const rgb = [1,3,5].map(i => {
    const raw = parseInt(hex.slice(i, i+2), 16) / 255;
    return raw <= 0.04045 ? raw / 12.92 : Math.pow((raw + 0.055) / 1.055, 2.4);
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
export function contrastRatio(a: string, b: string) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x,y) + 0.05) / (Math.min(x,y) + 0.05);
}
// Keep the selected colour as decoration but ensure tiny text stays readable.
export function readableColour(preferred: string, background: string): string {
  if (contrastRatio(preferred, background) >= 4.5) return preferred;
  if (contrastRatio("#292239", background) >= 4.5) return "#292239";
  return contrastRatio("#000000", background) >= contrastRatio("#ffffff", background)
    ? "#000000" : "#ffffff";
}

export const defaultBrand: Brand = {
  name: "Your brand",
  logo: "",
  phone: "",
  email: "",
  instagram: "",
  footer: "",
  currency: "₹",
  accent: "#7655d4",
};
export const newid = () => crypto.randomUUID().replace(/-/g, "");
export const defaultProduct = (): Product => ({
  id: newid(),
  name: "",
  price: "",
  code: "",
  category: "",
  description: "",
  availability: "Available",
  image: "",
  featured: false,
});
export const newCatalogue = (
  title: string,
  brand: Brand = defaultBrand,
  template: TemplateId = "minimal",
): Catalogue => {
  const t = templateFor(template);
  return {
    id: newid(),
    title,
    subtitle: "Explore our collection",
    brand: { ...brand, accent: t.accent },
    template,
    paper: t.paper,
    productBg: t.productBg,
    ...(template === "custom" ? { customDesign: defaultCustomDesign({ paper: t.paper, productBg: t.productBg, brand: { ...brand, accent: t.accent } }) } : t.design ? { customDesign: { ...t.design } } : {}),
    productLayout: "grid",
    columns: 2,
    showCodes: true,
    showDescription: true,
    showPrice: true,
    showCategory: true,
    showAvailability: true,
    products: [],
    revision: 0,
    updatedAt: Date.now(),
    publishedAt: null,
  };
};
export const applyTemplate = (d: Catalogue, id: TemplateId): Catalogue => {
  if (id === "custom") return { ...d, template: "custom", customDesign: resolveCustomDesign(d) };
  const t = templateFor(id);
  return {
    ...d,
    template: id,
    brand: { ...d.brand, accent: t.accent },
    paper: t.paper,
    productBg: t.productBg,
    customDesign: t.design ? { ...t.design } : undefined,
  };
};
export const asSummary = (d: Catalogue): Summary => ({
  id: d.id,
  title: d.title,
  brand: d.brand.name,
  count: d.products.length,
  updatedAt: d.updatedAt,
  publishedAt: d.publishedAt,
  revision: d.revision,
  template: d.template,
  accent: d.brand.accent,
  paper: d.paper,
  cover: d.products.find((p) => p.image)?.image || d.brand.logo,
});
export const categories = (d: Catalogue) => [
  ...new Set(d.products.map((p) => p.category.trim()).filter(Boolean)),
];
export const money = (p: Product, d: Catalogue) =>
  p.price === ""
    ? ""
    : d.brand.currency +
      (/[A-Za-z]$/.test(d.brand.currency) ? " " : "") +
      Number(p.price).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const slug = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "catalogue";
export function sampleCatalogue(): Catalogue {
  const d = newCatalogue(
    "Bracelet collection",
    {
      ...defaultBrand,
      name: "Beadaboo ♡",
      footer: "Made with love · Custom orders welcome",
    },
    "playful",
  );
  return {
    ...d,
    subtitle: "Illustrative sample · Replace these products with your own",
    products: [
      {
        name: "Strawberry Milk",
        price: "199",
        code: "BB001",
        description: "Soft pink and ivory beads, handcrafted on stretch cord.",
        image: "/images/sample-pink.jpg",
      },
      {
        name: "Lavender Dreams",
        price: "249",
        code: "BB002",
        description: "Lavender glass beads and a pretty star charm.",
        image: "/images/sample-lavender.jpg",
      },
      {
        name: "Blue Lagoon",
        price: "199",
        code: "BB003",
        description: "Translucent icy-blue beads with a delicate shimmer.",
        image: "/images/sample-blue.jpg",
      },
    ].map((p, i) => ({
      ...defaultProduct(),
      ...p,
      category: "Bracelets",
      featured: i === 0,
    })),
  };
}
export function isImageRef(v: unknown): v is string {
  return (
    typeof v === "string" &&
    (v === "" ||
      /^\/images\/sample(?:-pink|-lavender|-blue)?\.jpg$/.test(v) ||
      /^\/api\/media\/[a-f0-9]{32}$/.test(v))
  );
}
export function isDataImage(v: unknown): v is string {
  return (
    typeof v === "string" &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)
  );
}
export function safeImage(v: unknown): string {
  return isImageRef(v) || isDataImage(v) ? v : "";
}
