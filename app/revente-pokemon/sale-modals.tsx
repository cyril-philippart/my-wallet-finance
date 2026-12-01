"use client";
import { useActionState, useEffect, useState } from "react";
import type { PokemonSale, PokemonStockProduct } from "../../src/server/pokemon-resale-queries";
import { addPokemonSaleAction, updatePokemonSaleAction } from "./actions";
import { newSaleItem, num, type SaleItem } from "./resale-format";
import { ResaleModal } from "./resale-ui";

const itemsPayload = (items: SaleItem[]) =>
  JSON.stringify(
    items.map(({ seriesName, productName, quantity }) => ({ seriesName, productName, quantity })),
  );

/** Composition d'une vente : produits pris dans le stock et quantités. */
function SaleItemsEditor({
  items,
  products,
  showAvailability,
  onChange,
}: {
  items: SaleItem[];
  products: PokemonStockProduct[];
  showAvailability: boolean;
  onChange: (update: (items: SaleItem[]) => SaleItem[]) => void;
}) {
  const [openSelect, setOpenSelect] = useState<string | null>(null);
  const updateItem = (id: string, patch: Partial<SaleItem>) =>
    onChange((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  return (
    <>
      <div className="saleItemTable">
        <div className="saleItemHead">
          <span>Produit pris dans le stock</span>
          <span>Quantité vendue</span>
          <span />
        </div>
        {items.map((row) => (
          <article key={row.id}>
            <div className={`productPicker${openSelect === row.id ? " open" : ""}`}>
              <button
                type="button"
                className="productPickerTrigger"
                onClick={() => setOpenSelect((current) => (current === row.id ? null : row.id))}
              >
                <span>{row.productName ? `${row.productName} · ${row.seriesName}` : "Sélectionner"}</span>
                <i aria-hidden="true" />
              </button>
              {openSelect === row.id && (
                <div className="productPickerMenu">
                  {products.map((product) => (
                    <button
                      type="button"
                      key={`${product.seriesName}-${product.productName}`}
                      onClick={() => {
                        updateItem(row.id, {
                          seriesName: product.seriesName,
                          productName: product.productName,
                        });
                        setOpenSelect(null);
                      }}
                    >
                      <b>{product.productName}</b>
                      <em>{product.seriesName}</em>
                      {showAvailability && (
                        <small>
                          {num(product.remainingQuantity)} disponible
                          {Number(product.remainingQuantity) > 1 ? "s" : ""}
                        </small>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              required
              inputMode="decimal"
              value={row.quantity}
              onChange={(event) => updateItem(row.id, { quantity: event.target.value })}
            />
            <button
              type="button"
              className="removeOperation"
              disabled={items.length === 1}
              onClick={() => onChange((rows) => rows.filter((item) => item.id !== row.id))}
            >
              ×
            </button>
          </article>
        ))}
      </div>
      <button
        type="button"
        className="addOperation"
        onClick={() => onChange((rows) => [...rows, newSaleItem()])}
      >
        + Ajouter un produit au lot
      </button>
    </>
  );
}

function SaleMetaFields({
  soldOn,
  description,
  saleChannel,
  saleTotal,
}: {
  soldOn: string;
  description?: string;
  saleChannel: string;
  saleTotal?: string;
}) {
  return (
    <div className="saleMeta">
      <label>
        Date de vente
        <input type="date" name="soldOn" required defaultValue={soldOn} />
      </label>
      <label>
        Description ou lien Vinted
        <input
          name="description"
          required
          maxLength={1000}
          {...(description === undefined
            ? { placeholder: "https://www.vinted.fr/items/..." }
            : { defaultValue: description })}
        />
      </label>
      <label>
        Canal de vente
        <select name="saleChannel" required defaultValue={saleChannel}>
          <option value="VINTED">Vinted</option>
          <option value="PHYSICAL">Physique</option>
        </select>
      </label>
      <label>
        Prix de vente total
        <input
          name="saleTotal"
          required
          inputMode="decimal"
          {...(saleTotal === undefined ? { placeholder: "0,00" } : { defaultValue: saleTotal })}
        />
      </label>
    </div>
  );
}

export function AddSaleModal({
  products,
  today,
  onClose,
}: {
  products: PokemonStockProduct[];
  today: string;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(addPokemonSaleAction, {});
  const [items, setItems] = useState<SaleItem[]>(() => [newSaleItem()]);
  useEffect(() => {
    if (state.ok) onClose();
  }, [state]);

  return (
    <ResaleModal
      className="batchModal resaleModal"
      title="Enregistrer une vente"
      locked={pending}
      onClose={onClose}
    >
      <form action={action} className="transactionForm resaleForm">
        <input type="hidden" name="items" value={itemsPayload(items)} />
        <SaleMetaFields soldOn={today} saleChannel="VINTED" />
        <SaleItemsEditor items={items} products={products} showAvailability onChange={setItems} />
        {state.message && <p className="formError">{state.message}</p>}
        <footer>
          <div />
          <span>
            <button type="button" disabled={pending} onClick={onClose}>
              Annuler
            </button>
            <button className="primaryButton" disabled={pending || items.some((item) => !item.productName)}>
              {pending ? "Enregistrement…" : "Enregistrer la vente"}
            </button>
          </span>
        </footer>
      </form>
    </ResaleModal>
  );
}

export function EditSaleModal({
  sale,
  products,
  onClose,
}: {
  sale: PokemonSale;
  products: PokemonStockProduct[];
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(updatePokemonSaleAction, {});
  const [items, setItems] = useState<SaleItem[]>(() =>
    sale.items.map((item) => ({
      id: crypto.randomUUID(),
      seriesName: item.seriesName,
      productName: item.productName,
      quantity: item.quantity,
    })),
  );
  useEffect(() => {
    if (state.ok) onClose();
  }, [state]);

  return (
    <ResaleModal
      className="batchModal resaleModal"
      title="Modifier la vente"
      locked={pending}
      onClose={onClose}
    >
      <form action={action} className="transactionForm resaleForm">
        <input type="hidden" name="id" value={sale.id} />
        <input type="hidden" name="items" value={itemsPayload(items)} />
        <SaleMetaFields
          soldOn={sale.soldOn}
          description={sale.description}
          saleChannel={sale.saleChannel}
          saleTotal={sale.saleTotalEur.replace(".", ",")}
        />
        <SaleItemsEditor items={items} products={products} showAvailability={false} onChange={setItems} />
        {state.message && <p className="formError">{state.message}</p>}
        <footer>
          <div />
          <span>
            <button type="button" disabled={pending} onClick={onClose}>
              Annuler
            </button>
            <button className="primaryButton" disabled={pending || items.some((item) => !item.productName)}>
              {pending ? "Modification…" : "Enregistrer"}
            </button>
          </span>
        </footer>
      </form>
    </ResaleModal>
  );
}
