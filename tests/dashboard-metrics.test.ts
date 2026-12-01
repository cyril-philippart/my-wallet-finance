import { describe, expect, it } from "vitest";
import {
  applyMarketPrices,
  buildOpenPositions,
  difference,
  isMilanPortfolioName,
  marketPeriodFallback,
  ratio,
  valueScpiAtCost,
  type PositionSummary,
  type TradeRow,
} from "../src/domain/dashboard-metrics.js";

const trade = (overrides: Partial<TradeRow>): TradeRow => ({
  id: "t1",
  portfolio_id: "pf1",
  asset_id: "a1",
  name: "Air Liquide",
  symbol: "AI",
  google_ticker: "EPA:AI",
  kind: "BUY",
  occurred_at: new Date("2026-01-05T10:00:00Z"),
  sequence_number: "1",
  currency: "EUR",
  quantity: "10",
  unit_price: "100",
  fees: "0",
  fx_to_eur: "1",
  ...overrides,
});

const position = (overrides: Partial<PositionSummary>): PositionSummary => ({
  portfolioId: "pf1",
  assetId: "a1",
  name: "Actif",
  symbol: "A",
  googleTicker: null,
  currency: "EUR",
  quantity: "10",
  averageCostNative: "100",
  investedEur: "1000",
  currentPrice: null,
  marketValueEur: null,
  gainEur: null,
  performancePct: null,
  dayAmountEur: null,
  dayPerformancePct: null,
  monthAmountEur: null,
  monthPerformancePct: null,
  priceFetchedAt: null,
  ...overrides,
});

describe("petits calculs du dashboard", () => {
  it("calcule une variation et un écart, ou null si une valeur manque", () => {
    expect(ratio("110", "100")).toBe("10");
    expect(ratio("110", "0")).toBeNull();
    expect(ratio(null, "100")).toBeNull();
    expect(difference("110", "100")).toBe("10");
    expect(difference("110", null)).toBeNull();
  });

  it("reconnaît le contrat Milàn avec ou sans accent", () => {
    expect(isMilanPortfolioName("Milàn - assurance vie")).toBe(true);
    expect(isMilanPortfolioName("MILAN")).toBe(true);
    expect(isMilanPortfolioName("PEA")).toBe(false);
  });
});

describe("construction des positions ouvertes", () => {
  it("regroupe par portefeuille et actif, et ignore les positions soldées", () => {
    const { positions, investedByPortfolio, transactionCount } = buildOpenPositions([
      trade({ id: "t1", quantity: "10", unit_price: "100", fees: "5" }),
      trade({ id: "t2", quantity: "10", unit_price: "120", occurred_at: new Date("2026-02-01T10:00:00Z") }),
      trade({ id: "t3", asset_id: "a2", name: "Soldé", quantity: "5", unit_price: "10" }),
      trade({
        id: "t4",
        asset_id: "a2",
        name: "Soldé",
        kind: "SELL",
        quantity: "5",
        unit_price: "12",
        sequence_number: "2",
      }),
      trade({
        id: "t5",
        portfolio_id: "pf2",
        asset_id: "a3",
        currency: "USD",
        quantity: "2",
        unit_price: "50",
        fx_to_eur: "0.9",
      }),
    ]);

    expect(positions.map((p) => p.assetId)).toEqual(["a1", "a3"]);
    expect(positions[0]).toMatchObject({ quantity: "20", investedEur: "2205", averageCostNative: "110.25" });
    expect(positions[1]).toMatchObject({ currency: "USD", investedEur: "90", averageCostNative: "50" });
    expect(investedByPortfolio.get("pf1")?.toString()).toBe("2205");
    expect(investedByPortfolio.get("pf2")?.toString()).toBe("90");
    // Les transactions des positions soldées comptent toujours dans le portefeuille.
    expect(transactionCount.get("pf1")).toBe(4);
  });
});

describe("valorisation au cours de marché", () => {
  it("calcule valeur, plus-value et variations jour / mois", () => {
    const positions = [position({ assetId: "a1", currency: "USD" }), position({ assetId: "sans-cours" })];
    applyMarketPrices(positions, [
      {
        asset_id: "a1",
        price_eur: "120",
        day_price_eur: "115",
        month_price_eur: "100",
        fetched_at: new Date("2026-11-30T16:00:00Z"),
      },
    ]);
    expect(positions[0]).toMatchObject({
      currency: "EUR",
      currentPrice: "120",
      marketValueEur: "1200",
      gainEur: "200",
      performancePct: "20",
      dayAmountEur: "50",
      monthAmountEur: "200",
      monthPerformancePct: "20",
      priceFetchedAt: "2026-11-30T16:00:00.000Z",
    });
    expect(Number(positions[0]!.dayPerformancePct)).toBeCloseTo(4.3478, 4);
    expect(positions[1]!.marketValueEur).toBeNull();
  });

  it("laisse les variations vides sans cours de référence", () => {
    const positions = [position({})];
    applyMarketPrices(positions, [
      {
        asset_id: "a1",
        price_eur: "100",
        day_price_eur: null,
        month_price_eur: null,
        fetched_at: new Date(),
      },
    ]);
    expect(positions[0]).toMatchObject({ marketValueEur: "1000", dayAmountEur: null, monthAmountEur: null });
  });

  it("valorise les SCPI à leur coût, sans performance", () => {
    const positions = [
      position({ portfolioId: "scpi", marketValueEur: "999" }),
      position({ portfolioId: "pea" }),
    ];
    valueScpiAtCost(positions, new Set(["scpi"]));
    expect(positions[0]).toMatchObject({
      marketValueEur: "1000",
      gainEur: "0",
      dayAmountEur: "0",
      currentPrice: null,
    });
    expect(positions[1]!.marketValueEur).toBeNull();
  });
});

describe("performance du jour et du mois à partir des cours", () => {
  it("rapporte la variation à la valeur d'ouverture et liste les actifs sans référence", () => {
    const metric = marketPeriodFallback(
      [
        position({ name: "A", marketValueEur: "1100", dayAmountEur: "100" }),
        position({ name: "B", marketValueEur: "500", dayAmountEur: "-50" }),
        position({ name: "C", marketValueEur: "300", dayAmountEur: null }),
      ],
      "day",
    );
    expect(metric.amountEur).toBe("50");
    expect(Number(metric.percent)).toBeCloseTo(3.2258, 4); // 50 / 1550
    expect(metric.missingAssets).toEqual(["C"]);
  });

  it("renvoie une période vide si aucune position n'est couverte", () => {
    expect(marketPeriodFallback([position({})], "month")).toEqual({ percent: null, amountEur: null });
  });
});
