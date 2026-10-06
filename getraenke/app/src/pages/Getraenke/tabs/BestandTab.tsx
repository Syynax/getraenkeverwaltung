import { useMemo } from 'react';
import type { BestandMitSorte, Einkaufsliste, OberkategorieMitBestand } from '../../../types/getraenke';
import { Button, IconButton, ViewHeader, cx } from '../../../components/ui';
import t from '../../../components/ui/Table.module.css';
import { formatDecimal, formatKaesten, gruppiereNachOberkategorie, kaestenUndRest, mitKopfzeilen } from '../hilfen';
import type { GruppenZustand } from '../useGruppenZustand';
import { GruppenKopf } from './GruppenKopf';
import styles from './BestandTab.module.css';

const SPALTEN = 8;

interface BestandTabProps {
  bestand: BestandMitSorte[];
  oberkategorien: OberkategorieMitBestand[];
  einkaufsliste: Einkaufsliste;
  gruppen: GruppenZustand;
  /** Sorten, deren ±1 gerade unterwegs ist. */
  pending: ReadonlySet<number>;
  onSchnell: (b: BestandMitSorte, typ: 'eingang' | 'ausgang') => void;
  onDetail: (sorteId: number) => void;
  onInventur: () => void;
  onOberkategorien: () => void;
  onNeueSorte: () => void;
}

/** Lagerbestand als eine dichte Tabelle, nach Oberkategorien geblockt. */
export const BestandTab: React.FC<BestandTabProps> = ({
  bestand, oberkategorien, einkaufsliste, gruppen, pending,
  onSchnell, onDetail, onInventur, onOberkategorien, onNeueSorte,
}) => {
  const bloecke = useMemo(() => gruppiereNachOberkategorie(bestand, oberkategorien), [bestand, oberkategorien]);
  const koepfe = mitKopfzeilen(bloecke);
  const empfehlung = useMemo(
    () => new Map(einkaufsliste.sorten.map(e => [e.sorte.id, e.empfohleneBestellung])),
    [einkaufsliste],
  );
  const gruppenBedarf = useMemo(
    () => new Map(einkaufsliste.gruppen.map(g => [g.oberkategorie.id, g.empfohleneBestellung])),
    [einkaufsliste],
  );

  const aktionen = (
    <>
      <Button size="sm" icon="fa-clipboard-check" className={t.nurDesktop} onClick={onInventur} disabled={bestand.length === 0}>
        Inventur
      </Button>
      <Button size="sm" icon="fa-layer-group" className={t.nurDesktop} onClick={onOberkategorien}>
        Oberkategorien
      </Button>
      <Button size="sm" variant="primary" icon="fa-plus" className={t.nurDesktop} onClick={onNeueSorte}>
        Neue Sorte
      </Button>
      <IconButton icon="fa-clipboard-check" label="Inventur" className={t.nurHandy} onClick={onInventur} disabled={bestand.length === 0} />
      <IconButton icon="fa-plus" label="Neue Sorte" variant="primary" className={t.nurHandy} onClick={onNeueSorte} />
    </>
  );

  return (
    <>
      <ViewHeader title="Bestand" meta={`${bestand.length} Sorten`} actions={aktionen} />

      {bestand.length === 0 ? (
        <div className={t.empty}>
          <p>Noch keine Sorten.</p>
          <Button variant="primary" icon="fa-plus" onClick={onNeueSorte}>Sorte anlegen</Button>
        </div>
      ) : (
        <table className={t.table}>
          <thead>
            <tr>
              <th>Sorte</th>
              <th className={t.wide}>Kategorie</th>
              <th className={t.num}>Lager / Soll</th>
              <th className={cx(t.num, t.wide)}>Bestellen</th>
              <th className={cx(t.num, t.wide)}>Fl/K</th>
              <th className={cx(t.num, t.wide)}>EK €</th>
              <th className={cx(t.num, t.wide)}>VK €</th>
              <th className={t.stepperCell}><span className={t.versteckt}>Schnellbuchung</span></th>
            </tr>
          </thead>
          {bloecke.map(block => {
            const zu = koepfe && gruppen.istZu(block.schluessel);
            const bedarf = block.id !== null ? gruppenBedarf.get(block.id) ?? 0 : 0;
            return (
              <tbody key={block.schluessel}>
                {koepfe && (
                  <GruppenKopf
                    name={block.name}
                    zu={zu}
                    spalten={SPALTEN}
                    onUmschalten={() => gruppen.umschalten(block.schluessel)}
                  >
                    {/* Summe und Warnung bleiben auch zugeklappt sichtbar. */}
                    <span className={block.unterWarnschwelle ? styles.gruppeWarn : undefined}>
                      {block.unterWarnschwelle && (
                        <i className="fas fa-triangle-exclamation" aria-label="Unter der Warnschwelle"></i>
                      )}
                      {' '}{formatKaesten(block.kaesten)} K
                    </span>
                    {block.warnschwelle > 0 && <span className={t.leise}>· Warn {block.warnschwelle}</span>}
                    {bedarf > 0 && (
                      <span title={`${bedarf} Kästen nachbestellen`}>
                        <i className="fas fa-cart-shopping" aria-hidden="true"></i> {bedarf}
                      </span>
                    )}
                  </GruppenKopf>
                )}
                {!zu && block.eintraege.map(b => (
                  <BestandZeile
                    key={b.sorte.id}
                    b={b}
                    empfohlen={empfehlung.get(b.sorte.id) ?? 0}
                    busy={pending.has(b.sorte.id)}
                    onSchnell={onSchnell}
                    onDetail={onDetail}
                  />
                ))}
              </tbody>
            );
          })}
        </table>
      )}
    </>
  );
};

