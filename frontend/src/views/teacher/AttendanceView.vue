<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import UserAvatar from '@/components/common/UserAvatar.vue';
import QrCheckinDialog from '@/components/attendance/QrCheckinDialog.vue';
import teacherService from '@/services/teacher.service';
import attendanceService from '@/services/attendance.service';
import { useToast } from '@/composables/useToast';
import { formatDate, todayISO } from '@/utils/formatDate';
import { useIsMobile } from '@/composables/useBreakpoint';
import { useHotkey, modKey } from '@/composables/useHotkey';

const route = useRoute();
const toast = useToast();
const isMobile = useIsMobile();

const classes = ref([]);
const classId = ref(null);
const date = ref(todayISO());
const rows = ref([]);
const editable = ref(false);
const loading = ref(false);
const saving = ref(false);
const loadedKey = ref('');
const qrOpen = ref(false);
const className = computed(() => classes.value.find((c) => c.class_id === classId.value)?.class_name || '');

const counts = computed(() => {
  const c = { present: 0, late: 0, absent: 0, unmarked: 0 };
  rows.value.forEach((r) => {
    c[r.status || 'unmarked'] += 1;
  });
  return c;
});

const LEAVE_NOTE = 'Permission (approved leave)';

/** Students with approved permission start as absent with a note (the teacher can still change it). */
function withLeave(row, isEditable) {
  if (isEditable && row.on_leave && !row.status) {
    row.status = 'absent';
    row.note = row.note || LEAVE_NOTE;
  }
  return row;
}

const onLeaveCount = computed(() => rows.value.filter((r) => r.on_leave).length);

