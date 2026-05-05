/// <reference types="vite/client" />

import type { DevToolsApi } from '../preload/preload';

declare global {
  interface Window {
    devTools: DevToolsApi;
  }
}
