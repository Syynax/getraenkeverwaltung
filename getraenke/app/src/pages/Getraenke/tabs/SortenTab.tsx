import { useMemo } from 'react';
import type { Oberkategorie, Sorte } from '../../../types/getraenke';
import { Button, IconButton, ViewHeader, cx } from '../../../components/ui';
import t from '../../../components/ui/Table.module.css';
import { formatDecimal } from '../hilfen';

interface SortenTabProps {
  /** Alle Sorten, ausgeblendete eingeschlossen – hier holt man sie zurück. */
  sorten: Sorte[];
  oberkategorien: Oberkategorie[];
  onBearbeiten: (sorteId: number) => void;
  onNeueSorte: () => void;
  onOberkategorien: () => void;
  onZurueck: () => void;
}

const preis = (wert: number) => (wert > 0 ? formatDecimal(wert) : '–');

/**
 * Stammdaten aller Sorten als dichte Tabelle – Zeile antippen zum Bearbeiten.
 * Ausgeblendete stehen gedimmt am Ende; im Bearbeiten-Dialog lassen sie sich
 * wieder einblenden.
 */
export const SortenTab: React.FC<SortenTabProps> = ({
  sorten, oberkategorien, onBearbeiten, onNeueSorte, onOberkategorien, onZurueck,
}) => {
  const zeilen = useMemo(() => {
    const gruppeName = new Map(oberkategorien.map(g => [g.id, g.name]));
    return [...sorten]
      .sort((a, b) => Number(!!a.ausgeblendet) - Number(!!b.ausgeblendet) || a.name.localeCompare(b.name, 'de'))
      .map(sorte => ({
        sorte,
        oberkategorieName: sorte.oberkategorieId != null ? gruppeName.get(sorte.oberkategorieId) ?? null : null,
      }));
  }, [sorten, oberkategorien]);
  const ausgeblendet = sorten.filter(s => s.ausgeblendet).length;

  return (
    <>
      <ViewHeader
        title="Sorten"
        meta={ausgeblendet > 0 ? `${sorten.length} · ${ausgeblendet} ausgeblendet` : `${sorten.length}`}
        zurueck={{ label: 'Mehr', onClick: onZurueck }}
        actions={(
          <>
            <Button size="sm" icon="fa-layer-group" className={t.nurDesktop} onClick={onOberkategorien}>Oberkategorien</Button>
            <Button size="sm" variant="primary" icon="fa-plus" className={t.nurDesktop} onClick={onNeueSorte}>Neue Sorte</Button>
            <IconButton icon="fa-layer-group" label="Oberkategorien" className={t.nurHandy} onClick={onOberkategorien} />
            <IconButton icon="fa-plus" label="Neue Sorte" variant="primary" className={t.nurHandy} onClick={onNeueSorte} />
          </>
        )}
      />

      {zeilen.length === 0 ? (
        <div className={t.empty}>
          <p>Noch keine Sorten.</p>
          <Button variant="primary" icon="fa-plus" onClick={onNeueSorte}>Sorte anlegen</Button>
        </div>
      ) : (
        <table className={t.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Oberkat.</th>
              <th className={t.wide}>Kategorie</th>
              <th className={t.num}>Fl/K</th>
              <th className={t.num}>Warn</th>
              <th className={t.num}>Soll</th>
              <th className={t.num}>EK €</th>
              <th className={cx(t.num, t.wide)}>VK €</th>
              <th className={cx(t.num, t.wide)}>Barcodes</th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map(({ sorte, oberkategorieName }) => (
              <tr
                key={sorte.id}
                className={cx(t.clickable, sorte.ausgeblendet && t.ausgeblendet)}
                onClick={() => onBearbeiten(sorte.id)}
              >
                <td className={t.fill}>
                  <button
                    type="button"
                    className={t.rowLink}
                    title={sorte.ausgeblendet ? `${sorte.name} (ausgeblendet)` : sorte.name}
                    onClick={e => { e.stopPropagation(); onBearbeiten(sorte.id); }}
                  >
                    {sorte.ausgeblendet && <><i className="fas fa-eye-slash" aria-label="Ausgeblendet"></i>{' '}</>}
                    {sorte.name}
                  </button>
                </td>
                <td className={t.muted}>{oberkategorieName ?? '–'}</td>
                <td className={cx(t.wide, t.muted)}>{sorte.kategorie === 'alkoholfrei' ? 'Alkoholfrei' : 'Alkoholisch'}</td>
                <td className={t.num}>{sorte.flaschenProKasten}</td>
                <td className={t.num}>{sorte.warnschwelle}</td>
                <td className={t.num}>{sorte.sollBestand > 0 ? sorte.sollBestand : '–'}</td>
                <td className={t.num}>{preis(sorte.einkaufspreis)}</td>
                <td className={cx(t.num, t.wide)}>{preis(sorte.verkaufspreis)}</td>
                <td className={cx(t.num, t.wide, t.muted)}>{sorte.barcodes?.length ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
};
