import { describe, expect, it } from "vitest";
import {
  allocateFifo,
  cleanProductName,
  groupRequestedItems,
  productKey,
  splitStockItemKey,
  stockItemKey,
  summarizePokemonTrading,
  type PurchaseRow,
  type SaleItemRow,
  type SaleRow,
} from "../src/domain/pokemon-resale.js";

describe("normalisation des noms de produits Pokémon", () => {
  it("retire les espaces superflus sans changer la casse affichée", () => {
    expect(cleanProductName("  ETB   Évolutions  Prismatiques ")).toBe("ETB Évolutions Prismatiques");
  });

  it("compare les produits sans tenir compte de la casse ni des espaces", () => {
    expect(productKey(" ETB  ÉVOLUTIONS ")).toBe(productKey("etb évolutions"));
  });

  it("construit une clé série / produit réversible", () => {
    const key = stockItemKey(" Écarlate et Violet ", "Display  151");
    expect(splitStockItemKey(key)).toEqual(["écarlate et violet", "display 151"]);
  });

  it("additionne les quantités d'un même produit saisi plusieurs fois", () => {
    const requested = groupRequestedItems([
      { seriesName: "EV", productName: "Booster", quantity: 2 },
      { seriesName: "ev", productName: " booster ", quantity: 3 },
      { seriesName: "EV", productName: "ETB", quantity: 1 },
    ]);
    expect(requested.size).toBe(2);
    expect(requested.get(stockItemKey("EV", "Booster"))?.toString()).toBe("5");
  });
});

describe("répartition FIFO d'une vente sur les lots d'achat", () => {
  const lots = [
    { id: "ancien", unitCostEur: "4", available: "2" },
    { id: "recent", unitCostEur: "6", available: "5" },
  ];

  it("prélève d'abord le lot le plus ancien puis le suivant", () => {
    const allocations = allocateFifo(lots, 3);
    expect(allocations?.map((a) => [a.purchaseId, a.quantity.toString(), a.unitCostEur])).toEqual([
      ["ancien", "2", "4"],
      ["recent", "1", "6"],
    ]);
  });

  it("ne touche pas aux lots suivants quand le premier suffit", () => {
    expect(allocateFifo(lots, 2)?.map((a) => a.purchaseId)).toEqual(["ancien"]);
  });

  it("ignore les lots déjà vendus en totalité", () => {
    const allocations = allocateFifo([{ id: "vide", unitCostEur: "1", available: "0" }, ...lots], 1);
    expect(allocations?.map((a) => a.purchaseId)).toEqual(["ancien"]);
  });

  it("accepte des quantités décimales sans erreur d'arrondi", () => {
    const allocations = allocateFifo([{ id: "a", unitCostEur: "1", available: "0.1" }, { id: "b", unitCostEur: "1", available: "0.2" }], "0.3");
    expect(allocations?.map((a) => a.quantity.toString())).toEqual(["0.1", "0.2"]);
  });

  it("signale un stock insuffisant", () => {
    expect(allocateFifo(lots, 8)).toBeNull();
    expect(allocateFifo([], 1)).toBeNull();
  });
});

describe("synthèse de l'activité d'achat-revente", () => {
  const purchase = (overrides: Partial<PurchaseRow>): PurchaseRow => ({
    id: "p1",
    purchased_on: "2026-10-01",
    series_name: "Écarlate et Violet",
    product_name: "ETB",
    quantity: "2",
    unit_cost_eur: "50",
    sold_quantity: "0",
    ...overrides,
  });

  const purchases: PurchaseRow[] = [
    purchase({ id: "p1", quantity: "2", unit_cost_eur: "50", sold_quantity: "2" }),
    purchase({ id: "p2", purchased_on: "2026-10-15", quantity: "3", unit_cost_eur: "60", sold_quantity: "1" }),
    purchase({ id: "p3", series_name: "151", product_name: "Display", quantity: "1", unit_cost_eur: "200" }),
  ];
  const sales: SaleRow[] = [
    { id: "s1", sold_on: "2026-11-02", description: "Lot ETB", sale_channel: "VINTED", sale_total_eur: "250" },
    { id: "s2", sold_on: "2026-11-05", description: "Sans article", sale_channel: "PHYSICAL", sale_total_eur: "10" },
  ];
  const items: SaleItemRow[] = [
    { sale_id: "s1", series_name: "Écarlate et Violet", product_name: "ETB", quantity: "3", cost_eur: "160" },
  ];

  const data = summarizePokemonTrading(purchases, sales, items);

  it("calcule le capital acheté et la valeur du stock restant au coût d'achat", () => {
    expect(data.purchasedTotalEur).toBe("480"); // 2×50 + 3×60 + 200
    expect(data.stockValueEur).toBe("320"); // 2×60 + 1×200
  });

  it("calcule le chiffre d'affaires, le coût des ventes et le bénéfice", () => {
    expect(data.revenueEur).toBe("260");
    expect(data.profitEur).toBe("100"); // (250 − 160) + (10 − 0)
    expect(data.sales[0]).toMatchObject({ costTotalEur: "160", profitEur: "90", saleChannel: "VINTED" });
    expect(data.sales[1]).toMatchObject({ costTotalEur: "0", profitEur: "10", items: [] });
  });

  it("regroupe les lots d'un même produit avec un coût moyen pondéré", () => {
    const etb = data.purchases.find((line) => line.productName === "ETB");
    expect(etb).toMatchObject({
      quantity: "5",
      unitCostEur: "56", // (100 + 180) / 5
      soldQuantity: "3",
      remainingQuantity: "2",
      remainingValueEur: "120",
      purchasedOn: "2026-10-15",
    });
    expect(etb?.lots.map((lot) => lot.id)).toEqual(["p1", "p2"]);
  });

  it("trie le stock par série puis par produit", () => {
    expect(data.purchases.map((line) => line.seriesName)).toEqual(["151", "Écarlate et Violet"]);
  });

  it("ne liste dans les produits disponibles que ceux qui ont du stock, au coût moyen restant", () => {
    expect(data.products).toEqual([
      { seriesName: "151", productName: "Display", remainingQuantity: "1", averageCostEur: "200" },
      { seriesName: "Écarlate et Violet", productName: "ETB", remainingQuantity: "2", averageCostEur: "60" },
    ]);
  });

  it("renvoie des totaux nuls sans activité", () => {
    expect(summarizePokemonTrading([], [], [])).toMatchObject({
      purchases: [],
      products: [],
      sales: [],
      purchasedTotalEur: "0",
      stockValueEur: "0",
      revenueEur: "0",
      profitEur: "0",
    });
  });
});
