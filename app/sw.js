// The service worker, built by Serwist into public/sw.js (see next.config.mjs).
import { defaultCache } from "@serwist/next/worker";
import { NetworkOnly, Serwist } from "serwist";

const serwist = new Serwist({
  // The built app shell, plus "/" itself (added in next.config.mjs) so the app
  // opens offline. State lives in localStorage and syncs when back online.
  precacheEntries: self.__SW_MANIFEST,
  // A reload mid-countdown would interrupt running timers, so a new version
  // waits until AppUpdatePrompt asks the user and sends SKIP_WAITING.
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Sign-in and sync always go to the server: a cached answer would be stale.
    {
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
});

serwist.addEventListeners();
