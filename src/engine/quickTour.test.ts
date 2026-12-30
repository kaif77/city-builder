import { describe, expect, it } from 'vitest';
import { boxAround, placeCard } from './quickTour';

describe('where the card stands', () => {
  const card = { width: 360, height: 200 };
  const wide = { width: 1440, height: 900 };
  it('stands in the middle without a thing to point at, or without room beside it', () => {
    expect(placeCard(null, card, wide)).toEqual({ left: 540, top: 350 });
    expect(placeCard({ left: 0, top: 0, width: 1440, height: 900 }, card, wide)).toEqual({ left: 540, top: 350 });
  });
  it('stands under, over or beside the lit thing, whole on the screen and never over it', () => {
    const things = [
      { left: 300, top: 16, width: 800, height: 66 }, // under
      { left: 1110, top: 560, width: 320, height: 330 }, // over
      { left: 1370, top: 105, width: 52, height: 700 }, // left of it
      { left: 10, top: 105, width: 52, height: 700 }, // right of it
      { left: 285, top: 640, width: 80, height: 80 }, // the helmet on a phone
    ];
    for (const screenSize of [wide, { width: 375, height: 740 }]) {
      for (const thing of things) {
        if (thing.left + thing.width > screenSize.width || thing.height > 400 && screenSize.width < 400) continue;
        const at = placeCard(thing, { width: Math.min(360, screenSize.width - 16), height: 200 }, screenSize);
        const right = at.left + Math.min(360, screenSize.width - 16);
        expect(at.left).toBeGreaterThanOrEqual(8);
        expect(right).toBeLessThanOrEqual(screenSize.width - 8);
        expect(at.top).toBeGreaterThanOrEqual(8);
        expect(at.top + 200).toBeLessThanOrEqual(screenSize.height - 8);
        expect(at.left < thing.left + thing.width && right > thing.left && at.top < thing.top + thing.height && at.top + 200 > thing.top).toBe(false);
      }
    }
  });
  it('draws one box round the parts that can be seen', () => {
    expect(boxAround([{ left: 0, top: 0, width: 0, height: 0 }])).toBeNull();
    expect(boxAround([{ left: 10, top: 20, width: 30, height: 40 }, { left: 0, top: 0, width: 0, height: 0 }, { left: 50, top: 5, width: 10, height: 10 }])).toEqual({ left: 10, top: 5, width: 50, height: 55 });
  });
});
