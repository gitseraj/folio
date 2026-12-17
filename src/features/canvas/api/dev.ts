import { canvasApi } from "./index";

interface DevWindow extends Window {
  folio?: Record<string, unknown>;
}

/**
 * Exposes the Canvas Action API as `window.folio.canvas` in development so the
 * contract can be exercised from the console before the agent exists.
 */
export function installCanvasDevTools(): void {
  if (!import.meta.env.DEV) return;

  const target = window as DevWindow;
  target.folio = { ...(target.folio ?? {}), canvas: canvasApi };
}
