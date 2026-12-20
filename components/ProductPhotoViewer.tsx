"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, ImageDown, Loader2, Maximize2, X } from "lucide-react";
import { type Catalogue, type Product, money, safeImage } from "@/lib/model";
import { downloadBlob } from "@/lib/client";
import { Photo, Button } from "./UI";
import {
  createPhotocard,
  fetchProductPhoto,
  photoFileName,
  photocardFileName,
} from "@/lib/photocard";
import styles from "./ProductPhotoViewer.module.css";

function PhotoDialog({
  product,
  catalogue,
  src,
  onClose,
}: {
  product: Product;
  catalogue: Catalogue;
  src: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState<"photo" | "card" | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const titleId = useId();

  useEffect(() => {
    const panel = dialog.current;
    const active = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel?.showModal();
    return () => {
      request.current?.abort();
      if (panel?.open) panel.close();
      document.body.style.overflow = oldOverflow;
      active?.focus();
    };
  }, []);

  async function save(kind: "photo" | "card") {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(kind);
    setError("");
    setStatus("");
    try {
      const photo = await fetchProductPhoto(src, controller.signal);
      const file = kind === "photo" ? photo :
        await createPhotocard(catalogue, product, photo, controller.signal);
      if (controller.signal.aborted) return;
      downloadBlob(file, kind === "photo"
        ? photoFileName(product, catalogue, file)
        : photocardFileName(product, catalogue));
      setStatus(kind === "photo" ? "Photo download started." : "Photocard download started.");
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : "Download failed. Please try again.");
      }
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setBusy(null);
    }
  }

  // A native dialog appears above the existing catalogue and editor modals;
  // it also provides keyboard focus containment without clipping the photograph.
  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); close.current(); }}
      onKeyDown={(event) => {
        // Prevent the surrounding editor's modal from also handling Escape/Tab.
        if (event.key === "Escape" || event.key === "Tab") event.stopPropagation();
      }}
      onClick={(event) => { if (event.target === event.currentTarget) close.current(); }}
    >
      <div className={styles.panel}>
        <header className={styles.header}>
          <div>
            <p className={styles.brand}>{catalogue.brand.name}</p>
            <h2 id={titleId}>{product.name}</h2>
          </div>
          <button type="button" className={styles.close} aria-label="Close product photo" onClick={onClose}>
            <X size={22} />
          </button>
        </header>
        <div className={styles.imageStage} style={{ backgroundColor: catalogue.productBg }}>
          {imageFailed ? <p role="alert">This photograph is unavailable.</p> :
            <img src={src} alt={product.name} onError={() => setImageFailed(true)} />}
        </div>
        <div className={styles.productDetails}>
          <div>
            {catalogue.showCodes && product.code && <p className={styles.code}>{product.code}</p>}
            {catalogue.showDescription && product.description && <p>{product.description}</p>}
            {catalogue.showCategory && product.category && <p className={styles.code}>{product.category}</p>}
            {catalogue.showAvailability && product.availability !== "Available" &&
              <p className={styles.code}>{product.availability}</p>}
          </div>
          {catalogue.showPrice && product.price !== "" && <strong className={styles.price}>{money(product, catalogue)}</strong>}
        </div>
        <div className={styles.downloads}>
          <Button type="button" onClick={() => save("photo")} disabled={!!busy || imageFailed}>
            {busy === "photo" ? <Loader2 size={18} className="spin" /> : <ImageDown size={18} />}
            Download original photo
          </Button>
          <Button type="button" variant="primary" onClick={() => save("card")} disabled={!!busy || imageFailed}>
            {busy === "card" ? <Loader2 size={18} className="spin" /> : <Download size={18} />}
            Download photocard
          </Button>
        </div>
        <p className={styles.note}>Photocard: branded PNG · 1080 × 1350 px</p>
        {status && <p className={styles.status} role="status">{status}</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
      </div>
    </dialog>,
    document.body,
  );
}

export default function ProductPhotoViewer({
  product,
  catalogue,
}: {
  product: Product;
  catalogue: Catalogue;
}) {
  const [open, setOpen] = useState(false);
  const src = safeImage(product.image);
  if (!src) return <Photo className="p-image" src={product.image} alt={product.name} />;
  return <>
    <button
      type="button"
      className={styles.photoButton}
      aria-label={"View photograph of " + product.name}
      aria-haspopup="dialog"
      onClick={() => setOpen(true)}
    >
      <span className="photo p-image"><img src={src} alt={product.name} loading="lazy" /></span>
      <span className={styles.expand} aria-hidden="true"><Maximize2 size={15} /></span>
    </button>
    {open && <PhotoDialog
      product={product}
      catalogue={catalogue}
      src={src}
      onClose={() => setOpen(false)}
    />}
  </>;
}
