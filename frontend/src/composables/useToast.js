import { h } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';

const UNDO_MS = 6000;
const pending = new Set(); // deletes waiting for their Undo window to end

/** Send every waiting delete now (called when the user leaves the page). */
export function flushPendingActions() {
  [...pending].forEach((run) => run());
}

const error = (err) => ElMessage.error({ message: err?.message || String(err), grouping: true });

export function useToast() {
  return {
    success: (message) => ElMessage.success({ message, grouping: true }),
    error,
    info: (message) => ElMessage.info({ message, grouping: true }),
    /** Resolves true if confirmed, false if cancelled. */
    confirm: (message, title = 'Are you sure?', confirmText = 'Delete') =>
      ElMessageBox.confirm(message, title, {
        type: 'warning',
        confirmButtonText: confirmText,
        cancelButtonText: 'Cancel',
        confirmButtonClass: 'el-button--danger',
      })
        .then(() => true)
        .catch(() => false),

    /**
     * Undo toast instead of "Are you sure?". The caller hides the item immediately; `commit` (the real
     * delete) only runs after the Undo window. `restore` puts the item back on Undo or failure.
     */
    undoable(message, { commit, restore, done }) {
      let settled = false;
      let toast = null;
      const run = async () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        pending.delete(run);
        try {
          await commit();
          done?.();
        } catch (err) {
          restore();
          error(err);
        }
      };
      const undo = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        pending.delete(run);
        toast?.close();
        restore();
      };
      const timer = setTimeout(run, UNDO_MS);
      pending.add(run);
      toast = ElMessage({
        type: 'success',
        duration: UNDO_MS,
        customClass: 'undo-toast',
        message: h('span', { class: 'undo-body' }, [
          h('span', message),
          h('button', { type: 'button', class: 'undo-btn', onClick: undo }, 'Undo'),
        ]),
      });
    },
  };
}
