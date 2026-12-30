/** The line icons of the Living Map frame. Our own shapes; the button's label is the name a screen reader says. */
const PATHS = {
  people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20c0-3.600 2.800-5.500 6.500-5.500s6.500 1.900 6.500 5.500M16 4.300a3.500 3.500 0 0 1 0 6.400M18 14.800c2.200.7 3.500 2.500 3.500 5.200',
  money: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  mood: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9 9.500h.01M15 9.500h.01M8.500 15h7',
  moodUp: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9 9.500h.01M15 9.500h.01M8 14c1 1.800 2.400 2.600 4 2.600s3-.8 4-2.600',
  moodDown: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9 9.500h.01M15 9.500h.01M8 16.600c1-1.800 2.400-2.600 4-2.600s3 .8 4 2.600',
  supplies: 'M13 3 6 13h5l-1 8 7-10h-5l1-8Z',
  pause: 'M8 5v14M16 5v14',
  undo: 'M9 7 4 12l5 5M4 12h10a5 5 0 0 1 5 5v1',
  redo: 'M15 7l5 5-5 5M20 12H10a5 5 0 0 0-5 5v1',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.500 10 17 19 7.500',
  warn: 'M12 4 2.800 19.500h18.400L12 4ZM12 10v4.500M12 17.200h.01',
  helmet: 'M10 4h4v7M10 11V4M8.500 5.300A8 8 0 0 0 4 12.500V15h16v-2.500a8 8 0 0 0-4.500-7.200M2.500 19h19',
  save: 'M5 4h11l3 3v13H5V4ZM8 4v5h7V4M8 20v-6h8v6',
  centre: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  walk: 'M13 6a1.800 1.800 0 1 0 0-3.600A1.800 1.800 0 0 0 13 6ZM9 21l2.500-6-2-3 1-4.500 3 1.500 2.500 2M11.500 15l3 2 1 4M10.500 7.500 7.500 9 7 12',
  drive: 'M4 16v-4l2-5h12l2 5v4H4ZM4 12h16M7 16v2.500M17 16v2.500M7.500 14h.01M16.500 14h.01',
  label: 'M4 5h16v10h-6l-2 3.500L10 15H4V5ZM8 10h8',
  spot: 'M4 11 12 4l8 7M6 10v10h12V10',
} as const;

export type IconId = keyof typeof PATHS;

export function Icon({ id, size = 22 }: { id: IconId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[id]} />
    </svg>
  );
}
