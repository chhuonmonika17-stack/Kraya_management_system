<script setup>
import { useCachedData } from '@/composables/useCachedData';
import PageSkeleton from '@/components/common/PageSkeleton.vue';
import { ref } from 'vue';
import StatCard from '@/components/common/StatCard.vue';
import HeroBanner from '@/components/common/HeroBanner.vue';
import AttendanceChart from '@/components/charts/AttendanceChart.vue';
import GradeChart from '@/components/charts/GradeChart.vue';
import studentService from '@/services/student.service';
import { useAuthStore } from '@/stores/auth';
import { useToast } from '@/composables/useToast';
import { formatDate, greeting, longToday } from '@/utils/formatDate';

const auth = useAuthStore();
const toast = useToast();
const { data, loading } = useCachedData('student-dashboard', studentService.dashboard);
const downloading = ref(false);

const STATUS = { present: 'success', late: 'warning', absent: 'danger' };


async function downloadReportCard() {
  downloading.value = true;
  try {
    const blob = await studentService.reportCard();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-card-${auth.user?.studentCode || 'student'}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    toast.error(e);
  } finally {
    downloading.value = false;
  }
}
</script>

<template>
  <div>
    <HeroBanner
      :eyebrow="longToday()"
      :title="`${greeting()}, ${auth.user?.firstName} 👋`"
      subtitle="Here’s how your school year is going. Keep it up!"
    >
      <template #actions>
        <el-button :icon="'Iphone'" @click="$router.push('/student/scan')">Scan attendance QR</el-button>
        <el-button class="ghost" :icon="'Download'" :loading="downloading" @click="downloadReportCard">Download report card</el-button>
        <el-button class="ghost" :icon="'Tickets'" @click="$router.push('/student/leave')">Ask for permission</el-button>
        <el-button class="ghost" :icon="'ChatDotRound'" @click="$router.push('/student/messages')">Message a teacher</el-button>
      </template>
      <template v-if="data" #aside>
        <div class="hero-glass">
          <div class="k">Overall average</div>
          <div class="v">{{ data.stats.overall_average ?? '—' }}</div>
          <div class="s">out of 100</div>
        </div>
      </template>
    </HeroBanner>

    <PageSkeleton v-if="loading" variant="dashboard" />
    <template v-if="data">
      <div class="stats-grid">
        <StatCard label="Overall average" :value="data.stats.overall_average ?? '–'" icon="Medal" color="#4f46e5" />
        <StatCard label="Attendance" :value="`${data.stats.attendance_percentage}%`" icon="Calendar" color="#16a34a" />
        <StatCard label="Subjects" :value="data.stats.subjects" icon="Reading" color="#7c3aed" />
        <StatCard label="Unread notifications" :value="data.stats.unread_notifications" icon="Bell" color="#f59e0b" />
      </div>

      <div class="charts-grid">
        <div class="panel">
          <h3 class="panel-title">Average score by subject</h3>
          <GradeChart :data="data.grade_chart" />
        </div>
        <div class="panel">
          <h3 class="panel-title">Attendance breakdown</h3>
          <AttendanceChart :data="data.attendance_chart" type="breakdown" />
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3 class="panel-title">Recent attendance</h3>
          <el-button link type="primary" @click="$router.push('/student/attendance')">View all</el-button>
        </div>
        <el-table :data="data.recent_attendance" empty-text="No attendance recorded yet">
          <el-table-column label="Date" min-width="140">
            <template #default="{ row }">{{ formatDate(row.date) }}</template>
          </el-table-column>
          <el-table-column label="Status" width="120">
            <template #default="{ row }">
              <el-tag :type="STATUS[row.status]" size="small" class="cap">{{ row.status }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="note" label="Note" min-width="160" />
        </el-table>
      </div>
    </template>
  </div>
</template>

<style scoped>
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.cap {
  text-transform: capitalize;
}
</style>
