import { useCallback, useEffect, useState } from 'react';

/** True on a phone or a short laptop screen, where an open card panel would hide the ground. */
export function isSmallScreen(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 700px), (max-height: 800px)').matches;
}

/** What the player folded by hand, kept until the page is closed: a panel opens again the way it was left. */
const foldedByHand = new Map<string, boolean>();

export function rememberedFold(panel: string): boolean {
  return foldedByHand.get(panel) ?? false;
}

export function rememberFold(panel: string, folded: boolean): void {
  foldedByHand.set(panel, folded);
}

const unfoldCalls = new Set<(panel: string) => void>();

/** A message or a tip that sends the player to a panel shows it whole: folded, there would be nothing to pick. */
export function unfoldPanel(panel: string): void {
  foldedByHand.delete(panel);
  unfoldCalls.forEach((call) => call(panel));
}

/** Runs `unfold` when a message opens this panel while it already stands there folded. */
export function useUnfoldCall(panel: string, unfold: () => void) {
  useEffect(() => {
    const call = (id: string) => {
      if (id === panel) unfold();
    };
    unfoldCalls.add(call);
    return () => void unfoldCalls.delete(call);
  }, [panel, unfold]);
}

/**
 * Fold state for a card panel. The panel folds to its header once a card is picked on a small
 * screen (so the ground stays visible), and the chevron opens it again.
 */
export function usePanelFold(panel: string) {
  const [folded, setFolded] = useState(() => rememberedFold(panel));
  const toggle = useCallback(() => {
    rememberFold(panel, !folded);
    setFolded(!folded);
  }, [folded, panel]);
  const foldIfSmall = useCallback(() => {
    if (isSmallScreen()) setFolded(true);
  }, []);
  const unfold = useCallback(() => setFolded(false), []);
  useUnfoldCall(panel, unfold);
  return { folded, toggle, foldIfSmall };
}
