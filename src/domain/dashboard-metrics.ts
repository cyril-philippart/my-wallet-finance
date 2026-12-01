import Decimal from "decimal.js";
import { projectPosition, type Trade } from "./position.js";

export type AssetCategory = "EQUITY" | "ETF" | "CRYPTO" | "SCPI" | "LIFE_INSURANCE" | "OTHER";

export interface PositionSummary {
  portfolioId: string;
  assetId: string;
  name: string;
  symbol: string;
  googleTicker: string | null;
  currency: string;
  quantity: string;
  averageCostNative: string;
  investedEur: string;
  currentPrice: string | null;
  marketValueEur: string | null;
  gainEur: string | null;
  performancePct: string | null;
  dayAmountEur: string | null;
  dayPerformancePct: string | null;
  monthAmountEur: string | null;
  monthPerformancePct: string | null;
  priceFetchedAt: string | null;
}

export interface PeriodMetric {
  percent: string | null;
  amountEur: string | null;
  missingAssets?: string[] | undefined;
}

export interface TradeRow {
  id: string;
  portfolio_id: string;
  asset_id: string;
  name: string;
  symbol: string | null;
  google_ticker: string | null;
  kind: "BUY" | "SELL";
  occurred_at: Date;
  sequence_number: string;
  currency: string;
  quantity: string;
  unit_price: string;
  fees: string;
  fx_to_eur: string;
}

export interface AssetPriceRow {
  asset_id: string;
  price_eur: string;
  day_price_eur: string | null;
  month_price_eur: string | null;
  fetched_at: Date;
}

/** Variation en % entre une valeur et sa référence, ou null si incalculable. */
export const ratio = (current: string | null, reference: string | null) =>
  current && reference && !new Decimal(reference).isZero()
    ? new Decimal(current).div(reference).sub(1).mul(100).toString()
    : null;

/** Écart absolu entre une valeur et sa référence, ou null si l'une manque. */
export const difference = (current: string | null, reference: string | null) =>
  current && reference ? new Decimal(current).sub(reference).toString() : null;

export const emptyPeriod = (): PeriodMetric => ({ percent: null, amountEur: null });

/** Le contrat Milàn est reconnu à son nom, avec ou sans accent. */
export const isMilanPortfolioName = (name: string) =>
  name
    .toLocaleLowerCase("fr")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .startsWith("milan");

/**
 * Projette les transactions d'achat / vente en positions ouvertes (une par
 * couple portefeuille / actif), sans cours de marché. Les lignes doivent être
 * triées chronologiquement.
 */
