import { useEffect, useState } from "react";

/** Longer than the slowest overlay exit (the phone sheet's 500ms). */
const EXIT_MS = 550;

/**
 * Keeps the last non-null value for a moment after it's cleared, so an overlay
 * rendered from it can play its exit animation before it unmounts.
 */
export function useLastPresent<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);

  useEffect(() => {
    if (value !== null) return;
    const timer = setTimeout(() => setLast(null), EXIT_MS);
    return () => clearTimeout(timer);
  }, [value]);

  return value ?? last;
}
