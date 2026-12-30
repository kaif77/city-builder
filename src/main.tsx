import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import App from './App';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { changeLanguage, createI18n } from './i18n';
import { loadPreferences } from './prefs';
import { currentBuild, markBootStart } from './release/boot';
import { installCrashHandlers } from './release/crash';
import { reportToCrashService, startCrashService } from './release/sentry';
import { requestRollback } from './release/serviceWorker';
import './styles.css';
import './living-map.css';

const instance = createI18n();
const preferences = loadPreferences();

async function start() {
  await instance.init();
  if (preferences.language !== 'en') {
    await changeLanguage(instance, preferences.language);
  }
  const container = document.getElementById('root');
  if (!container) throw new Error('Missing #root element');
  createRoot(container).render(
    <StrictMode>
      <I18nextProvider i18n={instance}>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </I18nextProvider>
    </StrictMode>,
  );
}

/**
 * Startup order (pwa-release.md §15, §2c):
 * 1. note this start, so a build that never reaches the title screen is counted;
 * 2. after two failed starts, have the worker clear its cache and reload a clean copy;
 * 3. otherwise catch errors, start the error service if a key exists, and build the game.
 */
const build = currentBuild();
const boot = markBootStart(build);
if (boot.rollback && requestRollback()) {
  // The offline copy is being cleared and reloaded; that reload is this page's last act.
} else {
  installCrashHandlers({ onEntry: reportToCrashService });
  void startCrashService();
  void start();
}

