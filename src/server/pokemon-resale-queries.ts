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

// Le schéma est géré uniquement par db/migrations (appliquées au déploiement).
export async function getPokemonTradingData(userId: string): Promise<PokemonTradingData> {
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