interface BestandZeileProps {
  b: BestandMitSorte;
  empfohlen: number;
  busy: boolean;
  onSchnell: (b: BestandMitSorte, typ: 'eingang' | 'ausgang') => void;
  onDetail: (sorteId: number) => void;
}

const BestandZeile: React.FC<BestandZeileProps> = ({ b, empfohlen, busy, onSchnell, onDetail }) => {
  const { sorte } = b;
  const fpk = sorte.flaschenProKasten;
  const { kaesten, rest } = kaestenUndRest(b.lager, fpk);
  return (
    <tr className={t.clickable} onClick={() => onDetail(sorte.id)}>
      <td className={t.fill}>
        <span className={styles.nameZeile}>
          <button
            type="button"
            className={t.rowLink}
            title={sorte.name}
            onClick={e => { e.stopPropagation(); onDetail(sorte.id); }}
          >
            {sorte.name}
          </button>
          {empfohlen > 0 && (
            <span className={cx(styles.marker, t.nurHandy)} title={`${empfohlen} Kästen nachbestellen`}>
              <i className="fas fa-cart-shopping" aria-hidden="true"></i> {empfohlen}
            </span>
          )}
        </span>
      </td>
      <td className={cx(t.wide, t.muted)}>{sorte.kategorie === 'alkoholfrei' ? 'Alkoholfrei' : 'Alkoholisch'}</td>
      <td className={cx(t.num, b.unterWarnschwelle && t.warn)}>
        {kaesten}
        {rest > 0 && <small className={styles.rest}> +{rest} Fl</small>}
        <span className={styles.soll}> / {sorte.sollBestand > 0 ? sorte.sollBestand : '–'}</span>
      </td>
      <td className={cx(t.num, t.wide)}>{empfohlen > 0 ? empfohlen : '–'}</td>
      <td className={cx(t.num, t.wide, t.muted)}>{fpk}</td>
      <td className={cx(t.num, t.wide, t.muted)}>{sorte.einkaufspreis > 0 ? formatDecimal(sorte.einkaufspreis) : '–'}</td>
      <td className={cx(t.num, t.wide, t.muted)}>{sorte.verkaufspreis > 0 ? formatDecimal(sorte.verkaufspreis) : '–'}</td>
      <td className={t.stepperCell} onClick={e => e.stopPropagation()} aria-busy={busy || undefined}>
        <span className={t.plusMinus}>
          <IconButton
            icon="fa-minus"
            label={`1 Kasten ${sorte.name} entnehmen`}
            disabled={busy || b.lager < fpk}
            onClick={() => onSchnell(b, 'ausgang')}
          />
          <IconButton
            icon="fa-plus"
            label={`1 Kasten ${sorte.name} einbuchen`}
            disabled={busy}
            onClick={() => onSchnell(b, 'eingang')}
          />
        </span>
      </td>
    </tr>
  );
};
