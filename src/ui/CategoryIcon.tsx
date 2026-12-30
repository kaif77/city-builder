/**
 * Small line icons for the bottom bar and the left rail. Original shapes drawn here (no icon set);
 * they carry no text, so the button's own label stays the accessible name.
 */

const PATHS: Record<string, string> = {
  // bottom bar
  roads: 'M9 3 6 21M15 3l3 18M12 4v3M12 10v4M12 17v3',
  transport: 'M5 16V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v8H5ZM5 12h14M8 19v-3M16 19v-3M8.5 9h.01M15.5 9h.01',
  utilities: 'M13 3 6 13h5l-1 8 7-10h-5l1-8Z',
  zones: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  housing: 'M4 11 12 4l8 7M6 10v10h12V10M10 20v-5h4v5',
  shops: 'M4 9h16l-1-4H5L4 9ZM5 9v11h14V9M9 20v-6h6v6',
  offices: 'M6 21V4h9v17M15 9h4v12M9 8h3M9 12h3M9 16h3M3 21h18',
  industry: 'M3 21V11l6 4v-4l6 4V6h3v15H3ZM7 21v-3M12 21v-3',
  services: 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 11c0 5.500-7 10-7 10ZM12 9v5M9.500 11.500h5',
  parks: 'M12 21v-7M12 3c4 2 6 5 4.500 8-1 2-3 3-4.500 3s-3.500-1-4.500-3C6 8 8 5 12 3ZM7 21h10',
  yard: 'M4 20V9l8-5 8 5v11M4 20h16M9 20v-6h6v6M2 20h20',
  landmarks: 'M12 3l2.500 5.500 6 .700-4.500 4 1.300 6-5.300-3.200-5.300 3.200 1.300-6-4.500-4 6-.7L12 3Z',
  surfaces: 'M4 8l8-4 8 4-8 4-8-4ZM4 12l8 4 8-4M4 16l8 4 8-4',
  terrain: 'M2 19 9 7l4 6 3-4 6 10H2ZM9 7l1.500 2.500',
  bulldoze: 'M4 16h11l2-5h3v5M4 16v3h14v-3M7 11V7h5v4M6 21h.01M16 21h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  // left rail
  feed: 'M5 5h14v10H10l-4 4v-4H5V5ZM9 9h6M9 12h4',
  advisors: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.500-6 8-6s8 2 8 6',
  quests: 'M6 3v18M6 4h11l-2 4 2 4H6',
  city: 'M4 20V6M4 20h16M7 16l4-5 3 3 5-7',
  builders: 'M10 4h4v7M10 11V4M8.5 5.300A8 8 0 0 0 4 12.500V15h16v-2.500a8 8 0 0 0-4.500-7.200M2.500 19h19',
  region: 'M12 21s-6-5.500-6-11a6 6 0 0 1 12 0c0 5.500-6 11-6 11ZM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500 20 20',
  layers: 'M12 3 3 8l9 5 9-5-9-5ZM3 12.500l9 5 9-5M3 17l9 5 9-5',
  disasters: 'M13 2 4 14h7l-2 8 9-12h-7l2-8Z',
};

export function CategoryIcon({ id, size = 20 }: { id: string; size?: number }) {
  const path = PATHS[id];
  if (!path) return null;
  return (
    <svg
      className="category-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={path} />
    </svg>
  );
}
