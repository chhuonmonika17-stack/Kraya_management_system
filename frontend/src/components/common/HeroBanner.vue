<script setup>
/** Gradient welcome banner for dashboards. Slots: #actions (buttons), #aside (right-hand content). */
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  eyebrow: { type: String, default: '' },
});
</script>

<template>
  <section class="hero">
    <div class="blob one" />
    <div class="blob two" />
    <div class="content">
      <span v-if="eyebrow" class="eyebrow">{{ eyebrow }}</span>
      <h1>{{ title }}</h1>
      <p v-if="subtitle">{{ subtitle }}</p>
      <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
    </div>
    <div v-if="$slots.aside" class="aside"><slot name="aside" /></div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  margin: 8px 0 24px;
  padding: 30px 32px;
  border-radius: 22px;
  color: #fff;
  background: var(--app-gradient);
  box-shadow: 0 20px 40px -22px rgba(79, 70, 229, 0.75);
}

.blob {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.blob.one {
  width: 320px;
  height: 320px;
  right: -80px;
  top: -140px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.22), transparent 65%);
}

.blob.two {
  width: 260px;
  height: 260px;
  left: 40%;
  bottom: -170px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.14), transparent 65%);
}

.content {
  position: relative;
  max-width: 640px;
}

.eyebrow {
  display: inline-block;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.22);
  margin-bottom: 12px;
}

h1 {
  margin: 0;
  font-size: 28px;
  font-weight: 800;
  line-height: 1.2;
}

p {
  margin: 8px 0 0;
  font-size: 15px;
  opacity: 0.88;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}

.actions :deep(.el-button) {
  margin-left: 0;
  border: none;
  height: 38px;
  padding: 0 16px;
  color: #312e81;
  background: #fff;
  box-shadow: 0 8px 20px -10px rgba(15, 23, 42, 0.5);
  filter: none;
}

.actions :deep(.el-button:hover) {
  background: #f5f3ff;
}

.actions :deep(.el-button.ghost) {
  color: #fff;
  background: rgba(255, 255, 255, 0.14);
  box-shadow: none;
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.actions :deep(.el-button.ghost:hover) {
  background: rgba(255, 255, 255, 0.24);
}

.aside {
  position: relative;
}

@media (max-width: 640px) {
  .hero {
    padding: 24px 20px;
  }

  h1 {
    font-size: 23px;
  }

  .aside {
    width: 100%;
  }

  .aside :deep(.hero-glass) {
    display: flex;
    align-items: baseline;
    gap: 8px;
    flex-wrap: wrap;
    min-width: 0;
    padding: 12px 16px;
  }

  .aside :deep(.hero-glass .s) {
    display: none;
  }

  .aside :deep(.hero-glass .v) {
    font-size: 22px;
    margin: 0 0 0 auto;
    order: 2;
  }

  .actions {
    margin-top: 16px;
    gap: 8px;
  }

  .actions :deep(.el-button) {
    flex: 1 1 auto;
  }
}
</style>

<style>
/* Frosted card for the banner's #aside slot. */
.hero-glass {
  min-width: 200px;
  padding: 16px 20px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.24);
  backdrop-filter: blur(8px);
  color: #fff;
}

.hero-glass .k {
  font-size: 12px;
  font-weight: 600;
  opacity: 0.85;
}

.hero-glass .v {
  font-family: var(--font-display);
  font-size: 34px;
  font-weight: 800;
  line-height: 1.15;
  margin-top: 4px;
}

.hero-glass .s {
  font-size: 12px;
  opacity: 0.8;
}
</style>
