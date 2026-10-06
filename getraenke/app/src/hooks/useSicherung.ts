import { useState } from 'react';
import { exportDaten, importDaten } from '../services/api';
import { useConfirm, useNotify } from '../components/ui';
import { merkeEinkaufDraft } from '../pages/Getraenke/hilfen';

/**
 * Sicherung herunterladen und eine Sicherung einspielen.
 *
 * Nach einem Import lädt die Getränkeansicht komplett neu (`onNeuLaden`).
 * Der Einkaufsentwurf fliegt dabei raus – er bezieht sich auf Sorten, die es
 * nach dem Import so vielleicht nicht mehr gibt.
 */
export const useSicherung = (onNeuLaden: () => void) => {
  const notify = useNotify();
  const askConfirm = useConfirm();
  const [busy, setBusy] = useState(false);

  const exportieren = async () => {
    setBusy(true);
    try {
      const daten = await exportDaten();
      const blob = new Blob([JSON.stringify(daten, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `getraenke-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify('ok', 'Sicherung heruntergeladen.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Export fehlgeschlagen');
    } finally {
      setBusy(false);
    }
  };

  const importieren = async (file: File) => {
    const ok = await askConfirm({
      title: 'Daten importieren?',
      message: `„${file.name}" importieren?\n\nDas ersetzt alle Daten und leert das Buchungsarchiv. `
        + 'Eine Sicherung der bisherigen Daten wird automatisch im Add-on abgelegt.',
      confirmLabel: 'Importieren',
      danger: true,
    });
    if (!ok) return;

    setBusy(true);
    try {
      const text = await file.text();
      const daten = JSON.parse(text);
      const result = await importDaten(daten);
      notify('ok', `${result.message}: ${result.sorten} Sorten, ${result.buchungen} Buchungen, ${result.events} Events.`);
      merkeEinkaufDraft({});
      onNeuLaden();
    } catch (err) {
      const message = err instanceof SyntaxError
        ? 'Die Datei ist kein gültiges JSON.'
        : err instanceof Error ? err.message : 'Import fehlgeschlagen';
      notify('error', message);
    } finally {
      setBusy(false);
    }
  };

  return { busy, exportieren, importieren };
};
