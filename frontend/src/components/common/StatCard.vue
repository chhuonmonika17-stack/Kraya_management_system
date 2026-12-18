<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '–' },
  icon: { type: String, default: 'DataLine' },
  color: { type: String, default: '#4f46e5' },
  hint: { type: String, default: '' },
});
</script>

<template>
  <div class="stat-card" :style="{ '--accent': color }">
    <div class="top">
      <span class="label">{{ label }}</span>
      <span class="icon"><el-icon :size="20"><component :is="icon" /></el-icon></span>
    </div>
    <div class="value">{{ value ?? '–' }}</div>
    <div v-if="hint" class="hint">{{ hint }}</div>
  </div>
</template>

<style scoped>
.stat-card {
  position: relative;
  overflow: hidden;
  padding: 20px 20px 18px;
  background: var(--app-surface);
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius);
  box-shadow: var(--app-shadow);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.stat-card::after {
  content: '';
  position: absolute;
  right: -40px;
  bottom: -60px;
  width: 140px;
  height: 140px;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--accent) 16%, transparent), transparent 70%);
  pointer-events: none;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--app-shadow-lg);
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.label {
  color: var(--app-muted);
  font-size: 13px;
  font-weight: 600;
}

.icon {
  width: 42px;
  height: 42px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 13%, transparent);
}

.value {
  margin-top: 10px;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.1;
  color: var(--app-text);
}

.hint {
  margin-top: 4px;
  color: var(--app-muted);
  font-size: 12.5px;
}

@media (max-width: 640px) {
  .stat-card {
    padding: 14px 14px 12px;
  }

  .label {
    font-size: 12px;
    line-height: 1.3;
  }

  .icon {
    width: 34px;
    height: 34px;
    border-radius: 11px;
  }

  .icon :deep(.el-icon) {
    font-size: 17px !important;
  }

  .value {
    margin-top: 6px;
    font-size: 24px;
  }

  .hint {
    font-size: 11.5px;
  }
}
</style>
