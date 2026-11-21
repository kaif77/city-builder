/**
 * June Pell's portrait, drawn here as an original flat illustration (SVG), not a downloaded or
 * generated file (tutorial.md §16, owner answer 2026-11-19: reuse the guide's art rather than
 * commission a new one). The game had no portrait art at all, so this is the guide's own.
 *
 * Palette only, no text: the name beside it carries the name, so the picture is decorative.
 */
export function GuidePortrait({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      role="img"
      aria-label=""
      aria-hidden="true"
      data-testid="guide-portrait"
      focusable="false"
    >
      {/* Warm paper behind her, so the small circle reads at 1.9rem. */}
      <circle cx="24" cy="24" r="24" fill="#efe0c6" />
      {/* Shoulders: a plain teal shirt. */}
      <path d="M9 48c1.2-8.6 7-13 15-13s13.8 4.4 15 13z" fill="#3f6f6c" />
      {/* Hair behind the face. */}
      <path d="M13.5 30c-2.2-9.6.8-19.6 10.5-19.6S36.7 20.4 34.5 30c-1.6 4.6-5.6 7.4-10.5 7.4S15.1 34.6 13.5 30z" fill="#54382a" />
      {/* Face. */}
      <ellipse cx="24" cy="23.6" rx="8.4" ry="9.8" fill="#c98f68" />
      {/* Fringe, parted a little off centre. */}
      <path d="M15.2 20.4c.9-6.9 4.9-10.2 8.8-10.2s7.9 3.3 8.8 10.2c-2.7-3-5.7-4.2-8.8-4.2s-6.1 1.2-8.8 4.2z" fill="#463024" />
      {/* Eyes and a small, calm smile. */}
      <circle cx="20.7" cy="24" r="1.05" fill="#2b1d16" />
      <circle cx="27.3" cy="24" r="1.05" fill="#2b1d16" />
      <path d="M21.2 28.2c1.7 1.15 4 1.15 5.6 0" stroke="#8c5a44" strokeWidth="1.15" fill="none" strokeLinecap="round" />
      {/* Collar. */}
      <path d="M20.4 35.4 24 38.6l3.6-3.2" stroke="#efe0c6" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
