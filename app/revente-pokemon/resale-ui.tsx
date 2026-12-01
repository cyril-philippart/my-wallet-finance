"use client";
import type { ReactNode } from "react";

export const RESALE_PAGE_SIZE = 10;

export function TablePagination({
  label,
  page,
  pageCount,
  onChange,
}: {
  label: string;
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav className="tablePagination" aria-label={label}>
      <button type="button" disabled={page === 1} onClick={() => onChange(page - 1)}>
        Précédent
      </button>
      <span>
        Page {page} sur {pageCount}
      </span>
      <button type="button" disabled={page === pageCount} onClick={() => onChange(page + 1)}>
        Suivant
      </button>
    </nav>
  );
}

/** Fond, cadre et en-tête communs aux fenêtres de l'achat-revente. */
export function ResaleModal({
  className,
  eyebrow = "Achat-revente Pokémon",
  title,
  locked,
  onClose,
  role = "dialog",
  children,
}: {
  className: string;
  eyebrow?: string;
  title: string;
  locked: boolean;
  onClose: () => void;
  role?: "dialog" | "alertdialog";
  children: ReactNode;
}) {
  return (
    <div
      className={`modalBackdrop${locked ? " interactionLocked" : ""}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !locked) onClose();
      }}
    >
      <section className={`modal ${className}`} role={role} aria-modal="true">
        <header className="modalHeader">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h2>{title}</h2>
          </div>
          <button disabled={locked} onClick={onClose}>
            ×
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
