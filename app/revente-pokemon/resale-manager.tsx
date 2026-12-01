"use client";
import { useState, useTransition } from "react";
import type { PokemonSale, PokemonTradingData } from "../../src/server/pokemon-resale-queries";
import { deletePokemonSaleAction } from "./actions";
import { AddPurchaseModal, DeletePurchaseModal, EditPurchaseModal } from "./purchase-modals";
import { PurchasesTable } from "./purchases-table";
import { todayInParis, type EditingPurchase } from "./resale-format";
import { AddSaleModal, EditSaleModal } from "./sale-modals";
import { SalesTable } from "./sales-table";

const sortedUnique = (names: string[]) =>
  [...new Set(names.map((name) => name.trim()).filter(Boolean))].sort((left, right) =>
    left.localeCompare(right, "fr", { sensitivity: "base" }),
  );

export function ResaleManager({ data }: { data: PokemonTradingData }) {
  const today = todayInParis();
  const knownProductNames = sortedUnique(data.purchases.map((item) => item.productName));
  const knownSeries = sortedUnique(data.purchases.map((item) => item.seriesName)).filter(
    (name) => name !== "Non classée",
  );

  const [modal, setModal] = useState<"purchase" | "sale" | null>(null);
  const [editingPurchase, setEditingPurchase] = useState<EditingPurchase | null>(null);
  const [editingSale, setEditingSale] = useState<PokemonSale | null>(null);
  const [purchaseToDelete, setPurchaseToDelete] = useState<{ id: string; name: string } | null>(null);
  const [deletingSale, startDeleteSale] = useTransition();

  const deleteSale = (sale: PokemonSale) => {
    if (confirm(`Supprimer la vente « ${sale.description} » ? Le stock sera restauré.`))
      startDeleteSale(() => deletePokemonSaleAction(sale.id));
  };

  return (
    <>
      <div className="resaleToolbar">
        <span>
          <button className="secondary" onClick={() => setModal("purchase")}>
            + Ajouter un achat
          </button>
          <button className="primary" disabled={data.products.length === 0} onClick={() => setModal("sale")}>
            + Enregistrer une vente
          </button>
        </span>
      </div>
      <div className="resaleTablesGrid">
        <SalesTable data={data} deleting={deletingSale} onEdit={setEditingSale} onDelete={deleteSale} />
        <PurchasesTable
          data={data}
          deleting={purchaseToDelete !== null}
          onEdit={setEditingPurchase}
          onDelete={setPurchaseToDelete}
        />
      </div>
      {modal === "purchase" && (
        <AddPurchaseModal
          knownSeries={knownSeries}
          knownProductNames={knownProductNames}
          today={today}
          onClose={() => setModal(null)}
        />
      )}
      {modal === "sale" && (
        <AddSaleModal products={data.products} today={today} onClose={() => setModal(null)} />
      )}
      {editingPurchase && (
        <EditPurchaseModal
          key={editingPurchase.id}
          purchase={editingPurchase}
          knownSeries={knownSeries}
          knownProductNames={knownProductNames}
          onClose={() => setEditingPurchase(null)}
        />
      )}
      {editingSale && (
        <EditSaleModal
          key={editingSale.id}
          sale={editingSale}
          products={data.products}
          onClose={() => setEditingSale(null)}
        />
      )}
      {purchaseToDelete && (
        <DeletePurchaseModal purchase={purchaseToDelete} onClose={() => setPurchaseToDelete(null)} />
      )}
    </>
  );
}
