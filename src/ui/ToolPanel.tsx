import { useTranslation } from 'react-i18next';

interface Props {
  categoryId: string;
  armed: boolean;
  onArm: () => void;
  onClose: () => void;
  onOpenPanel: (id: string) => void;
}

export function ToolPanel({ categoryId, armed, onArm, onClose, onOpenPanel }: Props) {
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

      {categoryId === 'more' ? (
        <div className="panel-body">
          <p className="panel-title">{t('panel.moreTitle')}</p>
          <div className="panel-actions">
            <button type="button" data-testid="panel-open-districts" onClick={() => onOpenPanel('districts')}>
              {t('panel.openDistricts')}
            </button>
            <button type="button" onClick={() => onOpenPanel('layers')}>
              {t('panel.openLayers')}
            </button>
          </div>
        </div>
      ) : categoryId === 'bulldoze' ? (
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
