import { useTranslation } from 'react-i18next';

interface Props {
  categoryId: string;
  armed: boolean;
  onArm: () => void;
  onClose: () => void;
}

export function ToolPanel({ categoryId, armed, onArm, onClose }: Props) {
  const { t } = useTranslation();
  const label = t(`bar.${categoryId}`);

  return (
    <section className="tool-panel" data-testid="tool-panel" data-panel={categoryId}>
      <header className="panel-header">
        <h2>{label}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      {categoryId === 'bulldoze' ? (
        <div className="panel-body">
          <p className="panel-title">{t('panel.bulldozeHint')}</p>
          <p className={armed ? 'panel-note armed' : 'panel-note'} data-testid="bulldoze-armed">
            {t(armed ? 'panel.bulldozeArmed' : 'panel.bulldozeIdle')}
          </p>
          {armed ? null : (
            <button type="button" className="primary" onClick={onArm} data-testid="arm-tool">
              {t('panel.armBulldoze')}
            </button>
          )}
        </div>
      ) : (
        <div className="panel-body">
          <p className="panel-title">{t('panel.comingSoon', { category: label })}</p>
          <button type="button" className="primary" onClick={onArm} data-testid="arm-tool">
            {t('panel.armTool')}
          </button>
        </div>
      )}
    </section>
  );
}
