import { useTranslation } from 'react-i18next';
import { GROUPS, allPanel, tabName, type GroupId } from './groups';

interface Props {
  group: GroupId;
  openPanel: string;
  hotkeyOf: (panel: string) => string | null;
  onPick: (panel: string) => void;
}

/** The row under a group's title: all its cards, then its panels. A group with one panel has the panel's own tabs. */
export function GroupTabs({ group, openPanel, hotkeyOf, onPick }: Props) {
  const { t } = useTranslation();
  const { tabs, all } = GROUPS[group];
  if (tabs.length === 1) return null;
  const ids = all ? [allPanel(group), ...tabs] : tabs;
  return (
    <div className="group-tabs" role="group" aria-label={t(`living.wheel.${group}`)} data-testid="group-tabs">
      {ids.map((id) => {
        const key = hotkeyOf(id);
        const name = t(tabName(id));
        return (
          <button
            key={id}
            type="button"
            className={openPanel === id ? 'chip active' : 'chip'}
            aria-pressed={openPanel === id}
            data-category={id}
            title={key ? `${name} (${key})` : name}
            onClick={() => (openPanel === id ? undefined : onPick(id))}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}
