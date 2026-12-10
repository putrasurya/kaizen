"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Registers public/sw.js (built by Serwist) and reports when a new version is
// waiting. Same shape as vite-plugin-pwa's hook that this replaced.
export function useRegisterSW() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const serwist = useRef(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return undefined;
    }
    let cancelled = false;
    import("@serwist/window").then(({ Serwist }) => {
      if (cancelled) return;
      const sw = new Serwist("/sw.js", { scope: "/", type: "classic" });
      sw.addEventListener("waiting", () => setNeedRefresh(true));
      serwist.current = sw;
      sw.register();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateServiceWorker = useCallback((reload = true) => {
    const sw = serwist.current;
    if (!sw) return;
    if (reload) sw.addEventListener("controlling", () => window.location.reload());
    sw.messageSkipWaiting();
  }, []);

  return { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker };
}
