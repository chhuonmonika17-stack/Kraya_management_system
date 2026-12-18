<script setup>
import { useCachedData } from '@/composables/useCachedData';
import PageSkeleton from '@/components/common/PageSkeleton.vue';
import { ref } from 'vue';
import StatCard from '@/components/common/StatCard.vue';
import HeroBanner from '@/components/common/HeroBanner.vue';
import AttendanceChart from '@/components/charts/AttendanceChart.vue';
import GradeChart from '@/components/charts/GradeChart.vue';
import adminService from '@/services/admin.service';
import { useAuthStore } from '@/stores/auth';
import { greeting, longToday, timeAgo } from '@/utils/formatDate';

const auth = useAuthStore();
const { data, loading } = useCachedData('admin-dashboard', adminService.dashboard);


const todayChart = () => ({
  labels: ['Present', 'Late', 'Absent'],
  datasets: [
    {
      label: 'Students',
      data: [data.value.today_attendance.present, data.value.today_attendance.late, data.value.today_attendance.absent],
    },
  ],
});
</script>

<template>
  <div>
    <HeroBanner
      :eyebrow="longToday()"
      :title="`${greeting()}, ${auth.user?.firstName} 👋`"
      subtitle="Here’s what’s happening at your school today."
    >
      <template #actions>
        <el-button :icon="'Plus'" @click="$router.push('/admin/students')">Add student</el-button>
        <el-button class="ghost" :icon="'Promotion'" @click="$router.push('/admin/announcements')">Send announcement</el-button>
        <el-button class="ghost" :icon="'DataAnalysis'" @click="$router.push('/admin/reports')">View reports</el-button>
      </template>
      <template v-if="data" #aside>
        <div class="hero-glass">
          <div class="k">Attendance today</div>
          <div class="v">{{ data.today_attendance.total ? `${data.stats.attendance_today}%` : '—' }}</div>
          <div class="s">{{ data.today_attendance.total ? `${data.today_attendance.total} students marked` : 'Not taken yet' }}</div>
        </div>
      </template>
    </HeroBanner>

    <PageSkeleton v-if="loading" variant="dashboard" />
    <template v-if="data">
      <div class="stats-grid">
        <StatCard label="Students" :value="data.stats.students" icon="User" color="#4f46e5" />
        <StatCard label="Teachers" :value="data.stats.teachers" icon="Avatar" color="#0891b2" />
        <StatCard label="Classes" :value="data.stats.classes" icon="School" color="#7c3aed" />
        <StatCard label="Subjects" :value="data.stats.subjects" icon="Notebook" color="#db2777" />
      </div>

      <div class="charts-grid">
        <div class="panel">
          <h3 class="panel-title">Attendance – last 14 days</h3>
          <AttendanceChart :data="data.attendance_trend" type="trend" />
        </div>
        <div class="panel">
          <h3 class="panel-title">Average score by subject</h3>
          <GradeChart :data="data.grade_averages" />
        </div>
      </div>

      <div class="charts-grid">
        <div class="panel">
          <h3 class="panel-title">Today’s attendance</h3>
          <AttendanceChart :data="todayChart()" type="breakdown" />
        </div>
        <div class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Recent announcements</h3>
            <el-button link type="primary" @click="$router.push('/admin/announcements')">View all</el-button>
          </div>
          <el-empty v-if="!data.recent_announcements.length" description="No announcements yet" :image-size="70" />
          <ul class="list">
            <li v-for="a in data.recent_announcements" :key="a.id">
              <el-icon class="icon"><Bell /></el-icon>
              <span class="grow">{{ a.title }}</span>
              <span class="muted small">{{ timeAgo(a.created_at) }}</span>
            </li>
          </ul>
        </div>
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

.list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.list li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid var(--app-border);
}

.list li:last-child {
  border-bottom: none;
}

.icon {
  color: var(--el-color-primary);
}

.grow {
  flex: 1;
}

.small {
  font-size: 12px;
}
</style>
