<script setup>
import { useTheme } from '@/composables/useTheme';

const { isDark, toggle } = useTheme();

const features = [
  { icon: 'Calendar', title: 'Attendance in seconds', text: 'Mark a whole class present with one click.' },
  { icon: 'TrendCharts', title: 'Grades & live reports', text: 'Averages and charts update as scores come in.' },
  { icon: 'ChatDotRound', title: 'Real-time messages', text: 'Teachers, students and admins stay connected.' },
];
</script>

<template>
  <div class="auth-page">
    <aside class="auth-side">
      <div class="mesh" />
      <div class="grid-lines" />
      <div class="side-inner">
        <div class="brand">
          <div class="logo"><el-icon :size="22"><School /></el-icon></div>
          <span>EduManage</span>
        </div>

        <div class="pitch">
          <span class="pill">✨ School management, made simple</span>
          <h1>Run your whole school from one beautiful dashboard.</h1>
          <p>Students, teachers, attendance, grades and announcements — all in real time.</p>

          <ul class="features">
            <li v-for="f in features" :key="f.title">
              <span class="f-icon"><el-icon :size="18"><component :is="f.icon" /></el-icon></span>
              <span>
                <strong>{{ f.title }}</strong>
                <small>{{ f.text }}</small>
              </span>
            </li>
          </ul>
        </div>

        <p class="foot">© {{ new Date().getFullYear() }} EduManage · Built with Vue 3, Express & Socket.IO</p>
      </div>
    </aside>

    <main class="auth-main">
      <button class="theme-btn" type="button" :aria-label="isDark ? 'Light mode' : 'Dark mode'" @click="toggle">
        <el-icon :size="18"><component :is="isDark ? 'Sunny' : 'Moon'" /></el-icon>
      </button>
      <router-view />
    </main>
  </div>
</template>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(420px, 1.05fr) 1fr;
  background: var(--app-bg);
}

/* ---------- left: brand panel ---------- */
.auth-side {
  position: relative;
  overflow: hidden;
  margin: 16px 0 16px 16px;
  border-radius: 28px;
  color: #fff;
  background: #1e1b4b;
}

.mesh {
  position: absolute;
  inset: -20%;
  background:
    radial-gradient(40% 40% at 20% 20%, rgba(99, 102, 241, 0.95), transparent 70%),
    radial-gradient(35% 35% at 85% 30%, rgba(192, 38, 211, 0.75), transparent 70%),
    radial-gradient(45% 45% at 60% 95%, rgba(14, 165, 233, 0.55), transparent 70%),
    radial-gradient(30% 30% at 10% 85%, rgba(124, 58, 237, 0.8), transparent 70%);
  filter: blur(20px);
  animation: drift 18s ease-in-out infinite alternate;
}

.grid-lines {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.06) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse at center, #000 30%, transparent 75%);
}

@keyframes drift {
  from {
    transform: translate(0, 0) rotate(0deg);
  }
  to {
    transform: translate(-4%, 3%) rotate(8deg);
  }
}

.side-inner {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 40px 48px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  font-family: var(--font-display);
  font-size: 21px;
  font-weight: 800;
}

.logo {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.25);
  backdrop-filter: blur(8px);
}

.pitch {
  max-width: 500px;
}

.pill {
  display: inline-block;
  font-size: 13px;
  font-weight: 600;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.pitch h1 {
  font-size: 40px;
  line-height: 1.12;
  font-weight: 800;
  letter-spacing: -0.03em;
  margin: 20px 0 14px;
}

.pitch p {
  font-size: 16px;
  opacity: 0.85;
  margin: 0 0 32px;
  line-height: 1.6;
}

.features {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 12px;
}

.features li {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(6px);
}

.f-icon {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.16);
}

.features strong {
  display: block;
  font-size: 14px;
}

.features small {
  font-size: 13px;
  opacity: 0.78;
}

.foot {
  font-size: 12px;
  opacity: 0.6;
  margin: 0;
}

/* ---------- right: form ---------- */
.auth-main {
  position: relative;
  display: grid;
  place-items: center;
  padding: 32px 16px;
}

.theme-btn {
  position: absolute;
  top: 24px;
  right: 24px;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  border: 1px solid var(--app-border);
  background: var(--app-surface);
  color: var(--app-text-2);
  cursor: pointer;
}

.theme-btn:hover {
  color: var(--app-primary);
}

@media (max-width: 960px) {
  .auth-page {
    grid-template-columns: 1fr;
  }

  .auth-side {
    display: none;
  }
}
</style>

<style>
/* Shared card used by the login and change-password pages. */
.auth-card {
  width: 100%;
  max-width: 420px;
}

.auth-card .auth-logo {
  display: none;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  place-items: center;
  color: #fff;
  background: var(--app-gradient);
  margin-bottom: 20px;
}

@media (max-width: 960px) {
  .auth-card .auth-logo {
    display: grid;
  }
}

.auth-card h2 {
  margin: 0;
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.auth-card .lead {
  margin: 8px 0 28px;
  color: var(--app-muted);
  font-size: 15px;
  line-height: 1.5;
}

.auth-card .el-input__wrapper {
  padding: 4px 14px;
}

.auth-card .submit {
  width: 100%;
  height: 46px;
  font-size: 15px;
  margin-top: 6px;
}

.auth-card .alert {
  margin-bottom: 18px;
}
</style>
