import { useCallback, useState } from 'react';

/** True on a phone or a short laptop screen, where an open card panel would hide the ground. */
export function isSmallScreen(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 700px), (max-height: 800px)').matches;
}

/**
 * Fold state for a card panel. The panel folds to its header once a card is picked on a small
 * screen (so the ground stays visible), and the chevron opens it again.
 */
export function usePanelFold() {
  const [folded, setFolded] = useState(false);
  const toggle = useCallback(() => setFolded((value) => !value), []);
  const foldIfSmall = useCallback(() => {
    if (isSmallScreen()) setFolded(true);
  }, []);
  return { folded, toggle, foldIfSmall };
}
