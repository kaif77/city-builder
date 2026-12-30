import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import credits from '../data/credits.json';
import release from '../data/release.json';
import { clearCrashes, crashReportText, readCrashes } from '../release/crash';
import { currentBuild } from '../release/boot';
import { useDialogFocus } from './useDialogFocus';

type Tab = 'about' | 'credits' | 'privacy' | 'terms';

interface Props {
  onClose: () => void;
  /** Offered while the browser has an install prompt ready. */
  canInstall?: boolean;
  onInstall?: () => void;
  /** True once the update flow has rolled back to the previous build. */
  rolledBack?: boolean;
  /** True when the offline cache could not be filled. */
  cacheFull?: boolean;
  context?: { cityName?: string; mapSize?: number; preset?: string };
  /** Called after a reset, so the app can drop every saved preference it holds in memory. */
  onReset?: () => void;
}

/**
 * About, Credits, Privacy and Terms (pwa-release.md §2d, §2e, §5; owner answers 13–17).
 *
 * One dialog with four pages, opened from the title screen. Every string is an i18n key, and the
 * credits and the licence list come from `src/data/credits.json` so a missing licence is a test
 * failure rather than a quiet omission.
 */
export function AboutScreen({ onClose, canInstall, onInstall, rolledBack, cacheFull, context, onReset }: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('about');
  const [copied, setCopied] = useState(false);
  const [resetting, setResetting] = useState(false);
  const dialog = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialog, onClose);

  const errors = useMemo(() => readCrashes(), []);
  const version = release.version;
  const build = currentBuild();

  const copy = useCallback(async () => {
    const text = crashReportText(errors, context);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }, [context, errors]);

  const reset = useCallback(async () => {
    if (!window.confirm(t('about.resetConfirm'))) return;
    try {
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map((name) => caches.delete(name)));
      }
      const registration = await navigator.serviceWorker?.getRegistration();
      await registration?.unregister();
    } catch {
      // The reset is best effort; the album is never touched.
    }
    clearCrashes();
    onReset?.();
    setResetting(true);
  }, [onReset, t]);

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'about', label: t('about.title') },
    { id: 'credits', label: t('credits.title') },
    { id: 'privacy', label: t('legal.privacyTitle') },
    { id: 'terms', label: t('legal.termsTitle') },
  ];

  return (
    <div className="overlay" role="dialog" aria-modal="true" data-testid="about-screen">
      <div className="modal about-modal" ref={dialog}>
        <header className="about-header">
          <div>
            <h2>{t('about.title')}</h2>
            <p className="about-version" data-testid="about-version">
              {t('about.version', { version })} · {t('about.build', { build })}
            </p>
          </div>
          <button type="button" onClick={onClose} data-testid="about-close">
            {t('common.close')}
          </button>
        </header>

        <nav className="about-tabs" aria-label={t('about.title')}>
          {tabs.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={entry.id === tab ? 'active' : undefined}
              aria-pressed={entry.id === tab}
              data-testid={`about-tab-${entry.id}`}
              onClick={() => setTab(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </nav>

        <div className="about-body" data-testid="about-body">
          {tab === 'about' ? (
            <>
              <p>{t('about.tagline')}</p>
              <p className="zone-note">{t('about.madeHere')}</p>
              {canInstall ? (
                <button type="button" className="primary" onClick={onInstall} data-testid="about-install">
                  {t('about.install')}
                </button>
              ) : (
                <p className="zone-note" data-testid="about-install-hint">
                  {t('about.noInstall')}
                </p>
              )}
              <p className="zone-note">{t('about.installHint')}</p>
              {rolledBack ? (
                <p className="about-warning" data-testid="about-rolled-back">
                  {t('about.rolledBack')}
                </p>
              ) : null}
              {cacheFull ? (
                <p className="about-warning" data-testid="about-cache-full">
                  {t('about.cacheFull')}
                </p>
              ) : null}
              <div className="about-actions">
                <button type="button" onClick={() => void copy()} data-testid="about-copy-errors">
                  {t('about.copyErrors')}
                </button>
                <button type="button" onClick={() => void reset()} data-testid="about-reset">
                  {t('about.reset')}
                </button>
              </div>
              <p className="zone-note" data-testid="about-error-count">
                {errors.length === 0 ? t('about.noErrors') : t('about.errorCount', { n: errors.length })}
                {copied ? ` · ${t('about.copied')}` : ''}
                {resetting ? ` · ${t('about.resetDone')}` : ''}
              </p>
            </>
          ) : null}

          {tab === 'credits' ? (
            <>
              <ul className="credits-list" data-testid="credits-own">
                {credits.ownWork.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <h3>{t('credits.assets')}</h3>
              <ul className="credits-list" data-testid="credits-assets">
                {credits.assetGroups.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <h3>{t('credits.libraries')}</h3>
              <ul className="credits-list" data-testid="credits-libraries">
                {credits.libraries.map((library) => (
                  <li key={library.name}>
                    {library.name} — {library.licence}
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {tab === 'privacy' ? (
            <article data-testid="legal-privacy">
              <p>{t('legal.privacy.where')}</p>
              <p>{t('legal.privacy.noTracking')}</p>
              <p>{t('legal.privacy.errors')}</p>
              <p>{t('legal.privacy.counts')}</p>
              <p>{t('legal.privacy.clearing')}</p>
              {release.legal.contact ? <p className="zone-note">{t('legal.contact', { contact: release.legal.contact })}</p> : null}
            </article>
          ) : null}

          {tab === 'terms' ? (
            <article data-testid="legal-terms">
              <p>{t('legal.terms.asIs')}</p>
              <p>{t('legal.terms.yours')}</p>
              <p>{t('legal.terms.changes')}</p>
              <p>{t('legal.terms.noAccount')}</p>
              {release.legal.contact ? <p className="zone-note">{t('legal.contact', { contact: release.legal.contact })}</p> : null}
            </article>
          ) : null}
        </div>

        <footer className="about-footer">
          <span className="zone-note">{t('legal.updated', { date: release.legal.updated })}</span>
        </footer>
      </div>
    </div>
  );
}
