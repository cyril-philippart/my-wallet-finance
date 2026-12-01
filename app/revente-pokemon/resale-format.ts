import type { PokemonStockLot } from "../../src/server/pokemon-resale-queries";

export const eur = (value: string) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Number(value));

export const num = (value: string) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 6 }).format(Number(value));

export const shortDate = (value: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  }).format(new Date(`${value}T12:00:00`));

export const isWebLink = (value: string) => /^https?:\/\//i.test(value.trim());

/** Classe CSS d'un montant de bénéfice : positif, négatif ou neutre. */
export const profitClass = (value: string) =>
  Number(value) > 0 ? "positive" : Number(value) < 0 ? "negative" : "";

/** Date du jour à Paris au format AAAA-MM-JJ. */
export const todayInParis = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });

export type SaleItem = {
  id: string;
  seriesName: string;
  productName: string;
  quantity: string;
};

export type EditingPurchase = PokemonStockLot & { productName: string };

export const newSaleItem = (): SaleItem => ({
  id: crypto.randomUUID(),
  seriesName: "",
  productName: "",
  quantity: "1",
});
