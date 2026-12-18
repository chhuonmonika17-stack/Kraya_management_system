import router from '@/router';

/**
 * Download a page's code before the user clicks (on hover/focus, or when the browser is idle),
 * so opening it feels instant. Vue Router keeps the loaded page, so this runs at most once each.
 */
const started = new Set();

export function prefetchRoute(path) {
  if (started.has(path) || navigator.connection?.saveData) return;
  started.add(path);
  try {
    router.resolve(path).matched.forEach((record) => {
      const component = record.components?.default;
      if (typeof component === 'function') {
        Promise.resolve(component()).catch(() => started.delete(path));
      }
    });
  } catch {
    started.delete(path);
  }
}

export function prefetchWhenIdle(paths) {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
  idle(() => paths.forEach(prefetchRoute));
}
