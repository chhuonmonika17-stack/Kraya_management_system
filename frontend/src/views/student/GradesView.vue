<script setup>
import { useCachedData } from '@/composables/useCachedData';
import PageSkeleton from '@/components/common/PageSkeleton.vue';
import { ref } from 'vue';
import studentService from '@/services/student.service';
import { useIsMobile } from '@/composables/useBreakpoint';

const isMobile = useIsMobile();
const EXAMS = [
  { key: 'quiz', label: 'Quiz' },
  { key: 'assignment', label: 'Assign.' },
  { key: 'midterm', label: 'Midterm' },
  { key: 'final', label: 'Final' },
];
const { data, loading } = useCachedData('student-grades', studentService.grades);

const fmt = (v) => (v === null || v === undefined ? '–' : v);
const scoreType = (v) => (v === null || v === undefined ? 'info' : v >= 75 ? 'success' : v >= 50 ? 'warning' : 'danger');
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>My grades</h1><p>All scores are out of 100</p></div>
      <div v-if="data?.overall_average !== null && data" class="overall">
        Overall average <strong>{{ data.overall_average }}</strong>
      </div>
    </div>

    <PageSkeleton v-if="loading" variant="cards" />
    <div v-if="!loading && isMobile" class="m-list">
      <div v-if="data && !data.subjects.length" class="panel"><el-empty description="No grades yet" :image-size="70" /></div>
      <div v-for="row in data?.subjects || []" :key="row.code" class="m-card subject-card">
        <div class="m-card-head">
          <div>
            <strong>{{ row.name }}</strong>
            <div class="muted small">{{ row.code }}</div>
          </div>
          <el-tag :type="scoreType(row.average)" effect="dark" round>{{ fmt(row.average) }}</el-tag>
        </div>
        <div class="m-card-body score-grid">
          <div v-for="t in EXAMS" :key="t.key">
            <span class="muted">{{ t.label }}</span>
            <strong>{{ fmt(row.grades[t.key]) }}</strong>
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="!loading" class="panel">
      <el-table :data="data?.subjects || []" empty-text="No grades yet">
        <el-table-column label="Subject" min-width="180">
          <template #default="{ row }">
            <strong>{{ row.name }}</strong>
            <div class="muted small">{{ row.code }}</div>
          </template>
        </el-table-column>
        <el-table-column label="Quiz" width="90" align="center">
          <template #default="{ row }">{{ fmt(row.grades.quiz) }}</template>
        </el-table-column>
        <el-table-column label="Assignment" width="110" align="center">
          <template #default="{ row }">{{ fmt(row.grades.assignment) }}</template>
        </el-table-column>
        <el-table-column label="Midterm" width="100" align="center">
          <template #default="{ row }">{{ fmt(row.grades.midterm) }}</template>
        </el-table-column>
        <el-table-column label="Final" width="90" align="center">
          <template #default="{ row }">{{ fmt(row.grades.final) }}</template>
        </el-table-column>
        <el-table-column label="Average" width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="scoreType(row.average)" effect="dark" round>{{ fmt(row.average) }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.overall {
  background: var(--app-gradient);
  box-shadow: 0 10px 24px -12px rgba(79, 70, 229, 0.7);
  color: #fff;
  padding: 12px 18px;
  border-radius: 14px;
  font-size: 14px;
}

.overall strong {
  font-size: 20px;
  margin-left: 6px;
}

.small {
  font-size: 12px;
}

.subject-card {
  box-shadow: var(--app-shadow);
}

.score-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.score-grid > div {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 4px;
  border-radius: 10px;
  background: var(--app-surface-2);
}

.score-grid span {
  font-size: 11px;
}

@media (max-width: 640px) {
  .overall {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    box-sizing: border-box;
  }
}
</style>
