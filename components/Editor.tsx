"use client";
import { useState, useEffect, type FormEvent, type DragEvent } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  GripVertical,
  Image as ImageIcon,
  Package,
  PenLine,
  Plus,
  Save,
  Share2,
  Trash2,
  LockKeyhole,
  Loader2,
} from "lucide-react";
import {
  type Catalogue,
  type Product,
  type Brand,
  type TemplateId,
  type Stock,
  TEMPLATES,
  BASE_TEMPLATES, PALETTE_TEMPLATES, PRODUCT_LAYOUTS,
  type ProductLayout, productLayoutFor, isPaletteTemplate, readableColour,
  type CustomDesign,
  resolveCustomDesign,
  contrastRatio,
  categories,
  defaultProduct,
  money,
  applyTemplate,
  newid,
} from "@/lib/model";
import CataloguePreview from "./CataloguePreview";
import { Button, Field, ImageUpload, Modal, Photo } from "./UI";
export function TemplateCard({
  template,
  active,
  onClick,
}: {
  template: (typeof TEMPLATES)[number];
  active?: boolean;
  onClick: () => void;
}) {
  const theme = template.design;
  return (
    <button
      type="button"
      aria-pressed={active}
      className={"template-card " + (active ? "active" : "")}
      onClick={onClick}
    >
      <div
        className="template-visual"
        style={{ background: template.productBg }}
      >
        <div
          className={"template-sample sample-" + template.id}
          style={{
            background: template.paper,
            color: template.accent,
            fontFamily: template.font === "serif" ? "Georgia,serif" : "inherit",
          }}
        >
          <h5
            style={{
              background:
                theme?.headerStyle === "filled" ? theme.headerBg : template.id === "bold" ? template.accent : template.id === "custom" ? "#EADFFF" : "transparent",
              color: theme ? readableColour(theme.headerText, theme.headerStyle === "filled" ? theme.headerBg : template.paper) : template.id === "bold" ? "white" : template.accent,
              borderBottom: theme ? "2px solid " + theme.secondary : undefined,
            }}
          >
            Collection
          </h5>
          <div className="mini-grid">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="mini-img"
                style={{
                  background: template.productBg,
                  color: template.accent,
                  outline: theme ? "2px solid " + (theme.cardStyle === "filled" ? theme.cardBg : theme.secondary) : undefined,
                }}
              >
                <ImageIcon size={16} />
              </div>
            ))}
          </div>
          <div className="mini-line" />
        </div>
      </div>
      <div className="template-info">
        <strong>{template.name}</strong>
        <p>{template.desc}</p>
        {theme && <div className="template-palette-strip" aria-label="Template colours">
          {[theme.headerBg, template.paper, template.productBg, template.accent, theme.secondary, theme.cardBg, theme.text].map((colour,i) => <span key={i} style={{backgroundColor:colour}} />)}
        </div>}
      </div>
    </button>
  );
}
function ColourControl({ label, value, onChange }: {
  label: string; value: string; onChange: (v: string) => void;
}) {
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  return <div className="custom-colour-control">
    <span>{label}</span>
    <div>
      <input type="color" aria-label={label + " picker"} value={value}
        onChange={e => { setHex(e.target.value); onChange(e.target.value); }} />
      <input type="text" aria-label={label + " hex code"} maxLength={7} value={hex}
        onChange={e => { const v = e.target.value; setHex(v); if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v); }}
        onBlur={() => { if (!/^#[0-9a-f]{6}$/i.test(hex)) setHex(value); }} />
    </div>
  </div>;
}
export function TemplateSelector({ selected, onSelect, small = false }: {
  selected: TemplateId; onSelect: (id: TemplateId) => void; small?: boolean;
}) {
  const [expanded, setExpanded] = useState(PALETTE_TEMPLATES.slice(4).some(t => t.id === selected));
  const shown = expanded ? PALETTE_TEMPLATES : PALETTE_TEMPLATES.filter((t,i) => i < 4 || t.id === selected);
  const cls = "template-grid" + (small ? " templates-small" : "");
  return <>
    <div className={cls}>
      {BASE_TEMPLATES.map(t => <TemplateCard key={t.id} template={t} active={selected === t.id} onClick={() => onSelect(t.id)}/>)}
    </div>
    <h3 className="colour-template-title">Colour templates</h3>
    <div className={cls}>
      {shown.map(t => <TemplateCard key={t.id} template={t} active={selected === t.id} onClick={() => onSelect(t.id)}/>)}
    </div>
    <button type="button" className="palette-more" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>
      {expanded ? "Show fewer colour templates" : "See all " + PALETTE_TEMPLATES.length + " colour templates"}
      {expanded ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
    </button>
  </>;
}

function CustomDesignControls({ doc, onChange }: { doc: Catalogue; onChange: (d: Catalogue)=>void }) {
  const design = resolveCustomDesign(doc);
  const custom = (change: Partial<CustomDesign>) => onChange({
    ...doc, template: "custom", customDesign: { ...design, ...change },
  });
  const roles: { label: string; key: keyof Pick<Required<CustomDesign>, "headerBg"|"headerText"|"text"|"secondary"|"cardBg"|"nameText"|"priceText"|"detailText"|"footerText"|"badgeBg"|"badgeText"> }[] = [
    {label:"Header background",key:"headerBg"}, {label:"Header text",key:"headerText"},
    {label:"Secondary accent",key:"secondary"}, {label:"Product card background",key:"cardBg"},
    {label:"Product name",key:"nameText"}, {label:"Price text",key:"priceText"},
    {label:"Description text",key:"text"}, {label:"Code & category text",key:"detailText"},
    {label:"Footer text",key:"footerText"}, {label:"Badge background",key:"badgeBg"},
    {label:"Badge text",key:"badgeText"},
  ];
  const cardBg = design.cardStyle === "filled" ? design.cardBg : doc.paper;
  const contrastWarning = [
    [design.headerText, design.headerStyle === "filled" ? design.headerBg : doc.paper],
    ...[design.nameText, design.text, design.priceText, design.detailText].map(c=>[c,cardBg]),
    [design.footerText,doc.paper],[design.badgeText,design.badgeBg],
  ].some(([fg,bg])=>contrastRatio(fg,bg)<4.5);
  return <>
    <div className="design-section-head"><h3>Custom colours</h3><p className="small muted">Use the picker or enter any six-digit HEX colour.</p></div>
    <div className="custom-colour-grid">
      <ColourControl label="Brand accent" value={doc.brand.accent} onChange={v=>onChange({...doc, brand:{...doc.brand, accent:v}})}/>
      <ColourControl label="Page background" value={doc.paper} onChange={v=>onChange({...doc,paper:v})}/>
      <ColourControl label="Photo background" value={doc.productBg} onChange={v=>onChange({...doc,productBg:v})}/>
      {roles.map(({label,key})=><ColourControl key={key} label={label} value={design[key]} onChange={v=>custom({[key]:v, ...(key==="cardBg"?{cardStyle:"filled" as const}:key==="headerBg"?{headerStyle:"filled" as const}:{})})}/>)}
    </div>
    {contrastWarning && <p className="design-contrast-note">Low-contrast text is automatically made readable while keeping the selected colours for decoration.</p>}
  </>;
}

function LayoutPicker({ value, onChange }: { value: ProductLayout; onChange: (v: ProductLayout)=>void }) {
  return <div className="arrangement-picker">
    {PRODUCT_LAYOUTS.map(layout => <button type="button" key={layout.id}
      className={"arrangement-option " + (value===layout.id ? "selected" : "")}
      aria-pressed={value===layout.id} onClick={()=>onChange(layout.id)}>
      <div aria-hidden="true" className={"arrangement-mini mini-layout-"+layout.id}>
        {[0,1,2,3].map(i=><div className="arrangement-mini-item" key={i}><span/><i/></div>)}
      </div>
      <strong>{layout.name}</strong>
      <small>{layout.desc}</small>
    </button>)}
  </div>;
}
function CustomFormatControls({doc,onChange}:{doc:Catalogue;onChange:(d:Catalogue)=>void}) {
  const design=resolveCustomDesign(doc);
  const custom=(v:Partial<CustomDesign>)=>onChange({...doc, customDesign:{...design,...v}});
  return <>
    <Field label="Header style"><select value={design.headerStyle} onChange={e=>custom({headerStyle:e.target.value as CustomDesign["headerStyle"]})}>
      <option value="filled">Filled banner</option><option value="outline">Outlined header</option><option value="minimal">Minimal divider</option></select></Field>
    <Field label="Header alignment"><select value={design.alignment} onChange={e=>custom({alignment:e.target.value as CustomDesign["alignment"]})}>
      <option value="center">Centred</option><option value="left">Left aligned</option></select></Field>
    <Field label="Product card style"><select value={design.cardStyle} onChange={e=>custom({cardStyle:e.target.value as CustomDesign["cardStyle"]})}>
      <option value="plain">Plain</option><option value="filled">Colour-filled cards</option><option value="outlined">Outlined cards</option></select></Field>
    <Field label="Product photo fit"><select value={design.imageFit} onChange={e=>custom({imageFit:e.target.value as CustomDesign["imageFit"]})}>
      <option value="cover">Fill image area (crop)</option><option value="contain">Show whole photo (no crop)</option></select></Field>
  </>;
}
export function BrandFields({
  brand,
  onChange,
  onError,
  includeAccent = true,
}: {
  brand: Brand;
  onChange: (brand: Brand) => void;
  onError: (s: string) => void;
  includeAccent?: boolean;
}) {
  const update = <K extends keyof Brand>(k: K, v: Brand[K]) =>
    onChange({ ...brand, [k]: v });
  return (
    <>
      <Field label="Business / brand name">
        <input
          required
          maxLength={120}
          value={brand.name}
          onChange={(e) => update("name", e.target.value)}
        />
      </Field>
      <Field label="Brand logo">
        <ImageUpload
          value={brand.logo}
          onChange={(v) => update("logo", v)}
          onError={onError}
          label="Upload a logo"
        />
      </Field>
      <div className="inline-fields">
        <Field label="Currency">
          <select
            value={brand.currency}
            onChange={(e) => update("currency", e.target.value)}
          >
            {[
              "₹",
              "$",
              "€",
              "£",
              "AED ",
              "SGD ",
              "AUD ",
              "CAD ",
              ...(["₹", "$", "€", "£", "AED ", "SGD ", "AUD ", "CAD "].includes(
                brand.currency,
              )
                ? []
                : [brand.currency]),
            ].map((x) => (
              <option value={x} key={x}>
                {x}
              </option>
            ))}
          </select>
        </Field>
        {includeAccent && (
          <Field label="Accent colour">
            <input
              type="color"
              value={brand.accent}
              onChange={(e) => update("accent", e.target.value)}
            />
          </Field>
        )}
      </div>
      <Field
        label="WhatsApp number"
        help="Include country code, e.g. +91. Buyers can enquire directly."
      >
        <input
          type="tel"
          maxLength={30}
          value={brand.phone}
          onChange={(e) => update("phone", e.target.value)}
          placeholder="+91 98765 43210"
        />
      </Field>
      <Field label="Instagram username">
        <input
          maxLength={80}
          value={brand.instagram}
          onChange={(e) => update("instagram", e.target.value)}
          placeholder="@yourbrand"
        />
      </Field>
      <Field label="Contact email">
        <input
          type="email"
          maxLength={150}
          value={brand.email}
          onChange={(e) => update("email", e.target.value)}
          placeholder="hello@example.com"
        />
      </Field>
      <Field label="Catalogue footer">
        <textarea
          maxLength={220}
          rows={3}
          value={brand.footer}
          onChange={(e) => update("footer", e.target.value)}
          placeholder="Made to order · DM for custom requests"
        />
      </Field>
    </>
  );
}
function ProductForm({
  product,
  onSave,
  onClose,
  onRemove,
  catalogue,
}: {
  product: Product;
  onSave: (p: Product) => void;
  onClose: () => void;
  onRemove?: () => void;
  catalogue: Catalogue;
}) {
  const [p, setP] = useState(product),
    [error, setError] = useState("");
  const put = <K extends keyof Product>(key: K, val: Product[K]) =>
    setP((x) => ({ ...x, [key]: val }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!p.name.trim()) {
      setError("Enter a product name.");
      return;
    }
    if (
      p.price !== "" &&
      (!/^\d+(?:\.\d{1,2})?$/.test(p.price) || Number(p.price) > 1e10)
    ) {
      setError(
        "Enter a valid non-negative price, with up to two decimal places.",
      );
      return;
    }
    onSave({
      ...p,
      name: p.name.trim(),
      category: p.category.trim(),
      code: p.code.trim(),
      description: p.description.trim(),
    });
  };
  return (
    <Modal title={onRemove ? "Edit product" : "Add product"} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Product photo">
          <ImageUpload
            value={p.image}
            onChange={(v) => put("image", v)}
            onError={setError}
          />
        </Field>
        <Field label="Product name">
          <input
            required
            maxLength={120}
            value={p.name}
            onChange={(e) => put("name", e.target.value)}
            placeholder="e.g. Lavender Dreams"
          />
        </Field>
        <div className="inline-fields">
          <Field label={"Price (" + catalogue.brand.currency + ")"}>
            <input
              type="number"
              min="0"
              max="10000000000"
              step=".01"
              value={p.price}
              onChange={(e) => put("price", e.target.value)}
              placeholder="199"
            />
          </Field>
          <Field label="Product code">
            <input
              maxLength={40}
              value={p.code}
              onChange={(e) => put("code", e.target.value)}
              placeholder="BB001"
            />
          </Field>
        </div>
        <Field label="Category">
          <input
            list="categories"
            maxLength={70}
            value={p.category}
            onChange={(e) => put("category", e.target.value)}
            placeholder="Bracelets"
          />
          <datalist id="categories">
            {categories(catalogue).map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Description">
          <textarea
            rows={3}
            maxLength={800}
            value={p.description}
            onChange={(e) => put("description", e.target.value)}
            placeholder="Describe materials, size or customisation…"
          />
        </Field>
        <Field label="Availability">
          <select
            value={p.availability}
            onChange={(e) => put("availability", e.target.value as Stock)}
          >
            {["Available", "Made to order", "Sold out"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <label className="checkline">
          <input
            type="checkbox"
            checked={p.featured}
            onChange={(e) => put("featured", e.target.checked)}
          />
          Mark as featured
        </label>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <div className="modal-foot" style={{ justifyContent: "space-between" }}>
          {onRemove ? (
            <Button type="button" variant="danger" onClick={onRemove}>
              <Trash2 size={16} />
              Delete product
            </Button>
          ) : (
            <Button type="button" onClick={onClose}>
              Cancel
            </Button>
          )}
          <Button type="submit" variant="primary">
            <Save size={16} />
            Save product
          </Button>
        </div>
      </form>
    </Modal>
  );
}
type Props = {
  doc: Catalogue;
  onChange: (doc: Catalogue) => void;
  onBack: () => void;
  onSave: () => void;
  onPDF: () => void;
  onShare: () => void;
  onPreview: () => void;
  dirty: boolean;
  busy: boolean;
  signedIn: boolean;
  notify: (s: string) => void;
};
export default function Editor({
  doc,
  onChange,
  onBack,
  onSave,
  onPDF,
  onShare,
  onPreview,
  dirty,
  busy,
  signedIn,
  notify,
}: Props) {
  const [tab, setTab] = useState<"products" | "design" | "details">("products"),
    [designTab, setDesignTab] = useState<"templates"|"colours"|"arrangement">("templates"),
    [editing, setEditing] = useState<Product | null>(null),
    [category, setCategory] = useState("All"),
    [dragId, setDragId] = useState(""),
    [dragOver, setDragOver] = useState(""),
    [filter, setFilter] = useState(""),
    [confirmRemove, setConfirmRemove] = useState(false);
  const update = <K extends keyof Catalogue>(key: K, value: Catalogue[K]) =>
    onChange({ ...doc, [key]: value });
  const add = () => {
    if (doc.products.length >= 120) {
      notify("Maximum 120 products per catalogue.");
      return;
    }
    setEditing(defaultProduct());
  };
  const reorder = (id: string, to: number) => {
    const products = [...doc.products],
      from = products.findIndex((p) => p.id === id);
    if (from < 0 || to < 0 || to >= products.length || from === to) return;
    const [p] = products.splice(from, 1);
    products.splice(to, 0, p);
    update("products", products);
  };
  const saveProduct = (p: Product) => {
    const old = doc.products.findIndex((x) => x.id === p.id);
    update(
      "products",
      old < 0
        ? [...doc.products, p]
        : doc.products.map((x) => (x.id === p.id ? p : x)),
    );
    setEditing(null);
    notify("Product saved");
  };
  const selected = editing && doc.products.some((p) => p.id === editing.id);
  const items = doc.products.filter(
    (p) =>
      !filter ||
      [p.name, p.category, p.code]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
  const previewCategory =
    category === "All" || categories(doc).includes(category) ? category : "All";
  return (
    <main className="editor">
      <header className="editorbar">
        <div className="editorname">
          <Button
            variant="ghost back"
            onClick={onBack}
            disabled={busy}
            title="Back to workspace"
          >
            <ArrowLeft size={20} />
          </Button>
          <div className="editor-title-wrap">
            <h2>{doc.title || "Untitled catalogue"}</h2>
            <p className="tiny muted">
              {busy
                ? "Working…"
                : dirty
                  ? "Unsaved changes"
                  : signedIn && doc.revision
                    ? "Saved to your account"
                    : "Saved on this device"}{" "}
              {doc.publishedAt && (
                <span className="inline-status">· Published</span>
              )}
            </p>
          </div>
        </div>
        <div className="actions">
          <Button onClick={onSave} disabled={busy}>
            <Save size={17} />
            Save
          </Button>
          <Button onClick={onPreview} disabled={busy}>
            <Eye size={17} />
            Preview
          </Button>
          <Button onClick={onPDF} disabled={busy}>
            <Download size={17} />
            PDF
          </Button>
          <Button variant="primary" onClick={onShare} disabled={busy}>
            {busy ? (
              <Loader2 className="spin" size={17} />
            ) : (
              <Share2 size={17} />
            )}{" "}
            {doc.publishedAt ? "Share / update" : "Publish & share"}
          </Button>
        </div>
      </header>
      <div className="workarea">
        <section className="panel">
          <div className="tabs">
            {(["products", "design", "details"] as const).map((t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => setTab(t)}
              >
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          <fieldset disabled={busy} className="panelbody">
            {tab === "products" && (
              <>
                <div className="row">
                  <div>
                    <h3>Products</h3>
                    <p className="small muted">
                      {doc.products.length}{" "}
                      {doc.products.length === 1 ? "product" : "products"}
                    </p>
                  </div>
                  <Button variant="primary sm" onClick={add}>
                    <Plus size={16} />
                    Add
                  </Button>
                </div>
                {doc.products.length > 4 && (
                  <input
                    className="product-search"
                    placeholder="Find product…"
                    aria-label="Find product"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  />
                )}
                {items.length ? (
                  items.map((p) => {
                    let i = doc.products.findIndex((x) => x.id === p.id);
                    return (
                      <div
                        className={
                          "product-row " +
                          (dragId === p.id ? "dragging " : "") +
                          (dragOver === p.id ? "drag-target" : "")
                        }
                        key={p.id}
                        draggable={!filter}
                        onDragStart={(e) => {
                          setDragId(p.id);
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", p.id);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOver(p.id);
                        }}
                        onDragLeave={() =>
                          setDragOver((x) => (x === p.id ? "" : x))
                        }
                        onDragEnd={() => {
                          setDragId("");
                          setDragOver("");
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          reorder(dragId, i);
                          setDragId("");
                          setDragOver("");
                        }}
                      >
                        <div className="move">
                          <button
                            title="Move up"
                            aria-label={"Move " + p.name + " up"}
                            disabled={i === 0}
                            onClick={() => reorder(p.id, i - 1)}
                          >
                            <ChevronUp size={14} />
                          </button>
                          <GripVertical size={14} />
                          <button
                            title="Move down"
                            aria-label={"Move " + p.name + " down"}
                            disabled={i === doc.products.length - 1}
                            onClick={() => reorder(p.id, i + 1)}
                          >
                            <ChevronDown size={14} />
                          </button>
                        </div>
                        <Photo className="thumb" src={p.image} alt={p.name} />
                        <button
                          className="product-info product-info-button"
                          onClick={() => setEditing({ ...p })}
                        >
                          <strong>{p.name}</strong>
                          <span className="tiny muted">
                            {money(p, doc)}
                            {p.category ? " · " + p.category : ""}
                          </span>
                        </button>
                        <Button
                          variant="sm ghost icon-only"
                          title="Edit product"
                          aria-label={"Edit " + p.name}
                          onClick={() => setEditing({ ...p })}
                        >
                          <PenLine size={16} />
                        </Button>
                        <Button
                          variant="sm ghost icon-only"
                          title="Duplicate product"
                          aria-label={"Duplicate " + p.name}
                          onClick={() => {
                            if (doc.products.length >= 120) {
                              notify("Maximum 120 products.");
                              return;
                            }
                            update("products", [
                              ...doc.products,
                              { ...p, id: newid(), name: p.name + " (copy)" },
                            ]);
                          }}
                        >
                          <Copy size={15} />
                        </Button>
                      </div>
                    );
                  })
                ) : (
                  <div className="empty">
                    <Package size={38} />
                    <p>
                      {filter
                        ? "No matching products."
                        : "Add your first product with a photo, name and price."}
                    </p>
                    {!filter && (
                      <Button variant="primary sm" onClick={add}>
                        <Plus size={15} />
                        Add product
                      </Button>
                    )}
                  </div>
                )}
                <p className="field-note reorder-help">
                  Drag products or use the up/down buttons to reorder them.
                </p>
              </>
            )}
            {tab === "design" && (
              <>
                <div className="design-tabs" aria-label="Design sections">
                  {(["templates","colours","arrangement"] as const).map(section=><button key={section} type="button" aria-pressed={designTab===section} className={designTab===section?"active":""} onClick={()=>setDesignTab(section)}>{section==="templates"?"Templates":section==="colours"?"Colours":"Arrangement"}</button>)}
                </div>
                {designTab==="templates" && <>
                  <h3>Choose a template</h3>
                  <TemplateSelector selected={doc.template} onSelect={id=>{onChange(applyTemplate(doc,id)); if(id==="custom")setDesignTab("colours");}} small />
                </>}
                {designTab==="colours" && <>
                {doc.template === "custom" && <CustomDesignControls doc={doc} onChange={onChange}/>}
                {isPaletteTemplate(doc.template) && <>
                  <h3>Template colours</h3>
                  <p className="small muted">Use Custom Design to edit individual colours while keeping the selected palette as a starting point.</p>
                  <Button onClick={()=>onChange(applyTemplate(doc,"custom"))}>Customise template colours</Button>
                </>}
                {doc.template !== "custom" && !isPaletteTemplate(doc.template) && <>
                <h3>Colours</h3>
                <Field label="Accent colour">
                  <div className="color-row">
                    {[
                      "#7655d4",
                      "#a74b8f",
                      "#245ab7",
                      "#316b54",
                      "#806044",
                      "#252535",
                      "#d34a30",
                    ].map((c) => (
                      <button
                        key={c}
                        type="button"
                        title={c}
                        aria-label={"Use colour " + c}
                        style={{ background: c }}
                        className={doc.brand.accent === c ? "active" : ""}
                        onClick={() =>
                          update("brand", { ...doc.brand, accent: c })
                        }
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Custom accent colour"
                      value={doc.brand.accent}
                      onChange={(e) =>
                        update("brand", {
                          ...doc.brand,
                          accent: e.target.value,
                        })
                      }
                    />
                  </div>
                </Field>
                <Field label="Page background">
                  <input
                    type="color"
                    value={doc.paper}
                    onChange={(e) => update("paper", e.target.value)}
                  />
                </Field>
                <Field label="Product photo background">
                  <input
                    type="color"
                    value={doc.productBg}
                    onChange={(e) => update("productBg", e.target.value)}
                  />
                </Field>
                <button className="btn full" type="button" onClick={() => onChange(applyTemplate(doc, "custom"))}>Unlock custom design</button>
                </>}
                </>}
                {designTab==="arrangement" && <>
                <h3>Product arrangement</h3>
                <LayoutPicker value={productLayoutFor(doc.productLayout).id} onChange={v=>update("productLayout",v)}/>
                {productLayoutFor(doc.productLayout).columns && <Field label="Products per row">
                  <div className="column-picker">
                    {([1, 2, 3] as const).map((n) => (
                      <button
                        className={doc.columns === n ? "active" : ""}
                        key={n}
                        type="button"
                        onClick={() => update("columns", n)}
                      >
                        {n} {n === 1 ? "column" : "columns"}
                      </button>
                    ))}
                  </div>
                </Field>}
                {doc.template === "custom" && <CustomFormatControls doc={doc} onChange={onChange}/>}
                {(
                  [
                    "showPrice",
                    "showCodes",
                    "showCategory",
                    "showDescription",
                    "showAvailability",
                  ] as const
                ).map((k, i) => (
                  <label className="checkline" key={k}>
                    <input
                      type="checkbox"
                      checked={doc[k]}
                      onChange={(e) => update(k, e.target.checked)}
                    />
                    {
                      [
                        "Show prices",
                        "Show product codes",
                        "Show categories",
                        "Show descriptions",
                        "Show availability",
                      ][i]
                    }
                  </label>
                ))}
                </>}
              </>
            )}
            {tab === "details" && (
              <>
                <h3>Catalogue details</h3>
                <Field label="Catalogue title">
                  <input
                    required
                    maxLength={150}
                    value={doc.title}
                    onChange={(e) => update("title", e.target.value)}
                  />
                </Field>
                <Field label="Tagline or description">
                  <textarea
                    value={doc.subtitle}
                    rows={3}
                    maxLength={220}
                    onChange={(e) => update("subtitle", e.target.value)}
                  />
                </Field>
                <BrandFields
                  brand={doc.brand}
                  onChange={(b) => update("brand", b)}
                  onError={notify}
                  includeAccent={false}
                />
              </>
            )}
          </fieldset>
        </section>
        <section className="workspace">
          <div className="previewbar">
            <span className="live-label">
              <span className="live-dot" />
              Live preview
            </span>
            <select
              className="select category-select"
              value={previewCategory}
              aria-label="Preview category"
              onChange={(e) => setCategory(e.target.value)}
            >
              {["All", ...categories(doc)].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <CataloguePreview doc={doc} category={previewCategory} />
        </section>
      </div>
      {editing && (
        <ProductForm
          product={editing}
          catalogue={doc}
          onSave={saveProduct}
          onClose={() => {
            setEditing(null);
            setConfirmRemove(false);
          }}
          onRemove={selected ? () => setConfirmRemove(true) : undefined}
        />
      )}
      {confirmRemove && editing && (
        <Modal
          title="Delete this product?"
          onClose={() => setConfirmRemove(false)}
        >
          <p className="muted">
            Remove {editing.name} from this catalogue. Published customers will
            see the change after you publish again.
          </p>
          <div className="modal-foot">
            <Button onClick={() => setConfirmRemove(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                update(
                  "products",
                  doc.products.filter((p) => p.id !== editing.id),
                );
                setEditing(null);
                setConfirmRemove(false);
              }}
            >
              <Trash2 size={16} />
              Delete
            </Button>
          </div>
        </Modal>
      )}
    </main>
  );
}
