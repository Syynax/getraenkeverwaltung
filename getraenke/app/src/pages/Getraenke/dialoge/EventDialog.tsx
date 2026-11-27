import { useId, useRef, useState } from 'react';
import type {
  Sorte, BesonderesEvent, BesonderesEventFormData, EventPositionFormData,
  EventStatus, EventPositionTyp,
} from '../../../types/getraenke';
import { EVENT_STATI, EVENT_POSITION_TYPEN } from '../../../constants/getraenke';
import { Button, Dialog, Field, IconButton } from '../../../components/ui';
import { GermanDateInput } from '../../../components';
import { EVENT_STATUS_LABELS, EVENT_POSITION_LABELS, todayIsoLocal, sortenLabel } from '../hilfen';
import styles from './Dialoge.module.css';

interface EventDialogProps {
  /** null = neues Event. */
  event: BesonderesEvent | null;
  sorten: Sorte[];
  onSubmit: (payload: BesonderesEventFormData) => Promise<void>;
  onClose: () => void;
}

/** Besonderes Event mit eigener Einkaufsliste – Getränkesorten und freie Artikel. */
export const EventDialog: React.FC<EventDialogProps> = ({ event, sorten, onSubmit, onClose }) => {
  const id = useId();
  // Positions-Ids nur für React-Keys; beim Bearbeiten hinter den vorhandenen weiterzählen.
  const naechsteId = useRef(event ? event.items.reduce((max, item) => Math.max(max, item.id), 0) + 1 : 1);

  const neuePosition = (): EventPositionFormData => {
    const positionsId = naechsteId.current++;
    const erste = sorten[0];
    return erste
      ? { id: positionsId, typ: 'sorte', sorteId: erste.id, artikelName: erste.name, menge: 1, einheit: 'Kästen' }
      : { id: positionsId, typ: 'frei', sorteId: null, artikelName: '', menge: 1, einheit: 'Stück' };
  };

  const [form, setForm] = useState<BesonderesEventFormData>(() => (event
    ? {
      name: event.name,
      datum: event.datum.slice(0, 10),
      status: event.status,
      notiz: event.notiz ?? '',
      items: event.items.map(item => ({ ...item })),
    }
    : { name: '', datum: todayIsoLocal(), status: 'geplant', notiz: '', items: [neuePosition()] }));
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const aendere = (itemId: number, patch: Partial<EventPositionFormData>) => {
    setForm(f => ({ ...f, items: f.items.map(item => (item.id === itemId ? { ...item, ...patch } : item)) }));
  };

  const typWechsel = (itemId: number, typ: EventPositionTyp) => {
    const erste = sorten[0];
    setForm(f => ({
      ...f,
      items: f.items.map(item => {
        if (item.id !== itemId) return item;
        if (typ === 'sorte') {
          return {
            ...item, typ, sorteId: erste?.id ?? null, artikelName: erste?.name ?? '',
            einheit: item.einheit.trim() || 'Kästen',
          };
        }
        return {
          ...item, typ, sorteId: null, artikelName: item.typ === 'frei' ? item.artikelName : '',
          einheit: item.einheit.trim() || 'Stück',
        };
      }),
    }));
  };

  const sorteWechsel = (itemId: number, sorteId: number) => {
    const sorte = sorten.find(s => s.id === sorteId);
    aendere(itemId, { sorteId, artikelName: sorte?.name ?? '', einheit: 'Kästen' });
  };

  const speichern = async () => {
    if (!form.name.trim()) {
      setFehler('Bitte einen Event-Namen eingeben.');
      return;
    }
    if (!form.datum) {
      setFehler('Bitte ein Datum auswählen.');
      return;
    }
    const ungueltig = form.items.find(item => (
      item.menge <= 0
      || !item.einheit.trim()
      || (item.typ === 'sorte' ? !item.sorteId : !item.artikelName.trim())
    ));
    if (ungueltig) {
      setFehler('Bitte alle Event-Positionen vollständig und mit gültiger Menge ausfüllen.');
      return;
    }

    setBusy(true);
    setFehler(null);
    try {
      await onSubmit({
        name: form.name.trim(),
        datum: form.datum,
        status: form.status,
        notiz: form.notiz?.trim() || '',
        items: form.items.map(item => ({
          ...item,
          artikelName: item.typ === 'sorte'
            ? sorten.find(s => s.id === item.sorteId)?.name ?? item.artikelName
            : item.artikelName.trim(),
          einheit: item.einheit.trim() || (item.typ === 'sorte' ? 'Kästen' : 'Stück'),
        })),
      });
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler beim Speichern des Events');
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={event ? 'Event bearbeiten' : 'Besonderes Event anlegen'}
      size="lg"
      onClose={onClose}
      onSubmit={speichern}
      error={fehler}
      footer={(
        <>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button type="submit" variant="primary" busy={busy}>{event ? 'Speichern' : 'Event anlegen'}</Button>
        </>
      )}
    >
      <div className={styles.felder}>
        <div className={styles.reihe2}>
          <Field label="Name" htmlFor={`${id}-name`}>
            <input
              id={`${id}-name`}
              type="text"
              maxLength={100}
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="z.B. Sommerfest 2026"
            />
          </Field>
          <Field label="Datum" htmlFor={`${id}-datum`}>
            <GermanDateInput
              id={`${id}-datum`}
              name="datum"
              value={form.datum}
              onChange={e => setForm(f => ({ ...f, datum: e.target.value }))}
            />
          </Field>
        </div>

        <div className={styles.reihe2}>
          <Field label="Status" htmlFor={`${id}-status`}>
            <select
              id={`${id}-status`}
              value={form.status}
              onChange={e => setForm({ ...form, status: e.target.value as EventStatus })}
            >
              {EVENT_STATI.map(s => <option key={s} value={s}>{EVENT_STATUS_LABELS[s]}</option>)}
            </select>
          </Field>
          <Field label="Hinweis" htmlFor={`${id}-notiz`}>
            <input
              id={`${id}-notiz`}
              type="text"
              maxLength={500}
              value={form.notiz || ''}
              onChange={e => setForm({ ...form, notiz: e.target.value })}
              placeholder="Kurzinfo oder Zuständigkeit"
            />
          </Field>
        </div>

        <div className={styles.positionKopf}>
          <h3 className={styles.zwischentitel}>Was muss gekauft werden?</h3>
          <Button
            variant="ghost"
            size="sm"
            icon="fa-plus"
            onClick={() => setForm(f => ({ ...f, items: [...f.items, neuePosition()] }))}
          >
            Position
          </Button>
        </div>

        {form.items.length === 0 ? (
          <div className={styles.leer}>Noch keine Positionen hinterlegt</div>
        ) : (
          <div className={styles.positionen}>
            <div className={styles.positionSpalten} aria-hidden="true">
              <span>Typ</span><span>Sorte / Artikel</span><span>Menge</span><span>Einheit</span><span></span>
            </div>
            {form.items.map((item, index) => (
              <div key={item.id} className={styles.position}>
                <select
                  aria-label={`Position ${index + 1}: Typ`}
                  value={item.typ}
                  onChange={e => typWechsel(item.id, e.target.value as EventPositionTyp)}
                >
                  {EVENT_POSITION_TYPEN.map(typ => <option key={typ} value={typ}>{EVENT_POSITION_LABELS[typ]}</option>)}
                </select>
                <div className={styles.positionArtikel}>
                  {item.typ === 'sorte' ? (
                    <select
                      aria-label={`Position ${index + 1}: Getränkesorte`}
                      value={item.sorteId ?? ''}
                      disabled={sorten.length === 0}
                      onChange={e => sorteWechsel(item.id, parseInt(e.target.value, 10))}
                    >
                      {sorten.length === 0
                        ? <option value="">Keine Sorten vorhanden</option>
                        : sorten.map(s => <option key={s.id} value={s.id}>{sortenLabel(s)}</option>)}
                    </select>
                  ) : (
                    <input
                      type="text"
                      aria-label={`Position ${index + 1}: Artikel`}
                      value={item.artikelName}
                      onChange={e => aendere(item.id, { artikelName: e.target.value })}
                      placeholder="z.B. Becher, Servietten, Eis"
                    />
                  )}
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.1}
                  step={0.1}
                  aria-label={`Position ${index + 1}: Menge`}
                  value={item.menge}
                  onChange={e => aendere(item.id, { menge: parseFloat(e.target.value) || 0 })}
                />
                <input
                  type="text"
                  aria-label={`Position ${index + 1}: Einheit`}
                  value={item.einheit}
                  onChange={e => aendere(item.id, { einheit: e.target.value })}
                  placeholder={item.typ === 'sorte' ? 'Kästen' : 'Stück'}
                />
                <IconButton
                  icon="fa-trash"
                  label={`Position ${index + 1} entfernen`}
                  variant="ghost"
                  onClick={() => setForm(f => ({ ...f, items: f.items.filter(x => x.id !== item.id) }))}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
};
