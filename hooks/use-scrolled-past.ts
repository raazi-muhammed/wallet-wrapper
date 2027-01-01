import { useEffect, useState } from "react";

/** Whether the element given to the returned ref has scrolled out above `topInset` pixels. */
export function useScrolledPast(topInset = 0) {
  const [element, ref] = useState<HTMLElement | null>(null);
  const [past, setPast] = useState(false);

  useEffect(() => {
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const { height, bottom } = entry.boundingClientRect;
        // No height: the pane is hidden (phones show one at a time), not scrolled.
        setPast(!entry.isIntersecting && height > 0 && bottom <= topInset);
      },
      { rootMargin: `-${topInset}px 0px 0px 0px` }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, topInset]);

  return [ref, past] as const;
}
