import type { ResidentFaceLook } from '../engine/residents';

/** Hair behind the head and in front of it, for each style. All shapes are our own drawing (docs/ASSETS.md). */
const HAIR: Record<string, { back?: string; front: string }> = {
  short: { front: 'M15 21c0-8 4-11.5 9-11.5S33 13 33 21c-2-3.4-5-5-9-5s-7 1.600-9 5z' },
  long: { back: 'M12.500 37c-1.500-14 1-27.500 11.500-27.500S37 23 35.500 37z', front: 'M15 21c.6-7 4.400-10.500 9-10.500S32.400 14 33 21c-4-1-8-3-10-6-1.500 3-4.500 5-8 6z' },
  bob: { back: 'M13 31c-2-12 1.500-21.500 11-21.500S37 19 35 31z', front: 'M15 22c.4-7.600 4-11.500 9-11.500s8.600 3.900 9 11.500c-3-2.600-14-2.600-18 0z' },
  bun: { back: 'M24 3.500a5 5 0 1 1 0 10 5 5 0 0 1 0-10z', front: 'M15 21c.4-7.400 4.200-11 9-11s8.600 3.600 9 11c-2.600-3.600-5.600-4.800-9-4.800S17.600 17.400 15 21z' },
  curls: { back: 'M14 13a5 5 0 0 1 8-3 5 5 0 0 1 8 1 5 5 0 0 1 5 6 5 5 0 0 1 0 8H13a5 5 0 0 1-1-8 4 4 0 0 1 2-4z', front: 'M15.500 20a4 4 0 0 1 5-4.500 4 4 0 0 1 6 0 4 4 0 0 1 6 4.500c-1-5-4-7.500-8.500-7.500S16.500 15 15.500 20z' },
  bald: { front: 'M14.900 25c-1.200-2-.8-5 .4-6.500l.7 6.500zM33.100 25c1.200-2 .8-5-.4-6.500l-.7 6.500z' },
  cap: { front: 'M14.500 19c0-6.500 4-9.500 9.500-9.500s9.500 3 9.500 9.500zM30 17h8.500c.6 1.600-.3 2.600-2 2.600H30z' },
};

/** A resident's face, drawn from a few shapes and colours in `residents.json`. The name beside it says who it is. */
export function ResidentFace({ look }: { look: ResidentFaceLook }) {
  const hair = HAIR[look.hair] ?? HAIR.short;
  const top = look.hair === 'cap' ? look.shirt : look.hairColour;
  return (
    <svg className="resident-face" viewBox="0 0 48 48" aria-hidden="true" focusable="false" data-testid="resident-face">
      <circle cx="24" cy="24" r="24" fill="#e6ddc9" />
      {hair.back ? <path d={hair.back} fill={look.hairColour} /> : null}
      <path d="M8 48c1.500-8.500 7.500-12 16-12s14.500 3.500 16 12z" fill={look.shirt} />
      <path d="M20.500 31h7v6.500c-2 1.800-5 1.800-7 0z" fill={look.skin} />
      <ellipse cx="24" cy="23.500" rx="8.700" ry="10" fill={look.skin} />
      {look.extra === 'beard' ? <path d="M15.600 25c.2 6.600 3.600 10 8.400 10s8.200-3.400 8.400-10c-1.600 2.600-4.400 3.400-8.400 3.400s-6.800-.8-8.400-3.400z" fill={look.hairColour} /> : null}
      <path d={hair.front} fill={top} />
      <circle cx="20.600" cy="23.600" r="1.100" fill="#2b1d16" />
      <circle cx="27.400" cy="23.600" r="1.100" fill="#2b1d16" />
      <path d="M21 29.400c1.800 1.300 4.200 1.300 6 0" stroke={look.extra === 'beard' ? '#f4e6da' : '#8a4a3a'} strokeWidth="1.200" fill="none" strokeLinecap="round" />
      {look.extra === 'glasses' ? (
        <g fill="none" stroke="#2f3a40" strokeWidth="1">
          <circle cx="20.500" cy="23.600" r="2.900" />
          <circle cx="27.500" cy="23.600" r="2.900" />
          <path d="M23.400 23.400h1.200" />
        </g>
      ) : null}
    </svg>
  );
}
