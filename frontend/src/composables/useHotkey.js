import { onBeforeUnmount, onMounted } from 'vue';

export const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
/** Label for the modifier key in shortcut hints: ⌘ on Apple devices, Ctrl elsewhere. */
export const modKey = isMac ? '⌘' : 'Ctrl';

/** Calls handler on Ctrl+<key> (⌘+<key> on Mac) while the component is mounted. */
export function useHotkey(key, handler) {
  const onKeydown = (event) => {
    if ((isMac ? event.metaKey : event.ctrlKey) && !event.altKey && event.key.toLowerCase() === key) {
      event.preventDefault();
      handler(event);
    }
  };
  onMounted(() => window.addEventListener('keydown', onKeydown));
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
}
