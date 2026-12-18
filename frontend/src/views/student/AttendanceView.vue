<script setup>
import { useCachedData } from '@/composables/useCachedData';
import PageSkeleton from '@/components/common/PageSkeleton.vue';
import { computed, ref } from 'vue';
import StatCard from '@/components/common/StatCard.vue';
import studentService from '@/services/student.service';
import { formatDate } from '@/utils/formatDate';

const { data, loading } = useCachedData('student-attendance', studentService.attendance);
const filter = ref('all');
const page = ref(1);
const PAGE_SIZE = 10;

const STATUS = { present: 'success', late: 'warning', absent: 'danger' };

const filtered = computed(() =>
  (data.value?.history || []).filter((r) => filter.value === 'all' || r.status === filter.value),
);
const pageRows = computed(() => filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE));
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>My attendance</h1><p>Late arrivals still count as attended</p></div>
    </div>

    <PageSkeleton v-if="loading" variant="dashboard" />
    <template v-if="data">
      <div class="stats-grid">
        <StatCard label="Attendance rate" :value="`${data.summary.percentage}%`" icon="TrendCharts" color="#4f46e5" />
        <StatCard label="Present" :value="data.summary.present" icon="CircleCheck" color="#16a34a" />
        <StatCard label="Late" :value="data.summary.late" icon="Clock" color="#f59e0b" />
        <StatCard label="Absent" :value="data.summary.absent" icon="CircleClose" color="#dc2626" />
      </div>

      <div class="panel">
        <div class="toolbar">
          <el-radio-group v-model="filter" size="small" @change="page = 1">
            <el-radio-button value="all">All</el-radio-button>
            <el-radio-button value="present">Present</el-radio-button>
            <el-radio-button value="late">Late</el-radio-button>
            <el-radio-button value="absent">Absent</el-radio-button>
          </el-radio-group>
        </div>
        <el-table :data="pageRows" empty-text="No attendance records">
          <el-table-column label="Date" min-width="140">
            <template #default="{ row }">{{ formatDate(row.date) }}</template>
          </el-table-column>
          <el-table-column label="Status" width="110">
            <template #default="{ row }">
              <el-tag :type="STATUS[row.status]" size="small" class="cap">{{ row.status }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="class_name" label="Class" min-width="130" />
          <el-table-column prop="note" label="Note" min-width="160" />
        </el-table>
        <div v-if="filtered.length > PAGE_SIZE" class="pager">
          <el-pagination v-model:current-page="page" :page-size="PAGE_SIZE" :total="filtered.length" layout="prev, pager, next" background small />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.cap {
  text-transform: capitalize;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
