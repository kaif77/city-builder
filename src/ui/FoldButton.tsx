import { useTranslation } from 'react-i18next';

/**
 * Folds a tool panel to its header, so the ground under it can be reached while the tool stays in hand.
 * Closing the panel puts the tool away, so every panel that arms a tool needs this one.
 */
export function FoldButton({ folded, toggle }: { folded: boolean; toggle: () => void }) {
  const { t } = useTranslation();
  const label = folded ? t('panel.unfold') : t('panel.fold');
  return (
    <button type="button" className="place-icon-button" data-testid="panel-fold" aria-pressed={folded} aria-label={label} title={label} onClick={toggle}>
      {folded ? '▴' : '▾'}
    </button>
  );
}
