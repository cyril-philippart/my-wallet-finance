import type { ReactNode } from "react";

export type AccordionFigure = { text: ReactNode; tone?: string };
export type AccordionItem = {
  key: string;
  logo: string;
  name: string;
  /** Valeur affichée sous le nom (valeur actuelle ou total acheté). */
  value: string;
  /** Chiffre principal à droite (performance totale, répartition…). */
  headline: AccordionFigure;
  /** Chiffre secondaire sous le principal (variation du jour…). */
  subline?: AccordionFigure | undefined;
  details: [label: string, value: ReactNode, tone?: string][];
  action?: ReactNode;
  /** Petite mention à gauche du bouton d'action (code de cotation…). */
  footnote?: ReactNode;
};

/**
 * Version téléphone des tableaux d'actifs : une ligne repliable par actif,
 * pour éviter le défilement horizontal. Masquée sur grand écran.
 */
export function AssetAccordion({ items, total }: { items: AccordionItem[]; total?: AccordionItem }) {
  return (
    <div className="assetAccordion">
      {items.map((item) => (
        <details key={item.key}>
          <AccordionSummary item={item} />
          <dl>
            {item.details.map(([label, value, tone]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={tone}>{value}</dd>
              </div>
            ))}
          </dl>
          {(item.action || item.footnote) && (
            <div className="assetAccordionAction">
              <small>{item.footnote}</small>
              {item.action}
            </div>
          )}
        </details>
      ))}
      {total && (
        <div className="assetAccordionTotal">
          <AccordionSummary item={total} static />
        </div>
      )}
    </div>
  );
}

function AccordionSummary({ item, static: isStatic = false }: { item: AccordionItem; static?: boolean }) {
  const content = (
    <>
      <span className="assetLogo">{item.logo}</span>
      <span className="assetAccordionName">
        <b>{item.name}</b>
        <small>{item.value}</small>
      </span>
      <span className="assetAccordionFigures">
        <b className={item.headline.tone}>{item.headline.text}</b>
        {item.subline && <small className={item.subline.tone}>{item.subline.text}</small>}
      </span>
      {!isStatic && <i aria-hidden="true" />}
    </>
  );
  return isStatic ? (
    <div className="assetAccordionSummary">{content}</div>
  ) : (
    <summary className="assetAccordionSummary">{content}</summary>
  );
}
