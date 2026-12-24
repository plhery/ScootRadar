'use client';

import { useRef, type ReactNode } from 'react';
import { selectionFeedback } from '@/lib/feedback';
import { focusCard, useFocusHandover } from '@/lib/useFocusHandover';

/** "Try again": it turns while the request is on its way, and leaves with the failure once it is answered. */
export default function RetryButton({ className = '', busy, onRetry, children }: {
  className?: string;
  busy: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useFocusHandover(buttonRef, focusCard);
  return (
    <button
      ref={buttonRef}
      type="button"
      className={`${className} retry-button`.trim()}
      aria-busy={busy}
      onClick={() => { selectionFeedback(); onRetry(); }}
    >
      <span>{children}</span>
    </button>
  );
}
