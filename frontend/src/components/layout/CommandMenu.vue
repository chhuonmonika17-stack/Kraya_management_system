<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useTheme } from '@/composables/useTheme';
import { useHotkey, modKey } from '@/composables/useHotkey';
import { prefetchRoute } from '@/utils/prefetch';
import studentService from '@/services/student.service';
import teacherService from '@/services/teacher.service';

/** Ctrl/⌘+K command menu: jump to any page, run an action, or (admin) find a student or teacher. */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  menu: { type: Array, required: true },
});
const emit = defineEmits(['update:modelValue']);

const router = useRouter();
const auth = useAuthStore();
const { isDark, toggle } = useTheme();

const query = ref('');
const active = ref(0);
const inputRef = ref();
const listRef = ref();
const people = ref([]); // admin search results
const teaching = ref([]); // teacher shortcuts, loaded once
let searchTimer;
let searchSeq = 0;

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
});

useHotkey('k', () => {
  open.value = !open.value;
});

const matches = (text) => text.toLowerCase().includes(query.value.trim().toLowerCase());

const groups = computed(() => {
  const pages = props.menu
    .filter((m) => matches(`${m.label} ${m.section || ''}`))
    .map((m) => ({ id: `page:${m.path}`, label: m.label, hint: m.section, icon: m.icon, path: m.path }));

  const actions = [
    { id: 'theme', label: isDark.value ? 'Switch to light mode' : 'Switch to dark mode', icon: isDark.value ? 'Sunny' : 'Moon', run: toggle },
    { id: 'password', label: 'Change password', icon: 'Lock', path: '/change-password' },
    {
      id: 'logout',
      label: 'Log out',
      icon: 'SwitchButton',
      run: () => {
        auth.logout();
        router.push('/login');
      },
    },
  ].filter((a) => matches(a.label));

  const result = [];
  if (people.value.length) result.push({ title: 'People', items: people.value });
  const shortcuts = teaching.value.filter((t) => matches(t.label));
  if (shortcuts.length) result.push({ title: 'My classes', items: shortcuts });
  if (pages.length) result.push({ title: 'Pages', items: pages });
  if (actions.length) result.push({ title: 'Actions', items: actions });
  return result;
});

const flat = computed(() => groups.value.flatMap((g) => g.items));

watch(query, (q) => {
  active.value = 0;
  if (auth.role !== 'admin') return;
  clearTimeout(searchTimer);
  const term = q.trim();
  if (term.length < 2) {
    people.value = [];
    return;
  }
  searchTimer = setTimeout(async () => {
    const seq = ++searchSeq;
    const [students, teachers] = await Promise.all([
      studentService.list({ search: term, limit: 5 }).catch(() => ({ items: [] })),
      teacherService.list({ search: term, limit: 3 }).catch(() => ({ items: [] })),
    ]);
    if (seq !== searchSeq) return; // a newer search finished first
    people.value = [
      ...students.items.map((s) => ({
        id: `student:${s.id}`,
        label: `${s.first_name} ${s.last_name}`,
        hint: `${s.student_code}${s.class_name ? ` · ${s.class_name}` : ''}`,
        icon: 'User',
        path: `/admin/students?search=${encodeURIComponent(s.student_code)}`,
      })),
      ...teachers.items.map((t) => ({
        id: `teacher:${t.id}`,
        label: `${t.first_name} ${t.last_name}`,
        hint: `Teacher · ${t.email}`,
        icon: 'Avatar',
        path: `/admin/teachers?search=${encodeURIComponent(t.email)}`,
      })),
    ];
  }, 200);
});

// Element Plus moves focus to the dialog box right after it opens; keep it in the search input.
function keepFocusInInput(event) {
  if (event.target.classList?.contains('cmd-dialog')) inputRef.value?.focus();
}

watch(open, async (isOpen) => {
  if (!isOpen) {
    document.removeEventListener('focusin', keepFocusInInput, true);
    return;
  }
  document.addEventListener('focusin', keepFocusInInput, true);
  query.value = '';
  people.value = [];
  active.value = 0;
  await nextTick();
  inputRef.value?.focus();
  if (auth.role === 'teacher' && !teaching.value.length) {
    const classes = await teacherService.myClasses().catch(() => []);
    teaching.value = classes.flatMap((c) => [
      { id: `att:${c.class_id}`, label: `Take attendance · ${c.class_name}`, icon: 'Calendar', path: `/teacher/attendance?class_id=${c.class_id}` },
      ...c.subjects.map((s) => ({
        id: `gr:${s.class_subject_id}`,
        label: `Enter grades · ${s.subject_name} – ${c.class_name}`,
        icon: 'EditPen',
        path: `/teacher/grades?class_subject_id=${s.class_subject_id}`,
      })),
    ]);
  }
});