export function buildOpenPositions(rows: readonly TradeRow[]): {
  positions: PositionSummary[];
  investedByPortfolio: Map<string, Decimal>;
  transactionCount: Map<string, number>;
} {
  const grouped = new Map<string, TradeRow[]>();
  const transactionCount = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.portfolio_id}:${row.asset_id}`;
    grouped.set(key, [...(grouped.get(key) ?? []), row]);
    transactionCount.set(row.portfolio_id, (transactionCount.get(row.portfolio_id) ?? 0) + 1);
  }

  const positions: PositionSummary[] = [];
  const investedByPortfolio = new Map<string, Decimal>();
  for (const assetRows of grouped.values()) {
    const first = assetRows[0]!;
    const trades: Trade[] = assetRows.map((row) => ({
      id: row.id,
      kind: row.kind,
      occurredAt: row.occurred_at.toISOString(),
      sequence: Number(row.sequence_number),
      currency: row.currency,
      quantity: row.quantity,
      unitPrice: row.unit_price,
      fees: row.fees,
      fxToEur: row.fx_to_eur,
    }));
    const state = projectPosition(trades);
    if (state.quantity.isZero()) continue;
    investedByPortfolio.set(
      first.portfolio_id,
      (investedByPortfolio.get(first.portfolio_id) ?? new Decimal(0)).add(state.historicalCostEur),
    );
    positions.push({
      portfolioId: first.portfolio_id,
      assetId: first.asset_id,
      name: first.name,
      symbol: first.symbol ?? "—",
      googleTicker: first.google_ticker,
      currency: first.currency,
      quantity: state.quantity.toString(),
      averageCostNative: state.historicalCostNative.div(state.quantity).toString(),
      investedEur: state.historicalCostEur.toString(),
      currentPrice: null,
      marketValueEur: null,
      gainEur: null,
      performancePct: null,
      dayAmountEur: null,
      dayPerformancePct: null,
      monthAmountEur: null,
      monthPerformancePct: null,
      priceFetchedAt: null,
    });
  }
  return { positions, investedByPortfolio, transactionCount };
}

/**
 * Valorise les positions avec le dernier cours en EUR et calcule les
 * variations depuis la clôture de la veille et depuis le début du mois.
 * Les positions sans cours restent non valorisées. Modifie les positions.
 */
export function applyMarketPrices(positions: PositionSummary[], prices: readonly AssetPriceRow[]): void {
  const byAsset = new Map(prices.map((price) => [price.asset_id, price]));
  for (const position of positions) {
    const price = byAsset.get(position.assetId);
    if (!price) continue;
    const current = new Decimal(price.price_eur);
    const value = new Decimal(position.quantity).mul(current);
    const gain = value.sub(position.investedEur);
    position.currentPrice = current.toString();
    position.currency = "EUR";
    position.marketValueEur = value.toString();
    position.gainEur = gain.toString();
    position.performancePct = new Decimal(position.investedEur).isZero()
      ? null
      : gain.div(position.investedEur).mul(100).toString();
    if (price.day_price_eur) {
      const previous = new Decimal(price.day_price_eur);
      position.dayAmountEur = current.sub(previous).mul(position.quantity).toString();
      position.dayPerformancePct = previous.isZero()
        ? null
        : current.div(previous).sub(1).mul(100).toString();
    }
    if (price.month_price_eur) {
      const previous = new Decimal(price.month_price_eur);
      position.monthAmountEur = current.sub(previous).mul(position.quantity).toString();
      position.monthPerformancePct = previous.isZero()
        ? null
        : current.div(previous).sub(1).mul(100).toString();
    }
    position.priceFetchedAt = price.fetched_at.toISOString();
  }
}

/**
 * Une SCPI n'a pas de cours de marché. Tant qu'aucune valorisation manuelle
 * distincte n'existe, sa valeur comptable est son coût historique : elle reste
 * neutre dans les performances au lieu de rendre tout le patrimoine incomplet.
 * Modifie les positions.
 */
export function valueScpiAtCost(positions: PositionSummary[], scpiPortfolioIds: ReadonlySet<string>): void {
  for (const position of positions) {
    if (!scpiPortfolioIds.has(position.portfolioId)) continue;
    position.currentPrice = null;
    position.marketValueEur = position.investedEur;
    position.gainEur = "0";
    position.performancePct = "0";
    position.dayAmountEur = "0";
    position.dayPerformancePct = "0";
    position.monthAmountEur = "0";
    position.monthPerformancePct = "0";
    position.priceFetchedAt = null;
  }
}

/**
 * Performance du jour ou du mois calculée à partir des cours de référence des
 * positions valorisées. Les actifs sans cours de référence sont listés dans
 * missingAssets.
 */
export function marketPeriodFallback(
  positions: readonly PositionSummary[],
  period: "day" | "month",
): PeriodMetric {
  const amountKey = period === "day" ? "dayAmountEur" : "monthAmountEur";
  const covered = positions.filter(
    (position) => position.marketValueEur !== null && position[amountKey] !== null,
  );
  if (!covered.length) return emptyPeriod();
  const current = covered.reduce((sum, position) => sum.add(position.marketValueEur!), new Decimal(0));
  const amount = covered.reduce((sum, position) => sum.add(position[amountKey]!), new Decimal(0));
  const opening = current.sub(amount);
  return {
    amountEur: amount.toString(),
    percent: opening.isZero() ? null : amount.div(opening).mul(100).toString(),
    missingAssets: [
      ...new Set(
        positions.filter((position) => position[amountKey] === null).map((position) => position.name),
      ),
    ],
  };
}
