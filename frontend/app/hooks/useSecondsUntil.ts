"use client";

import { useEffect, useState } from "react";

/**
 * Whole seconds left until `at` (ms since epoch), ticking down to 0. For the
 * resend countdowns: the store keeps when a new code may be asked for, so a
 * fresh answer always restarts the count, even with the same 120 seconds.
 */
export function useSecondsUntil(at: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = () => setNow(Date.now());
    // Catch up at once on a new `at` (the clock may have been idle).
    const first = setTimeout(tick, 0);
    if (at <= Date.now()) return () => clearTimeout(first);
    const timer = setInterval(() => {
      tick();
      if (Date.now() >= at) clearInterval(timer);
    }, 500);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [at]);

  return Math.max(0, Math.ceil((at - now) / 1000));
}
