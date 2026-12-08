"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Keeps the smartphone screen awake during active running or strength sessions
 * when the Screen Wake Lock API is supported by the browser (Android Chrome / Edge).
 */
export function useWakeLock(enabled: boolean): {
  supported: boolean;
  active: boolean;
} {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    const wakeLockApi =
      typeof navigator !== "undefined" && "wakeLock" in navigator
        ? navigator.wakeLock
        : undefined;
    const isSupported = Boolean(wakeLockApi?.request);
    setSupported(isSupported);

    if (!isSupported || !enabled) {
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
      setActive(false);
      return;
    }

    let cancelled = false;

    async function acquire() {
      if (cancelled || !wakeLockApi) return;
      try {
        const sentinel = await wakeLockApi.request("screen");
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        setActive(true);
        sentinel.addEventListener("release", () => {
          if (!cancelled) setActive(false);
        });
      } catch {
        if (!cancelled) setActive(false);
      }
    }

    const handleVisibility = () => {
      if (!document.hidden && enabled) {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
      setActive(false);
    };
  }, [enabled]);

  return { supported, active };
}
