import "server-only";
import {
  summarizePokemonTrading,
  type PokemonTradingData,
  type PurchaseRow,
  type SaleItemRow,
  type SaleRow,
} from "../domain/pokemon-resale.js";
import { database } from "./database.js";

export type {
  PokemonSale,
  PokemonSaleChannel,
  PokemonSaleLine,
  PokemonStockLine,
  PokemonStockLot,
  PokemonStockProduct,
  PokemonTradingData,
} from "../domain/pokemon-resale.js";

export async function ensurePokemonTradingTables() {
  await database.query(`
CREATE TABLE IF NOT EXISTS pokemon_inventory_purchases(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,purchased_on date NOT NULL,series_name varchar(120) NOT NULL DEFAULT 'Non classée',product_name varchar(180) NOT NULL,quantity numeric(18,6) NOT NULL CHECK(quantity>0),unit_cost_eur numeric(18,6) NOT NULL CHECK(unit_cost_eur>=0),created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE pokemon_inventory_purchases ADD COLUMN IF NOT EXISTS series_name varchar(120) NOT NULL DEFAULT 'Non classée';
CREATE TABLE IF NOT EXISTS pokemon_resale_sales(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,sold_on date NOT NULL,description text NOT NULL,sale_channel varchar(16) NOT NULL DEFAULT 'VINTED' CHECK(sale_channel IN ('VINTED','PHYSICAL')),sale_total_eur numeric(18,6) NOT NULL CHECK(sale_total_eur>=0),created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE pokemon_resale_sales ADD COLUMN IF NOT EXISTS sale_channel varchar(16) NOT NULL DEFAULT 'VINTED';
CREATE TABLE IF NOT EXISTS pokemon_resale_sale_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),sale_id uuid NOT NULL REFERENCES pokemon_resale_sales(id) ON DELETE CASCADE,purchase_id uuid NOT NULL REFERENCES pokemon_inventory_purchases(id) ON DELETE RESTRICT,quantity numeric(18,6) NOT NULL CHECK(quantity>0),unit_cost_eur numeric(18,6) NOT NULL CHECK(unit_cost_eur>=0));
CREATE TABLE IF NOT EXISTS pokemon_trading_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,action varchar(16) NOT NULL CHECK(action IN ('BUY','SELL','MODIFIED','DELETED')),occurred_on date NOT NULL,product_name varchar(180) NOT NULL,quantity numeric(18,6),unit_price_eur numeric(18,6),amount_eur numeric(18,6),reason text,created_at timestamptz NOT NULL DEFAULT now());`);
}

export async function getPokemonTradingData(userId: string): Promise<PokemonTradingData> {
  await ensurePokemonTradingTables();
  const [purchaseResult, saleResult, itemResult] = await Promise.all([
    database.query<PurchaseRow>(
      `SELECT p.id,p.purchased_on::text,p.series_name,p.product_name,p.quantity::text,p.unit_cost_eur::text,coalesce(sum(i.quantity),0)::text sold_quantity FROM pokemon_inventory_purchases p LEFT JOIN pokemon_resale_sale_items i ON i.purchase_id=p.id WHERE p.user_id=$1 GROUP BY p.id ORDER BY p.purchased_on ASC,p.created_at ASC`,
      [userId],
    ),
    database.query<SaleRow>(
      `SELECT id,sold_on::text,description,sale_channel,sale_total_eur::text FROM pokemon_resale_sales WHERE user_id=$1 ORDER BY sold_on DESC,created_at DESC`,
      [userId],
    ),
    database.query<SaleItemRow>(
      `SELECT i.sale_id,p.series_name,p.product_name,sum(i.quantity)::text quantity,sum(i.quantity*i.unit_cost_eur)::text cost_eur FROM pokemon_resale_sale_items i JOIN pokemon_inventory_purchases p ON p.id=i.purchase_id JOIN pokemon_resale_sales s ON s.id=i.sale_id WHERE s.user_id=$1 GROUP BY i.sale_id,p.series_name,p.product_name ORDER BY p.series_name,p.product_name`,
      [userId],
    ),
  ]);
  return summarizePokemonTrading(purchaseResult.rows, saleResult.rows, itemResult.rows);
}
