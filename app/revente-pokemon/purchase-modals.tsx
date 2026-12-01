"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ProductAutocomplete } from "./product-autocomplete";
import {
  addPokemonPurchaseAction,
  deletePokemonPurchaseAction,
  updatePokemonPurchaseAction,
} from "./actions";
import { num, type EditingPurchase } from "./resale-format";
import { ResaleModal } from "./resale-ui";

type PurchaseItem = {
  id: string;
  purchasedOn: string;
  seriesName: string;
  productName: string;
  quantity: string;
  unitCost: string;
};

interface KnownNames {
  knownSeries: string[];
  knownProductNames: string[];
}

export function AddPurchaseModal({
  knownSeries,
  knownProductNames,
  today,
  onClose,
}: KnownNames & { today: string; onClose: () => void }) {
  const newPurchase = (): PurchaseItem => ({
    id: crypto.randomUUID(),
    purchasedOn: today,
    seriesName: "",
    productName: "",
    quantity: "1",
    unitCost: "",
  });
  const [state, action, pending] = useActionState(addPokemonPurchaseAction, {});
  const [purchases, setPurchases] = useState<PurchaseItem[]>(() => [newPurchase()]);
  useEffect(() => {
    if (state.ok) onClose();
  }, [state]);

  const updatePurchase = (id: string, key: keyof Omit<PurchaseItem, "id">, value: string) =>
    setPurchases((rows) => rows.map((row) => (row.id === id ? { ...row, [key]: value } : row)));
  const duplicatePurchase = (id: string) =>
    setPurchases((rows) => {
      const index = rows.findIndex((row) => row.id === id);
      if (index < 0) return rows;
      const copy = { ...rows[index]!, id: crypto.randomUUID() };
      return [...rows.slice(0, index + 1), copy, ...rows.slice(index + 1)];
    });

  return (
    <ResaleModal
      className="batchModal resaleModal"
      title={purchases.length === 1 ? "Ajouter un achat" : `Ajouter ${purchases.length} achats`}
      locked={pending}
      onClose={onClose}
    >
      <form action={action} className="transactionForm resaleForm">
        <input
          type="hidden"
          name="purchases"
          value={JSON.stringify(
            purchases.map(({ purchasedOn, seriesName, productName, quantity, unitCost }) => ({
              purchasedOn,
              seriesName,
              productName,
              quantity,
              unitCost,
            })),
          )}
        />
        <div className="operationTable purchaseOperationTable">
          <div className="operationTableHead">
            <span>Date d’achat</span>
            <span>Série</span>
            <span>Produit</span>
            <span>Quantité achetée</span>
            <span>Prix d’achat unitaire</span>
            <span />
          </div>
          <div className="operationList">
            {purchases.map((row) => (
              <article className="operationLine" key={row.id}>
                <label>
                  <input
                    type="date"
                    required
                    value={row.purchasedOn}
                    onChange={(event) => updatePurchase(row.id, "purchasedOn", event.target.value)}
                  />
                </label>
                <label>
                  <ProductAutocomplete
                    value={row.seriesName}
                    products={knownSeries}
                    onChange={(value) => updatePurchase(row.id, "seriesName", value)}
                    placeholder="Ex. ME6 - Règne Delta"
                    suggestionsLabel="Séries déjà enregistrées"
                    createLabel="Créer cette nouvelle série"
                    maxLength={120}
                  />
                </label>
                <label>
                  <ProductAutocomplete
                    value={row.productName}
                    products={knownProductNames}
                    onChange={(value) => updatePurchase(row.id, "productName", value)}
                    placeholder={
                      knownProductNames.length ? "Rechercher ou saisir un produit" : "Ex. Pokébox 30 ans"
                    }
                  />
                </label>
                <label>
                  <input
                    required
                    inputMode="decimal"
                    value={row.quantity}
                    onChange={(event) => updatePurchase(row.id, "quantity", event.target.value)}
                  />
                </label>
                <label>
                  <input
                    required
                    inputMode="decimal"
                    value={row.unitCost}
                    onChange={(event) => updatePurchase(row.id, "unitCost", event.target.value)}
                    placeholder="0,00"
                  />
                </label>
                <span className="lineActions">
                  <button
                    type="button"
                    className="duplicateOperation"
                    onClick={() => duplicatePurchase(row.id)}
                    aria-label="Dupliquer cet achat"
                    title="Dupliquer"
                  >
                    ⧉
                  </button>
                  <button
                    type="button"
                    className="removeOperation"
                    disabled={purchases.length === 1}
                    onClick={() => setPurchases((rows) => rows.filter((item) => item.id !== row.id))}
                  >
                    ×
                  </button>
                </span>
              </article>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="addOperation"
          onClick={() => setPurchases((rows) => [...rows, newPurchase()])}
        >
          + Ajouter un produit
        </button>
        {state.message && <p className="formError">{state.message}</p>}
        <footer>
          <div />
          <span>
            <button type="button" disabled={pending} onClick={onClose}>
              Annuler
            </button>
            <button className="primaryButton" disabled={pending}>
              {pending ? "Enregistrement…" : purchases.length === 1 ? "Enregistrer" : "Tout enregistrer"}
            </button>
          </span>
        </footer>
      </form>
    </ResaleModal>
  );
}

export function EditPurchaseModal({
  purchase,
  knownSeries,
  knownProductNames,
  onClose,
}: KnownNames & { purchase: EditingPurchase; onClose: () => void }) {
  const [state, action, pending] = useActionState(updatePokemonPurchaseAction, {});
  const [seriesName, setSeriesName] = useState(purchase.seriesName);
  const [productName, setProductName] = useState(purchase.productName);
  useEffect(() => {
    if (state.ok) onClose();
  }, [state]);

  return (
    <ResaleModal className="resaleEditModal" title="Modifier un achat" locked={pending} onClose={onClose}>
      <form action={action} className="transactionForm resaleForm">
        <input type="hidden" name="id" value={purchase.id} />
        <div className="resaleEditGrid">
          <label>
            Date d’achat
            <input type="date" name="purchasedOn" required defaultValue={purchase.purchasedOn} />
          </label>
          <label>
            Série
            <ProductAutocomplete
              name="seriesName"
              value={seriesName}
              products={knownSeries}
              onChange={setSeriesName}
              placeholder="Rechercher ou saisir une série"
              suggestionsLabel="Séries déjà enregistrées"
              createLabel="Créer cette nouvelle série"
              maxLength={120}
            />
          </label>
          <label>
            Produit
            <ProductAutocomplete
              name="productName"
              value={productName}
              products={knownProductNames}
              onChange={setProductName}
              placeholder="Rechercher ou saisir un produit"
              suggestionsLabel="Produits déjà enregistrés"
              createLabel="Créer ce nouveau produit"
            />
          </label>
          <label>
            Quantité achetée
            <input
              name="quantity"
              required
              inputMode="decimal"
              defaultValue={purchase.quantity.replace(".", ",")}
            />
          </label>
          <label>
            Prix unitaire
            <input
              name="unitCost"
              required
              inputMode="decimal"
              defaultValue={purchase.unitCostEur.replace(".", ",")}
            />
          </label>
        </div>
        {Number(purchase.soldQuantity) > 0 && (
          <p className="editStockNotice">
            Déjà vendue : {num(purchase.soldQuantity)}. La nouvelle quantité ne peut pas être inférieure.
          </p>
        )}
        {state.message && <p className="formError">{state.message}</p>}
        <footer>
          <div />
          <span>
            <button type="button" disabled={pending} onClick={onClose}>
              Annuler
            </button>
            <button className="primaryButton" disabled={pending}>
              {pending ? "Modification…" : "Enregistrer"}
            </button>
          </span>
        </footer>
      </form>
    </ResaleModal>
  );
}

export function DeletePurchaseModal({
  purchase,
  onClose,
}: {
  purchase: { id: string; name: string };
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const confirmDeletion = async () => {
    if (deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const result = await deletePokemonPurchaseAction(purchase.id);
      if (result.ok) {
        router.refresh();
        onClose();
      } else setError(result.message ?? "La suppression a échoué.");
    } catch {
      setError("La suppression a échoué. Réessaie.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ResaleModal
      className="deletePurchaseModal"
      role="alertdialog"
      eyebrow="Confirmation"
      title="Supprimer cet achat ?"
      locked={deleting}
      onClose={onClose}
    >
      <p>
        L’achat de <strong>{purchase.name}</strong> sera définitivement supprimé du stock.
      </p>
      {error && <p className="formError">{error}</p>}
      <footer>
        <button type="button" disabled={deleting} onClick={onClose}>
          Annuler
        </button>
        <button type="button" className="dangerButton" disabled={deleting} onClick={confirmDeletion}>
          {deleting ? "Suppression…" : "Supprimer"}
        </button>
      </footer>
    </ResaleModal>
  );
}
