/**
 * Fetch the 3D model's code (`@sq/viewer3d`, ~254 KB gzipped) before the guest reaches step ②.
 *
 * Measured on 16/12: "Continue to Build" waited 2.5 s (desktop) and 3.9 s (slow phone) for the
 * canvas, part of it downloading and parsing this chunk. Once a building type is picked the guest is
 * on the way to step ②, so the download starts then, while the browser is idle. A visitor who never
 * picks a type still never downloads three.js. The same specifier as `Stage`'s dynamic import, so the
 * bundler serves both from one chunk and the second import is free.
 */
let started = false;

export function preload3d(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const run = () => {
    void import('@sq/viewer3d').catch(() => {
      started = false; // a failed prefetch is retried next time; Stage's own import still works
    });
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1500);
}
