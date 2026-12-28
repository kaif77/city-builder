import { useEffect, useRef, useState } from 'react';

interface Props {
  /** The live number; null (Sandbox money) shows nothing. */
  value: number | null;
  /** Changes smaller than this are not worth a glance. */
  least: number;
  format: (value: number) => string;
  testId: string;
}

const GATHER_MS = 600;
const SHOW_MS = 1600;

/**
 * "+15,056" floating up beside a HUD number (play-test 2026-12-27: income is the reward, and the number
 * just changed). Small changes are gathered first, so a busy city gives one clear figure instead of a
 * stream. The number itself is never delayed. Reduced motion shows the figure without the movement.
 */
export function StatDelta({ value, least, format, testId }: Props) {
  const seen = useRef(value);
  const gather = useRef<number | null>(null);
  const [shown, setShown] = useState<{ amount: number; key: number } | null>(null);
  const latest = useRef(value);
  latest.current = value;

  useEffect(() => {
    if (value === null || seen.current === null) {
      seen.current = value;
      return;
    }
    if (value === seen.current || gather.current !== null) return;
    gather.current = window.setTimeout(() => {
      gather.current = null;
      const now = latest.current;
      if (now === null || seen.current === null) return;
      const amount = now - seen.current;
      if (Math.abs(amount) < least) return;
      seen.current = now;
      setShown((current) => ({ amount, key: (current?.key ?? 0) + 1 }));
    }, GATHER_MS);
  }, [value, least]);

  useEffect(
    () => () => {
      if (gather.current !== null) window.clearTimeout(gather.current);
    },
    [],
  );

  useEffect(() => {
    if (!shown) return undefined;
    const timer = window.setTimeout(() => setShown(null), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  return (
    <span key={shown.key} className={shown.amount > 0 ? 'stat-delta up' : 'stat-delta down'} data-testid={testId} aria-hidden="true">
      {shown.amount > 0 ? '+' : '−'}
      {format(Math.abs(shown.amount))}
    </span>
  );
}
