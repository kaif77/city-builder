import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import data from '../data/animals.json';
import { CAT_KINDS, GOAT_PHOTO, SECRET_PHOTO, catFinds, hasBell, type AnimalsState } from '../engine/animals';

/** One small picture for each place: the colour behind it and a few shapes, drawn by us. */
const SCENES: Record<string, [string, Array<[string, string]>]> = {
  tree: ['#cfe6c0', [['#7a5636', 'M44 20h6v26h-6z'], ['#4d8a4a', 'M28 24a19 17 0 0 1 38 0z']]],
  river: ['#cfe6c0', [['#6fb0d6', 'M0 34q16-6 32 0t32 0v18H0z'], ['#e0a24a', 'M46 40l8-4v8zM54 40a5 3 0 1 0 6 0']]],
  bench: ['#bfe0b0', [['#8a5f3c', 'M8 26h48v4H8zM8 33h48v4H8zM12 37h4v10h-4zM48 37h4v10h-4z']]],
  roof: ['#c4dff0', [['#b5533c', 'M2 48L32 26l30 22z']]],
  porch: ['#9fb4c6', [['#7a5636', 'M4 12h56v6H4zM8 18h4v30H8zM52 18h4v30h-4z'], ['#6f93b5', 'M18 0l-2 8M34 0l-2 8M50 0l-2 8']]],
  busShelter: ['#c4dff0', [['#3f7a8c', 'M6 36h52v5H6zM10 41h3v11h-3zM51 41h3v11h-3z']]],
  fireSteps: ['#e9d9c2', [['#b23a32', 'M8 6h48v34H8z'], ['#f2e6d0', 'M16 14h14v26H16zM34 14h14v26H34z']]],
  librarySteps: ['#e6dcc6', [['#b9a888', 'M6 38h52v5H6zM2 43h60v5H2z'], ['#8c7a5c', 'M14 10h5v28h-5zM29 10h5v28h-5zM44 10h5v28h-5z']]],
  school: ['#cfe6c0', [['#c98a3c', 'M8 14h48v24H8z'], ['#7fb6d6', 'M14 20h8v8h-8zM28 20h8v8h-8zM42 20h8v8h-8z']]],
  shopWindow: ['#f0dfc8', [['#c85a4a', 'M6 8h52v8H6z'], ['#a9d3e2', 'M10 18h44v24H10z']]],
  chimney: ['#d5dbe0', [['#8f5a4a', 'M40 8h12v40H40z'], ['#ffffff', 'M44 2a5 4 0 1 1 8 2z']]],
  warmPlant: ['#d5dbe0', [['#9aa4ac', 'M6 40l5-28h14l5 28zM34 40l5-28h14l5 28z'], ['#f2b632', 'M30 16l-6 12h6l-3 10 9-13h-6l4-9z']]],
  goat: ['#cfe6c0', []],
  both: ['#f7d9a8', []],
};

function Photo({ kind, bell }: { kind: string; bell: boolean }) {
  const [sky, shapes] = SCENES[kind];
  const goat = kind === GOAT_PHOTO || kind === SECRET_PHOTO;
  return (
    <svg viewBox="0 0 64 52" aria-hidden="true">
      <rect width="64" height="52" fill={sky} />
      {shapes.map(([fill, d]) => (
        <path key={d} d={d} fill={fill} stroke={fill} strokeWidth="0.8" />
      ))}
      {goat ? (
        <g>
          <path d="M16 28h26v14H16z" fill="#f1ebdf" />
          <path d="M18 42h4v8h-4zM36 42h4v8h-4z" fill="#d9d0c0" />
          <path d="M40 18h12l3 8-8 6h-7z" fill="#f1ebdf" />
          <path d="M43 18l-3-9 6 9zM49 18l-1-9 4 9z" fill="#8a7f70" />
          <circle cx="48" cy="23" r="1.3" fill="#2a2a2a" />
          <path d="M44 32l2 5 2-5z" fill="#cfc5b2" />
        </g>
      ) : null}
      {goat && kind !== SECRET_PHOTO ? null : (
        <g transform={kind === SECRET_PHOTO ? 'translate(-3 -16)' : undefined}>
          <ellipse cx="30" cy="42" rx="13" ry="6.5" fill="#e08a3c" />
          <path d="M22 37l3 0 1 5-3 0zM28 36l3 0 1 5-3 0z" fill="#b9642a" />
          <circle cx="42" cy="39" r="5.5" fill="#e08a3c" />
          <path d="M37.5 36l1-5 3 3.4zM43 34.4l3-3.4 1 5z" fill="#b9642a" />
          <path d="M39 40h2M43 40h2" stroke="#2a2a2a" strokeWidth="0.9" />
          <ellipse cx="38" cy="47" rx="3" ry="1.6" fill="#faf6ee" />
          {bell ? <circle cx="42" cy="45.5" r="1.8" fill="#ffd24a" /> : null}
        </g>
      )}
    </svg>
  );
}

/** The photos of the city cat, one for each kind of place, and of the goat (cat-and-goat.md). */
export function CatAlbum({ state, farm, onName }: { state: AnimalsState; farm: boolean; onName: (name: string) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(state.name ?? '');
  const met = state.album.length > 0;
  // The last picture is a secret: nothing here says it exists before it is found.
  const kinds = [...CAT_KINDS, ...(farm || state.album.includes(GOAT_PHOTO) ? [GOAT_PHOTO] : []), ...(state.album.includes(SECRET_PHOTO) ? [SECRET_PHOTO] : [])];
  return (
    <div data-testid="cat-album">
      <p className="zone-note">{t(state.on ? 'animals.intro' : 'animals.off')}</p>
      {met ? (
        <form
          className="cat-name"
          onSubmit={(event) => {
            event.preventDefault();
            onName(name);
          }}
        >
          <label htmlFor="cat-name">{t(state.name ? 'animals.name' : 'animals.nameAsk')}</label>
          <input id="cat-name" data-testid="cat-name" value={name} maxLength={data.nameLength} placeholder={t('animals.renamePlaceholder')} onChange={(event) => setName(event.target.value)} />
          <button type="submit" data-testid="cat-name-save" disabled={!name.trim() || name.trim() === state.name}>
            {t('animals.save')}
          </button>
        </form>
      ) : null}
      <p data-testid="cat-count">{hasBell(state) ? t('animals.bell', { cat: state.name ?? t('fun.cat.that') }) : t('animals.count', { n: catFinds(state), of: CAT_KINDS.length })}</p>
      <ul className="cat-photos">
        {kinds.map((kind) => {
          const found = state.album.includes(kind);
          return (
            <li key={kind} className={found ? 'found' : ''} data-testid={`cat-photo-${kind}`}>
              {found ? <Photo kind={kind} bell={hasBell(state)} /> : <span className="cat-blank" aria-hidden="true" />}
              <span>{t(found ? `animals.kind.${kind}` : 'animals.unknown')}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
