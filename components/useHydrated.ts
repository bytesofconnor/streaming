"use client";

import { useSyncExternalStore } from "react";

let clientReady = false;

/** Stays false through hydration, then becomes true. Score data must not change the first client render. */
export function useHydrated() {
  return useSyncExternalStore(
    (onStoreChange) => {
      const id = window.setTimeout(() => {
        clientReady = true;
        onStoreChange();
      }, 0);
      return () => window.clearTimeout(id);
    },
    () => clientReady,
    () => false,
  );
}
