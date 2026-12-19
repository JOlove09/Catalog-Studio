"use client";
import {
  useEffect,
  useRef,
  useId,
  isValidElement,
  cloneElement,
  type ReactElement,
  type ReactNode,
  type ButtonHTMLAttributes,
} from "react";
import {
  Grid2X2,
  Image as ImageIcon,
  X,
  UploadCloud,
  Loader2,
} from "lucide-react";
import { safeImage } from "@/lib/model";
import { compressImage } from "@/lib/client";
export function Brandmark() {
  return (
    <div className="branding">
      <span className="brandmark" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="brand-text">Catalog Studio</span>
    </div>
  );
}
export function Button({
  children,
  variant = "",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) {
  return (
    <button {...props} className={"btn " + variant + " " + className}>
      {children}
    </button>
  );
}
export function Photo({
  src,
  alt = "",
  className = "",
}: {
  src?: string;
  alt?: string;
  className?: string;
}) {
  let value = safeImage(src);
  return (
    <div className={"photo " + className}>
      {value ? (
        <img src={value} alt={alt} loading="lazy" />
      ) : (
        <ImageIcon aria-label="No photo" />
      )}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    const panel = ref.current;
    panel?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab" && panel) {
        let f = [
          ...panel.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]',
          ),
        ];
        if (!f.length) return;
        let first = f[0],
          last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", listener);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", listener);
      active?.focus();
    };
  }, []);
  return (
    <div
      className="modal-back"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={"modal " + (wide ? "wide" : "")}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button aria-label="Close dialog" className="close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function Field({
  label,
  children,
  help,
}: {
  label: string;
  children: ReactNode;
  help?: string;
}) {
  const fieldId = useId();
  const native =
    isValidElement(children) &&
    typeof children.type === "string" &&
    ["input", "textarea", "select"].includes(children.type);
  return (
    <div className="form-group">
      {native ? <label htmlFor={fieldId}>{label}</label> : <span>{label}</span>}
      {native
        ? cloneElement(
            children as ReactElement<{
              id?: string;
              "aria-describedby"?: string;
            }>,
            {
              id: fieldId,
              "aria-describedby": help ? fieldId + "-help" : undefined,
            },
          )
        : children}
      {help && (
        <small id={fieldId + "-help"} className="field-note">
          {help}
        </small>
      )}
    </div>
  );
}
export function ImageUpload({
  value,
  onChange,
  onError,
  label = "Upload a photo",
}: {
  value: string;
  onChange: (v: string) => void;
  onError: (m: string) => void;
  label?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="upload-wrap">
      <label className="upload">
        {value ? (
          <img src={safeImage(value)} alt="Selected photo" />
        ) : (
          <>
            <UploadCloud size={25} />
            <strong>{label}</strong>
            <span>JPEG, PNG or WebP · automatically resized</span>
          </>
        )}
        <input
          ref={ref}
          type="file"
          accept="image/*"
          onChange={async (e) => {
            let file = e.target.files?.[0];
            if (!file) return;
            try {
              onChange(await compressImage(file));
            } catch (err) {
              onError(
                err instanceof Error ? err.message : "Image upload failed",
              );
            } finally {
              if (ref.current) ref.current.value = "";
            }
          }}
        />
      </label>
      {value && (
        <Button className="sm ghost" type="button" onClick={() => onChange("")}>
          Remove photo
        </Button>
      )}
    </div>
  );
}
export const Loading = ({ text = "Loading…" }: { text?: string }) => (
  <div className="loading">
    <Loader2 className="spin" size={20} /> {text}
  </div>
);
