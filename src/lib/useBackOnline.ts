import { useEffect, useEffectEvent } from 'react';

/** Runs `again` when the browser is back online: what failed without a connection is asked for at once, not at the rider's next move. */
export function useBackOnline(again: () => void): void {
  const run = useEffectEvent(again);
  useEffect(() => {
    const online = () => run();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, []);
}
