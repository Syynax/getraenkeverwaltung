import { useState } from 'react';
import { IconButton } from './Button';
import styles from './ui.module.css';

interface StepperProps {
  value: number;
  /** Neuer absoluter Wert – aus dem Eingabefeld. */
  onChange: (wert: number) => void;
  /**
   * Relativer Schritt aus den Knöpfen. Wer viele schnelle Klicks erwartet,
   * rechnet hier aus dem vorigen Zustand, statt `value` zu vertrauen.
   */
  onStep?: (delta: number) => void;
  min?: number;
  max?: number;
  id?: string;
  /** Beschriftung für Screenreader, z.B. „Kästen Cola". */
  label: string;
  minusLabel?: string;
  plusLabel?: string;
  disabled?: boolean;
}

/** [−] Zahl [+] – die Zahl ist direkt editierbar, ganzzahlig. */
export const Stepper: React.FC<StepperProps> = ({
  value, onChange, onStep, min = 0, max = 1000, id, label,
  minusLabel = 'Weniger', plusLabel = 'Mehr', disabled = false,
}) => {
  // Eigener Text, solange getippt wird – sonst springt ein geleertes Feld
  // sofort auf das Minimum und „3" wird zu „13".
  const [text, setText] = useState<string | null>(null);
  const begrenzt = (n: number) => Math.min(max, Math.max(min, n));

  const schritt = (delta: number) => {
    setText(null);
    if (onStep) onStep(delta);
    else onChange(begrenzt(value + delta));
  };

  return (
    <div className={styles.stepper}>
      <IconButton
        icon="fa-minus"
        label={minusLabel}
        disabled={disabled || value <= min}
        onClick={() => schritt(-1)}
      />
      <input
        id={id}
        type="text"
        inputMode="numeric"
        className={styles.stepperFeld}
        aria-label={label}
        value={text ?? String(value)}
        disabled={disabled}
        onFocus={e => e.currentTarget.select()}
        onChange={e => {
          const roh = e.target.value.replace(/\D/g, '');
          setText(roh);
          if (roh !== '') onChange(begrenzt(parseInt(roh, 10)));
        }}
        onBlur={() => setText(null)}
      />
      <IconButton
        icon="fa-plus"
        label={plusLabel}
        disabled={disabled || value >= max}
        onClick={() => schritt(1)}
      />
    </div>
  );
};
