import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { SURFACE_COLOURS_PER_MATERIAL, SURFACE_MATERIALS } from '../engine/surfaces';
import { SurfacesPanel } from './SurfacesPanel';

/**
 * The Surfaces panel — Phase 13B, P-13.4 (`decoration-surfaces.md` §2, §5, §17; owner answers 13a,
 * 14a and 1a). Eight materials, their three colours, and the three approved tools.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

function panelProps(overrides: Partial<Parameters<typeof SurfacesPanel>[0]> = {}) {
  return {
    materialId: SURFACE_MATERIALS[0].id,
    colour: 0,
    tool: 'brush' as const,
    armed: true,
    mode: 'classic' as const,
    money: 10_000,
    paintedCells: 0,
    formatMoney: (value: number) => `◉ ${value}`,
    liveLabel: '',
    liveAllowed: null,
    onMaterial: () => undefined,
    onColour: () => undefined,
    onTool: () => undefined,
    onClose: () => undefined,
    ...overrides,
  };
}

describe('the Surfaces panel (P-13.4)', () => {
  it('offers the eight materials with their own per-tile price', () => {
    render(<SurfacesPanel {...panelProps()} />);
    expect(SURFACE_MATERIALS).toHaveLength(8);
    for (const material of SURFACE_MATERIALS) {
      const card = screen.getByTestId(`surface-card-${material.id}`);
      expect(card.getAttribute('data-price')).toBe(String(material.price));
      expect(card.textContent).toContain(`◉ ${material.price}`);
    }
  });

  it('offers the three approved tools and marks the one in hand', () => {
    const onTool = vi.fn();
    render(<SurfacesPanel {...panelProps({ tool: 'rect', onTool })} />);
    expect(screen.getByTestId('surface-tool-rect').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('surface-tool-brush').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByTestId('surface-tool-fill'));
    expect(onTool).toHaveBeenCalledWith('fill');
    expect(screen.getByTestId('surface-hint').textContent).toContain('corner');
  });

  it('draws each material in its first colour and offers no colour picker in v1 (owner 1a)', () => {
    render(<SurfacesPanel {...panelProps()} />);
    // The card is a colour, not a control: choosing among the three colours is 13C work.
    expect(screen.queryByTestId('surface-colour-0')).toBeNull();
    const first = SURFACE_MATERIALS[0];
    expect(first.colors).toHaveLength(SURFACE_COLOURS_PER_MATERIAL);
    expect(screen.getByTestId(`surface-card-${first.id}`).textContent).toContain('Lawn');
  });

  it('reports a material click and counts the painted cells', () => {
    const onMaterial = vi.fn();
    render(<SurfacesPanel {...panelProps({ onMaterial, paintedCells: 42 })} />);
    fireEvent.click(screen.getByTestId('surface-card-brick'));
    expect(onMaterial).toHaveBeenCalledWith('brick');
    expect(screen.getByTestId('surface-count').textContent).toContain('42');
  });

  it('is free in Sandbox and says so', () => {
    render(<SurfacesPanel {...panelProps({ mode: 'sandbox', money: null })} />);
    expect(screen.getByTestId('surface-card-lawn').textContent).toContain('Free');
  });
});
