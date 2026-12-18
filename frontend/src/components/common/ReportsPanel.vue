<script setup>
import { onMounted, reactive, ref } from 'vue';
import AttendanceChart from '@/components/charts/AttendanceChart.vue';
import GradeChart from '@/components/charts/GradeChart.vue';
import { useToast } from '@/composables/useToast';
import { downloadBlob } from '@/utils/downloadBlob';

/** Shared by admin and teacher reports. fetcher(params) and exporter(kind, params) call the right endpoints. */
const props = defineProps({
  fetcher: { type: Function, required: true },
  exporter: { type: Function, required: true },
  classes: { type: Array, default: () => [] }, // [{ id, name }]
});

const toast = useToast();
const loading = ref(false);
const exporting = ref(false);
const report = ref(null);
const filters = reactive({ class_id: null, range: [] });

async function load() {
  loading.value = true;
  try {
    const [from, to] = filters.range || [];
    report.value = await props.fetcher({ class_id: filters.class_id || undefined, from, to });
    if (!filters.range?.length) filters.range = [report.value.range.from, report.value.range.to];
  } catch (error) {
    toast.error(error);
  } finally {
    loading.value = false;
  }
}

/** command is "<kind>:<format>", e.g. "grades:pdf". Uses the class and dates selected above. */
async function exportFile(command) {
  const [kind, format] = command.split(':');
  const [from, to] = filters.range || [];
  exporting.value = true;
  try {
    const blob = await props.exporter(kind, { format, class_id: filters.class_id || undefined, from, to });
    const className = props.classes.find((c) => c.id === filters.class_id)?.name || 'all classes';
    const period = kind === 'attendance' ? ` ${from} to ${to}` : '';
    downloadBlob(blob, `${kind} - ${className}${period}.${format}`);
  } catch (error) {
    toast.error(error);
  } finally {
    exporting.value = false;
  }
}

const rateType = (rate) => (rate >= 90 ? 'success' : rate >= 75 ? 'warning' : 'danger');

onMounted(load);
</script>

<template>
  <div v-loading="loading">
    <div class="toolbar">
      <el-select v-model="filters.class_id" placeholder="All classes" clearable @change="load">
        <el-option v-for="c in classes" :key="c.id" :label="c.name" :value="c.id" />
      </el-select>
      <el-date-picker
        v-model="filters.range"
        type="daterange"
        value-format="YYYY-MM-DD"
        start-placeholder="From"
        end-placeholder="To"
        :clearable="false"
        class="range"
        @change="load"
      />
      <el-dropdown trigger="click" class="export" @command="exportFile">
        <el-button type="primary" :icon="'Download'" :loading="exporting">Export</el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="attendance:xlsx">Attendance – Excel</el-dropdown-item>
            <el-dropdown-item command="attendance:pdf">Attendance – PDF</el-dropdown-item>
            <el-dropdown-item command="grades:xlsx" divided>Grades – Excel</el-dropdown-item>
            <el-dropdown-item command="grades:pdf">Grades – PDF</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <template v-if="report">
      <div class="charts-grid">
        <div class="panel">
          <h3 class="panel-title">Attendance rate per class</h3>
          <AttendanceChart :data="report.attendance_by_class.chart" type="byClass" />
        </div>
        <div class="panel">
          <h3 class="panel-title">Average score per subject</h3>
          <GradeChart :data="report.grade_averages.chart" />
        </div>
      </div>

      <div class="panel">
        <h3 class="panel-title">Attendance by class</h3>
        <el-table :data="report.attendance_by_class.items" empty-text="No attendance in this period">
          <el-table-column prop="class_name" label="Class" min-width="140" />
          <el-table-column prop="present" label="Present" width="100" />
          <el-table-column prop="late" label="Late" width="90" />
          <el-table-column prop="absent" label="Absent" width="100" />
          <el-table-column label="Rate" width="110">
            <template #default="{ row }">
              <el-tag :type="rateType(row.rate)" effect="light">{{ row.rate }}%</el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="panel">
        <h3 class="panel-title">Grades by subject</h3>
        <el-table :data="report.grade_averages.items" empty-text="No grades yet">
          <el-table-column prop="label" label="Subject" min-width="180" />
          <el-table-column prop="average" label="Average" width="100" />
          <el-table-column prop="min" label="Lowest" width="90" />
          <el-table-column prop="max" label="Highest" width="90" />
          <el-table-column prop="count" label="Scores" width="90" />
          <el-table-column label="Pass rate (≥50)" width="140">
            <template #default="{ row }">
              <el-progress :percentage="Number(row.pass_rate)" :stroke-width="8" />
            </template>
          </el-table-column>
        </el-table>
      </div>
    </template>
  </div>
</template>

<style scoped>
.toolbar :deep(.range) {
  max-width: 320px;
}

.export {
  margin-left: auto;
}

@media (max-width: 640px) {
  .toolbar :deep(.range) {
    max-width: none;
  }

  .export,
  .export .el-button {
    width: 100%;
  }
}
</style>
