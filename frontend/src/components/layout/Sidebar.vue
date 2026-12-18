<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import UserAvatar from '@/components/common/UserAvatar.vue';
import { prefetchRoute } from '@/utils/prefetch';

/** items: [{ path, label, icon, section?, badge? }] — consecutive items with the same section are grouped. */
const props = defineProps({
  items: { type: Array, required: true },
  collapsed: { type: Boolean, default: false },
});
const emit = defineEmits(['navigate']);

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const ROLE = {
  admin: { label: 'Admin portal', color: '#4f46e5' },
  teacher: { label: 'Teacher portal', color: '#0d9488' },
  student: { label: 'Student portal', color: '#db2777' },
};
const role = computed(() => ROLE[auth.role] || ROLE.admin);

const groups = computed(() => {
  const result = [];
  props.items.forEach((item) => {
    const last = result[result.length - 1];
    if (last && last.section === (item.section || '')) last.items.push(item);
    else result.push({ section: item.section || '', items: [item] });
  });
  return result;
});

const isActive = (path) => route.path === path || route.path.startsWith(`${path}/`);

function logout() {
  auth.logout();
  router.push('/login');
}
</script>

<template>
  <aside class="sidebar" :class="{ collapsed }">
    <div class="brand">
      <div class="logo"><el-icon :size="20"><School /></el-icon></div>
      <div v-if="!collapsed" class="brand-text">
        <strong>EduManage</strong>
        <span class="role-chip" :style="{ '--role': role.color }">{{ role.label }}</span>
      </div>
    </div>

    <nav class="nav">
      <div v-for="group in groups" :key="group.section || group.items[0].path" class="group">
        <div v-if="group.section && !collapsed" class="section">{{ group.section }}</div>
        <div v-else-if="group.section" class="section-line" />

        <el-tooltip
          v-for="item in group.items"
          :key="item.path"
          :content="item.label"
          placement="right"
          :disabled="!collapsed"
          :show-after="200"
        >
          <router-link
            :to="item.path"
            class="nav-item"
            :class="{ active: isActive(item.path) }"
            @click="emit('navigate')"
            @mouseenter="prefetchRoute(item.path)"
            @focus="prefetchRoute(item.path)"
            @touchstart.passive="prefetchRoute(item.path)"
          >
            <span class="nav-icon">
              <el-icon :size="18"><component :is="item.icon" /></el-icon>
              <span v-if="collapsed && item.badge" class="dot" />
            </span>
            <span v-if="!collapsed" class="nav-label">{{ item.label }}</span>
            <span v-if="!collapsed && item.badge" class="badge">{{ item.badge > 99 ? '99+' : item.badge }}</span>
          </router-link>
        </el-tooltip>
      </div>
    </nav>

    <div class="me" :class="{ collapsed }">
      <UserAvatar :photo="auth.user?.photo" :name="auth.fullName" :size="36" />
      <div v-if="!collapsed" class="me-text">
        <strong>{{ auth.fullName }}</strong>
        <small>{{ auth.user?.email }}</small>
      </div>
      <el-tooltip v-if="!collapsed" content="Log out" placement="top">
        <button class="icon-btn" type="button" aria-label="Log out" @click="logout">
          <el-icon :size="17"><SwitchButton /></el-icon>
        </button>
      </el-tooltip>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  width: 264px;
  height: 100%;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--app-surface);
  border-right: 1px solid var(--app-border);
  transition: width 0.22s ease;
}

.sidebar.collapsed {
  width: 78px;
}

/* brand */
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 20px 18px;
  min-height: 76px;
}

.collapsed .brand {
  justify-content: center;
  padding: 20px 0 18px;
}

.logo {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: #fff;
  background: var(--app-gradient);
  box-shadow: 0 8px 18px -8px rgba(79, 70, 229, 0.7);
}

.brand-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.brand-text strong {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.role-chip {
  align-self: flex-start;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--role);
  background: color-mix(in srgb, var(--role) 12%, transparent);
  padding: 2px 8px;
  border-radius: 999px;
}

:global(html.dark) .role-chip {
  color: color-mix(in srgb, var(--role) 45%, white);
  background: color-mix(in srgb, var(--role) 22%, transparent);
}

/* nav */
.nav {
  flex: 1;
  overflow-y: auto;
  padding: 4px 14px 12px;
}

.collapsed .nav {
  padding: 4px 12px 12px;
}

.section {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--app-muted);
  padding: 16px 12px 8px;
}

.section-line {
  height: 1px;
  background: var(--app-border);
  margin: 12px 8px;
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 44px;
  padding: 0 12px;
  margin-bottom: 3px;
  border-radius: 12px;
  color: var(--app-text-2);
  font-weight: 550;
  text-decoration: none;
  transition: background 0.15s ease, color 0.15s ease;
}

.collapsed .nav-item {
  justify-content: center;
  padding: 0;
}

.nav-item:hover {
  background: var(--app-surface-2);
  color: var(--app-text);
}

.nav-item.active {
  color: var(--app-primary);
  background: var(--app-primary-soft);
  font-weight: 650;
}

.nav-item.active::before {
  content: '';
  position: absolute;
  left: -14px;
  top: 10px;
  bottom: 10px;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--app-gradient);
}

.collapsed .nav-item.active::before {
  left: -12px;
}

.nav-icon {
  position: relative;
  display: inline-flex;
}

.nav-label {
  flex: 1;
  white-space: nowrap;
}

.badge {
  min-width: 22px;
  height: 22px;
  padding: 0 7px;
  border-radius: 999px;
  background: #ef4444;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 22px;
  text-align: center;
  box-shadow: 0 4px 10px -4px rgba(239, 68, 68, 0.8);
}

.dot {
  position: absolute;
  top: -3px;
  right: -5px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #ef4444;
  border: 2px solid var(--app-surface);
}

/* current user */
.me {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 14px 16px;
  padding: 10px;
  border-radius: 14px;
  background: var(--app-surface-2);
  border: 1px solid var(--app-border);
}

.me.collapsed {
  justify-content: center;
  margin: 12px 10px 16px;
  padding: 8px 0;
  background: none;
  border-color: transparent;
}

.me-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.me-text strong {
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.me-text small {
  font-size: 11.5px;
  color: var(--app-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  border: none;
  background: transparent;
  color: var(--app-muted);
  cursor: pointer;
}

.icon-btn:hover {
  background: color-mix(in srgb, var(--app-danger) 12%, transparent);
  color: var(--app-danger);
}
</style>
