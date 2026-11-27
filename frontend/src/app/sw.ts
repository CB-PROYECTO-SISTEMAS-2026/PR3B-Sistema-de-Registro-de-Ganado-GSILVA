/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/turbopack/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

function hostOf(envUrl: string | undefined): string | null {
  if (!envUrl) return null;
  try {
    return new URL(envUrl).hostname;
  } catch {
    return null;
  }
}

const API_HOST = hostOf(process.env.NEXT_PUBLIC_API_URL);
const POWERSYNC_HOST = hostOf(process.env.NEXT_PUBLIC_POWERSYNC_URL);

/** Backend / sync no deben pasar por NetworkFirst (lanza no-response si la red falla). */
function isBackendHost(hostname: string) {
  if (API_HOST && hostname === API_HOST) return true;
  if (POWERSYNC_HOST && hostname === POWERSYNC_HOST) return true;
  // Fallback hosted: Nest/PowerSync en Render (el web app es arreo-web.*)
  if (
    hostname.endsWith(".onrender.com") &&
    !hostname.startsWith("arreo-web")
  ) {
    return true;
  }
  return false;
}

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher({ sameOrigin, url }) {
        return !sameOrigin && isBackendHost(url.hostname);
      },
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
