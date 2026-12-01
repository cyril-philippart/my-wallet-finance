import Decimal from "decimal.js";
import { decimal, type DecimalInput } from "./money.js";

export interface PokemonStockLot {
  id: string;
  purchasedOn: string;
  seriesName: string;
  quantity: string;
  unitCostEur: string;
  soldQuantity: string;
  remainingQuantity: string;
  remainingValueEur: string;
}
export interface PokemonStockLine {
  id: string;
  purchasedOn: string;
  seriesName: string;
  productName: string;
  quantity: string;
  unitCostEur: string;
  soldQuantity: string;
  remainingQuantity: string;
  remainingValueEur: string;
  lots: PokemonStockLot[];
}
export interface PokemonStockProduct {
  seriesName: string;
  productName: string;
  remainingQuantity: string;
  averageCostEur: string;
}
export interface PokemonSaleLine {
  seriesName: string;
  productName: string;
  quantity: string;
  costEur: string;
}
export type PokemonSaleChannel = "VINTED" | "PHYSICAL";
export interface PokemonSale {
  id: string;
  soldOn: string;
  description: string;
  saleChannel: PokemonSaleChannel;
  saleTotalEur: string;
  costTotalEur: string;
  profitEur: string;
  items: PokemonSaleLine[];
}
export interface PokemonTradingData {
  purchases: PokemonStockLine[];
  products: PokemonStockProduct[];
  sales: PokemonSale[];
  purchasedTotalEur: string;
  stockValueEur: string;
  revenueEur: string;
  profitEur: string;
}

/** Nom affiché et enregistré : espaces superflus retirés, Unicode normalisé. */
export function cleanProductName(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ");
}

/** Clé de comparaison insensible à la casse et aux espaces superflus. */
export function productKey(value: string): string {
  return cleanProductName(value).toLocaleLowerCase("fr");
}

export function stockItemKey(seriesName: string, productName: string): string {
  return `${productKey(seriesName)}\u0000${productKey(productName)}`;
}

export function splitStockItemKey(key: string): [seriesKey: string, productKey: string] {
  const [series = "", product = ""] = key.split("\u0000");
  return [series, product];
}

/** Additionne les quantités demandées par couple série / produit. */
export function groupRequestedItems(
  items: readonly { seriesName: string; productName: string; quantity: DecimalInput }[],
): Map<string, Decimal> {
  const requested = new Map<string, Decimal>();
  for (const item of items) {
    const key = stockItemKey(item.seriesName, item.productName);
    requested.set(key, (requested.get(key) ?? decimal(0)).add(item.quantity));
  }
  return requested;
}

export interface AvailableLot {
  id: string;
  unitCostEur: string;
  available: DecimalInput;
}
export interface LotAllocation {
  purchaseId: string;
  quantity: Decimal;
  unitCostEur: string;
}

/**
 * Prélève la quantité demandée dans les lots, dans l'ordre fourni (FIFO :
 * les lots doivent être triés du plus ancien au plus récent).
 * Renvoie null si le stock disponible est insuffisant.
 */
export function allocateFifo(lots: readonly AvailableLot[], needed: DecimalInput): LotAllocation[] | null {
  let remaining = decimal(needed);
  const allocations: LotAllocation[] = [];
  for (const lot of lots) {
    if (remaining.lte(0)) break;
    const available = decimal(lot.available);
    if (available.lte(0)) continue;
    const take = Decimal.min(remaining, available);
    allocations.push({ purchaseId: lot.id, quantity: take, unitCostEur: lot.unitCostEur });
    remaining = remaining.minus(take);
  }
  return remaining.gt(0) ? null : allocations;
}

export interface PurchaseRow {
  id: string;
  purchased_on: string;
  series_name: string;
  product_name: string;
  quantity: string;
  unit_cost_eur: string;
  sold_quantity: string;
}
export interface SaleRow {
  id: string;
  sold_on: string;
  description: string;
  sale_channel: PokemonSaleChannel;
  sale_total_eur: string;
}
export interface SaleItemRow {
  sale_id: string;
  series_name: string;
  product_name: string;
  quantity: string;
  cost_eur: string;
}

// Regroupement de l'affichage du stock : comparaison sur trim + minuscules,
// comme avant l'extraction de ce module.
const displayNorm = (value: string) => value.trim().toLocaleLowerCase("fr");
const displayKey = (series: string, product: string) => `${displayNorm(series)}\u0000${displayNorm(product)}`;

/**
 * Calcule le stock, les ventes et les totaux de l'activité d'achat-revente.
 * Les achats doivent être triés par date d'achat croissante.
 */
