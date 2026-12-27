import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createI18n } from '../i18n';
import { AboutScreen } from './AboutScreen';

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

describe('the About screen (pwa-release.md §2d, §2e, §5)', () => {
  it('shows the version, the four pages and the library licences', () => {
    render(<AboutScreen onClose={() => undefined} />);
    expect(screen.getByTestId('about-version').textContent).toMatch(/0\.1\.0/);
    fireEvent.click(screen.getByTestId('about-tab-credits'));
    expect(screen.getByTestId('credits-libraries').textContent).toContain('MIT');
    expect(screen.getByTestId('credits-own')).toBeTruthy();
    expect(screen.getByTestId('credits-assets')).toBeTruthy();
  });

  it('has a privacy page and a terms page with real text', () => {
    render(<AboutScreen onClose={() => undefined} />);
    fireEvent.click(screen.getByTestId('about-tab-privacy'));
    expect(screen.getByTestId('legal-privacy').textContent).toContain('stay in this browser');
    fireEvent.click(screen.getByTestId('about-tab-terms'));
    expect(screen.getByTestId('legal-terms').textContent).toContain('offered as it is');
  });

  it('offers installing only when the browser has an install prompt', () => {
    const { unmount } = render(<AboutScreen onClose={() => undefined} />);
    expect(screen.queryByTestId('about-install')).toBeNull();
    expect(screen.getByTestId('about-install-hint')).toBeTruthy();
    unmount();
    render(<AboutScreen onClose={() => undefined} canInstall onInstall={() => undefined} />);
    expect(screen.getByTestId('about-install')).toBeTruthy();
  });

  it('says when the last update rolled back and when the cache could not be kept', () => {
    render(<AboutScreen onClose={() => undefined} rolledBack cacheFull />);
    expect(screen.getByTestId('about-rolled-back')).toBeTruthy();
    expect(screen.getByTestId('about-cache-full')).toBeTruthy();
  });

  it('closes on the button and on Esc', () => {
    const onClose = vi.fn();
    render(<AboutScreen onClose={onClose} />);
    fireEvent.click(screen.getByTestId('about-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByTestId('about-screen').querySelector('.about-modal') as HTMLElement, {
      key: 'Escape',
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('copies a report instead of the city itself', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<AboutScreen onClose={() => undefined} context={{ cityName: 'Riverside', mapSize: 256 }} />);
    fireEvent.click(screen.getByTestId('about-copy-errors'));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = writeText.mock.calls[0][0] as string;
    expect(text).toContain('Terra Nova error report');
    expect(text).not.toContain('Riverside');
  });
});
