import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handle } from "../lib/server/api";
import { validateCatalogue } from "../lib/server/validation";
import {
  newCatalogue,
  defaultBrand,
  defaultProduct,
  type Catalogue,
  COLOUR_PALETTES, applyPalette, resolveCustomDesign, contrastRatio, readableColour, applyTemplate, PRODUCT_LAYOUTS, PALETTE_TEMPLATES, TEMPLATES, productLayoutFor,
} from "../lib/model";
const origin = "http://localhost:3000";
let dir: string,
  first = "",
  second = "",
  doc: Catalogue,
  mediaURL = "";
let prevUri = process.env.MONGODB_URI,
  prevVercel = process.env.VERCEL;
before(async () => {
  dir = await mkdtemp(join(tmpdir(), "catalog-studio-test-"));
  process.env.CATALOG_DATA_DIR = dir;
  delete process.env.MONGODB_URI;
  delete process.env.VERCEL;
});
after(async () => {
  await rm(dir, { recursive: true, force: true });
  delete process.env.CATALOG_DATA_DIR;
  if (prevUri) process.env.MONGODB_URI = prevUri;
  if (prevVercel) process.env.VERCEL = prevVercel;
});
async function req(
  path: string,
  method = "GET",
  cookie = "",
  data?: unknown,
  requestOrigin = origin,
) {
  const headers: Record<string, string> = { origin: requestOrigin };
  if (cookie) headers.cookie = cookie;
  if (data !== undefined) headers["content-type"] = "application/json";
  return handle(
    new Request(origin + "/api/" + path, {
      method,
      headers,
      ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    }),
    path.split("/"),
  );
}
const cookie = (r: Response) => r.headers.get("set-cookie")!.split(";")[0];
test("custom template palettes, validation, contrast and legacy compatibility", () => {
  const old = newCatalogue("Existing catalogue", defaultBrand);
  const saved = validateCatalogue(old, old.id);
  assert.equal(saved.template, old.template);
  assert.equal(saved.customDesign, undefined);
  const custom = applyTemplate(old, "custom");
  assert.equal(custom.paper, old.paper);
  assert.deepEqual(resolveCustomDesign(custom), validateCatalogue(custom, custom.id).customDesign);
  assert.equal(COLOUR_PALETTES.length, 14);
  for (const palette of COLOUR_PALETTES) {
    const d = applyPalette(old, palette);
    const sanitized = validateCatalogue(d, d.id);
    assert.equal(sanitized.template, `palette-${palette.id}`);
    assert.equal(newCatalogue("New", defaultBrand, sanitized.template).template, sanitized.template);
    assert.deepEqual(applyTemplate(old,sanitized.template).customDesign,palette.design);
    const customised = applyTemplate(d,"custom");
    assert.equal(customised.brand.accent,palette.accent);
    assert.equal(resolveCustomDesign(customised).headerBg,palette.design.headerBg);
    assert.deepEqual(sanitized.customDesign, palette.design);
    assert.equal(sanitized.brand.accent, palette.accent);
    const colors = resolveCustomDesign(d);
    const bg = colors.cardStyle === "filled" ? colors.cardBg : d.paper;
    assert.ok(contrastRatio(readableColour(d.brand.accent, bg), bg) >= 4.5);
    assert.equal(d.title, old.title);
  }
  for (const background of ["#777777", "#757575", "#111111", "#ffffff", "#FF75A8"]) {
    assert.ok(contrastRatio(readableColour(background, background), background) >= 4.5);
  }
  assert.throws(() => validateCatalogue({ ...custom, customDesign: { ...custom.customDesign, headerBg: "bad" } }, custom.id), /colour/);
  assert.throws(() => validateCatalogue({ ...custom, customDesign: { ...custom.customDesign, cardStyle: "bad" } }, custom.id), /card style/);
  assert.equal(applyTemplate(custom, "minimal").customDesign, undefined);
});
test("eight independent product layouts and fourteen template IDs persist", () => {
  assert.equal(TEMPLATES.length,21);
  assert.equal(PALETTE_TEMPLATES.length,14);
  const old = newCatalogue("Existing catalogue",defaultBrand);
  delete old.productLayout;
  assert.equal(productLayoutFor(old.productLayout).id,"grid");
  assert.equal(validateCatalogue(old,old.id).productLayout,"grid");
  for (const item of PRODUCT_LAYOUTS) {
    const d = {...old,productLayout:item.id};
    for (const template of TEMPLATES) {
      const themed = applyTemplate(d,template.id);
      assert.equal(themed.productLayout,item.id);
      assert.equal(validateCatalogue(themed,themed.id).productLayout,item.id);
    }
  }
  assert.equal(PRODUCT_LAYOUTS.length,8);
  assert.throws(()=>validateCatalogue({...old,productLayout:"bad"},old.id), /arrangement/);
  const custom = applyTemplate(old,"custom");
  custom.customDesign = {...resolveCustomDesign(custom), priceText:"#123456", nameText:"#654321", badgeBg:"#ABCDEF", badgeText:"#000000", footerText:"#333333", detailText:"#444444"};
  assert.deepEqual(validateCatalogue(custom,custom.id).customDesign,custom.customDesign);
  assert.throws(()=>validateCatalogue({...custom,customDesign:{...custom.customDesign,priceText:"red"}},custom.id),/colour/);
});
test("guest health and account endpoints are accessible", async () => {
  let r = await req("health");
  assert.equal(r.status, 200);
  assert.deepEqual(await (await req("auth/me")).json(), { user: null });
  assert.equal((await req("catalogues")).status, 401);
});
test("register, password protection and multiple accounts", async () => {
  let r = await req("auth/register", "POST", "", {
    name: "Seller One",
    email: "one@example.com",
    password: "password-one",
  });
  assert.equal(r.status, 201);
  first = cookie(r);
  assert.ok(r.headers.get("set-cookie")!.includes("HttpOnly"));
  let result = await r.json();
  assert.equal(result.user.email, "one@example.com");
  assert.equal(result.user.passwordHash, undefined);
  assert.equal(
    (
      await req("auth/register", "POST", "", {
        name: "Seller One",
        email: "one@example.com",
        password: "password-one",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await req("auth/login", "POST", "", {
        email: "one@example.com",
        password: "wrong-password",
      })
    ).status,
    401,
  );
  r = await req("auth/register", "POST", "", {
    name: "Seller Two",
    email: "two@example.com",
    password: "password-two",
  });
  assert.equal(r.status, 201);
  second = cookie(r);
  assert.equal(
    (await (await req("auth/me", "GET", first)).json()).user.name,
    "Seller One",
  );
  assert.equal(
    (
      await req("auth/login", "POST", "", {
        email: "one@example.com",
        password: "password-one",
      })
    ).status,
    200,
  );
});
test("CSRF rejection and secure image upload", async () => {
  assert.equal(
    (
      await req(
        "media",
        "POST",
        first,
        { data: "invalid" },
        "https://malicious.example",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await req("media", "POST", first, {
        data: "data:image/jpeg;base64,AAABBBCCCDDDEEEFFFGG",
      })
    ).status,
    400,
  );
  let b = await readFile("public/images/sample-pink.jpg");
  let r = await req("media", "POST", first, {
    data: "data:image/jpeg;base64," + b.toString("base64"),
  });
  assert.equal(r.status, 201);
  mediaURL = (await r.json()).url;
  assert.equal((await req(mediaURL.slice(5), "GET")).status, 404);
  assert.equal((await req(mediaURL.slice(5), "GET", second)).status, 404);
  assert.equal((await req(mediaURL.slice(5), "GET", first)).status, 200);
});
test("save private catalogue, reject cross-account access and write conflicts", async () => {
  doc = newCatalogue("Test collection", {
    ...defaultBrand,
    name: "Test Brand",
  });
  doc = {...applyPalette(doc, COLOUR_PALETTES[0]), productLayout:"featured"};
  doc.products = [
    { ...defaultProduct(), name: "Bracelet", price: "199", image: mediaURL },
  ];
  let r = await req("catalogues/" + doc.id, "PUT", first, doc);
  assert.equal(r.status, 200);
  const prev = doc;
  doc = (await r.json()).catalogue;
  assert.equal(doc.revision, 1);
  assert.deepEqual(doc.customDesign, COLOUR_PALETTES[0].design);
  assert.equal(doc.template,"palette-beadaboo");
  assert.equal(doc.productLayout,"featured");
  assert.equal((await req("catalogues/" + doc.id, "GET", second)).status, 404);
  assert.equal(
    (await req("catalogues/" + doc.id, "PUT", second, doc)).status,
    403,
  );
  assert.equal(
    (await req("catalogues/" + doc.id, "PUT", first, prev)).status,
    409,
  );
  assert.equal((await req("public/" + doc.id)).status, 404);
  const list = await (await req("catalogues", "GET", first)).json();
  assert.equal(list.catalogues.length, 1);
  assert.equal(list.catalogues[0].count, 1);
});
test("publish, guest access, public image, stable URL, snapshot updates", async () => {
  let r = await req("catalogues/" + doc.id + "/publish", "POST", first);
  assert.equal(r.status, 200);
  doc = (await r.json()).catalogue;
  assert.ok(doc.publishedAt);
  assert.equal((await req("public/" + doc.id)).status, 200);
  assert.equal((await req(mediaURL.slice(5), "GET")).status, 200);
  const previousTitle = doc.title;
  const previousDesign = doc.customDesign;
  assert.deepEqual((await (await req("public/" + doc.id)).json()).catalogue.customDesign, previousDesign);
  doc = {...applyPalette(doc, COLOUR_PALETTES[1]), productLayout:"alternating"};
  doc.title = "Revised collection";
  r = await req("catalogues/" + doc.id, "PUT", first, doc);
  assert.equal(r.status, 200);
  doc = (await r.json()).catalogue;
  assert.equal(
    (await (await req("public/" + doc.id)).json()).catalogue.title,
    previousTitle,
  );
  assert.deepEqual((await (await req("public/" + doc.id)).json()).catalogue.customDesign, previousDesign);
  assert.equal((await (await req("public/" + doc.id)).json()).catalogue.productLayout,"featured");
  r = await req("catalogues/" + doc.id + "/publish", "POST", first);
  assert.equal(r.status, 200);
  doc = (await r.json()).catalogue;
  assert.equal(
    (await (await req("public/" + doc.id)).json()).catalogue.title,
    "Revised collection",
  );
  const pub=(await (await req("public/" + doc.id)).json()).catalogue;
  assert.deepEqual(pub.customDesign, COLOUR_PALETTES[1].design);
  assert.equal(pub.template,"palette-black-forest");
  assert.equal(pub.productLayout,"alternating");
});
test("unpublish revokes anonymous access, delete and logout", async () => {
  let r = await req("catalogues/" + doc.id + "/unpublish", "POST", first);
  assert.equal(r.status, 200);
  assert.equal((await req("public/" + doc.id)).status, 404);
  assert.equal((await req(mediaURL.slice(5), "GET")).status, 404);
  assert.equal(
    (await req("catalogues/" + doc.id, "DELETE", second)).status,
    404,
  );
  assert.equal(
    (await req("catalogues/" + doc.id, "DELETE", first)).status,
    200,
  );
  assert.equal((await req("auth/logout", "POST", first)).status, 200);
  assert.deepEqual(await (await req("auth/me", "GET", first)).json(), {
    user: null,
  });
});
