import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CategoryIcon } from '../CategoryIcon';
import { Icon, type IconId } from './Icon';

export interface MoreItem {
  id: string;
  testId: string;
  label: string;
  icon: IconId | { category: string };
  /** Set for a switch, not for a button. */
  on?: boolean;
  badge?: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}

/** Everything that is not a number, a tool or a message: one list behind the three lines at the top right. */
export function MoreMenu({ items, onClose }: { items: MoreItem[]; onClose: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    ref.current?.querySelector('button')?.focus({ preventScroll: true });
    const away = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (ref.current?.contains(target) || target?.closest('[data-testid="more-button"]')) return;
      closeRef.current();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      closeRef.current();
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', key, true);
    };
  }, []);
  return (
    <div className="more-menu" data-testid="more-menu" role="group" aria-label={t('living.more.open')} ref={ref}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          data-testid={item.testId}
          aria-pressed={item.on}
          disabled={item.disabled}
          onClick={() => {
            item.onClick();
            if (item.on === undefined) onClose();
          }}
        >
          {typeof item.icon === 'string' ? <Icon id={item.icon} size={20} /> : <CategoryIcon id={item.icon.category} size={20} />}
          <span>{item.label}</span>
          {item.badge}
          {item.on === undefined ? null : <span className={item.on ? 'switch on' : 'switch'} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}