watch(active, async () => {
  const item = flat.value[active.value];
  if (item?.path) prefetchRoute(item.path.split('?')[0]);
  await nextTick();
  listRef.value?.querySelector('.cmd-item.active')?.scrollIntoView({ block: 'nearest' });
});

function choose(item) {
  if (!item) return;
  open.value = false;
  if (item.run) item.run();
  else router.push(item.path);
}

function onKeydown(event) {
  const count = flat.value.length;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    active.value = count ? (active.value + 1) % count : 0;
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    active.value = count ? (active.value - 1 + count) % count : 0;
  } else if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    choose(flat.value[active.value]);
  }
}

const indexOf = (item) => flat.value.indexOf(item);
</script>

<template>
  <el-dialog v-model="open" :show-close="false" width="580px" top="12vh" class="cmd-dialog" append-to-body>
    <div class="cmd" @keydown="onKeydown">
      <div class="cmd-input">
        <el-icon :size="18"><Search /></el-icon>
        <input
          ref="inputRef"
          v-model="query"
          type="text"
          :placeholder="auth.role === 'admin' ? 'Search pages, students, teachers…' : 'Search pages and actions…'"
          aria-label="Search"
          autocomplete="off"
          spellcheck="false"
        />
        <kbd>Esc</kbd>
      </div>

      <div ref="listRef" class="cmd-list" role="listbox">
        <p v-if="!flat.length" class="cmd-empty">No results for “{{ query }}”</p>
        <div v-for="group in groups" :key="group.title" class="cmd-group">
          <div class="cmd-group-title">{{ group.title }}</div>
          <button
            v-for="item in group.items"
            :key="item.id"
            type="button"
            role="option"
            class="cmd-item"
            :class="{ active: indexOf(item) === active }"
            :aria-selected="indexOf(item) === active"
            @mousemove="active = indexOf(item)"
            @click="choose(item)"
          >
            <span class="cmd-icon"><el-icon :size="16"><component :is="item.icon" /></el-icon></span>
            <span class="cmd-label">{{ item.label }}</span>
            <span v-if="item.hint" class="cmd-hint">{{ item.hint }}</span>
          </button>
        </div>
      </div>

      <div class="cmd-footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
        <span><kbd>Enter</kbd> open</span>
        <span><kbd>{{ modKey }} K</kbd> toggle</span>
      </div>
    </div>
  </el-dialog>
</template>

<style>
.cmd-dialog {
  padding: 0 !important;
  overflow: hidden;
  border-radius: 18px !important;
}

.cmd-dialog .el-dialog__header {
  display: none;
}

.cmd-dialog .el-dialog__body {
  padding: 0 !important;
}
</style>

<style scoped>
.cmd-input {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--app-border);
  color: var(--app-muted);
}

.cmd-input input {
  flex: 1;
  border: none;
  outline: none;
  background: none;
  font: inherit;
  font-size: 15px;
  color: var(--app-text);
  min-width: 0;
}

.cmd-list {
  max-height: min(56vh, 420px);
  overflow-y: auto;
  padding: 6px 8px 10px;
}

.cmd-group-title {
  padding: 10px 10px 4px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--app-muted);
}

.cmd-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 42px;
  padding: 6px 10px;
  border: none;
  border-radius: 10px;
  background: none;
  font: inherit;
  color: var(--app-text);
  text-align: left;
  cursor: pointer;
}

.cmd-item.active {
  background: var(--app-primary-soft);
  color: var(--app-primary);
}

.cmd-icon {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--app-surface-2);
  border: 1px solid var(--app-border);
  flex-shrink: 0;
}

.cmd-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 550;
}

.cmd-hint {
  font-size: 12px;
  color: var(--app-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 45%;
}

.cmd-empty {
  padding: 28px 12px;
  text-align: center;
  color: var(--app-muted);
}

.cmd-footer {
  display: flex;
  gap: 16px;
  padding: 10px 18px;
  border-top: 1px solid var(--app-border);
  font-size: 12px;
  color: var(--app-muted);
  background: var(--app-surface-2);
}

.cmd-footer kbd + kbd {
  margin-left: 2px;
}

@media (pointer: coarse) {
  .cmd-footer {
    display: none;
  }
}
</style>
