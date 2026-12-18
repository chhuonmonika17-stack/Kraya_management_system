import { onBeforeUnmount, ref } from 'vue';

/** Reactive "is the screen at most `max` px wide?" — follows resizes and rotation. */
export function useIsMobile(max = 640) {
  const query = window.matchMedia(`(max-width: ${max}px)`);
  const isMobile = ref(query.matches);
  const update = (e) => {
    isMobile.value = e.matches;
  };
  query.addEventListener('change', update);
  onBeforeUnmount(() => query.removeEventListener('change', update));
  return isMobile;
}
