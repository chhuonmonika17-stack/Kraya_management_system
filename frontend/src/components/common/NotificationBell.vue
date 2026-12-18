<script setup>
import { useRouter } from 'vue-router';
import { useNotificationStore } from '@/stores/notification';
import { timeAgo } from '@/utils/formatDate';

const store = useNotificationStore();
const router = useRouter();

const ICONS = { grade: 'Medal', attendance: 'Calendar', announcement: 'Bell', system: 'InfoFilled' };

async function open(notification) {
  await store.markRead(notification).catch(() => {});
  if (notification.link) router.push(notification.link);
}
</script>

<template>
  <el-popover trigger="click" placement="bottom-end" :width="340" popper-class="notification-popover">
    <template #reference>
      <el-badge :value="store.unread" :hidden="store.unread === 0" :max="99" class="bell">
        <el-button text circle aria-label="Notifications">
          <el-icon :size="20"><Bell /></el-icon>
        </el-button>
      </el-badge>
    </template>

    <div class="header">
      <strong>Notifications</strong>
      <el-button v-if="store.unread" link type="primary" size="small" @click="store.markAllRead().catch(() => {})">
        Mark all as read
      </el-button>
    </div>

    <el-scrollbar max-height="380px">
      <el-empty v-if="!store.items.length" description="No notifications yet" :image-size="70" />
      <button
        v-for="n in store.items"
        :key="n.id"
        type="button"
        class="item"
        :class="{ unread: !n.is_read }"
        @click="open(n)"
      >
        <el-icon class="type-icon"><component :is="ICONS[n.type] || 'Bell'" /></el-icon>
        <span class="body">
          <span class="title">{{ n.title }}</span>
          <span class="message">{{ n.message }}</span>
          <span class="time">{{ timeAgo(n.created_at) }}</span>
        </span>
        <span v-if="!n.is_read" class="dot" />
      </button>
    </el-scrollbar>
  </el-popover>
</template>

<style scoped>
.bell :deep(.el-badge__content) {
  top: 6px;
  right: 10px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--app-border);
  margin-bottom: 4px;
}

.item {
  display: flex;
  gap: 10px;
  width: 100%;
  padding: 10px 6px;
  border: none;
  background: none;
  text-align: left;
  cursor: pointer;
  border-radius: 8px;
  font: inherit;
  color: inherit;
  align-items: flex-start;
}

.item:hover {
  background: var(--app-bg);
}

.type-icon {
  margin-top: 3px;
  color: var(--el-color-primary);
}

.body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.title {
  font-weight: 600;
  font-size: 13px;
}

.message {
  font-size: 13px;
  color: var(--app-muted);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
}

.time {
  font-size: 11px;
  color: var(--app-muted);
}

.item:not(.unread) .title {
  font-weight: 500;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--el-color-primary);
  margin-top: 6px;
}
</style>
