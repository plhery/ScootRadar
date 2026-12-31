import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * An IntersectionObserver for jsdom, which has none and lays nothing out: `inView()` and `outside()` say of every
 * element watched, as a browser would, that it is in view or not.
 */
export function watchedElements() {
  const observers = new Map<object, { seen: IntersectionObserverCallback; targets: Element[] }>();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(seen: IntersectionObserverCallback) { observers.set(this, { seen, targets: [] }); }
    observe(target: Element) { observers.get(this)?.targets.push(target); }
    disconnect() { observers.delete(this); }
  });
  const say = (isIntersecting: boolean) => act(() => {
    for (const [observer, { seen, targets }] of [...observers]) {
      seen(targets.map(target => ({ target, isIntersecting }) as IntersectionObserverEntry), observer as IntersectionObserver);
    }
  });
  return { inView: () => say(true), outside: () => say(false) };
}
