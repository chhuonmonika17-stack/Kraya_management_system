<script setup>
import { computed, ref, watch } from 'vue';
import api from '@/services/api';

/**
 * Photos are served behind login, so a plain <img src> can't load them (no token).
 * We download the image with the token and show it from a local blob URL (cached).
 */
const cache = new Map();

const props = defineProps({
  photo: { type: String, default: null },
  name: { type: String, default: '' },
  size: { type: Number, default: 36 },
});

const src = ref(null);
const initials = computed(() =>
  (props.name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join(''),
);

watch(
  () => props.photo,
  async (photo) => {
    src.value = null;
    if (!photo) return;
    try {
      if (!cache.has(photo)) {
        cache.set(photo, api.get(`/photos/${photo}`, { responseType: 'blob' }).then((b) => URL.createObjectURL(b)));
      }
      src.value = await cache.get(photo);
    } catch {
      cache.delete(photo);
    }
  },
  { immediate: true },
);
</script>

<template>
  <el-avatar :size="size" :src="src || undefined" class="user-avatar">{{ initials }}</el-avatar>
</template>

<style scoped>
.user-avatar {
  background: var(--el-color-primary-light-8);
  color: var(--el-color-primary);
  font-weight: 600;
  flex-shrink: 0;
}
</style>
