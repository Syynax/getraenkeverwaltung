import type { SorteFormData } from '../../types/getraenke';
import type { GetraenkeDaten } from '../../hooks/useGetraenke';
import { useConfirm, useNotify } from '../../components/ui';
import { formatBestand, leereSorte, sorteToFormData } from './hilfen';
import type { GruppenZustand } from './useGruppenZustand';
import { SorteDetailDialog } from './dialoge/SorteDetailDialog';
import { SorteDialog } from './dialoge/SorteDialog';
import { BestandKorrekturDialog } from './dialoge/BestandKorrekturDialog';
import { InventurDialog } from './dialoge/InventurDialog';
import { OberkategorienDialog } from './dialoge/OberkategorienDialog';
import { EventDialog } from './dialoge/EventDialog';

/** Es ist immer höchstens ein Dialog offen – Rückfragen kommen eigens obendrauf. */
export type DialogZustand =
  | { art: 'sorteDetail'; sorteId: number }
  | { art: 'sorte'; sorteId: number | null; vorlage?: SorteFormData; ausScanCode?: string }
  | { art: 'bestandKorrektur'; sorteId: number }
  | { art: 'inventur' }
  | { art: 'oberkategorien' }
  | { art: 'event'; eventId: number | null };

interface DialogHostProps {
  dialog: DialogZustand | null;
  setDialog: (dialog: DialogZustand | null) => void;
  daten: GetraenkeDaten;
  gruppen: GruppenZustand;
  /** Eine aus einem Scan angelegte Sorte – der offene Code ist damit erledigt. */
  onSorteAusScan: (code: string, name: string) => void;
}

const fehlerText = (err: unknown, rueckfall: string) => (err instanceof Error ? err.message : rueckfall);

export const DialogHost: React.FC<DialogHostProps> = ({ dialog, setDialog, daten, gruppen, onSorteAusScan }) => {
  const notify = useNotify();
  const askConfirm = useConfirm();
  if (!dialog) return null;

  const schliessen = () => setDialog(null);
  const eintragVon = (sorteId: number) => daten.bestand.find(b => b.sorte.id === sorteId);

  switch (dialog.art) {
    case 'sorteDetail': {
      const eintrag = eintragVon(dialog.sorteId);
      if (!eintrag) return null;
      const { sorte } = eintrag;
      const empfohlen = daten.einkaufsliste.sorten.find(e => e.sorte.id === sorte.id)?.empfohleneBestellung ?? 0;

      const deaktivieren = async () => {
        const ok = await askConfirm({
          title: 'Sorte deaktivieren?',
          message: `${sorte.name} wird ausgeblendet. Buchungen bleiben erhalten.`,
          confirmLabel: 'Deaktivieren',
          danger: true,
        });
        if (!ok) return;
        try {
          await daten.deleteSorte(sorte.id);
          schliessen();
          notify('ok', `${sorte.name} deaktiviert.`);
        } catch (err) {
          notify('error', fehlerText(err, 'Fehler beim Deaktivieren'));
        }
      };

      return (
        <SorteDetailDialog
          eintrag={eintrag}
          empfohlen={empfohlen}
          onBuchen={async data => {
            await daten.buchen(data);
            schliessen();
            const zeichen = data.typ === 'eingang' ? '+' : '−';
            notify('ok', `Gebucht: ${zeichen}${data.menge} K ${sorte.name}${data.typ === 'schwund' ? ' (Schwund)' : ''}`);
          }}
          onKorrigieren={() => setDialog({ art: 'bestandKorrektur', sorteId: sorte.id })}
          onBearbeiten={() => setDialog({ art: 'sorte', sorteId: sorte.id })}
          onDeaktivieren={() => void deaktivieren()}
          onClose={schliessen}
        />
      );
    }

    case 'sorte': {
      const { sorteId, vorlage, ausScanCode } = dialog;
      const sorte = sorteId !== null ? daten.sorten.find(s => s.id === sorteId) : undefined;
      if (sorteId !== null && !sorte) return null;
      return (
        <SorteDialog
          initial={vorlage ?? (sorte ? sorteToFormData(sorte) : leereSorte())}
          sorteId={sorteId}
          ausScanCode={ausScanCode}
          sorten={daten.sorten}
          oberkategorien={daten.oberkategorien}
          onSubmit={async form => {
            const name = form.name.trim();
            if (sorteId !== null) {
              await daten.updateSorte(sorteId, form);
              notify('ok', `${name} gespeichert.`);
            } else {
              await daten.createSorte(form);
              if (ausScanCode) onSorteAusScan(ausScanCode, name);
              else notify('ok', `Sorte ${name} angelegt.`);
            }
            schliessen();
          }}
          onClose={schliessen}
        />
      );
    }

    case 'bestandKorrektur': {
      const eintrag = eintragVon(dialog.sorteId);
      if (!eintrag) return null;
      return (
        <BestandKorrekturDialog
          eintrag={eintrag}
          onSubmit={async lager => {
            await daten.setBestand(eintrag.sorte.id, lager);
            schliessen();
            notify('ok', `Bestand ${eintrag.sorte.name}: ${formatBestand(lager, eintrag.sorte.flaschenProKasten)}`);
          }}
          onClose={schliessen}
        />
      );
    }

    case 'inventur':
      return (
        <InventurDialog
          bestand={daten.bestand}
          oberkategorien={daten.oberkategorien}
          gruppen={gruppen}
          onInventur={daten.inventur}
          onClose={schliessen}
        />
      );

    case 'oberkategorien':
      return (
        <OberkategorienDialog
          gruppen={daten.oberkategorien}
          onCreate={daten.createOberkategorie}
          onUpdate={daten.updateOberkategorie}
          onDelete={daten.deleteOberkategorie}
          onClose={schliessen}
        />
      );

    case 'event': {
      const { eventId } = dialog;
      const event = eventId !== null ? daten.events.find(e => e.id === eventId) ?? null : null;
      if (eventId !== null && !event) return null;
      return (
        <EventDialog
          event={event}
          sorten={daten.sorten}
          onSubmit={async payload => {
            if (eventId !== null) await daten.updateEvent(eventId, payload);
            else await daten.createEvent(payload);
            schliessen();
            notify('ok', `Event „${payload.name}" gespeichert.`);
          }}
          onClose={schliessen}
        />
      );
    }
  }
};
