import { ref } from 'vue';
import { useToast } from './useToast';

/**
 * Server-side pagination helper.
 * fetcher({ page, limit }) must return { items, total }.
 */
export function usePagination(fetcher, { limit = 10 } = {}) {
  const toast = useToast();
  const items = ref([]);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(limit);
  const loading = ref(false);

  async function load() {
    loading.value = true;
    try {
      const result = await fetcher({ page: page.value, limit: pageSize.value });
      items.value = result.items;
      total.value = result.total;
      // If we deleted the last row of the last page, step back a page.
      if (items.value.length === 0 && page.value > 1) {
        page.value -= 1;
        await load();
      }
    } catch (error) {
      toast.error(error);
    } finally {
      loading.value = false;
    }
  }

  /** Go back to page 1 (after changing a search or filter) and reload. */
  function reset() {
    page.value = 1;
    return load();
  }

  return { items, total, page, pageSize, loading, load, reset };
}
