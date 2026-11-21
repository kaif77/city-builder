import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { createBlankMap, toggleEdge } from '../engine/mapEditor';
import { putCity, resetMemoryAlbum, type CityRecord } from '../save/album';
import { resetMemoryMaps, saveMap } from '../save/mapLibrary';
import { MapLibraryScreen } from './MapLibraryScreen';

/**
 * The map library screen (map-editor.md §2.11, the three §3 delete rows): it lists saved maps, opens
 * one in the editor, and deletes only after asking — refusing when a city is playing the map.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

beforeEach(() => {
  resetMemoryAlbum();
  resetMemoryMaps();
});

function map(name: string, now: string) {
  return toggleEdge(createBlankMap({ name, now }), 'n', 6, 'road');
}

async function savedMap(name: string, now = '2026-11-19T00:00:00.000Z') {
  const result = await saveMap(map(name, now), '', now);
  if (!result.ok) throw new Error(result.reasonKey);
  return result.record.map;
}

function cityOn(mapId: string, name = 'Harbour City'): CityRecord {
  return {
    id: `city-${name}`,
    name,
    createdAt: '2026-11-19T00:00:00.000Z',
    updatedAt: '2026-11-19T00:00:00.000Z',
    thumbnail: '',
    // Only the card fields are read by `listCities` (album.ts → cardOf).
    save: {
      meta: { mode: 'classic', mapId, mapSize: 128, residents: 120, money: 90_000, day: 4 },
    } as unknown as CityRecord['save'],
    autosaves: [],
  };
}

describe('the map library screen (P-14B.6)', () => {
  it('says the list is empty and offers a new map', () => {
    const onNew = vi.fn();
    render(<MapLibraryScreen onOpen={() => undefined} onNew={onNew} onBack={() => undefined} />);
    expect(screen.getByTestId('map-library-empty')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('map-library-new'));
    expect(onNew).toHaveBeenCalledOnce();
  });

  it('lists saved maps newest first and opens one in the editor', async () => {
    const older = await savedMap('Older Hills', '2026-11-18T00:00:00.000Z');
    await savedMap('Newer Hills', '2026-11-19T00:00:00.000Z');
    const onOpen = vi.fn();
    render(<MapLibraryScreen onOpen={onOpen} onNew={() => undefined} onBack={() => undefined} />);

    const names = await screen.findAllByTestId('map-card-name');
    expect(names.map((node) => node.textContent)).toEqual(['Newer Hills', 'Older Hills']);

    const cards = screen.getAllByTestId('map-card');
    const olderCard = cards.find((card) => card.getAttribute('data-map-id') === older.id);
    expect(olderCard).toBeTruthy();
    fireEvent.click(olderCard!.querySelector('[data-testid="map-open"]') as HTMLElement);
    await waitFor(() => expect(onOpen).toHaveBeenCalledOnce());
    expect((onOpen.mock.calls[0][0] as { name: string }).name).toBe('Older Hills');
  });

  it('asks before deleting, and cancelling keeps the map', async () => {
    await savedMap('Kept Hills');
    render(<MapLibraryScreen onOpen={() => undefined} onNew={() => undefined} onBack={() => undefined} />);
    await screen.findAllByTestId('map-card');

    fireEvent.click(screen.getByTestId('map-delete'));
    expect(screen.getByTestId('map-delete-confirm')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('map-delete-cancel'));
    expect(screen.queryByTestId('map-delete-confirm')).toBeNull();
    expect(await screen.findAllByTestId('map-card')).toHaveLength(1);

    fireEvent.click(screen.getByTestId('map-delete'));
    fireEvent.click(screen.getByTestId('map-delete-yes'));
    await waitFor(() => expect(screen.queryByTestId('map-card')).toBeNull());
    expect(screen.getByTestId('map-library-message').textContent).toBe('Map deleted');
    expect(screen.getByTestId('map-library-empty')).toBeInTheDocument();
  });

  it('refuses to delete a map a city is playing, and names the city', async () => {
    const held = await savedMap('Played Hills');
    await putCity(cityOn(held.id, 'Harbour City'));
    render(<MapLibraryScreen onOpen={() => undefined} onNew={() => undefined} onBack={() => undefined} />);
    await screen.findAllByTestId('map-card');

    fireEvent.click(screen.getByTestId('map-delete'));
    fireEvent.click(screen.getByTestId('map-delete-yes'));

    await waitFor(() =>
      expect(screen.getByTestId('map-library-message').textContent).toBe(
        'A city is playing this map: Harbour City. Delete that city first.',
      ),
    );
    expect(await screen.findAllByTestId('map-card')).toHaveLength(1);
  });
});
