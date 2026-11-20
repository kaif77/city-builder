/**
 * Save text as a file the browser downloads — a `.city` or a `.map`. One copy, so the album and the
 * map editor cannot drift apart (they had a byte-identical copy each).
 */
export function downloadText(text: string, filename: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
