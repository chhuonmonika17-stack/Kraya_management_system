<script setup>
import PageSkeleton from './PageSkeleton.vue';

/**
 * el-table + el-pagination. Put <el-table-column> elements in the default slot.
 * Usage: <BaseTable :data :loading :total v-model:page v-model:page-size @change="load">
 */
const props = defineProps({
  data: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  pageSize: { type: Number, default: 10 },
  paginate: { type: Boolean, default: true },
  emptyText: { type: String, default: 'No data yet' },
});
const emit = defineEmits(['update:page', 'update:pageSize', 'change']);

function onPage(page) {
  emit('update:page', page);
  emit('change');
}

function onSize(size) {
  emit('update:pageSize', size);
  emit('update:page', 1);
  emit('change');
}
</script>

<template>
  <div class="base-table">
    <!-- first load: placeholder rows; later reloads keep the old rows visible under a light overlay -->
    <PageSkeleton v-if="props.loading && !data.length" variant="table" :rows="Math.min(pageSize, 8)" class="table-skeleton" />
    <el-table v-else v-loading="props.loading" :data="data" :empty-text="emptyText" style="width: 100%">
      <slot />
    </el-table>
    <div v-if="paginate && total > 0" class="pager">
      <el-pagination
        :current-page="page"
        :page-size="pageSize"
        :total="total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        background
        small
        @current-change="onPage"
        @size-change="onSize"
      />
    </div>
  </div>
</template>

<style scoped>
.table-skeleton :deep(.sk-card) {
  border: none;
  padding: 0 4px;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  overflow-x: auto;
}
</style>