async function load() {
  if (!classId.value || !date.value) return;
  loading.value = true;
  try {
    const result = await attendanceService.get(classId.value, date.value);
    editable.value = result.editable;
    rows.value = result.students.map((s) => withLeave({ ...s, note: s.note || '' }, result.editable));
    loadedKey.value = `${classId.value}|${date.value}`;
  } catch (e) {
    toast.error(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

/** Pull in QR check-ins without overwriting marks the teacher has changed but not saved yet. */
async function mergeFromServer() {
  if (!classId.value || !date.value) return;
  try {
    const result = await attendanceService.get(classId.value, date.value);
    const server = new Map(result.students.map((s) => [s.student_id, s]));
    rows.value.forEach((r) => {
      const fresh = server.get(r.student_id);
      if (!fresh) return;
      r.via_qr = fresh.via_qr;
      r.on_leave = fresh.on_leave;
      if (!r.status && fresh.status) {
        r.status = fresh.status;
        r.note = fresh.note || '';
      }
    });
  } catch {
    // a failed background refresh is not worth a toast
  }
}

function markAll(status) {
  rows.value.forEach((r) => {
    // "Mark all present" leaves students with approved permission as they are
    if (status === 'present' && r.on_leave) return;
    r.status = status;
  });
}

async function save() {
  const records = rows.value
    .filter((r) => r.status)
    .map((r) => ({ student_id: r.student_id, status: r.status, note: r.note || null }));
  if (!records.length) {
    toast.info('Mark at least one student first');
    return;
  }
  saving.value = true;
  try {
    const result = await attendanceService.save(classId.value, date.value, records);
    rows.value = result.students.map((s) => ({ ...s, note: s.note || '' }));
    toast.success(`Attendance saved for ${records.length} student${records.length === 1 ? '' : 's'}`);
  } catch (e) {
    toast.error(e);
  } finally {
    saving.value = false;
  }
}

const disabledDate = (d) => d.getTime() > Date.now();

// Ctrl+S / ⌘+S saves (the button shows the hint)
useHotkey('s', () => {
  if (editable.value && rows.value.length && !saving.value) save();
});

onMounted(async () => {
  try {
    classes.value = await teacherService.myClasses();
    const fromQuery = Number(route.query.class_id);
    classId.value = classes.value.some((c) => c.class_id === fromQuery) ? fromQuery : classes.value[0]?.class_id ?? null;
    load();
  } catch (e) {
    toast.error(e);
  }
});
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>Attendance</h1><p>Take today’s attendance or look back at earlier days</p></div>
    </div>

    <div class="panel">
      <div class="toolbar">
        <el-select v-model="classId" placeholder="Select class" @change="load">
          <el-option v-for="c in classes" :key="c.class_id" :label="c.class_name" :value="c.class_id" />
        </el-select>
        <el-date-picker v-model="date" type="date" value-format="YYYY-MM-DD" :clearable="false" :disabled-date="disabledDate" @change="load" />
      </div>

      <el-empty v-if="!classes.length" description="You are not assigned to any class yet" />

      <template v-else-if="loadedKey">
        <el-alert
          v-if="!editable"
          type="info"
          show-icon
          :closable="false"
          :title="`Viewing ${formatDate(date)} (read-only). Only today's attendance can be edited.`"
          class="alert"
        />

        <div class="summary">
          <el-tag type="success" effect="light">Present {{ counts.present }}</el-tag>
          <el-tag type="warning" effect="light">Late {{ counts.late }}</el-tag>
          <el-tag type="danger" effect="light">Absent {{ counts.absent }}</el-tag>
          <el-tag v-if="counts.unmarked" type="info" effect="light">Not marked {{ counts.unmarked }}</el-tag>
          <el-tag v-if="onLeaveCount" effect="plain" class="leave-tag">On leave {{ onLeaveCount }}</el-tag>
          <span class="spacer" />
          <el-button v-if="editable" size="small" :icon="'Check'" @click="markAll('present')">Mark all present</el-button>
          <el-button v-if="editable" size="small" type="primary" :icon="'Iphone'" @click="qrOpen = true">QR check-in</el-button>
        </div>

        <div v-if="isMobile" v-loading="loading" class="m-list">
          <el-empty v-if="!rows.length" description="No students in this class" :image-size="70" />
          <div v-for="(row, i) in rows" :key="row.student_id" class="m-card">
            <div class="m-card-head">
              <div class="name-cell">
                <UserAvatar :photo="row.photo" :name="`${row.first_name} ${row.last_name}`" :size="34" />
                <div>{{ row.first_name }} {{ row.last_name }}<small>{{ row.student_code }}</small></div>
              </div>
              <span class="head-right"><el-tag v-if="row.on_leave" size="small" effect="plain" round class="leave-tag">On leave</el-tag><el-tag v-if="Number(row.via_qr)" size="small" effect="plain" round>QR</el-tag><span class="muted idx">#{{ i + 1 }}</span></span>
            </div>
            <div class="m-card-body">
              <el-radio-group v-model="row.status" :disabled="!editable" class="status-group full">
                <el-radio-button value="present">Present</el-radio-button>
                <el-radio-button value="late">Late</el-radio-button>
                <el-radio-button value="absent">Absent</el-radio-button>
              </el-radio-group>
              <el-input
                v-if="editable || row.note"
                v-model="row.note"
                size="small"
                :disabled="!editable"
                placeholder="Note (optional)"
                maxlength="255"
                class="note"
              />
            </div>
          </div>
        </div>

        <el-table v-else v-loading="loading" :data="rows" empty-text="No students in this class">
          <el-table-column type="index" width="50" />
          <el-table-column label="Student" min-width="200">
            <template #default="{ row }">
              <div class="name-cell">
                <UserAvatar :photo="row.photo" :name="`${row.first_name} ${row.last_name}`" :size="32" />
                <div>{{ row.first_name }} {{ row.last_name }}<small>{{ row.student_code }}</small></div>
                <el-tag v-if="Number(row.via_qr)" size="small" effect="plain" round>QR</el-tag>
                <el-tag v-if="row.on_leave" size="small" effect="plain" round class="leave-tag">On leave</el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="Status" min-width="260">
            <template #default="{ row }">
              <el-radio-group v-model="row.status" :disabled="!editable" size="small" class="status-group">
                <el-radio-button value="present">Present</el-radio-button>
                <el-radio-button value="late">Late</el-radio-button>
                <el-radio-button value="absent">Absent</el-radio-button>
              </el-radio-group>
            </template>
          </el-table-column>
          <el-table-column label="Note" min-width="180">
            <template #default="{ row }">
              <el-input v-model="row.note" size="small" :disabled="!editable" placeholder="Optional" maxlength="255" />
            </template>
          </el-table-column>
        </el-table>

        <div v-if="editable && rows.length" class="footer" :class="{ sticky: isMobile }">
          <el-button type="primary" :loading="saving" :icon="'Finished'" @click="save">
            Save attendance
            <kbd v-if="!isMobile" class="btn-kbd">{{ modKey }} S</kbd>
          </el-button>
        </div>
      </template>
    </div>

    <QrCheckinDialog v-model="qrOpen" :class-id="classId" :class-name="className" @scanned="mergeFromServer" />
  </div>
</template>

<style scoped>
.leave-tag {
  --el-tag-text-color: #7c3aed;
  --el-tag-border-color: #ddd6fe;
  --el-tag-bg-color: #f5f3ff;
}

.alert {
  margin-bottom: 16px;
}

.summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.spacer {
  flex: 1;
}

.status-group :deep(.el-radio-button.is-active:nth-child(1) .el-radio-button__inner) {
  background: #16a34a;
  border-color: #16a34a;
  box-shadow: -1px 0 0 0 #16a34a;
}

.status-group :deep(.el-radio-button.is-active:nth-child(2) .el-radio-button__inner) {
  background: #f59e0b;
  border-color: #f59e0b;
  box-shadow: -1px 0 0 0 #f59e0b;
}

.status-group :deep(.el-radio-button.is-active:nth-child(3) .el-radio-button__inner) {
  background: #dc2626;
  border-color: #dc2626;
  box-shadow: -1px 0 0 0 #dc2626;
}

.footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

/* phone layout */
.head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.idx {
  font-size: 12px;
}

.status-group.full {
  display: flex;
  width: 100%;
}

.status-group.full :deep(.el-radio-button) {
  flex: 1;
}

.status-group.full :deep(.el-radio-button__inner) {
  width: 100%;
}

.note {
  margin-top: 8px;
}

.footer.sticky {
  position: sticky;
  bottom: 0;
  z-index: 5;
  margin: 16px -16px -16px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  background: color-mix(in srgb, var(--app-surface) 92%, transparent);
  backdrop-filter: blur(8px);
  border-top: 1px solid var(--app-border);
  border-radius: 0 0 16px 16px;
}

.footer.sticky .el-button {
  width: 100%;
  height: 44px;
}

.btn-kbd {
  margin-left: 8px;
  border: none;
  background: rgba(255, 255, 255, 0.22);
  color: inherit;
}
</style>
