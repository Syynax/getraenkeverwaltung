import type { BestandMitSorte } from '../../../types/getraenke';
import {
  Button, IconButton, InlineNotice, PriceInput, Segmented, Stepper, ViewHeader, cx,
} from '../../../components/ui';
import t from '../../../components/ui/Table.module.css';
import { formatEuro, kaestenUndRest, mitKopfzeilen } from '../hilfen';
import type { Einkauf, EinkaufsBlock } from '../useEinkauf';
import type { GruppenZustand } from '../useGruppenZustand';
import { GruppenKopf } from './GruppenKopf';
import styles from './EinkaufTab.module.css';

const SPALTEN = 6;

interface EinkaufTabProps {
  bestand: BestandMitSorte[];
  einkauf: Einkauf;
  gruppen: GruppenZustand;
  busy: boolean;
  fehler: string | null;
  onVerbuchen: () => void;
  onKopieren: () => void;
  onDrucken: () => void;
}

type Filter = 'nachbestellen' | 'alle';

/** Lagerstand kurz: „2 K +3". */
const lagerKurz = (b: BestandMitSorte) => {
  const { kaesten, rest } = kaestenUndRest(b.lager, b.sorte.flaschenProKasten);
  return `${kaesten} K${rest > 0 ? ` +${rest}` : ''}`;
};

/**
 * Einkauf erfassen: Mengen und Preise je Marke, nach Oberkategorien geblockt.
 * Über jeder Gruppe steht, wie viele Kästen noch zu verteilen sind.
 */
