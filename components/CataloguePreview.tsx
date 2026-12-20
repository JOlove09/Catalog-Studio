"use client";
import { type Catalogue, type Product, money, categories, resolveCustomDesign, readableColour, hasCustomDesign, productLayoutFor } from "@/lib/model";
import ProductPhotoViewer from "./ProductPhotoViewer";
import { MessageCircle, PackageOpen, Star } from "lucide-react";
import type { CSSProperties } from "react";

function ProductCard({
  p,
  d,
  publicView,
}: {
  p: Product;
  d: Catalogue;
  publicView: boolean;
}) {
  const phone = d.brand.phone.replace(/\D/g, "");
  return (
    <article className="catalog-product">
      <div className="catalog-image-wrap">
        <ProductPhotoViewer product={p} catalogue={d} />
        {p.featured && (
          <span className="featured-label">
            <Star size={12} fill="currentColor" /> Featured
          </span>
        )}
        {d.showAvailability && p.availability === "Sold out" && (
          <span className="sold-label">Sold out</span>
        )}
      </div>
      <div className="catalog-product-info">
      <div className="p-meta">
        <strong>{p.name}</strong>
        {d.showPrice && p.price !== "" && (
          <span className="price">{money(p, d)}</span>
        )}
      </div>
      {d.showCodes && p.code && <div className="product-code">{p.code}</div>}
      {d.showDescription && p.description && <p>{p.description}</p>}
      {d.showCategory && p.category && (
        <p className="catalog-category">{p.category}</p>
      )}
      {d.showAvailability && p.availability === "Made to order" && (
        <p className="availability">Made to order</p>
      )}
      {publicView && phone && p.availability !== "Sold out" && (
        <a
          href={
            "https://wa.me/" +
            phone +
            "?text=" +
            encodeURIComponent(
              "Hi! I'm interested in " +
                p.name +
                (p.code ? " (" + p.code + ")" : "") +
                " from " +
                d.title +
                ".",
            )
          }
          target="_blank"
          rel="noopener noreferrer"
          className="whatsapp"
        >
          <MessageCircle size={13} /> Enquire on WhatsApp
        </a>
      )}
      </div>
    </article>
  );
}
export default function CataloguePreview({
  doc,
  category = "All",
  search = "",
  publicView = false,
}: {
  doc: Catalogue;
  category?: string;
  search?: string;
  publicView?: boolean;
}) {
  const d = doc,
    items = d.products.filter(
      (p) =>
        (category === "All" || p.category === category) &&
        (!search ||
          [p.name, p.code, p.category, p.description]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase())),
    ),
    phone = d.brand.phone.replace(/\D/g, "");
  const custom = hasCustomDesign(d) ? resolveCustomDesign(d) : null;
  const arrangement = productLayoutFor(d.productLayout).id;
  const cardBg = custom?.cardStyle === "filled" ? custom.cardBg : d.paper;
  const headerBg = custom?.headerStyle === "filled" ? custom.headerBg : d.paper;
  const styling = {
    "--accent": d.brand.accent,
    "--paper": d.paper,
    "--productbg": d.productBg,
    "--columns": d.columns,
    ...(custom ? {
      "--custom-header-bg": custom.headerBg,
      "--custom-header-text": readableColour(custom.headerText, headerBg),
      "--custom-body-text": readableColour(custom.footerText, d.paper),
      "--custom-name-text": readableColour(custom.nameText, cardBg),
      "--custom-detail-text": readableColour(custom.detailText, cardBg),
      "--custom-photo-text": readableColour(custom.text, d.productBg),
      "--custom-card-text": readableColour(custom.text, cardBg),
      "--custom-price-text": readableColour(custom.priceText, cardBg),
      "--custom-accent-text": readableColour(d.brand.accent, d.paper),
      "--custom-secondary": custom.secondary,
      "--custom-badge-bg": custom.badgeBg,
      "--custom-badge-text": readableColour(custom.badgeText, custom.badgeBg),
      "--custom-card-bg": custom.cardBg,
      "--custom-align": custom.alignment,
      "--custom-image-fit": custom.imageFit,
    } : {}),
  } as CSSProperties;
  return (
    <div className={"paper template-" + (custom ? "custom" : d.template) + (custom ? " custom-header-" + custom.headerStyle + " custom-card-" + custom.cardStyle : "")} style={styling}>
      <header className="paper-header">
        {d.brand.logo && (
          <img
            className="catalog-logo"
            src={d.brand.logo}
            alt={d.brand.name + " logo"}
          />
        )}
        <div className="brand">{d.brand.name}</div>
        <h1>{d.title}</h1>
        {d.subtitle && <p>{d.subtitle}</p>}
      </header>
      <div className={"product-grid arrangement-" + arrangement}>
        {items.length ? (
          items.map((p) => (
            <ProductCard key={p.id} p={p} d={d} publicView={publicView} />
          ))
        ) : (
          <div className="empty" style={{ gridColumn: "1/-1", minHeight: 250 }}>
            <PackageOpen size={36} />
            <p>
              {publicView
                ? "No products match your selection."
                : "Add products to see your catalogue come to life."}
            </p>
          </div>
        )}
      </div>
      <footer className="catalog-footer">
        {d.brand.footer && <div>{d.brand.footer}</div>}
        <div className="catalog-contacts">
          {d.brand.instagram && (
            <a
              href={
                "https://www.instagram.com/" +
                encodeURIComponent(d.brand.instagram.replace(/^@/, "")) +
                "/"
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              @{d.brand.instagram.replace(/^@/, "")}
            </a>
          )}
          {d.brand.email && (
            <a href={"mailto:" + d.brand.email}>{d.brand.email}</a>
          )}
          {phone && (
            <a
              href={"https://wa.me/" + phone}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp: {d.brand.phone}
            </a>
          )}
        </div>
      </footer>
    </div>
  );
}
