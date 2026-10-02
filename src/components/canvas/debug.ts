/**
 * In development, puts live handles on `window.__world` for the browser
 * console and browser tests: the stores, the rig, the renderer, scene and
 * camera. Returns the cleanup. Production builds leave window alone.
 */
export function exposeWorld(handles: Record<string, unknown>) {
  if (process.env.NODE_ENV === "production") return () => {};
  const target = window as unknown as { __world?: Record<string, unknown> };
  target.__world = { ...target.__world, ...handles };
  return () => {
    for (const key of Object.keys(handles)) delete target.__world?.[key];
  };
}
