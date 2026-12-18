<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import UserAvatar from '@/components/common/UserAvatar.vue';
import teacherService from '@/services/teacher.service';
import gradeService, { EXAM_TYPES } from '@/services/grade.service';
import { useToast } from '@/composables/useToast';
import { useIsMobile } from '@/composables/useBreakpoint';
import { useHotkey, modKey } from '@/composables/useHotkey';

const route = useRoute();
const toast = useToast();
const isMobile = useIsMobile();

const classes = ref([]);
const classSubjectId = ref(null);
const examType = ref('quiz');
const rows = ref([]);
const original = ref(new Map());
const loading = ref(false);
const saving = ref(false);

const changed = computed(() =>
  rows.value.filter((r) => (r.score ?? null) !== (original.value.get(r.student_id) ?? null)),
);

const stats = computed(() => {
  const scores = rows.value.map((r) => r.score).filter((s) => s !== null && s !== undefined);
  if (!scores.length) return null;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return { count: scores.length, average: avg.toFixed(1), min: Math.min(...scores), max: Math.max(...scores) };
});

async function load() {
  if (!classSubjectId.value) return;
  loading.value = true;
  try {
    const result = await gradeService.get(classSubjectId.value, examType.value);
    rows.value = result.students.map((s) => ({ ...s, score: s.score ?? null }));
    original.value = new Map(result.students.map((s) => [s.student_id, s.score ?? null]));
  } catch (e) {
    toast.error(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (!changed.value.length) {
    toast.info('No changes to save');
    return;
  }
  saving.value = true;
  try {
    const grades = changed.value.map((r) => ({ student_id: r.student_id, score: r.score ?? null }));
    const result = await gradeService.save(classSubjectId.value, examType.value, grades);
    rows.value = result.students.map((s) => ({ ...s, score: s.score ?? null }));
    original.value = new Map(result.students.map((s) => [s.student_id, s.score ?? null]));
    toast.success(`Saved ${grades.length} score${grades.length === 1 ? '' : 's'}. Students have been notified.`);
  } catch (e) {
    toast.error(e);
  } finally {
    saving.value = false;
  }
}

const scoreClass = (v) => (v === null || v === undefined ? '' : v >= 75 ? 'good' : v >= 50 ? 'ok' : 'bad');

// Ctrl+S / ⌘+S saves (the button shows the hint)
useHotkey('s', () => {
  if (!saving.value) save();
});

onMounted(async () => {
  try {
    classes.value = await teacherService.myClasses();
    const all = classes.value.flatMap((c) => c.subjects.map((s) => s.class_subject_id));
    const fromQuery = Number(route.query.class_subject_id);
    classSubjectId.value = all.includes(fromQuery) ? fromQuery : all[0] ?? null;
    load();
  } catch (e) {
    toast.error(e);
  }
});
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>Grades</h1><p>Enter scores out of 100. Leave empty to clear a score.</p></div>
    </div>

    <div class="panel">
      <div class="toolbar">
        <el-select v-model="classSubjectId" placeholder="Select class subject" style="width: 280px" @change="load">
          <el-option-group v-for="c in classes" :key="c.class_id" :label="c.class_name">
            <el-option
              v-for="s in c.subjects"
              :key="s.class_subject_id"
              :label="`${s.subject_name} – ${c.class_name}`"
              :value="s.class_subject_id"
            />
          </el-option-group>
        </el-select>
        <el-radio-group v-model="examType" @change="load">
          <el-radio-button v-for="t in EXAM_TYPES" :key="t.value" :value="t.value">{{ t.label }}</el-radio-button>
        </el-radio-group>
      </div>

      <el-empty v-if="!classes.length" description="You are not assigned to any class yet" />

      <template v-else>
        <div v-if="stats" class="summary">
          <span>Graded <strong>{{ stats.count }}/{{ rows.length }}</strong></span>
          <span>Average <strong>{{ stats.average }}</strong></span>
          <span>Lowest <strong>{{ stats.min }}</strong></span>
          <span>Highest <strong>{{ stats.max }}</strong></span>
        </div>

        <div v-if="isMobile" v-loading="loading" class="m-list">
          <el-empty v-if="!rows.length" description="No students in this class" :image-size="70" />
          <div v-for="row in rows" :key="row.student_id" class="m-card">
            <div class="m-card-head">
              <div class="name-cell">
                <UserAvatar :photo="row.photo" :name="`${row.first_name} ${row.last_name}`" :size="34" />
                <div>{{ row.first_name }} {{ row.last_name }}<small>{{ row.student_code }}</small></div>
              </div>
              <el-tag v-if="(row.score ?? null) !== (original.get(row.student_id) ?? null)" size="small" type="warning">edited</el-tag>
            </div>
            <div class="m-card-body">
              <el-input-number
                v-model="row.score"
                :min="0"
                :max="100"
                :precision="1"
                :step="0.5"
                :value-on-clear="null"
                placeholder="Score 0–100"
                :class="['score', 'full', scoreClass(row.score)]"
              />
            </div>
          </div>
        </div>

        <el-table v-else v-loading="loading" :data="rows" empty-text="No students in this class">
          <el-table-column type="index" width="50" />
          <el-table-column label="Student" min-width="220">
            <template #default="{ row }">
              <div class="name-cell">
                <UserAvatar :photo="row.photo" :name="`${row.first_name} ${row.last_name}`" :size="32" />
                <div>{{ row.first_name }} {{ row.last_name }}<small>{{ row.student_code }}</small></div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="Score (0–100)" width="200">
            <template #default="{ row }">
              <el-input-number
                v-model="row.score"
                :min="0"
                :max="100"
                :precision="1"
                :step="0.5"
                :value-on-clear="null"
                size="small"
                controls-position="right"
                :class="['score', scoreClass(row.score)]"
              />
            </template>
          </el-table-column>
          <el-table-column width="90">
            <template #default="{ row }">
              <el-tag v-if="(row.score ?? null) !== (original.get(row.student_id) ?? null)" size="small" type="warning">edited</el-tag>
            </template>
          </el-table-column>
        </el-table>

        <div class="footer" :class="{ sticky: isMobile }">
          <span class="muted">{{ changed.length }} unsaved change{{ changed.length === 1 ? '' : 's' }}</span>
          <el-button type="primary" :loading="saving" :disabled="!changed.length" :icon="'Finished'" @click="save">
            Save grades
            <kbd v-if="!isMobile" class="btn-kbd">{{ modKey }} S</kbd>
          </el-button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.summary {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  padding: 10px 14px;
  background: var(--app-bg);
  border-radius: 8px;
  margin-bottom: 12px;
  font-size: 14px;
}

.score {
  width: 140px;
}

.score.good :deep(input) {
  color: var(--app-primary);
  font-weight: 600;
}

.score.ok :deep(input) {
  color: var(--app-warning);
  font-weight: 600;
}

.score.bad :deep(input) {
  color: var(--app-danger);
  font-weight: 600;
}

.footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 16px;
  margin-top: 16px;
}

/* phone layout */
.score.full {
  width: 100%;
}

.summary {
  row-gap: 6px;
}

@media (max-width: 640px) {
  .summary {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px 12px;
  }
}

.footer.sticky {
  position: sticky;
  bottom: 0;
  z-index: 5;
  justify-content: space-between;
  margin: 16px -16px -16px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  background: color-mix(in srgb, var(--app-surface) 92%, transparent);
  backdrop-filter: blur(8px);
  border-top: 1px solid var(--app-border);
  border-radius: 0 0 16px 16px;
}

.footer.sticky .el-button {
  flex: 1;
  height: 44px;
}

.btn-kbd {
  margin-left: 8px;
  border: none;
  background: rgba(255, 255, 255, 0.22);
  color: inherit;
}
</style>
