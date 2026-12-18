<script setup>
/** Grey placeholder shapes shown while a page loads for the first time. */
defineProps({
  variant: { type: String, default: 'table' }, // dashboard | cards | table | profile
  rows: { type: Number, default: 6 },
});
</script>

<template>
  <div class="page-skeleton" aria-busy="true" aria-label="Loading">
    <template v-if="variant === 'dashboard'">
      <div class="stats-grid">
        <div v-for="i in 4" :key="i" class="sk-card">
          <el-skeleton animated>
            <template #template>
              <div class="row-between">
                <el-skeleton-item variant="text" style="width: 45%" />
                <el-skeleton-item variant="rect" class="sk-icon" />
              </div>
              <el-skeleton-item variant="h1" style="width: 35%; height: 28px; margin-top: 12px" />
            </template>
          </el-skeleton>
        </div>
      </div>
      <div class="charts-grid">
        <div v-for="i in 2" :key="i" class="sk-card">
          <el-skeleton animated>
            <template #template>
              <el-skeleton-item variant="text" style="width: 40%; margin-bottom: 18px" />
              <el-skeleton-item variant="rect" style="width: 100%; height: 240px; border-radius: 12px" />
            </template>
          </el-skeleton>
        </div>
      </div>
    </template>

    <div v-else-if="variant === 'cards'" class="cards">
      <div v-for="i in 3" :key="i" class="sk-card">
        <el-skeleton animated :rows="3" />
      </div>
    </div>

    <div v-else-if="variant === 'profile'" class="sk-card">
      <el-skeleton animated>
        <template #template>
          <el-skeleton-item variant="circle" style="width: 96px; height: 96px" />
          <el-skeleton-item variant="h3" style="width: 40%; margin: 18px 0 10px" />
          <el-skeleton-item v-for="i in 5" :key="i" variant="text" style="width: 100%; height: 34px; margin-top: 8px" />
        </template>
      </el-skeleton>
    </div>

    <div v-else class="sk-card">
      <el-skeleton animated>
        <template #template>
          <div v-for="i in rows" :key="i" class="sk-row">
            <el-skeleton-item variant="circle" style="width: 32px; height: 32px; flex-shrink: 0" />
            <el-skeleton-item variant="text" style="width: 30%" />
            <el-skeleton-item variant="text" style="width: 18%; margin-left: auto" />
          </div>
        </template>
      </el-skeleton>
    </div>
  </div>
</template>

<style scoped>
.sk-card {
  background: var(--app-surface);
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius);
  padding: 20px;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 18px;
}

.row-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.sk-icon {
  width: 42px;
  height: 42px;
  border-radius: 13px;
}

.sk-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-bottom: 1px solid var(--app-border);
}

.sk-row:last-child {
  border-bottom: none;
}

.page-skeleton :deep(.el-skeleton__item) {
  background: var(--app-surface-3);
}
</style>
