"use client";
import { Fragment, useState } from "react";
import { SortableTable } from "../sortable-table";
import type { PokemonTradingData } from "../../src/server/pokemon-resale-queries";
import { eur, num, shortDate, type EditingPurchase } from "./resale-format";
import { RESALE_PAGE_SIZE, TablePagination } from "./resale-ui";

export function PurchasesTable({
  data,
  deleting,
  onEdit,
  onDelete,
}: {
  data: PokemonTradingData;
  deleting: boolean;
  onEdit: (purchase: EditingPurchase) => void;
  onDelete: (purchase: { id: string; name: string }) => void;
}) {
  const [page, setPage] = useState(1);
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(() => new Set());
  const pageCount = Math.max(1, Math.ceil(data.purchases.length / RESALE_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visiblePurchases = data.purchases.slice(
    (currentPage - 1) * RESALE_PAGE_SIZE,
    currentPage * RESALE_PAGE_SIZE,
  );
  const purchaseCount = data.purchases.reduce((total, row) => total + row.lots.length, 0);
  const purchasedQuantity = data.purchases.reduce((total, row) => total + Number(row.quantity), 0);
  const toggleProduct = (id: string) =>
    setExpandedProducts((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const lotActions = (lot: { id: string }, edit: () => void, name: string, className: string) => (
    <span className={className}>
      <button type="button" title="Modifier cet achat" aria-label="Modifier cet achat" onClick={edit}>
        Modifier
      </button>
      <button
        type="button"
        className="danger"
        title="Supprimer cet achat"
        aria-label="Supprimer cet achat"
        disabled={deleting}
        onClick={() => onDelete({ id: lot.id, name })}
      >
        Supprimer
      </button>
    </span>
  );

  return (
    <details className="tradingSection resaleDataAccordion" open>
      <summary>
        <div>
          <p className="eyebrow">Achats</p>
          <h2>
            Achat <span className="sectionCount">{purchaseCount}</span>
          </h2>
        </div>
        <i aria-hidden="true" />
      </summary>
      {data.purchases.length === 0 ? (
        <div className="emptyState">
          <strong>Aucun achat enregistré</strong>
          <span>Ajoute tes produits Pokémon pour constituer ton stock.</span>
        </div>
      ) : (
        <>
          <SortableTable className="resaleTable stockTable sortableStockTable">
            <table>
              <thead>
                <tr>
                  <th>Date d’achat</th>
                  <th>Série</th>
                  <th>Produit</th>
                  <th>Quantité achetée</th>
                  <th>Coût unitaire moyen</th>
                  <th>Total acheté</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visiblePurchases.map((row) => {
                  const expanded = expandedProducts.has(row.id);
                  const firstLot = row.lots[0];
                  return (
                    <Fragment key={row.id}>
                      <tr className="stockSummaryRow">
                        <td>{shortDate(row.purchasedOn)}</td>
                        <td>
                          <b>{row.seriesName}</b>
                        </td>
                        <td>
                          {row.lots.length > 1 ? (
                            <button
                              type="button"
                              className={`stockAccordionTrigger${expanded ? " open" : ""}`}
                              onClick={() => toggleProduct(row.id)}
                            >
                              <i aria-hidden="true" />
                              <span>
                                <b>{row.productName}</b>
                                <small>{row.lots.length} achats</small>
                              </span>
                            </button>
                          ) : (
                            <span className="singlePurchaseProduct">
                              <b>{row.productName}</b>
                              <small>1 achat</small>
                            </span>
                          )}
                        </td>
                        <td>{num(row.quantity)}</td>
                        <td>{eur(row.unitCostEur)}</td>
                        <td>
                          <b>{eur(String(Number(row.quantity) * Number(row.unitCostEur)))}</b>
                        </td>
                        <td>
                          {row.lots.length === 1 &&
                            firstLot &&
                            lotActions(
                              firstLot,
                              () => onEdit({ ...firstLot, productName: row.productName }),
                              row.productName,
                              "stockLotActions singlePurchaseActions",
                            )}
                        </td>
                      </tr>
                      {expanded && row.lots.length > 1 && (
                        <tr className="stockLotsRow">
                          <td colSpan={7}>
                            <div className="stockLots">
                              <header>
                                <span>Date</span>
                                <span>Quantité</span>
                                <span>Prix unitaire</span>
                                <span>Total acheté</span>
                                <span>Actions</span>
                              </header>
                              {row.lots.map((lot) => (
                                <article key={lot.id}>
                                  <span>{shortDate(lot.purchasedOn)}</span>
                                  <span>{num(lot.quantity)}</span>
                                  <span>{eur(lot.unitCostEur)}</span>
                                  <span>{eur(String(Number(lot.quantity) * Number(lot.unitCostEur)))}</span>
                                  {lotActions(
                                    lot,
                                    () => onEdit({ ...lot, productName: row.productName }),
                                    row.productName,
                                    "stockLotActions",
                                  )}
                                </article>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td />
                  <td />
                  <td>{num(String(purchasedQuantity))}</td>
                  <td>—</td>
                  <td>{eur(data.purchasedTotalEur)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </SortableTable>
          <TablePagination
            label="Pagination des achats"
            page={currentPage}
            pageCount={pageCount}
            onChange={setPage}
          />
        </>
      )}
    </details>
  );
}
