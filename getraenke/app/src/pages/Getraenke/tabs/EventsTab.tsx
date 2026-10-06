import { useMemo, useState } from 'react';
import type { BesonderesEvent, EventPosition, EventStatus } from '../../../types/getraenke';
import { Button, ViewHeader, cx } from '../../../components/ui';
import t from '../../../components/ui/Table.module.css';
import { EVENT_STATUS_LABELS, EVENT_POSITION_LABELS, formatEventDatum } from '../hilfen';
import styles from './EventsTab.module.css';

interface EventsTabProps {
  events: BesonderesEvent[];
  /** Auflösung einer Position auf einen anzeigbaren Namen (Sorte oder freier Artikel). */
  positionsName: (item: EventPosition) => string;
  onNeu: () => void;
  onBearbeiten: (event: BesonderesEvent) => void;
  onDrucken: (event: BesonderesEvent) => void;
  onLoeschen: (event: BesonderesEvent) => void;
}

const STATUS_KLASSE: Record<EventStatus, string> = {
  geplant: styles.geplant,
  'in-bearbeitung': styles.inBearbeitung,
  eingekauft: styles.eingekauft,
  erledigt: styles.erledigt,
  abgesagt: styles.abgesagt,
};

const istAbgeschlossen = (e: BesonderesEvent) => e.status === 'erledigt' || e.status === 'abgesagt';

/** „2026-08-08" → „08.08.26" – ohne Umweg über Date, sonst springt es in UTC. */
const datumKurz = (datum: string) => {
  const voll = formatEventDatum(datum);
  return /^\d{2}\.\d{2}\.\d{4}$/.test(voll) ? `${voll.slice(0, 6)}${voll.slice(8)}` : voll;
};

/** Besondere Events als kompakte, aufklappbare Liste. */
export const EventsTab: React.FC<EventsTabProps> = ({ events, positionsName, onNeu, onBearbeiten, onDrucken, onLoeschen }) => {
  const [offenId, setOffenId] = useState<number | null>(null);

  // Was noch ansteht, zuerst und nach Datum; Abgeschlossenes danach, neuestes oben.
  const sortiert = useMemo(() => {
    const offen = events.filter(e => !istAbgeschlossen(e)).sort((a, b) => a.datum.localeCompare(b.datum));
    const fertig = events.filter(istAbgeschlossen).sort((a, b) => b.datum.localeCompare(a.datum));
    return [...offen, ...fertig];
  }, [events]);
  const anzahlOffen = events.filter(e => !istAbgeschlossen(e)).length;

  return (
    <>
      <ViewHeader
        title="Events"
        meta={`${anzahlOffen} offen · ${events.length}`}
        actions={<Button size="sm" variant="primary" icon="fa-plus" onClick={onNeu}>Event</Button>}
      />

      {events.length === 0 ? (
        <div className={t.empty}>
          <p>Noch keine besonderen Events angelegt.</p>
          <p className={t.muted}>Lege ein Event an und hinterlege dort separat, was eingekauft werden muss.</p>
        </div>
      ) : (
        <ul className={styles.liste}>
          {sortiert.map(event => {
            const offen = offenId === event.id;
            const detailsId = `event-${event.id}-details`;
            return (
              <li key={event.id} className={cx(styles.eintrag, offen && styles.eintragOffen)}>
                <button
                  type="button"
                  className={styles.zeile}
                  aria-expanded={offen}
                  aria-controls={detailsId}
                  onClick={() => setOffenId(offen ? null : event.id)}
                >
                  <span className={styles.datum}>{datumKurz(event.datum)}</span>
                  <span className={cx(styles.name, event.status === 'erledigt' && styles.nameErledigt)}>{event.name}</span>
                  <span className={styles.status} title={EVENT_STATUS_LABELS[event.status]}>
                    <span className={cx(styles.marker, STATUS_KLASSE[event.status])} aria-hidden="true"></span>
                    <span className={styles.statusLabel}>{EVENT_STATUS_LABELS[event.status]}</span>
                  </span>
                  <span className={styles.pos}>{event.items.length} Pos.</span>
                  <i className={cx('fas fa-chevron-down', styles.chevron)} aria-hidden="true"></i>
                </button>

                {offen && (
                  <div id={detailsId} className={styles.details}>
                    <p className={styles.meta}>
                      {formatEventDatum(event.datum)} · {EVENT_STATUS_LABELS[event.status]}
                    </p>
                    {event.notiz && <p className={styles.notiz}>{event.notiz}</p>}
                    {event.items.length === 0 ? (
                      <p className={styles.meta}>Keine Positionen</p>
                    ) : (
                      <ul className={styles.positionen}>
                        {event.items.map(item => (
                          <li key={item.id}>
                            <span className={styles.artikel}>
                              {positionsName(item)}
                              <small> · {EVENT_POSITION_LABELS[item.typ]}</small>
                            </span>
                            <span className={styles.menge}>{item.menge} {item.einheit}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className={styles.aktionen}>
                      <Button size="sm" icon="fa-print" onClick={() => onDrucken(event)}>Drucken</Button>
                      <Button size="sm" icon="fa-pen" onClick={() => onBearbeiten(event)}>Bearbeiten</Button>
                      <Button size="sm" variant="danger" icon="fa-trash" onClick={() => onLoeschen(event)}>Löschen</Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
};
