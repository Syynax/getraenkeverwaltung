import type { Sorte } from '../../../types/getraenke';
import { Button, IconButton } from '../../../components/ui';
import type { OffenerCode } from '../ScanTab';
import { sortenLabel } from '../hilfen';
import styles from '../ScanTab.module.css';

interface ScanOffeneCodesProps {
  offeneCodes: OffenerCode[];
  sorten: Sorte[];
  /** Sortenauswahl je offenem Code – eine pro Zeile. */
  auswahl: Record<string, number | ''>;
  onAuswahl: (code: string, wert: number | '') => void;
  busy: boolean;
  onAssign: (code: string, sorteId: number) => void;
  onVerwerfen: (code: string) => void;
  /** Öffnet das Sorten-Formular, vorbelegt aus dem Produkt-Lookup. */
  onNeueSorte: (offen: OffenerCode) => void;
}

/** Was die Produktdatenbank zu einem Code sagt – nur ein Vorschlag. */
const ProduktInfo: React.FC<{ offen: OffenerCode }> = ({ offen }) => {
  if (offen.produktLaeuft) {
    return <span className={styles.leise}><i className="fas fa-spinner fa-spin" aria-hidden="true"></i> sucht…</span>;
  }
  if (offen.produkt) {
    const meta = [offen.produkt.marke, offen.produkt.menge].filter(Boolean).join(' · ');
    return (
      <span title={`laut ${offen.produkt.quelle}`}>
        <strong>{offen.produkt.name}</strong>
        {meta && <span className={styles.leise}> · {meta}</span>}
        <span className={styles.quelle}> laut {offen.produkt.quelle}</span>
      </span>
    );
  }
  if (offen.produktFehler) {
    return (
      <span className={styles.leise}>
        <i className="fas fa-plug-circle-xmark" aria-hidden="true"></i> {offen.produktFehler}
      </span>
    );
  }
  if (offen.produktAktiv) {
    return <span className={styles.leise}>nicht gefunden – bitte selbst zuordnen</span>;
  }
  return null;
};

/**
 * Gescannte Codes, die keine Sorte kennt. Sie bleiben stehen, bis sie
 * zugeordnet oder verworfen sind – jeder einzeln.
 */
export const ScanOffeneCodes: React.FC<ScanOffeneCodesProps> = ({
  offeneCodes, sorten, auswahl, onAuswahl, busy, onAssign, onVerwerfen, onNeueSorte,
}) => (
  <section className={styles.offen} aria-labelledby="scan-offen-titel">
    <h3 id="scan-offen-titel" className={styles.offenKopf}>
      <i className="fas fa-circle-question" aria-hidden="true"></i>
      {offeneCodes.length === 1 ? '1 unbekannter Code' : `${offeneCodes.length} unbekannte Codes`}
    </h3>
    <ul className={styles.offenListe}>
      {offeneCodes.map(offen => {
        const gewaehlt = auswahl[offen.code] ?? '';
        return (
          <li key={offen.code} className={styles.offenZeile}>
            <code className={styles.offenCode}>{offen.code}</code>
            <span className={styles.offenProdukt}><ProduktInfo offen={offen} /></span>
            <div className={styles.offenZuordnung}>
              <select
                aria-label={`Sorte für Code ${offen.code}`}
                value={gewaehlt}
                onChange={e => onAuswahl(offen.code, e.target.value ? Number(e.target.value) : '')}
              >
                <option value="">— Sorte wählen —</option>
                {sorten.map(s => <option key={s.id} value={s.id}>{sortenLabel(s)}</option>)}
              </select>
              <Button
                size="sm"
                variant="primary"
                disabled={busy || gewaehlt === ''}
                title="Code der Sorte zuordnen und 1 Kasten einbuchen"
                onClick={() => { if (gewaehlt !== '') onAssign(offen.code, gewaehlt); }}
              >
                Zuordnen
              </Button>
              {/* Kein Treffer in der Liste? Dann gibt es die Sorte noch nicht. */}
              <IconButton
                icon="fa-plus"
                size="sm"
                label={offen.produkt ? 'Neue Sorte daraus anlegen – Name kommt aus dem Treffer' : 'Neue Sorte daraus anlegen'}
                disabled={busy}
                onClick={() => onNeueSorte(offen)}
              />
            </div>
            <IconButton
              icon="fa-xmark"
              size="sm"
              variant="ghost"
              label={`Code ${offen.code} verwerfen`}
              className={styles.offenWeg}
              onClick={() => onVerwerfen(offen.code)}
            />
          </li>
        );
      })}
    </ul>
  </section>
);
