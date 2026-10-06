import { useEffect, useRef, useState } from 'react';
import { cx } from './cx';
import { formatDecimal, parseDecimal } from './zahlen';
import styles from './ui.module.css';

interface PriceInputProps {
  value: number | '';
  onChange: (wert: number | '') => void;
  id?: string;
  /** Beschriftung für Screenreader, wenn kein sichtbares Label daneben steht. */
  label?: string;
  /** Leer erlaubt (Formular: „noch offen") – sonst bleibt der letzte gültige Wert. */
  leerErlaubt?: boolean;
  placeholder?: string;
  /** Schmale Variante (76 px) für Tabellenzeilen. */
  schmal?: boolean;
}

/**
 * Preisfeld mit deutschem Komma. Der Text gehört dem Feld, solange getippt
 * wird; übernommen wird nur, was sich als Zahl lesen lässt.
 */
export const PriceInput: React.FC<PriceInputProps> = ({
  value, onChange, id, label, leerErlaubt = false, placeholder, schmal = false,
}) => {
  const [text, setText] = useState(() => formatDecimal(value));
  const fokus = useRef(false);

  // Von aussen geänderte Werte übernehmen – aber nicht mitten im Tippen.
  useEffect(() => {
    if (!fokus.current) setText(formatDecimal(value));
  }, [value]);

  const zahl = parseDecimal(text);
  const ungueltig = text.trim() === '' ? !leerErlaubt : zahl === null;

  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={cx(styles.preis, schmal && styles.preisSchmal)}
      aria-label={label}
      aria-invalid={ungueltig || undefined}
      placeholder={placeholder}
      value={text}
      onFocus={e => { fokus.current = true; e.currentTarget.select(); }}
      onChange={e => {
        const roh = e.target.value;
        setText(roh);
        if (roh.trim() === '') {
          if (leerErlaubt) onChange('');
          return;
        }
        const neu = parseDecimal(roh);
        if (neu !== null) onChange(neu);
      }}
      onBlur={() => {
        fokus.current = false;
        setText(formatDecimal(value));
      }}
    />
  );
};
