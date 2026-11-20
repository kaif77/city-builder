/**
 * Save text as a file the browser downloads — a `.city` or a `.map`. One copy, so the album and the
 * map editor cannot drift apart (they had a byte-identical copy each).
 */
export function downloadText(text: string, filename: string): void {
  downloadBlob(new Blob([text], { type: 'application/json' }), filename);
}

/** Save any blob under a filename; photo mode uses it for its PNG (photo-mode.md §4). */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
