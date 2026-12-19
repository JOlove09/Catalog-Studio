"use client";
import {
  useEffect,
  useState,
  useCallback,
  useRef,
  type FormEvent,
} from "react";
import {
  LayoutGrid,
  FolderOpen,
  PanelsTopLeft,
  Settings,
  Plus,
  Search,
  FileText,
  Globe,
  Package,
  Copy,
  PenLine,
  Trash2,
  Eye,
  Download,
  QrCode,
  Share2,
  LogOut,
  LogIn,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Printer,
  Mail,
  LockKeyhole,
  ChevronRight,
  Sparkles,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import {
  type Brand,
  type Catalogue,
  type TemplateId,
  type User,
  type Summary,
  defaultBrand,
  newCatalogue,
  asSummary,
  BASE_TEMPLATES, PALETTE_TEMPLATES,
  templateFor,
  sampleCatalogue,
  newid,
  slug,
  money,
} from "@/lib/model";
import {
  api,
  localDrafts,
  putLocal,
  removeLocal,
  getLocalBrand,
  setLocalBrand,
  uploadImage,
  prepareCloud,
  copyText,
  downloadBlob,
  type LocalDraft,
} from "@/lib/client";
import { Button, Brandmark, Field, Modal, Photo, Loading } from "./UI";
import Editor, { TemplateCard, TemplateSelector, BrandFields } from "./Editor";
import CataloguePreview from "./CataloguePreview";

type Page = "dashboard" | "catalogues" | "templates" | "brand" | "editor";
type Card = Summary & { cloud: boolean; local?: LocalDraft; pending?: boolean };
type Dialog = "new" | "auth" | "share" | "preview" | "delete" | null;

function AuthForm({
  onDone,
  onClose,
  reason,
}: {
  onDone: (u: User) => Promise<void>;
  onClose: () => void;
  reason: string;
}) {
  const [mode, setMode] = useState<"register" | "login">("login"),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      let result = await api<{ user: User }>("auth/" + mode, "POST", {
        name,
        email,
        password,
      });
      await onDone(result.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={mode === "login" ? "Welcome back" : "Create an account"}
      onClose={onClose}
    >
      <p className="muted auth-reason">
        {reason ||
          "Save catalogues online, publish links and manage your business collections."}
      </p>
      <div className="auth-toggle">
        <button
          type="button"
          className={mode === "login" ? "active" : ""}
          onClick={() => {
            setMode("login");
            setError("");
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          className={mode === "register" ? "active" : ""}
          onClick={() => {
            setMode("register");
            setError("");
          }}
        >
          Create account
        </button>
      </div>
      <form onSubmit={submit}>
        {mode === "register" && (
          <Field label="Name">
            <input
              autoComplete="name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
          </Field>
        )}
        <Field label="Email">
          <input
            autoComplete="email"
            required
            type="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </Field>
        <Field
          label="Password"
          help={mode === "register" ? "Use at least 8 characters." : ""}
        >
          <input
            minLength={8}
            maxLength={128}
            required
            type="password"
            autoComplete={
              mode === "register" ? "new-password" : "current-password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
          />
        </Field>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        <Button variant="primary full" type="submit" disabled={busy}>
          {busy ? (
            <Loader2 className="spin" size={18} />
          ) : (
            <LockKeyhole size={17} />
          )}{" "}
          {mode === "register" ? "Create account" : "Sign in"}
        </Button>
      </form>
      <p className="field-note" style={{ marginTop: 13 }}>
        You can still create and download PDFs as a guest without an account.
      </p>
    </Modal>
  );
}
function CreateForm({
  initialTemplate,
  brand,
  onCreate,
  onClose,
}: {
  initialTemplate: TemplateId;
  brand: Brand;
  onCreate: (d: Catalogue) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(""),
    [name, setName] = useState(brand.name === "Your brand" ? "" : brand.name),
    [template, setTemplate] = useState<TemplateId>(initialTemplate);
  return (
    <Modal title="Create a catalogue" onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim())
            onCreate(
              newCatalogue(
                title.trim(),
                { ...brand, name: name.trim() || "Your brand" },
                template,
              ),
            );
        }}
      >
        <div className="inline-fields">
          <Field label="Catalogue name">
            <input
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Summer collection"
            />
          </Field>
          <Field label="Brand name">
            <input
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Beadaboo"
            />
          </Field>
        </div>
        <h3 className="choose-title">Choose a starting design</h3>
        <TemplateSelector selected={template} onSelect={setTemplate}/>
        <div className="modal-foot">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            <Plus size={17} />
            Create catalogue
          </Button>
        </div>
      </form>
    </Modal>
  );
}
function ShareDialog({
  doc,
  busy,
  onClose,
  onPublish,
  onUnpublish,
  notify,
}: {
  doc: Catalogue;
  busy: boolean;
  onClose: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  notify: (text: string) => void;
}) {
  const [qr, setQr] = useState(""),
    [qrError, setQrError] = useState(""),
    [confirm, setConfirm] = useState(false);
  const url =
    typeof window === "undefined" ? "" : location.origin + "/c/" + doc.id;
  useEffect(() => {
    if (doc.publishedAt) {
      let alive = true;
      import("qrcode")
        .then((q) =>
          q.toDataURL(url, {
            width: 640,
            margin: 3,
            errorCorrectionLevel: "M",
          }),
        )
        .then((x) => {
          if (alive) setQr(x);
        })
        .catch(() =>
          setQrError("Could not generate QR. Copy the catalogue link instead."),
        );
      return () => {
        alive = false;
      };
    }
  }, [doc.publishedAt, url]);
  return (
    <Modal
      title={
        doc.publishedAt ? "Share your catalogue" : "Publish your catalogue"
      }
      onClose={onClose}
    >
      {doc.publishedAt ? (
        <>
          <p className="muted">
            Your customers can browse and download the published catalogue
            without an account. The same link and QR code will continue to work
            when you publish updates.
          </p>
          <Field label="Public catalogue link">
            <div className="share-url">
              <input readOnly value={url} aria-label="Public catalogue link" />
              <Button
                className="sm"
                onClick={async () => {
                  try {
                    await copyText(url);
                    notify("Catalogue link copied");
                  } catch {
                    notify("Select the link and copy it.");
                  }
                }}
              >
                <Copy size={15} />
                Copy
              </Button>
            </div>
          </Field>
          <div className="qr-box">
            {qr ? (
              <img
                src={qr}
                alt="Scannable catalogue QR code"
                width={170}
                height={170}
              />
            ) : (
              <p>{qrError || "Generating QR code…"}</p>
            )}
            <p className="small muted">Scan to open this catalogue</p>
            <Button
              onClick={async () => {
                if (qr)
                  downloadBlob(
                    await (await fetch(qr)).blob(),
                    slug(doc.title) + "-qr.png",
                  );
              }}
              disabled={!qr}
            >
              <Download size={16} />
              Download QR code
            </Button>
          </div>
          <div className="actions share-actions">
            <a
              className="btn"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={16} />
              Open catalogue
            </a>
            <a
              className="btn"
              href={
                "https://wa.me/?text=" +
                encodeURIComponent(doc.title + " — " + url)
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              <Share2 size={16} />
              WhatsApp
            </a>
          </div>
          <div className="notice">
            Changes in your editor are private until you publish updates. If
            testing on localhost, use the Vercel URL instead for customers.
          </div>
        </>
      ) : (
        <>
          <p className="muted">
            Create a read-only version of this catalogue with a public link and
            downloadable QR code.
          </p>
          <div className="notice">
            <Globe size={17} />
            Anyone with the link can view the published catalogue, including the
            business contact details you choose to show.
          </div>
        </>
      )}
      {confirm && (
        <div className="notice">
          Unpublishing disables the public link until you publish again. Your
          private draft will remain saved.
        </div>
      )}
      <div className="modal-foot">
        {doc.publishedAt &&
          (confirm ? (
            <Button variant="danger" onClick={onUnpublish} disabled={busy}>
              Confirm unpublish
            </Button>
          ) : (
            <Button
              variant="danger"
              onClick={() => setConfirm(true)}
              disabled={busy}
            >
              Unpublish
            </Button>
          ))}
        <Button
          variant="primary"
          onClick={onPublish}
          disabled={busy || !doc.products.length}
        >
          {busy ? <Loader2 size={17} className="spin" /> : <Globe size={17} />}{" "}
          {doc.publishedAt ? "Publish updates" : "Publish catalogue"}
        </Button>
      </div>
      {!doc.products.length && (
        <p className="field-note">
          Add at least one product before publishing.
        </p>
      )}
    </Modal>
  );
}
function CatalogueCard({
  card,
  onOpen,
  onDuplicate,
  onDelete,
}: {
  card: Card;
  onOpen: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const t = templateFor(card.template);
  return (
    <article className="catalog-card">
      <button
        className="cover"
        style={{ background: t.productBg }}
        onClick={onOpen}
        aria-label={"Open " + card.title}
      >
        <div
          className="preview-cover"
          style={{ background: card.paper, borderColor: card.accent + "22" }}
        >
          <div className="cover-brand" style={{ color: card.accent }}>
            {card.brand}
          </div>
          <strong>{card.title}</strong>
          <Photo className="cover-photo" src={card.cover} alt={card.title} />
          <div className="mini-line" />
          <div className="mini-line short" />
        </div>
      </button>
      <div className="cardbody">
        <div className="row">
          <span className={"pill " + (card.publishedAt ? "green" : "")}>
            {card.publishedAt
              ? "Published"
              : card.cloud
                ? "Draft"
                : "Local draft"}
            {card.pending ? " · unsynced" : ""}
          </span>
          <span className="tiny muted">
            {card.count} {card.count === 1 ? "product" : "products"}
          </span>
        </div>
        <h3 title={card.title} style={{ marginTop: 12 }}>
          {card.title}
        </h3>
        <p className="small muted truncate">{card.brand}</p>
        <div className="row card-bottom">
          <span className="tiny muted">
            {new Date(card.updatedAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
            })}
          </span>
          <div className="actions">
            <Button
              variant="sm icon-only"
              title="Edit"
              aria-label={"Edit " + card.title}
              onClick={onOpen}
            >
              <PenLine size={15} />
            </Button>
            <Button
              variant="sm icon-only"
              title="Duplicate"
              aria-label={"Duplicate " + card.title}
              onClick={onDuplicate}
            >
              <Copy size={15} />
            </Button>
            <Button
              variant="sm icon-only danger"
              title="Delete"
              aria-label={"Delete " + card.title}
              onClick={onDelete}
            >
              <Trash2 size={15} />
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
function BrandPage({
  initial,
  signedIn,
  onSave,
  notify,
}: {
  initial: Brand;
  signedIn: boolean;
  onSave: (b: Brand) => Promise<void>;
  notify: (s: string) => void;
}) {
  const [brand, setBrand] = useState(initial),
    [saving, setSaving] = useState(false);
  return (
    <div>
      <div className="heading">
        <div>
          <h1>Brand settings</h1>
          <p className="muted">
            Set defaults for future catalogues. Each catalogue can still be
            customised separately.
          </p>
        </div>
      </div>
      <form
        className="brand-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave(brand);
          } catch (err) {
            notify(
              err instanceof Error
                ? err.message
                : "Could not save brand settings.",
            );
          } finally {
            setSaving(false);
          }
        }}
      >
        <BrandFields brand={brand} onChange={setBrand} onError={notify} />
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? "Saving…" : "Save brand defaults"}
        </Button>
        <p className="field-note" style={{ marginTop: 10 }}>
          {signedIn
            ? "Defaults sync to your account."
            : "Guest defaults are stored on this device."}
        </p>
      </form>
    </div>
  );
}
export default function Studio() {
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [page, setPage] = useState<Page>("dashboard"),
    [cards, setCards] = useState<Card[]>([]),
    [doc, setDoc] = useState<Catalogue | null>(null),
    [docOwner, setDocOwner] = useState<string | null>(null),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [dialog, setDialog] = useState<Dialog>(null),
    [newTemplate, setNewTemplate] = useState<TemplateId>("minimal"),
    [deleteCard, setDeleteCard] = useState<Card | null>(null),
    [notice, setNotice] = useState(""),
    [serverError, setServerError] = useState(""),
    [guestBrand, setGuestBrand] = useState(defaultBrand),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [authReason, setAuthReason] = useState(""),
    [afterAuth, setAfterAuth] = useState<Dialog>(null);
  const busyRef = useRef(false),
    toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null),
    localError = useRef(false);
  const notify = useCallback((message: string) => {
    setNotice(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setNotice(""), 4500);
  }, []);
  const close = useCallback(() => setDialog(null), []);
  const refresh = useCallback(
    async (u: User | null) => {
      let locals: LocalDraft[] = [];
      try {
        locals = await localDrafts();
      } catch {
        if (!localError.current) {
          localError.current = true;
          notify(
            "Device draft storage is unavailable. Sign in to save online.",
          );
        }
      }
      const map = new Map<string, Card>();
      if (u) {
        try {
          const data = await api<{ catalogues: Summary[] }>("catalogues");
          for (const c of data.catalogues) map.set(c.id, { ...c, cloud: true });
          setServerError("");
        } catch (e) {
          setServerError(
            e instanceof Error ? e.message : "Unable to load cloud catalogues.",
          );
        }
      }
      for (const l of locals) {
        if (l.owner !== null && l.owner !== u?.id) continue;
        let cloud = map.get(l.doc.id);
        if (!cloud || l.dirty) {
          map.set(l.doc.id, {
            ...asSummary(l.doc),
            cloud: !!cloud,
            publishedAt: cloud?.publishedAt ?? l.doc.publishedAt,
            local: l,
            pending: l.dirty && !!cloud,
          });
        }
      }
      setCards([...map.values()].sort((a, b) => b.updatedAt - a.updatedAt));
    },
    [notify],
  );
  useEffect(() => {
    let alive = true;
    (async () => {
      let u: User | null = null;
      try {
        u = (await api<{ user: User | null }>("auth/me")).user;
      } catch (e) {
        if (alive)
          setServerError(
            e instanceof Error ? e.message : "Cloud storage unavailable.",
          );
      }
      if (!alive) return;
      setUser(u);
      try {
        let b = await getLocalBrand();
        if (b) setGuestBrand(b);
      } catch {}
      await refresh(u);
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [refresh]);
  const keepLocal = useCallback(
    async (d: Catalogue, owner: string | null, pending: boolean) => {
      try {
        await putLocal(d, owner, pending);
        return true;
      } catch {
        if (!localError.current) {
          localError.current = true;
          notify(
            "Device storage is full or unavailable. Save to your account.",
          );
        }
        return false;
      }
    },
    [notify],
  );
  // Persist editable drafts to IndexedDB, including photo data, without relying on a small localStorage quota.
  useEffect(() => {
    if (!doc || !dirty) return;
    const timer = setTimeout(() => {
      void keepLocal(doc, docOwner, true);
    }, 250);
    return () => clearTimeout(timer);
  }, [doc, docOwner, dirty, keepLocal]);
  function navigate(p: Page) {
    setPage(p);
    setQuery("");
    setFilter("all");
  }
  async function start(
    d: Catalogue,
    owner: string | null = null,
    pending = true,
  ) {
    setDoc(d);
    setDocOwner(owner);
    setDirty(pending);
    setPage("editor");
    setDialog(null);
    await keepLocal(d, owner, pending);
  }
  function change(d: Catalogue) {
    setDoc({ ...d, updatedAt: Date.now() });
    setDirty(true);
  }
  async function readCard(c: Card) {
    if (c.local) return c.local.doc;
    return (await api<{ catalogue: Catalogue }>("catalogues/" + c.id))
      .catalogue;
  }
  async function open(c: Card) {
    try {
      await start(
        await readCard(c),
        c.local?.owner ?? (c.cloud ? user?.id || null : null),
        !!c.local?.dirty,
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Unable to open catalogue.");
    }
  }
  async function duplicate(c: Card) {
    try {
      let copy = await readCard(c);
      await start(
        {
          ...structuredClone(copy),
          id: newid(),
          title: (copy.title + " (copy)").slice(0, 150),
          revision: 0,
          updatedAt: Date.now(),
          publishedAt: null,
        },
        user?.id || null,
        true,
      );
      notify("Catalogue duplicated");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Unable to duplicate.");
    }
  }
  async function saveNow(): Promise<Catalogue | null> {
    if (!doc) return null;
    if (!doc.title.trim() || !doc.brand.name.trim()) {
      notify("Catalogue title and brand name are required.");
      return null;
    }
    if (!user) {
      const saved = { ...doc, title: doc.title.trim(), updatedAt: Date.now() };
      if (await keepLocal(saved, null, false)) {
        setDoc(saved);
        setDirty(false);
        return saved;
      }
      return null;
    }
    try {
      const prepared = await prepareCloud(doc),
        saved = (
          await api<{ catalogue: Catalogue }>(
            "catalogues/" + doc.id,
            "PUT",
            prepared,
          )
        ).catalogue;
      setDoc(saved);
      setDocOwner(user.id);
      setDirty(false);
      await keepLocal(saved, user.id, false);
      setServerError("");
      return saved;
    } catch (e) {
      notify(e instanceof Error ? e.message : "Unable to save catalogue.");
      return null;
    }
  }
  async function perform(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function save() {
    await perform(async () => {
      if (await saveNow())
        notify(user ? "Saved to your account" : "Saved on this device");
    });
  }
  function auth(reason = "", then: Dialog = null) {
    setAuthReason(reason);
    setAfterAuth(then);
    setDialog("auth");
  }
  async function onAuth(u: User) {
    setUser(u);
    setServerError("");
    await refresh(u);
    setDialog(afterAuth);
    setAfterAuth(null);
    notify("Signed in successfully");
  }
  async function signOut() {
    await perform(async () => {
      if (doc && dirty) await keepLocal(doc, docOwner, true);
      await api("auth/logout", "POST");
      setUser(null);
      setDoc(null);
      setDocOwner(null);
      setDirty(false);
      navigate("dashboard");
      await refresh(null);
      notify("Signed out");
    });
  }
  async function goBack() {
    if (doc && dirty) await keepLocal(doc, docOwner, true);
    setDoc(null);
    setDirty(false);
    navigate("dashboard");
    await refresh(user);
  }
  async function publish() {
    await perform(async () => {
      const saved = await saveNow();
      if (!saved) return;
      const result = (
        await api<{ catalogue: Catalogue }>(
          "catalogues/" + saved.id + "/publish",
          "POST",
        )
      ).catalogue;
      setDoc(result);
      setDirty(false);
      await keepLocal(result, user!.id, false);
      notify("Catalogue published successfully");
    });
  }
  async function unpublish() {
    if (!doc || !user) return;
    await perform(async () => {
      const result = (
        await api<{ catalogue: Catalogue }>(
          "catalogues/" + doc.id + "/unpublish",
          "POST",
        )
      ).catalogue;
      setDoc({ ...doc, revision: result.revision, publishedAt: null });
      await keepLocal(
        { ...doc, revision: result.revision, publishedAt: null },
        user.id,
        dirty,
      );
      notify("Catalogue unpublished");
    });
  }
  async function exportPdf() {
    if (!doc) return;
    await perform(async () => {
      notify("Preparing your PDF…");
      await (
        await import("@/lib/export-pdf")
      ).exportPDF(
        doc,
        doc.publishedAt ? location.origin + "/c/" + doc.id : undefined,
      );
      notify("PDF downloaded");
    });
  }
  async function remove() {
    if (!deleteCard) return;
    await perform(async () => {
      if (deleteCard.cloud) await api("catalogues/" + deleteCard.id, "DELETE");
      await removeLocal(deleteCard.id);
      setDialog(null);
      setDeleteCard(null);
      await refresh(user);
      notify("Catalogue deleted");
    });
  }
  async function saveBrand(b: Brand) {
    if (!b.name.trim()) throw Error("Enter a brand name.");
    if (user) {
      const saved = { ...b, logo: await uploadImage(b.logo) };
      const { brand } = await api<{ brand: Brand }>("brand", "PUT", saved);
      setUser({ ...user, brand });
      notify("Brand defaults saved to your account");
    } else {
      await setLocalBrand(b);
      setGuestBrand(b);
      notify("Brand defaults saved on this device");
    }
  }
  function newModal(template: TemplateId = "minimal") {
    setNewTemplate(template);
    setDialog("new");
  }
  const matching = cards.filter(
    (c) =>
      (!query ||
        [c.title, c.brand]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())) &&
      (filter === "all" ||
        (filter === "published"
          ? !!c.publishedAt
          : filter === "local"
            ? !c.cloud
            : !c.publishedAt)),
  );
  const brand = user?.brand || guestBrand;
  if (!ready)
    return (
      <div className="initial-loading">
        <Brandmark />
        <Loading text="Opening your workspace…" />
      </div>
    );
  const nav = [
    ["dashboard", "Overview", LayoutGrid],
    ["catalogues", "My catalogues", FolderOpen],
    ["templates", "Templates", PanelsTopLeft],
    ["brand", "Brand settings", Settings],
  ] as const;
  const dashboard = (
    <>
      <div className="heading">
        <div>
          <h1>
            {page === "dashboard" ? "Your creative workspace" : "My catalogues"}
          </h1>
          <p className="muted">
            {page === "dashboard"
              ? "Create, manage and share product catalogues."
              : "Find, edit and share your collections."}
          </p>
        </div>
      </div>
      {page === "dashboard" && (
        <>
          <section className="hero">
            <div className="hero-copy">
              <h2>
                Beautiful catalogues.
                <br />
                Made by you.
              </h2>
              <p>
                Turn product photos into professional digital catalogues, ready
                to share, print and download.
              </p>
              <div className="actions">
                <Button variant="primary" onClick={() => newModal()}>
                  <Plus size={18} />
                  Create a catalogue
                </Button>
                <Button
                  onClick={() => start(sampleCatalogue(), user?.id || null)}
                >
                  <Eye size={17} />
                  Try Beadaboo sample
                </Button>
              </div>
            </div>
            <div className="hero-visual">
              <div className="mini-page two">
                <div className="mini-header">COLLECTION</div>
                <div className="mini-grid">
                  {[
                    "/images/sample-lavender.jpg",
                    "/images/sample-blue.jpg",
                    "/images/sample-pink.jpg",
                    "/images/sample-lavender.jpg",
                  ].map((s, i) => (
                    <Photo key={i} className="mini-img" src={s} />
                  ))}
                </div>
                <div className="mini-line" />
              </div>
              <div className="mini-page">
                <div className="mini-header">beadaboo ♡</div>
                <img
                  className="hero-img"
                  src="/images/sample.jpg"
                  alt="Illustrative handmade bracelet collection"
                />
                <div className="mini-line" />
                <div className="mini-line short" />
                <div className="mini-caption">Handmade with love</div>
              </div>
            </div>
          </section>
          <div className="stats">
            {[
              [FolderOpen, cards.length, "Catalogues"],
              [Globe, cards.filter((x) => x.publishedAt).length, "Published"],
              [Package, cards.reduce((sum, x) => sum + x.count, 0), "Products"],
            ].map(([I, n, l], i) => {
              const Icon = I as typeof FolderOpen;
              return (
                <div className="stat" key={i}>
                  <div className="stat-icon">
                    <Icon size={21} />
                  </div>
                  <div>
                    <div className="stat-num">{n as number}</div>
                    <div className="small muted">{l as string}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="section-title">
            <h2>My catalogues</h2>
            <Button variant="ghost sm" onClick={() => navigate("catalogues")}>
              View all <ChevronRight size={16} />
            </Button>
          </div>
        </>
      )}
      <div className="toolbar">
        <label className="search">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search catalogues"
            placeholder="Search catalogues"
          />
        </label>
        <select
          className="select"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Filter catalogues"
        >
          <option value="all">All catalogues</option>
          <option value="draft">Drafts</option>
          <option value="published">Published</option>
          <option value="local">Device drafts</option>
        </select>
      </div>
      <div className="card-grid">
        {matching.map((c) => (
          <CatalogueCard
            key={c.id}
            card={c}
            onOpen={() => open(c)}
            onDuplicate={() => duplicate(c)}
            onDelete={() => {
              setDeleteCard(c);
              setDialog("delete");
            }}
          />
        ))}
        <button className="new-card" onClick={() => newModal()}>
          <div className="circle">
            <Plus size={25} />
          </div>
          <strong>Create catalogue</strong>
          <span className="small muted">Start with a template</span>
        </button>
      </div>
    </>
  );
  return (
    <>
      {page === "editor" && doc ? (
        <Editor
          key={doc.id}
          doc={doc}
          onChange={change}
          onBack={goBack}
          onSave={save}
          onPDF={exportPdf}
          onShare={() =>
            user
              ? setDialog("share")
              : auth(
                  "Sign in to publish a catalogue and get a permanent link and QR code. Your device draft is safe.",
                  "share",
                )
          }
          onPreview={() => setDialog("preview")}
          dirty={dirty}
          busy={busy}
          signedIn={!!user}
          notify={notify}
        />
      ) : (
        <div className="shell">
          <aside className="side">
            <Brandmark />
            <nav className="nav" aria-label="Workspace navigation">
              {nav.map(([id, label, Icon]) => (
                <button
                  key={id}
                  className={page === id ? "active" : ""}
                  onClick={() => navigate(id)}
                  title={label}
                >
                  <Icon size={19} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
            <div className="side-bottom">
              <div className="profile">
                <div className="avatar">
                  {(user?.name || "G")[0].toUpperCase()}
                </div>
                <div>
                  <p className="profile-name">
                    {user?.name || "Guest workspace"}
                  </p>
                  <p className="small muted">
                    {user ? "Your account" : "Saved on this device"}
                  </p>
                </div>
              </div>
              {user ? (
                <Button variant="ghost" onClick={signOut}>
                  <LogOut size={16} />
                  <span>Sign out</span>
                </Button>
              ) : (
                <Button variant="primary" onClick={() => auth()}>
                  <LogIn size={16} />
                  <span>Sign in / register</span>
                </Button>
              )}
            </div>
          </aside>
          <main className="main">
            <header className="topbar">
              <div className="crumb">
                Workspace <span>/</span> {nav.find((n) => n[0] === page)?.[1]}
              </div>
              <div className="actions mobile-account">
                {!user && (
                  <Button variant="ghost" onClick={() => auth()}>
                    <LogIn size={17} />
                    Sign in
                  </Button>
                )}
                {user && (
                  <Button variant="ghost" onClick={signOut}>
                    <LogOut size={17} />
                    Sign out
                  </Button>
                )}
                <Button variant="primary" onClick={() => newModal()}>
                  <Plus size={17} />
                  New catalogue
                </Button>
              </div>
            </header>
            <div className="container">
              {serverError && (
                <div className="notice server-notice">
                  <AlertCircle size={17} />
                  {serverError} Guest creation and PDF export are still
                  available.
                </div>
              )}
              {page === "templates" ? (
                <>
                  <div className="heading">
                    <div>
                      <h1>Choose your style</h1>
                      <p className="muted">
                        Pick a starting design and make it your own.
                      </p>
                    </div>
                  </div>
                  <div className="template-grid template-gallery">
                    {BASE_TEMPLATES.map(t => <TemplateCard key={t.id} template={t} onClick={()=>newModal(t.id)}/>)}
                  </div>
                  <h2 className="colour-template-title">Colour templates</h2>
                  <div className="template-grid template-gallery">
                    {PALETTE_TEMPLATES.map(t => <TemplateCard key={t.id} template={t} onClick={()=>newModal(t.id)}/>)}
                  </div>
                </>
              ) : page === "brand" ? (
                <BrandPage
                  key={user?.id || "guest"}
                  initial={brand}
                  signedIn={!!user}
                  onSave={saveBrand}
                  notify={notify}
                />
              ) : (
                dashboard
              )}
            </div>
          </main>
        </div>
      )}
      {dialog === "new" && (
        <CreateForm
          initialTemplate={newTemplate}
          brand={brand}
          onCreate={(d) => start(d, user?.id || null)}
          onClose={close}
        />
      )}
      {dialog === "auth" && (
        <AuthForm onDone={onAuth} onClose={close} reason={authReason} />
      )}
      {dialog === "share" && doc && user && (
        <ShareDialog
          doc={doc}
          busy={busy}
          onClose={close}
          onPublish={publish}
          onUnpublish={unpublish}
          notify={notify}
        />
      )}
      {dialog === "preview" && doc && (
        <Modal title="Catalogue preview" wide onClose={close}>
          <div className="preview-modal">
            <CataloguePreview doc={doc} />
          </div>
          <div className="modal-foot">
            <Button onClick={exportPdf} disabled={busy} variant="primary">
              <Download size={16} />
              {busy ? "Preparing PDF…" : "Download PDF"}
            </Button>
          </div>
        </Modal>
      )}
      {dialog === "delete" && deleteCard && (
        <Modal title="Delete catalogue?" onClose={close}>
          <p className="muted">
            Delete <strong>{deleteCard.title}</strong>? Any public link will
            stop working. This cannot be undone.
          </p>
          <div className="modal-foot">
            <Button onClick={close}>Cancel</Button>
            <Button variant="danger" disabled={busy} onClick={remove}>
              <Trash2 size={16} />
              Delete catalogue
            </Button>
          </div>
        </Modal>
      )}
      {notice && (
        <div role="status" className="toast" onClick={() => setNotice("")}>
          {notice}
        </div>
      )}
    </>
  );
}
