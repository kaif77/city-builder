import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { TUTORIAL_STEPS } from '../engine/tutorial';
import { TutorialCard } from './TutorialCard';

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

function renderCard(overrides: Partial<Parameters<typeof TutorialCard>[0]> = {}) {
  const props = {
    step: TUTORIAL_STEPS[1],
    index: 2,
    total: 10,
    done: 1,
    collapsed: false,
    justAdvanced: false,
    onCollapse: vi.fn(),
    onShow: vi.fn(),
    onSkip: vi.fn(),
    onHide: vi.fn(),
    ...overrides,
  };
  const view = render(<TutorialCard {...props} />);
  return { props, view };
}

describe('the guide card (tutorial.md §5)', () => {
  it('shows the step, its instruction, the guide and the count', () => {
    const { view } = renderCard();
    expect(view.container.querySelector('[data-testid="tutorial-card"]')?.getAttribute('data-step')).toBe('street');
    expect(screen.getByTestId('tutorial-title').textContent).toBe('Lay a street');
    expect(screen.getByTestId('tutorial-text').textContent).toContain('Roads (T)');
    expect(screen.getByTestId('tutorial-progress').textContent).toContain('Step 2 of 10');
    expect(screen.getByTestId('tutorial-progress').textContent).toContain('1 of 10 done');
    expect(screen.getByTestId('tutorial-guide').textContent).toBe('June Pell');
    // tutorial.md §16: the guide's own portrait, not an initial (built 2026-11-20).
    expect(screen.getByTestId('guide-portrait')).toBeTruthy();
  });

  it('asks for Show me and for the hide, without deciding anything itself', () => {
    const { props } = renderCard();
    fireEvent.click(screen.getByTestId('tutorial-show'));
    expect(props.onShow).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('tutorial-skip'));
    expect(props.onSkip).toHaveBeenCalledTimes(1);
    expect(props.onHide).not.toHaveBeenCalled();
    // Play-test 4: hiding all ten steps asks once, and says where they come back from.
    fireEvent.click(screen.getByTestId('tutorial-hide'));
    expect(props.onHide).not.toHaveBeenCalled();
    expect(screen.getByTestId('tutorial-ask').textContent).toContain('Settings');
    fireEvent.click(screen.getByTestId('tutorial-hide-confirm'));
    expect(props.onHide).toHaveBeenCalledTimes(1);
  });

  it('collapses to the step count and opens again', () => {
    const { props, view } = renderCard({ collapsed: true });
    expect(screen.queryByTestId('tutorial-title')).toBeNull();
    expect(screen.getByTestId('tutorial-progress').textContent).toContain('Step 2 of 10');
    expect(view.container.querySelector('.tutorial-card')?.classList.contains('collapsed')).toBe(true);
    fireEvent.click(screen.getByTestId('tutorial-collapse'));
    expect(props.onCollapse).toHaveBeenCalled();
  });

  it('marks the tick animation when a step has just advanced', () => {
    const { view } = renderCard({ justAdvanced: true });
    expect(view.container.querySelector('.tutorial-card')?.classList.contains('just-advanced')).toBe(true);
  });
});
