import { useEffect, useMemo, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend,
  type ChartData, type ChartOptions,
} from 'chart.js';
import type { BuchungMitName, Kassenbericht, VerbrauchsStatistik } from '../../../types/getraenke';
import { Button, IconButton, InlineNotice, ViewHeader, cx } from '../../../components/ui';
import t from '../../../components/ui/Table.module.css';
import type { Theme } from '../../../hooks/useTheme';
import { useChartColors, type ChartFarben } from '../../../hooks/useChartColors';
import { buchungTypLabel, formatDatumKurz, formatEuro, formatMonat, mengeText } from '../hilfen';
import styles from './AuswertungTab.module.css';

// Chart.js nur hier – die übrige App braucht es nicht.
ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);
ChartJS.defaults.font.size = 11;
// Canvas kennt kein 'inherit' – also die Schrift der Seite übernehmen.
ChartJS.defaults.font.family = getComputedStyle(document.documentElement).fontFamily;

interface AuswertungTabProps {
  buchungen: BuchungMitName[];
  statistik: VerbrauchsStatistik | null;
  kassenbericht: Kassenbericht | null;
  stale: boolean;
  laedt: boolean;
  fehler: string | null;
  onLaden: () => void;
  theme: Theme;
  onStornieren: (b: BuchungMitName) => Promise<void>;
  onZurueck: () => void;
}

const optionen = (farben: ChartFarben, euro: boolean): ChartOptions<'bar'> => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: {
    legend: { position: 'top', labels: { color: farben.text, boxWidth: 10, boxHeight: 10 } },
  },
  scales: {
    x: { ticks: { color: farben.text }, grid: { color: farben.gitter } },
    y: {
      beginAtZero: true,
      ticks: euro ? { color: farben.text, callback: v => `${v} €` } : { color: farben.text, stepSize: 1 },
      grid: { color: farben.gitter },
    },
  },
});

const balken = (
  farben: ChartFarben, labels: string[],
  a: { label: string; data: number[] }, b: { label: string; data: number[] },
): ChartData<'bar'> => ({
  labels,
  datasets: [
    { ...a, backgroundColor: farben.a, borderRadius: 0 },
    { ...b, backgroundColor: farben.b, borderRadius: 0 },
  ],
});

