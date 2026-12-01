"use client";
import { useState } from "react";
import { SortableTable } from "../sortable-table";
import type { PokemonSale, PokemonTradingData } from "../../src/server/pokemon-resale-queries";
import { eur, isWebLink, num, profitClass, shortDate } from "./resale-format";
import { RESALE_PAGE_SIZE, TablePagination } from "./resale-ui";

export function SalesTable({
  data,
  deleting,
  onEdit,
  onDelete,
}: {
  data: PokemonTradingData;
  deleting: boolean;
  onEdit: (sale: PokemonSale) => void;
  onDelete: (sale: PokemonSale) => void;
}) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(data.sales.length / RESALE_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleSales = data.sales.slice((currentPage - 1) * RESALE_PAGE_SIZE, currentPage * RESALE_PAGE_SIZE);
  const salesCostTotal = data.sales.reduce((total, sale) => total + Number(sale.costTotalEur), 0);

  return (
    <details className="tradingSection resaleDataAccordion" open>
      <summary>
        <div>
          <p className="eyebrow">Historique</p>
          <h2>
            Ventes <span className="sectionCount">{data.sales.length}</span>
          </h2>
        </div>
        <i aria-hidden="true" />
      </summary>
      {data.sales.length === 0 ? (
        <div className="emptyState">
          <strong>Aucune vente enregistrée</strong>
          <span>Les ventes à l’unité et les lots apparaîtront ici.</span>
        </div>
      ) : (
        <>
          <SortableTable className="resaleTable salesHistoryTable sortableStockTable">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Canal</th>
                  <th>Détail vente</th>
                  <th>Composition</th>
                  <th>Coût d’achat</th>
                  <th>Prix de vente</th>
                  <th>Bénéfice / perte</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visibleSales.map((sale) => (
                  <tr key={sale.id}>
                    <td>{shortDate(sale.soldOn)}</td>
                    <td>
                      <span className={`saleChannel saleChannel-${sale.saleChannel.toLowerCase()}`}>
                        {sale.saleChannel === "VINTED" ? "Vinted" : "Physique"}
                      </span>
                    </td>
                    <td>
                      {isWebLink(sale.description) ? (
                        <a
                          className="saleExternalLink"
                          href={sale.description}
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          Link
                        </a>
                      ) : (
                        <b>{sale.description}</b>
                      )}
                    </td>
                    <td>
                      <ul className="saleComposition">
                        {sale.items.map((item) => (
                          <li key={`${item.seriesName}-${item.productName}`}>
                            {num(item.quantity)} × {item.productName} <small>· {item.seriesName}</small>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td>{eur(sale.costTotalEur)}</td>
                    <td>{eur(sale.saleTotalEur)}</td>
                    <td className={profitClass(sale.profitEur)}>
                      <b>{eur(sale.profitEur)}</b>
                    </td>
                    <td>
                      <span className="saleRowActions">
                        <button
                          type="button"
                          className="editSaleButton"
                          title="Modifier la vente"
                          aria-label="Modifier la vente"
                          onClick={() => onEdit(sale)}
                        >
                          Modifier
                        </button>
                        <button
                          className="deleteOperationButton"
                          disabled={deleting}
                          title="Supprimer la vente"
                          aria-label="Supprimer la vente"
                          onClick={() => onDelete(sale)}
                        >
                          ×
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td />
                  <td />
                  <td />
                  <td>{eur(String(salesCostTotal))}</td>
                  <td>{eur(data.revenueEur)}</td>
                  <td className={profitClass(data.profitEur)}>{eur(data.profitEur)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </SortableTable>
          <TablePagination
            label="Pagination des ventes"
            page={currentPage}
            pageCount={pageCount}
            onChange={setPage}
          />
        </>
      )}
    </details>
  );
}
