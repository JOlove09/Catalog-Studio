"use client";
import { useEffect, useState } from "react";
import { type Catalogue, categories, slug } from "@/lib/model";
import { api, copyText, downloadBlob } from "@/lib/client";
import CataloguePreview from "./CataloguePreview";
import { Brandmark, Button, Loading } from "./UI";
import { Download, Share2, Search, PackageOpen, QrCode } from "lucide-react";
export default function PublicCatalogue({ id }: { id: string }) {
  const [doc, setDoc] = useState<Catalogue | null>(null),
    [error, setError] = useState(""),
    [category, setCategory] = useState("All"),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(() => {
    api<{ catalogue: Catalogue }>("public/" + id)
      .then((x) => setDoc(x.catalogue))
      .catch((e) => setError(e.message));
  }, [id]);
  useEffect(() => {
    if (doc) document.title = doc.title + " | " + doc.brand.name;
  }, [doc]);
  async function download() {
    if (!doc) return;
    setBusy(true);
    try {
      await (await import("@/lib/export-pdf")).exportPDF(doc, location.href);
      setNotice("PDF downloaded");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "PDF export failed");
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <main className="public-page">
        <div className="empty" style={{ padding: "100px 10px" }}>
          <PackageOpen size={40} />
          <h1>Catalogue unavailable</h1>
          <p>{error}</p>
        </div>
      </main>
    );
  if (!doc) return <Loading text="Opening catalogue…" />;
  return (
    <main className="public-page">
      <div className="public-tools no-print">
        <Brandmark />
        <div className="actions">
          <Button onClick={download} disabled={busy}>
            <Download size={17} />
            {busy ? "Preparing PDF…" : "Download PDF"}
          </Button>
          <Button
            onClick={async () => {
              try {
                const q = await import("qrcode");
                const uri = await q.toDataURL(location.href, {
                  width: 640,
                  margin: 3,
                  errorCorrectionLevel: "M",
                });
                downloadBlob(
                  await (await fetch(uri)).blob(),
                  slug(doc.title) + "-qr.png",
                );
                setNotice("QR code downloaded");
              } catch {
                setNotice("Could not generate QR code.");
              }
            }}
          >
            <QrCode size={17} />
            QR code
          </Button>
          <Button
            variant="primary"
            onClick={async () => {
              try {
                await copyText(location.href);
                setNotice("Link copied");
              } catch {
                setNotice("Copy the URL from your address bar.");
              }
            }}
          >
            <Share2 size={17} />
            Share
          </Button>
        </div>
      </div>
      <div className="public-filter">
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Find a product"
            placeholder="Find a product"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          className="select"
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {["All", ...categories(doc)].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <CataloguePreview
        doc={doc}
        category={category}
        search={search}
        publicView
      />
      {notice && (
        <div role="status" className="toast" onClick={() => setNotice("")}>
          {notice}
        </div>
      )}
    </main>
  );
}