export const EinkaufTab: React.FC<EinkaufTabProps> = ({
  bestand, einkauf, gruppen, busy, fehler, onVerbuchen, onKopieren, onDrucken,
}) => {
  const koepfe = mitKopfzeilen(einkauf.bloecke);
  const listeLeer = einkauf.zeilen.length === 0;

  // Desktop: klein in der Kopfzeile. Handy: eigene Zeile über die volle Breite.
  const filter = (handy: boolean) => (
    <Segmented<Filter>
      label="Welche Sorten"
      value={einkauf.nurNachbestellen ? 'nachbestellen' : 'alle'}
      onChange={wert => einkauf.setNurNachbestellen(wert === 'nachbestellen')}
      options={[
        { value: 'nachbestellen', label: `Nachbestellen (${einkauf.offen.length})` },
        { value: 'alle', label: `Alle (${bestand.length})` },
      ]}
      size={handy ? 'md' : 'sm'}
      block={handy}
    />
  );

  const aktionen = (
    <>
      <span className={t.nurDesktop}>{filter(false)}</span>
      <IconButton icon="fa-copy" label="Einkaufsliste kopieren" size="sm" onClick={onKopieren} disabled={listeLeer} />
      <IconButton icon="fa-print" label="Einkaufsliste drucken" size="sm" onClick={onDrucken} disabled={listeLeer} />
      <Button variant="ghost" size="sm" className={t.nurDesktop} onClick={einkauf.zuruecksetzen} disabled={busy}>
        Zurücksetzen
      </Button>
      <IconButton
        icon="fa-eraser"
        label="Alle Mengen auf 0 zurücksetzen"
        variant="ghost"
        size="sm"
        className={t.nurHandy}
        onClick={einkauf.zuruecksetzen}
        disabled={busy}
      />
    </>
  );

  const kopfInfo = (block: EinkaufsBlock, zu: boolean) => (
    <>
      {block.bedarf && (block.offen > 0 ? (
        <span className={styles.bedarfOffen}>
          noch {block.offen} von {block.bedarf.empfohleneBestellung} K zu verteilen
        </span>
      ) : (
        <span className={styles.bedarfErledigt}>
          <i className="fas fa-check" aria-hidden="true"></i> {block.bedarf.empfohleneBestellung} K verteilt
        </span>
      ))}
      {zu && block.erfasst > 0 && <span>· {block.erfasst} K erfasst</span>}
    </>
  );

  return (
    <>
      <ViewHeader title="Einkauf" actions={aktionen}>
        <div className={t.nurHandy}>{filter(true)}</div>
      </ViewHeader>

      {bestand.length === 0 ? (
        <div className={t.empty}>Keine Sorten vorhanden. Lege zuerst eine Sorte an.</div>
      ) : einkauf.sichtbar.length === 0 ? (
        <div className={t.empty}>
          Nichts nachzubestellen. Über <strong>Alle</strong> kommst du trotzdem an jede Sorte.
        </div>
      ) : (
        <table className={t.table}>
          <thead>
            <tr>
              <th>Sorte</th>
              <th className={cx(t.num, t.wide)}>Lager</th>
              <th className={cx(t.num, t.wide)}>Empf.</th>
              <th className={styles.mitte}>Kästen</th>
              <th className={t.num}>€/K</th>
              <th className={cx(t.num, t.wide)}>Summe</th>
            </tr>
          </thead>
          {einkauf.bloecke.map(block => {
            const zu = koepfe && gruppen.istZu(block.schluessel);
            return (
              <tbody key={block.schluessel}>
                {koepfe && (
                  <GruppenKopf
                    name={block.name}
                    zu={zu}
                    spalten={SPALTEN}
                    onUmschalten={() => gruppen.umschalten(block.schluessel)}
                  >
                    {kopfInfo(block, zu)}
                  </GruppenKopf>
                )}
                {!zu && block.eintraege.map(b => {
                  const zeile = einkauf.zeile(b);
                  const empf = einkauf.empfehlungJeSorte.get(b.sorte.id) ?? 0;
                  return (
                    <tr key={b.sorte.id} className={zeile.menge > 0 ? t.aktiv : undefined}>
                      <td className={t.fill}>
                        <span className={styles.name} title={b.sorte.name}>{b.sorte.name}</span>
                        <span className={cx(t.meta, t.nurHandy)}>
                          Lager {lagerKurz(b)}{empf > 0 ? ` · empf. ${empf}` : ''}
                        </span>
                      </td>
                      <td className={cx(t.num, t.wide, t.muted)}>{lagerKurz(b)}</td>
                      <td className={cx(t.num, t.wide)}>{empf > 0 ? empf : '–'}</td>
                      <td className={styles.mitte}>
                        {/* Stepper statt Zahlenfeld: im Markt einhändig bedienbar. */}
                        <Stepper
                          label={`Kästen ${b.sorte.name}`}
                          minusLabel="Ein Kasten weniger"
                          plusLabel="Ein Kasten mehr"
                          value={zeile.menge}
                          onChange={menge => einkauf.setzeZeile(b, { menge })}
                          onStep={delta => einkauf.aendereMenge(b, delta)}
                        />
                      </td>
                      <td className={t.num}>
                        <PriceInput
                          schmal
                          label={`Preis je Kasten ${b.sorte.name}`}
                          value={zeile.preis}
                          onChange={preis => { if (preis !== '') einkauf.setzeZeile(b, { preis }); }}
                        />
                      </td>
                      <td className={cx(t.num, t.wide)}>
                        {zeile.menge > 0 ? formatEuro(zeile.menge * zeile.preis) : '–'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            );
          })}
        </table>
      )}

      {bestand.length > 0 && (
        <div className={styles.fuss}>
          {fehler && <InlineNotice tone="error" className={styles.fussFehler}>{fehler}</InlineNotice>}
          <div className={styles.fussZeile}>
            <div className={styles.summen}>
              <strong>{einkauf.summeKaesten} K · {formatEuro(einkauf.summe)}</strong>
              <span>
                {einkauf.anzahl} {einkauf.anzahl === 1 ? 'Sorte' : 'Sorten'}
                {einkauf.offenGruppen > 0 && ` · ${einkauf.offenGruppen} K Gruppenbedarf offen`}
              </span>
            </div>
            <Button
              variant="primary"
              icon="fa-check"
              busy={busy}
              disabled={einkauf.anzahl === 0}
              onClick={onVerbuchen}
            >
              {busy ? 'Verbuche…' : 'Verbuchen'}
            </Button>
          </div>
        </div>
      )}
    </>
  );
};
