'use client';

import { useLayoutEffect, type RefObject } from 'react';

/** The search bar has the focus where nothing nearer is left: it is always in the page, at its start. */
export function focusSearchBar() {
  document.querySelector<HTMLElement>('.bar-button')?.focus({ preventScroll: true });
}

/** The map, from where the Tab key goes on to its markers. */
export function focusMap() {
  document.querySelector<HTMLElement>('.map-container')?.focus({ preventScroll: true });
}

/** The card around a button that leaves it, or else the search bar. */
export function focusCard(from: HTMLElement) {
  const card = from.closest<HTMLElement>('[tabindex="-1"]');
  if (card) card.focus({ preventScroll: true });
  else focusSearchBar();
}

/**
 * Hands the focus on when what has it leaves the page: "Try again" goes once the scooters are there, and the focus
 * went with it, to nowhere. The Tab key then started again from the top, and a screen reader lost its place.
 * `next` is a function of the module, the same one at every render.
 */
export function useFocusHandover(ref: RefObject<HTMLElement | null>, next: (leaving: HTMLElement) => void = focusSearchBar) {
  useLayoutEffect(() => {
    const element = ref.current;
    return () => {
      if (element?.contains(document.activeElement)) next(element);
    };
  }, [next, ref]);
}
