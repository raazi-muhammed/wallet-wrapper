"use client";

import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { recordsQuery, type Period } from "@/hooks/use-wallet-data";

/** Long enough to skip rows the pointer only passes over, short enough to stay ahead of a click. */
const HOVER_DELAY = 100;

/**
 * Starts loading an account's records once the pointer or focus rests on its
 * link, so they're usually ready by the time it's opened. Every prefetch counts
 * towards the API's hourly limit, so sweeping across the list loads nothing.
 */
export function useHoverPrefetch(session: string, period: Period) {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => cancel, [cancel]);

  /** Handlers for a link to `accountId`'s records (all accounts when left out). */
  return (accountId?: string) => {
    const start = () => {
      cancel();
      timer.current = setTimeout(() => void queryClient.prefetchInfiniteQuery(recordsQuery(session, accountId, period)), HOVER_DELAY);
    };
    return { onPointerEnter: start, onPointerLeave: cancel, onPointerCancel: cancel, onFocus: start, onBlur: cancel };
  };
}
