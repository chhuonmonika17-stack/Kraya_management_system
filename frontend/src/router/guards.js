import { useAuthStore } from '@/stores/auth';
import { flushPendingActions } from '@/composables/useToast';

/**
 * - Not logged in -> /login
 * - Temporary password -> forced to /change-password
 * - Each role can only open its own section (/admin, /teacher, /student)
 * The server enforces the same rules; this just keeps the UI consistent.
 */
export function installGuards(router) {
  router.beforeEach(async (to) => {
    flushPendingActions(); // leaving the page sends any delete still inside its Undo window
    const auth = useAuthStore();

    const reachable = await auth.restore();

    if (!auth.isLoggedIn) {
      if (to.meta.public) return true;
      const query = to.fullPath !== '/' ? { redirect: to.fullPath } : {};
      if (!reachable) query.offline = '1';
      return { path: '/login', query };
    }

    if (auth.mustChangePassword && to.name !== 'change-password') {
      return { name: 'change-password' };
    }

    if (to.meta.guestOnly) {
      return auth.homePath;
    }

    if (to.meta.role && to.meta.role !== auth.role) {
      return auth.homePath;
    }

    return true;
  });

  router.afterEach((to) => {
    document.title = to.meta.title ? `${to.meta.title} · Students Management System` : 'Students Management System';
  });
}
