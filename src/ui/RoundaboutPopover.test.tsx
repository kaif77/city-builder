import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { JunctionPlan } from '../engine/junctions';
import { createI18n } from '../i18n';
import { RoundaboutPopover } from './RoundaboutPopover';

const PLAN: JunctionPlan = {
  allowed: true,
  reasonKey: null,
  nodeId: 'n1',
  cost: 4000,
  record: null,
};

describe('roundabout popover (F-2.3)', () => {
  const i18n = createI18n();
  beforeAll(async () => {
    await i18n.init();
  });

  function card(overrides: Partial<Parameters<typeof RoundaboutPopover>[0]> = {}) {
    const onSize = vi.fn();
    const onIsland = vi.fn();
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const view = render(
      <RoundaboutPopover
        junction={{ nodeId: 'n1', arms: 4, roundabout: null }}
        plan={PLAN}
        sizeId="small"
        islandId="grass"
        mode="classic"
        residents={5000}
        formatMoney={(value) => `◉ ${Math.round(value)}`}
        x={100}
        y={100}
        onSize={onSize}
        onIsland={onIsland}
        onConfirm={onConfirm}
        onClose={onClose}
        {...overrides}
      />,
    );
    return { onSize, onIsland, onConfirm, onClose, ...view };
  }

  it('offers both sizes and the three islands, and shows the arm count', () => {
    card();
    expect(screen.getByTestId('roundabout-arms')).toHaveTextContent('4 roads meet here');
    expect(screen.getByTestId('roundabout-size-small')).toHaveTextContent('Small Roundabout');
    expect(screen.getByTestId('roundabout-size-large')).toHaveTextContent('Large Roundabout');
    for (const island of ['grass', 'tree', 'fountain']) {
      expect(screen.getByTestId(`roundabout-island-${island}`)).toBeInTheDocument();
    }
    expect(screen.getByTestId('roundabout-confirm')).toHaveTextContent('Build Small Roundabout · ◉ 4000');
  });

  it('marks a locked size and refuses to pick it', () => {
    const { onSize } = card({ residents: 0 });
    const small = screen.getByTestId('roundabout-size-small');
    const large = screen.getByTestId('roundabout-size-large');
    expect(small).toHaveAttribute('data-locked', 'true');
    expect(small).toHaveAttribute('title', 'Needs 2000 residents');
    expect(large).toHaveAttribute('data-locked', 'true');
    fireEvent.click(small);
    expect(onSize).not.toHaveBeenCalled();
  });

  it('picks a size and an island through the engine-owned choices', () => {
    const { onSize, onIsland } = card();
    fireEvent.click(screen.getByTestId('roundabout-size-large'));
    expect(onSize).toHaveBeenCalledWith('large');
    fireEvent.click(screen.getByTestId('roundabout-island-fountain'));
    expect(onIsland).toHaveBeenCalledWith('fountain');
  });

  it('shows the plan reason and keeps the build button shut when the plan is refused', () => {
    card({
      plan: {
        allowed: false,
        reasonKey: 'msg.junctions.roundaboutNoRoom',
        reasonVars: { size: 'small' },
        nodeId: 'n1',
        cost: 0,
        record: null,
        badTiles: [{ x: 10, z: 10 }],
      },
    });
    expect(screen.getByTestId('roundabout-confirm')).toBeDisabled();
    expect(screen.getByTestId('roundabout-reason')).toHaveTextContent('room');
    expect(screen.queryByTestId('roundabout-hint')).toBeNull();
  });

  it('on an existing roundabout it offers removal with the refund, not a size picker', () => {
    const { onConfirm } = card({
      junction: { nodeId: 'n1', arms: 4, roundabout: { size: 'small', island: 'tree' } },
      plan: { ...PLAN, cost: 4000, removing: true, record: null },
    });
    expect(screen.getByTestId('roundabout-current')).toHaveTextContent('Small Roundabout');
    expect(screen.getByTestId('roundabout-current')).toHaveTextContent('Tree Island');
    expect(screen.queryByTestId('roundabout-sizes')).toBeNull();
    const remove = screen.getByTestId('roundabout-remove');
    expect(remove).toHaveTextContent('Remove roundabout · ◉ 4000 back');
    fireEvent.click(remove);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('shows Free instead of a price in Sandbox', () => {
    card({ mode: 'sandbox' });
    expect(screen.getByTestId('roundabout-confirm')).toHaveTextContent('Free');
  });
});
