import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { CategoryIcon } from '../CategoryIcon';
import { GROUPS, groupOf, wheelSpots, type GroupId } from './groups';
import { Icon } from './Icon';

const SPOTS = wheelSpots();

interface Props {
  shown: boolean;
  openPanel: string | null;
  hotkeyOf: (panel: string) => string | null;
  onToggle: () => void;
  onGroup: (group: GroupId) => void;
}

/** The seven tool groups on two quarter circles around the helmet button (hud-toolbar.md). */
export function ToolWheel({ shown, openPanel, hotkeyOf, onToggle, onGroup }: Props) {
  const { t } = useTranslation();
  const open = groupOf(openPanel);
  return (
    <nav className="tool-wheel" data-testid="tool-wheel" data-shown={shown} aria-label={t('living.wheel.label')}>
      {shown
        ? SPOTS.map((spot, index) => {
            const { icon, tabs } = GROUPS[spot.id];
            const key = tabs.length === 1 ? hotkeyOf(tabs[0]) : null;
            const name = t(`living.wheel.${spot.id}`);
            return (
              <button
                key={spot.id}
                type="button"
                className={open === spot.id ? 'wheel-button active' : 'wheel-button'}
                style={{ '--dx': `${-spot.right}px`, '--dy': `${-spot.bottom}px`, '--i': index } as CSSProperties}
                data-group={spot.id}
                data-category={tabs.length === 1 ? tabs[0] : undefined}
                aria-pressed={open === spot.id}
                title={key ? `${name} (${key})` : name}
                onClick={() => onGroup(spot.id)}
              >
                <span className="wheel-face">
                  <CategoryIcon id={icon} size={26} />
                  {name}
                </span>
              </button>
            );
          })
        : null}
      <button
        type="button"
        className="wheel-core"
        data-testid="wheel-toggle"
        aria-expanded={shown}
        aria-label={t(shown ? 'living.wheel.toggleOpen' : 'living.wheel.toggleShut')}
        title={t(shown ? 'living.wheel.toggleOpen' : 'living.wheel.toggleShut')}
        onClick={onToggle}
      >
        <Icon id="helmet" size={36} />
      </button>
    </nav>
  );
}
