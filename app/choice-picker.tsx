"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Props<T extends string> = {
  value: T | "";
  options: readonly (readonly [T, string])[];
  placeholder: string;
  title: string;
  onChange: (value: T) => void;
  required?: boolean;
};

/**
 * Liste de choix fermée au même style que l'autocomplétion des produits
 * Pokémon. Le menu est rendu dans un portail pour ne pas être coupé par les
 * tableaux à défilement horizontal.
 */
export function ChoicePicker<T extends string>({
  value,
  options,
  placeholder,
  title,
  onChange,
  required = false,
}: Props<T>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0, maxHeight: 320 });
  const label = options.find(([option]) => option === value)?.[1];

  useEffect(() => {
    const close = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (rect)
        setPosition({
          top: rect.bottom - 1,
          left: rect.left,
          width: Math.max(rect.width, 150),
          maxHeight: Math.max(160, Math.min(320, window.innerHeight - rect.bottom - 12)),
        });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  const openMenu = () => {
    setActiveIndex(
      Math.max(
        options.findIndex(([option]) => option === value),
        0,
      ),
    );
    setOpen(true);
  };
  const select = (option: T) => {
    onChange(option);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className={`purchaseProductAutocomplete choicePicker${open ? " open" : ""}`} ref={rootRef}>
      <div className="purchaseProductInput">
        <button
          ref={triggerRef}
          type="button"
          className={`choicePickerTrigger${label ? "" : " placeholder"}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : openMenu())}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              if (!open) return openMenu();
              const step = event.key === "ArrowDown" ? 1 : -1;
              setActiveIndex((index) => Math.min(Math.max(index + step, 0), options.length - 1));
            }
            if (event.key === "Enter" && open && options[activeIndex]) {
              event.preventDefault();
              select(options[activeIndex][0]);
            }
            if (event.key === "Escape") setOpen(false);
          }}
        >
          {label ?? placeholder}
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => (open ? setOpen(false) : openMenu())}
        >
          <i />
        </button>
        {required && (
          <input
            className="choicePickerRequired"
            required
            tabIndex={-1}
            aria-hidden="true"
            value={value}
            onChange={() => undefined}
            onFocus={() => triggerRef.current?.focus()}
          />
        )}
      </div>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="purchaseProductSuggestions purchaseProductSuggestionsPortal"
            role="listbox"
            style={position}
          >
            <div className="purchaseProductSuggestionsTitle">{title}</div>
            {options.map(([option, optionLabel], index) => (
              <button
                type="button"
                role="option"
                aria-selected={option === value}
                className={`${index === activeIndex ? "active" : ""}${option === value ? " selected" : ""}`}
                key={option}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => select(option)}
              >
                <span>{optionLabel}</span>
                {option === value && <small>✓</small>}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
