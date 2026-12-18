<script setup>
import { useCachedData } from '@/composables/useCachedData';
import PageSkeleton from '@/components/common/PageSkeleton.vue';
import { ref } from 'vue';
import StatCard from '@/components/common/StatCard.vue';
import HeroBanner from '@/components/common/HeroBanner.vue';
import { greeting, longToday } from '@/utils/formatDate';
import AttendanceChart from '@/components/charts/AttendanceChart.vue';
import GradeChart from '@/components/charts/GradeChart.vue';
import teacherService from '@/services/teacher.service';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const { data, loading } = useCachedData('teacher-dashboard', teacherService.dashboard);


function status(c) {
  if (!c.marked) return { type: 'danger', text: 'Not taken' };
  if (c.marked < c.student_count) return { type: 'warning', text: `${c.marked}/${c.student_count} marked` };
  return { type: 'success', text: 'Done' };
}
</script>

<template>
  <div>
    <HeroBanner
      :eyebrow="longToday()"
      :title="`${greeting()}, ${auth.user?.firstName} 👋`"
      subtitle="Your classes at a glance — take attendance and keep grades up to date."
    >
      <template #actions>
        <el-button :icon="'Calendar'" @click="$router.push('/teacher/attendance')">Take attendance</el-button>
        <el-button class="ghost" :icon="'EditPen'" @click="$router.push('/teacher/grades')">Enter grades</el-button>
        <el-button class="ghost" :icon="'ChatDotRound'" @click="$router.push('/teacher/messages')">Messages</el-button>
      </template>
      <template v-if="data" #aside>
        <div class="hero-glass">
          <div class="k">Attendance done today</div>
          <div class="v">{{ data.stats.attendance_done_today }}/{{ data.stats.classes }}</div>
          <div class="s">classes</div>
        </div>
      </template>
    </HeroBanner>

    <PageSkeleton v-if="loading" variant="dashboard" />
    <template v-if="data">
      <div class="stats-grid">
        <StatCard label="My classes" :value="data.stats.classes" icon="School" color="#4f46e5" />
        <StatCard label="Subjects taught" :value="data.stats.class_subjects" icon="Notebook" color="#7c3aed" />
        <StatCard label="Students" :value="data.stats.students" icon="User" color="#0891b2" />
      </div>

      <div class="panel" style="margin-bottom: 20px">
        <h3 class="panel-title">Today’s attendance</h3>
        <el-empty v-if="!data.today_attendance.length" description="You have no classes assigned yet" :image-size="70" />
        <div v-for="c in data.today_attendance" :key="c.class_id" class="today-row">
          <div class="grow">
            <strong>{{ c.class_name }}</strong>
            <div class="muted small">{{ c.student_count }} students</div>
          </div>
          <el-tag :type="status(c).type">{{ status(c).text }}</el-tag>
          <el-button size="small" type="primary" plain @click="$router.push({ path: '/teacher/attendance', query: { class_id: c.class_id } })">
            {{ c.marked ? 'Edit' : 'Take attendance' }}
          </el-button>
        </div>
      </div>

      <div class="charts-grid">
        <div class="panel">
          <h3 class="panel-title">Attendance in my classes – last 14 days</h3>
          <AttendanceChart :data="data.attendance_trend" type="trend" />
        </div>
        <div class="panel">
          <h3 class="panel-title">Average score per class subject</h3>
          <GradeChart :data="data.grade_averages" horizontal />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.today-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--app-border);
  flex-wrap: wrap;
}

.today-row:last-child {
  border-bottom: none;
}

.grow {
  flex: 1;
  min-width: 140px;
}

.small {
  font-size: 12px;
}
</style>