export function summarizePokemonTrading(
  purchaseRows: readonly PurchaseRow[],
  saleRows: readonly SaleRow[],
  itemRows: readonly SaleItemRow[],
): PokemonTradingData {
  let purchased = decimal(0);
  let stockValue = decimal(0);
  let revenue = decimal(0);
  let profit = decimal(0);

  const lots = purchaseRows.map((row) => {
    const remaining = decimal(row.quantity).minus(row.sold_quantity);
    const value = remaining.mul(row.unit_cost_eur);
    purchased = purchased.add(decimal(row.quantity).mul(row.unit_cost_eur));
    stockValue = stockValue.add(value);
    return {
      id: row.id,
      purchasedOn: row.purchased_on,
      seriesName: row.series_name,
      productName: row.product_name,
      quantity: row.quantity,
      unitCostEur: row.unit_cost_eur,
      soldQuantity: row.sold_quantity,
      remainingQuantity: remaining.toString(),
      remainingValueEur: value.toString(),
    };
  });

  interface Group {
    id: string;
    purchasedOn: string;
    seriesName: string;
    productName: string;
    quantity: Decimal;
    value: Decimal;
    sold: Decimal;
    remaining: Decimal;
    remainingValue: Decimal;
  }
  const grouped = new Map<string, Group>();
  for (const lot of lots) {
    const key = displayKey(lot.seriesName, lot.productName);
    const row = grouped.get(key) ?? {
      id: lot.id,
      purchasedOn: lot.purchasedOn,
      seriesName: lot.seriesName,
      productName: lot.productName,
      quantity: decimal(0),
      value: decimal(0),
      sold: decimal(0),
      remaining: decimal(0),
      remainingValue: decimal(0),
    };
    row.purchasedOn = row.purchasedOn > lot.purchasedOn ? row.purchasedOn : lot.purchasedOn;
    row.quantity = row.quantity.add(lot.quantity);
    row.value = row.value.add(decimal(lot.quantity).mul(lot.unitCostEur));
    row.sold = row.sold.add(lot.soldQuantity);
    row.remaining = row.remaining.add(lot.remainingQuantity);
    row.remainingValue = row.remainingValue.add(lot.remainingValueEur);
    grouped.set(key, row);
  }

  const purchases: PokemonStockLine[] = [...grouped.entries()]
    .map(([key, row]) => ({
      id: row.id,
      purchasedOn: row.purchasedOn,
      seriesName: row.seriesName,
      productName: row.productName,
      quantity: row.quantity.toString(),
      unitCostEur: row.quantity.isZero() ? "0" : row.value.div(row.quantity).toString(),
      soldQuantity: row.sold.toString(),
      remainingQuantity: row.remaining.toString(),
      remainingValueEur: row.remainingValue.toString(),
      lots: lots
        .filter((lot) => displayKey(lot.seriesName, lot.productName) === key)
        .map(({ productName: _, ...lot }) => lot),
    }))
    .sort(
      (a, b) =>
        a.seriesName.localeCompare(b.seriesName, "fr") || a.productName.localeCompare(b.productName, "fr"),
    );

  const products: PokemonStockProduct[] = purchases
    .filter((row) => decimal(row.remainingQuantity).gt(0))
    .map((row) => ({
      seriesName: row.seriesName,
      productName: row.productName,
      remainingQuantity: row.remainingQuantity,
      averageCostEur: decimal(row.remainingValueEur).div(row.remainingQuantity).toString(),
    }));

  const sales: PokemonSale[] = saleRows.map((row) => {
    const items = itemRows
      .filter((item) => item.sale_id === row.id)
      .map((item) => ({
        seriesName: item.series_name,
        productName: item.product_name,
        quantity: item.quantity,
        costEur: item.cost_eur,
      }));
    const cost = items.reduce((sum, item) => sum.add(item.costEur), decimal(0));
    const gain = decimal(row.sale_total_eur).minus(cost);
    revenue = revenue.add(row.sale_total_eur);
    profit = profit.add(gain);
    return {
      id: row.id,
      soldOn: row.sold_on,
      description: row.description,
      saleChannel: row.sale_channel,
      saleTotalEur: row.sale_total_eur,
      costTotalEur: cost.toString(),
      profitEur: gain.toString(),
      items,
    };
  });

  return {
    purchases,
    products,
    sales,
    purchasedTotalEur: purchased.toString(),
    stockValueEur: stockValue.toString(),
    revenueEur: revenue.toString(),
    profitEur: profit.toString(),
  };
}
