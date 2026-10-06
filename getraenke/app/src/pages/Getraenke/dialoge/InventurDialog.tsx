import { useId, useMemo, useState } from 'react';
import type { BestandMitSorte, InventurAbweichung, InventurErgebnis, InventurZeile, Oberkategorie } from '../../../types/getraenke';
import { Button, Dialog, Field, InlineNotice, cx } from '../../../components/ui';
import t from '../../../components/ui/Table.module.css';
import { formatBestand, gruppiereNachOberkategorie, mitKopfzeilen } from '../hilfen';
import type { GruppenZustand } from '../useGruppenZustand';
import { GruppenKopf } from '../tabs/GruppenKopf';
import styles from './Dialoge.module.css';

interface InventurDialogProps {
  bestand: BestandMitSorte[];
  oberkategorien: Oberkategorie[];
  gruppen: GruppenZustand;
  onInventur: (zaehlung: InventurZeile[], notiz?: string) => Promise<InventurErgebnis>;
  onClose: () => void;
}

const diffText = (d: number) => `${d > 0 ? '+' : ''}${d}`;

/**
 * Inventur: gezählte Flaschen erfassen, Abweichungen als Buchungen festhalten.
 * Derselbe Dialog zeigt danach, was gebucht wurde.
 */
export const InventurDialog: React.FC<InventurDialogProps> = ({ bestand, oberkategorien, gruppen, onInventur, onClose }) => {
  const id = useId();
  // Mit dem aktuellen Stand vorbelegt: wer nichts ändert, bestätigt ihn.
  const [zaehlung, setZaehlung] = useState<Record<number, number | ''>>(
    () => Object.fromEntries(bestand.map(b => [b.sorte.id, b.lager])),
  );
  const [notiz, setNotiz] = useState(() => `Inventur ${new Date().toLocaleDateString('de-DE')}`);
  const [ergebnis, setErgebnis] = useState<InventurAbweichung[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const bloecke = useMemo(() => gruppiereNachOberkategorie(bestand, oberkategorien), [bestand, oberkategorien]);
  const koepfe = mitKopfzeilen(bloecke);

  const differenz = (b: BestandMitSorte) => {
    const gezaehlt = zaehlung[b.sorte.id];
    return typeof gezaehlt === 'number' ? gezaehlt - b.lager : 0;
  };

  const uebernehmen = async () => {
    const zeilen = bestand
      .map(b => ({ sorteId: b.sorte.id, flaschen: zaehlung[b.sorte.id] }))
      .filter((z): z is InventurZeile => typeof z.flaschen === 'number');
    if (zeilen.length === 0) {
      setFehler('Es wurde nichts gezählt.');
      return;
    }
    setBusy(true);
    setFehler(null);
    try {
      const antwort = await onInventur(zeilen, notiz.trim() || undefined);
      setErgebnis(antwort.abweichungen);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Inventur fehlgeschlagen');
    } finally {
      setBusy(false);
    }
  };

  if (ergebnis) {
    return (
      <Dialog
        title="Inventur gebucht"
        size="lg"
        onClose={onClose}
        footer={<Button variant="primary" onClick={onClose}>Schliessen</Button>}
      >
        {ergebnis.length === 0 ? (
          <InlineNotice tone="ok">Keine Abweichungen – der Bestand stimmt.</InlineNotice>
        ) : (
          <div className={styles.felder}>
            <p className={styles.text}>
              {ergebnis.length} Abweichung{ergebnis.length === 1 ? '' : 'en'} gebucht.
              Sie stehen als eigene Zeilen im Verlauf.
            </p>
            <div className={styles.liste}>
              <table className={t.table}>
                <thead>
                  <tr><th>Sorte</th><th className={t.num}>War</th><th className={t.num}>Gezählt</th><th className={t.num}>Diff</th></tr>
                </thead>
                <tbody>
                  {ergebnis.map(a => (
                    <tr key={a.sorteId}>
                      <td className={t.fill}><span className={t.ellipse}>{a.sorteName}</span></td>
                      <td className={t.num}>{a.vorher} Fl.</td>
                      <td className={t.num}>{a.gezaehlt} Fl.</td>
                      <td className={cx(t.num, a.differenz < 0 && t.warn)}>{diffText(a.differenz)} Fl.</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Dialog>
    );
  }

  return (
    <Dialog
      title="Inventur"
      size="lg"
      onClose={onClose}
      onSubmit={uebernehmen}
      error={fehler}
      footer={(
        <>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button type="submit" variant="primary" busy={busy}>Zählung übernehmen</Button>
        </>
      )}
    >
      <div className={styles.felder}>
        <p className={styles.text}>
          Gezählte <strong>Flaschen</strong> je Sorte eintragen – vorbelegt ist der aktuelle Stand.
          Jede Abweichung wird als eigene Buchung festgehalten, damit am Jahresende
          nachvollziehbar bleibt, wo etwas gefehlt hat.
        </p>

        <div className={styles.liste}>
          <table className={t.table}>
            <thead>
              <tr><th>Sorte</th><th className={t.num}>War</th><th className={t.num}>Gezählt</th><th className={t.num}>Diff</th></tr>
            </thead>
            {bloecke.map(block => {
              const zu = koepfe && gruppen.istZu(block.schluessel);
              const abweichend = block.eintraege.filter(b => differenz(b) !== 0).length;
              return (
                <tbody key={block.schluessel}>
                  {koepfe && (
                    <GruppenKopf
                      name={block.name}
                      zu={zu}
                      spalten={4}
                      onUmschalten={() => gruppen.umschalten(block.schluessel)}
                    >
                      {abweichend > 0 && <span>{abweichend} abweichend</span>}
                    </GruppenKopf>
                  )}
                  {!zu && block.eintraege.map(b => {
                    const gezaehlt = zaehlung[b.sorte.id];
                    const d = differenz(b);
                    return (
                        <tr key={b.sorte.id}>
                          <td className={t.fill}>
                            <span className={t.ellipse} title={b.sorte.name}>{b.sorte.name}</span>
                            <span className={t.meta}>{formatBestand(b.lager, b.sorte.flaschenProKasten)}</span>
                          </td>
                          <td className={cx(t.num, t.muted)}>{b.lager}</td>
                          <td className={t.num}>
                            <input
                              type="text"
                              inputMode="numeric"
                              className={styles.zahlFeld}
                              value={gezaehlt ?? ''}
                              placeholder="—"
                              aria-label={`Gezählte Flaschen ${b.sorte.name}`}
                              onFocus={e => e.currentTarget.select()}
                              onChange={e => {
                                const roh = e.target.value.replace(/\D/g, '');
                                // Funktional setzen: zwei Eingaben im selben Durchlauf
                                // dürfen sich nicht gegenseitig überschreiben.
                                setZaehlung(prev => ({ ...prev, [b.sorte.id]: roh === '' ? '' : parseInt(roh, 10) }));
                              }}
                            />
                          </td>
                          <td className={cx(t.num, d < 0 && t.warn)}>{d !== 0 ? diffText(d) : ''}</td>
                        </tr>
                    );
                  })}
                </tbody>
              );
            })}
          </table>
        </div>

        <Field label="Notiz" htmlFor={`${id}-notiz`}>
          <input
            id={`${id}-notiz`}
            type="text"
            maxLength={500}
            value={notiz}
            onChange={e => setNotiz(e.target.value)}
            placeholder="z.B. Jahresinventur 2026"
          />
        </Field>
      </div>
    </Dialog>
  );
};
