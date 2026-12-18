<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useTheme } from '@/composables/useTheme';
import { modKey } from '@/composables/useHotkey';
import NotificationBell from '@/components/common/NotificationBell.vue';
import UserAvatar from '@/components/common/UserAvatar.vue';

defineProps({ collapsed: { type: Boolean, default: false } });
const emit = defineEmits(['toggle-menu', 'open-search']);

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { isDark, toggle } = useTheme();

const ROLE_LABEL = { admin: 'Administrator', teacher: 'Teacher', student: 'Student' };
const roleLabel = computed(() => ROLE_LABEL[auth.role]);
const section = computed(() => ({ admin: 'Admin', teacher: 'Teacher', student: 'Student' })[auth.role]);

function onCommand(command) {
  if (command === 'password') router.push('/change-password');
  if (command === 'logout') {
    auth.logout();
    router.push('/login');
  }
}
</script>

<template>
  <header class="topbar">
    <div class="left">
      <button class="icon-btn" type="button" aria-label="Toggle menu" @click="emit('toggle-menu')">
        <el-icon :size="19"><component :is="collapsed ? 'Expand' : 'Fold'" /></el-icon>
      </button>
      <div class="titles">
        <div class="crumbs">
          <span>{{ section }}</span>
          <el-icon :size="11"><ArrowRight /></el-icon>
          <span class="current">{{ route.meta.title }}</span>
        </div>
        <h2 class="title">{{ route.meta.title }}</h2>
      </div>
    </div>

    <div class="right">
      <button class="search-btn" type="button" :aria-label="`Search (${modKey} K)`" @click="emit('open-search')">
        <el-icon :size="16"><Search /></el-icon>
        <span class="search-label">Search…</span>
        <kbd class="search-kbd">{{ modKey }} K</kbd>
      </button>

      <el-tooltip :content="isDark ? 'Light mode' : 'Dark mode'" placement="bottom">
        <button class="icon-btn" type="button" aria-label="Toggle dark mode" @click="toggle">
          <el-icon :size="18"><component :is="isDark ? 'Sunny' : 'Moon'" /></el-icon>
        </button>
      </el-tooltip>

      <NotificationBell />

      <span class="divider" />

      <el-dropdown trigger="click" @command="onCommand">
        <button class="user-button" type="button">
          <UserAvatar :photo="auth.user?.photo" :name="auth.fullName" :size="36" />
          <span class="user-text">
            <strong>{{ auth.fullName }}</strong>
            <small>{{ roleLabel }}</small>
          </span>
          <el-icon class="chev"><ArrowDown /></el-icon>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <div class="dropdown-head">
              <strong>{{ auth.fullName }}</strong>
              <small>{{ auth.user?.email }}</small>
            </div>
            <el-dropdown-item command="password" icon="Lock">Change password</el-dropdown-item>
            <el-dropdown-item command="logout" icon="SwitchButton" divided>Log out</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  height: 72px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 28px;
  background: color-mix(in srgb, var(--app-bg) 82%, transparent);
  backdrop-filter: saturate(160%) blur(12px);
}

.left,
.right {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.titles {
  min-width: 0;
}

.crumbs {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--app-muted);
}

.crumbs .current {
  color: var(--app-text-2);
  font-weight: 600;
}

.title {
  display: none;
  margin: 0;
  font-size: 18px;
  font-weight: 750;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 12px;
  border: 1px solid var(--app-border);
  background: var(--app-surface);
  color: var(--app-text-2);
  cursor: pointer;
  transition: all 0.15s ease;
}

.icon-btn:hover {
  color: var(--app-primary);
  border-color: var(--el-color-primary-light-7);
  box-shadow: var(--app-shadow);
}

.search-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  min-width: 220px;
  flex-shrink: 0; /* long page titles must not squeeze it */
  padding: 0 8px 0 12px;
  border-radius: 12px;
  border: 1px solid var(--app-border);
  background: var(--app-surface);
  color: var(--app-muted);
  font: inherit;
  cursor: pointer;
  transition: all 0.15s ease;
}

.search-btn:hover {
  border-color: var(--el-color-primary-light-7);
  box-shadow: var(--app-shadow);
}

.search-label {
  flex: 1;
  text-align: left;
}

.divider {
  width: 1px;
  height: 28px;
  background: var(--app-border);
  margin: 0 4px;
}

.user-button {
  display: flex;
  align-items: center;
  gap: 10px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px 8px 4px 4px;
  border-radius: 14px;
  color: inherit;
  font: inherit;
  transition: background 0.15s ease;
}

.user-button:hover {
  background: var(--app-surface);
}

.user-text {
  display: flex;
  flex-direction: column;
  text-align: left;
  line-height: 1.25;
}

.user-text strong {
  font-size: 14px;
  font-weight: 650;
}

.user-text small {
  font-size: 12px;
  color: var(--app-muted);
}

.chev {
  color: var(--app-muted);
}

.dropdown-head {
  display: flex;
  flex-direction: column;
  padding: 8px 18px 10px;
  border-bottom: 1px solid var(--app-border);
  margin-bottom: 6px;
  min-width: 210px;
}

.dropdown-head small {
  color: var(--app-muted);
}

@media (max-width: 768px) {
  .topbar {
    padding: 0 16px;
    height: 64px;
  }

  .title {
    display: block;
  }

  .search-btn {
    min-width: 0;
    width: 40px;
    justify-content: center;
    padding: 0;
  }

  .search-label,
  .search-kbd,
  .crumbs,
  .user-text,
  .chev,
  .divider {
    display: none;
  }
}
</style>