/** Kasse, Verbrauch und die letzten Buchungen – lädt Statistik und Kasse erst beim Öffnen. */
export const AuswertungTab: React.FC<AuswertungTabProps> = ({
  buchungen, statistik, kassenbericht, stale, laedt, fehler, onLaden, theme, onStornieren, onZurueck,
}) => {
  const farben = useChartColors(theme);
  const [storniert, setStorniert] = useState<number | null>(null);

  useEffect(() => {
    if (stale) onLaden();
  }, [stale, onLaden]);

  const verbrauch = useMemo(() => (statistik && statistik.gesamt.length > 0
    ? balken(farben, statistik.gesamt.map(g => formatMonat(g.monat)),
      { label: 'Eingang (Kästen)', data: statistik.gesamt.map(g => g.eingang) },
      { label: 'Ausgang (Kästen)', data: statistik.gesamt.map(g => g.ausgang) })
    : null), [statistik, farben]);

  const kasse = useMemo(() => (kassenbericht && kassenbericht.monate.length > 0
    ? balken(farben, kassenbericht.monate.map(m => formatMonat(m.monat)),
      { label: 'Einnahmen (€)', data: kassenbericht.monate.map(m => m.einnahmen) },
      { label: 'Ausgaben (€)', data: kassenbericht.monate.map(m => m.ausgaben) })
    : null), [kassenbericht, farben]);

  const stornieren = async (b: BuchungMitName) => {
    setStorniert(b.id);
    try {
      await onStornieren(b);
    } finally {
      setStorniert(null);
    }
  };

  return (
    <>
      <ViewHeader title="Auswertung" zurueck={{ label: 'Mehr', onClick: onZurueck }} />

      {fehler && (
        <div className={styles.block}>
          <InlineNotice tone="error">{fehler}</InlineNotice>
          <div><Button size="sm" icon="fa-rotate-right" onClick={onLaden}>Erneut laden</Button></div>
        </div>
      )}

      {kassenbericht ? (
        <div className={styles.kasse}>
          <div className={styles.zelle}>
            <span>Einnahmen</span>
            <strong>{formatEuro(kassenbericht.gesamtEinnahmen)}</strong>
          </div>
          <div className={styles.zelle}>
            <span>Ausgaben</span>
            <strong>{formatEuro(kassenbericht.gesamtAusgaben)}</strong>
          </div>
          <div className={styles.zelle}>
            <span>{kassenbericht.gesamtGewinn >= 0 ? 'Gewinn' : 'Verlust'}</span>
            <strong className={kassenbericht.gesamtGewinn >= 0 ? styles.gewinn : styles.verlust}>
              {formatEuro(kassenbericht.gesamtGewinn)}
            </strong>
          </div>
          {kassenbericht.gesamtSchwund > 0 && (
            <div className={styles.zelle} title="Wert der abgeschriebenen Ware – kein Geldfluss, zählt nicht in den Gewinn">
              <span>Schwund</span>
              <strong>{formatEuro(kassenbericht.gesamtSchwund)}</strong>
            </div>
          )}
        </div>
      ) : laedt && (
        <p className={styles.laden}><i className="fas fa-spinner fa-spin" aria-hidden="true"></i> Lade Auswertung…</p>
      )}

      {(statistik || kassenbericht) && (
        <div className={styles.diagramme}>
          <section className={styles.diagramm}>
            <h3>Verbrauch</h3>
            <div className={styles.flaeche}>
              {verbrauch ? <Bar data={verbrauch} options={optionen(farben, false)} /> : <p className={styles.leer}>Noch keine Daten</p>}
            </div>
          </section>
          <section className={styles.diagramm}>
            <h3>Kassenbericht</h3>
            <div className={styles.flaeche}>
              {kasse ? <Bar data={kasse} options={optionen(farben, true)} /> : <p className={styles.leer}>Noch keine Daten</p>}
            </div>
          </section>
        </div>
      )}

      <h3 className={styles.titel}>Letzte Buchungen</h3>
      {buchungen.length === 0 ? (
        <div className={t.empty}>Noch keine Buchungen vorhanden.</div>
      ) : (
        <table className={t.table}>
          <thead>
            <tr>
              <th className={t.wide}>Datum</th>
              <th>Sorte</th>
              <th>Typ</th>
              <th className={cx(t.num, t.wide)}>Menge</th>
              <th className={t.wide}>Wer</th>
              <th className={t.wide}>Notiz</th>
              <th className={t.stepperCell}><span className={t.versteckt}>Storno</span></th>
            </tr>
          </thead>
          <tbody>
            {buchungen.map(b => (
              <tr key={b.id} className={b.storniert ? styles.storniert : undefined}>
                <td className={cx(t.wide, t.muted, styles.nowrap)}>{formatDatumKurz(b.datum)}</td>
                <td className={t.fill}>
                  <span className={t.ellipse} title={b.sorteName}>{b.sorteName}</span>
                  <span className={cx(t.meta, t.nurHandy)}>{formatDatumKurz(b.datum)}</span>
                  {b.archiviert && <span className={t.tag}>Archiv</span>}
                  {b.storniert && (
                    <span className={t.tag}>storniert{b.storniertVon ? ` von ${b.storniertVon}` : ''}</span>
                  )}
                </td>
                <td className={styles.nowrap}>
                  <span className={b.typ === 'eingang' && !b.storniert ? styles.eingang : undefined}>
                    {buchungTypLabel(b.typ)}
                  </span>
                  <span className={cx(t.meta, t.nurHandy, styles.menge)}>{mengeText(b)}</span>
                </td>
                {/* Bei Inventur und Auffüllung steht in menge eine Zahl in Flaschen, sonst in Kästen. */}
                <td className={cx(t.num, t.wide, styles.menge)}>{mengeText(b)}</td>
                <td className={cx(t.wide, t.muted)}>{b.benutzer || '–'}</td>
                <td className={cx(t.wide, t.muted)}>{b.notiz || '–'}</td>
                <td className={t.stepperCell}>
                  {/* Auch eine Inventur ist stornierbar – wer sich beim Zählen
                      vertut, muss das zurücknehmen können. Nur archivierte
                      Jahre sind zu. */}
                  {!b.storniert && !b.archiviert && (
                    <IconButton
                      icon="fa-rotate-left"
                      size="sm"
                      variant="ghost"
                      label={`Buchung ${b.sorteName} stornieren`}
                      busy={storniert === b.id}
                      disabled={storniert !== null}
                      onClick={() => void stornieren(b)}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
};
