import { defineStore } from 'pinia';
import authService from '@/services/auth.service';
import { clearSession, logoutOnServer, mayHaveSession, refreshSession, setSession } from '@/services/session';
import { reconnectSocket } from '@/services/socket';
import { useNotificationStore } from './notification';
import { useChatStore } from './chat';
import { clearDataCache } from '@/composables/useCachedData';

const HOME = { admin: '/admin/dashboard', teacher: '/teacher/dashboard', student: '/student/dashboard' };

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
  }),

  getters: {
    isLoggedIn: (state) => Boolean(state.user),
    role: (state) => state.user?.role ?? null,
    mustChangePassword: (state) => Boolean(state.user?.mustChangePassword),
    homePath: (state) => HOME[state.user?.role] || '/login',
    fullName: (state) => [state.user?.firstName, state.user?.lastName].filter(Boolean).join(' ') || state.user?.email,
  },

  actions: {
    setSession(token, user) {
      setSession(token, user);
      this.user = user;
    },

    async login(email, password) {
      const { token, user } = await authService.login(email, password);
      this.setSession(token, user);
      return user;
    },

    /**
     * After a page reload: continue the saved session, if there is one.
     * Returns false when the server could not be reached (the session may still be fine).
     */
    async restore() {
      if (this.user || !mayHaveSession()) return true;
      try {
        this.user = (await refreshSession()).user;
        return true;
      } catch (error) {
        if (error.status !== 401) return false;
        clearSession();
        return true;
      }
    },

    async changePassword(currentPassword, newPassword) {
      // The server returns a fresh token because changing the password invalidates old ones.
      const { token, user } = await authService.changePassword(currentPassword, newPassword);
      this.setSession(token, user);
      reconnectSocket();
    },

    logout() {
      // Also ends the session on the server, so its tokens stop working immediately.
      logoutOnServer().catch(() => {});
      clearDataCache(); // the next person on this computer must not see cached pages
      useNotificationStore().stop(); // also closes the shared socket
      useChatStore().$reset();
      clearSession();
      this.user = null;
    },
  },
});
