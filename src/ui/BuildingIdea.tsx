import { useTranslation } from 'react-i18next';
import type { Sentence } from '../engine/lotReason';
import { say } from './sentence';

export interface IdeaAction {
  id: string;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}
interface Props {
  title: string;
  lines: Array<Sentence | null>;
  actions: IdeaAction[];
}

/** The part of a building's card that is about its own idea: space, stored power, class size (building-ideas.md). */
export function BuildingIdea({ title, lines, actions }: Props) {
  const { t } = useTranslation();
  return (
    <div data-testid="building-idea">
      <p className="panel-title">{title}</p>
      {lines
        .filter((line) => line !== null)
        .map((line) => (
          <p key={line.key} className="zone-note" data-testid="idea-line">
            {say(t, line)}
          </p>
        ))}
      <div className="panel-actions">
        {actions.map((action) => (
          <button key={action.id} type="button" className="chip" data-testid={`idea-${action.id}`} disabled={action.disabled} onClick={action.onClick}>
            {action.label}
          </button>
        ))}
      </div>
    </div>
  );
}
