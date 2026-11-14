import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  blockLayout,
  getStyles,
  landmarkFor,
  styleById,
} from '../styleTest/styles';
import { StyleScene } from './StyleScene';

interface Props {
  onBack: () => void;
}

type View = 'tabs' | 'side';

export function StyleTestScreen({ onBack }: Props) {
  const { t } = useTranslation();
  const styles = getStyles();
  const [activeId, setActiveId] = useState(styles[0]?.id ?? '');
  const [view, setView] = useState<View>('tabs');
  const active = styleById(activeId) ?? styles[0];

  if (!active) return null;

  const landmark = landmarkFor(active);

  return (
    <div className="style-test" data-testid="style-test">
      <header className="style-test-top">
        <div className="style-test-heading">
          <h1>{t('styleTest.title')}</h1>
          <p>{t('styleTest.subtitle')}</p>
        </div>
        <div className="style-test-actions">
          <div className="view-toggle" role="group" aria-label={t('styleTest.viewLabel')}>
            <button
              type="button"
              className={view === 'tabs' ? 'active' : ''}
              aria-pressed={view === 'tabs'}
              data-testid="view-tabs"
              onClick={() => setView('tabs')}
            >
              {t('styleTest.viewTabs')}
            </button>
            <button
              type="button"
              className={view === 'side' ? 'active' : ''}
              aria-pressed={view === 'side'}
              data-testid="view-side"
              onClick={() => setView('side')}
            >
              {t('styleTest.viewSide')}
            </button>
          </div>
          <button type="button" onClick={onBack} data-testid="style-test-back">
            {t('common.back')}
          </button>
        </div>
      </header>

      <div className="style-tabs" role="tablist" aria-label={t('styleTest.tabsLabel')}>
        {styles.map((style) => (
          <button
            type="button"
            key={style.id}
            role="tab"
            aria-selected={style.id === active.id}
            className={style.id === active.id ? 'style-tab active' : 'style-tab'}
            data-testid={`style-tab-${style.id}`}
            onClick={() => setActiveId(style.id)}
          >
            <span
              className="style-swatch"
              style={{ background: style.palette.accent, borderColor: style.roofKit.color }}
              aria-hidden="true"
            />
            <span className="style-tab-text">
              <strong>{t(style.nameKey)}</strong>
              <span>{t(style.descKey)}</span>
            </span>
          </button>
        ))}
      </div>

      {view === 'tabs' ? (
        <section className="style-stage" data-testid="style-stage">
          <StyleScene style={active} block={blockLayout} />
          <div className="style-caption" data-testid="style-caption">
            <h2>{t(active.nameKey)}</h2>
            <p>{t(active.descKey)}</p>
            <dl>
              <div>
                <dt>{t('styleTest.landmarkLabel')}</dt>
                <dd>{landmark ? t(landmark.nameKey) : t('styles.neutral.name')}</dd>
              </div>
            </dl>
          </div>
        </section>
      ) : (
        <div className="style-grid" data-testid="style-grid">
          {styles.map((style) => (
            <section className="style-panel" data-testid={`style-panel-${style.id}`} key={style.id}>
              <StyleScene style={style} block={blockLayout} />
              <h3>{t(style.nameKey)}</h3>
              <p>{t(style.descKey)}</p>
            </section>
          ))}
        </div>
      )}

      <footer className="style-test-foot">
        <p>{t('styleTest.hint')}</p>
      </footer>
    </div>
  );
}
