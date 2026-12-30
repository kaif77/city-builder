import living from '../../data/livingMap.json';

export type GroupId = keyof typeof living.groups;
export const GROUPS = living.groups as Record<GroupId, { icon: string; tabs: string[]; all: boolean }>;

/** The panel that shows every card of a group. */
export const allPanel = (group: GroupId) => `all-${group}`;

/** The group a panel belongs to, or null for the panels that are not tools (messages, the budget and so on). */
export function groupOf(panel: string | null): GroupId | null {
  if (!panel) return null;
  return (Object.keys(GROUPS) as GroupId[]).find((id) => panel === allPanel(id) || GROUPS[id].tabs.includes(panel)) ?? null;
}

/** What a click on a wheel button opens: all cards where there are any, else the group's first panel. */
export const firstPanel = (group: GroupId) => (GROUPS[group].all ? allPanel(group) : GROUPS[group].tabs[0]);

/** Where a button stands: a quarter circle around the helmet, from its left side to straight above it. */
export function wheelSpots(): Array<{ id: GroupId; right: number; bottom: number }> {
  return [living.wheel.inner, living.wheel.outer].flatMap(({ radius, groups }) =>
    groups.map((id, index) => {
      const angle = ((90 * index) / (groups.length - 1)) * (Math.PI / 180);
      return { id: id as GroupId, right: Math.round(radius * Math.cos(angle)), bottom: Math.round(radius * Math.sin(angle)) };
    }),
  );
}

const OWN_NAMES = ['housing', 'layers', 'districts', 'disasters'];

/** The text key of a tab. */
export const tabName = (panel: string) => (panel.startsWith('all-') ? 'living.tabs.all' : OWN_NAMES.includes(panel) ? `living.tabs.${panel}` : `bar.${panel}`);
