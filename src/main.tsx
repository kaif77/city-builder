import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import App from './App';
import { changeLanguage, createI18n } from './i18n';
import { loadPreferences } from './prefs';
import './styles.css';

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
        <App />
      </I18nextProvider>
    </StrictMode>,
  );
}

void start();
