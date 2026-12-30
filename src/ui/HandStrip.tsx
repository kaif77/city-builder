import { useTranslation } from 'react-i18next';

interface Props {
  /** What the tool says about the spot under the finger, or how to use it. */
  text: string;
  allowed: boolean | null;
  onOptions: () => void;
  onDone: () => void;
}

/**
 * The slim line that stands in for the tool panel once a phone player touches the map with a tool in hand:
 * the panel, the top bar and the guide together used to hide the whole map (found while playing, 20k fixes).
 */
export function HandStrip({ text, allowed, onOptions, onDone }: Props) {
  const { t } = useTranslation();
  return (
    <div className="hand-strip" data-testid="hand-strip">
      <p className={allowed === false ? 'terrain-live bad' : 'terrain-live'} aria-live="polite">
        {text || t('hand.hint')}
      </p>
      <button type="button" data-testid="hand-options" onClick={onOptions}>
        {t('hand.options')}
      </button>
      <button type="button" className="primary" data-testid="hand-done" onClick={onDone}>
        {t('hand.done')}
      </button>
    </div>
  );
}
