import { defineStore } from 'pinia';
import { ElNotification } from 'element-plus';
import notificationService from '@/services/notification.service';
import { connectSocket, disconnectSocket, on } from '@/services/socket';
import { getAccessToken } from '@/services/session';

export const useNotificationStore = defineStore('notification', {
  state: () => ({
    items: [],
    unread: 0,
    loading: false,
    connected: false,
  }),

  actions: {
    async fetch() {
      this.loading = true;
      try {
        const [list, count] = await Promise.all([
          notificationService.list({ limit: 15 }),
          notificationService.unreadCount(),
        ]);
        this.items = list.items;
        this.unread = count;
      } finally {
        this.loading = false;
      }
    },

    /** Optimistic: update the UI first, put it back if the server says no. */
    async markRead(notification) {
      if (notification.is_read) return;
      notification.is_read = true;
      this.unread = Math.max(0, this.unread - 1);
      try {
        await notificationService.markRead(notification.id);
      } catch (error) {
        notification.is_read = false;
        this.unread += 1;
        throw error;
      }
    },

    async markAllRead() {
      const before = { unread: this.unread, unreadIds: this.items.filter((n) => !n.is_read).map((n) => n.id) };
      this.items.forEach((n) => {
        n.is_read = true;
      });
      this.unread = 0;
      try {
        await notificationService.markAllRead();
      } catch (error) {
        this.items.forEach((n) => {
          if (before.unreadIds.includes(n.id)) n.is_read = false;
        });
        this.unread = before.unread;
        throw error;
      }
    },

    /** Load saved notifications and open the live connection. */
    start() {
      if (this.connected) return;
      if (!getAccessToken()) return;

      this.connected = true;
      this.fetch().catch(() => {});
      on('notification', (payload) => {
        ElNotification({
          title: payload.title,
          message: payload.message,
          type: payload.type === 'attendance' ? 'warning' : 'info',
          duration: 6000,
        });
        // Re-fetch so the new item has its real id (needed to mark it read).
        this.fetch().catch(() => {});
      });
      connectSocket();
    },

    stop() {
      disconnectSocket();
      this.$reset();
    },
  },
});
