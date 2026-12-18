import { ref } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useToast } from './useToast';

/**
 * Stale-while-revalidate: show the last data we had for this page instantly, then refresh it in
 * the background. `loading` is only true when there is nothing to show yet (first visit).
 * The cache lives in memory, is per user, and is cleared on logout.
 */
const cache = new Map();

export function clearDataCache() {
  cache.clear();
}

export function useCachedData(key, fetcher, { initial = null } = {}) {
  const auth = useAuthStore();
  const toast = useToast();
  const fullKey = `${auth.user?.id}:${key}`;

  const data = ref(cache.has(fullKey) ? cache.get(fullKey) : initial);
  const loading = ref(!cache.has(fullKey));
  const refreshing = ref(false);

  async function refresh() {
    refreshing.value = true;
    try {
      const value = await fetcher();
      cache.set(fullKey, value);
      data.value = value;
    } catch (error) {
      toast.error(error);
    } finally {
      loading.value = false;
      refreshing.value = false;
    }
  }

  refresh();
  return { data, loading, refreshing, refresh };
}
