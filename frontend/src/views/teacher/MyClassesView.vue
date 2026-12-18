<script setup>
import { useCachedData } from '@/composables/useCachedData';
import PageSkeleton from '@/components/common/PageSkeleton.vue';
import { reactive, ref } from 'vue';
import UserAvatar from '@/components/common/UserAvatar.vue';
import teacherService from '@/services/teacher.service';
import { useToast } from '@/composables/useToast';

const toast = useToast();
const { data: classes, loading } = useCachedData('teacher-classes', teacherService.myClasses, { initial: [] });
const drawer = reactive({ open: false, loading: false, title: '', students: [] });


async function showStudents(c) {
  Object.assign(drawer, { open: true, loading: true, title: c.class_name, students: [] });
  try {
    drawer.students = await teacherService.classStudents(c.class_id);
  } catch (e) {
    toast.error(e);
  } finally {
    drawer.loading = false;
  }
}

const scoreType = (v) => (v === null ? 'info' : v >= 75 ? 'success' : v >= 50 ? 'warning' : 'danger');
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>My classes</h1><p>Classes and subjects assigned to you</p></div>
    </div>

    <PageSkeleton v-if="loading" variant="cards" />
    <el-empty v-if="!loading && !classes.length" description="You are not assigned to any class yet. Ask the administrator." />

    <div class="cards">
      <div v-for="c in classes" :key="c.class_id" class="panel class-card">
        <div class="head">
          <div>
            <h3>{{ c.class_name }}</h3>
            <span class="muted">{{ c.academic_year }} · {{ c.student_count }} students</span>
          </div>
          <el-icon :size="28" class="school"><School /></el-icon>
        </div>

        <div class="subjects">
          <el-tag
            v-for="s in c.subjects"
            :key="s.class_subject_id"
            class="subject"
            effect="plain"
            @click="$router.push({ path: '/teacher/grades', query: { class_subject_id: s.class_subject_id } })"
          >
            {{ s.subject_name }}
          </el-tag>
        </div>

        <div class="actions">
          <el-button size="small" :icon="'User'" @click="showStudents(c)">Students</el-button>
          <el-button size="small" :icon="'Calendar'" @click="$router.push({ path: '/teacher/attendance', query: { class_id: c.class_id } })">Attendance</el-button>
          <el-button size="small" :icon="'EditPen'" @click="$router.push({ path: '/teacher/grades', query: { class_subject_id: c.subjects[0].class_subject_id } })">Grades</el-button>
        </div>
      </div>
    </div>

    <el-drawer v-model="drawer.open" :title="`Students – ${drawer.title}`" size="min(560px, 100%)">
      <el-table v-loading="drawer.loading" :data="drawer.students" empty-text="No students in this class">
        <el-table-column label="Student" min-width="190">
          <template #default="{ row }">
            <div class="name-cell">
              <UserAvatar :photo="row.photo" :name="`${row.first_name} ${row.last_name}`" :size="32" />
              <div>{{ row.first_name }} {{ row.last_name }}<small>{{ row.student_code }}</small></div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="My avg." width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="scoreType(row.my_average)" size="small">{{ row.my_average ?? '–' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Attendance" width="110" align="center">
          <template #default="{ row }">{{ row.attendance_rate === null ? '–' : `${row.attendance_rate}%` }}</template>
        </el-table-column>
      </el-table>
    </el-drawer>
  </div>
</template>

<style scoped>
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
  gap: 20px;
}

.cards .panel + .panel {
  margin-top: 0;
}

.class-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.head h3 {
  margin: 0 0 4px;
  font-size: 18px;
}

.head .muted {
  font-size: 13px;
}

.school {
  color: var(--el-color-primary-light-3);
}

.subjects {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.subject {
  cursor: pointer;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: auto;
}

.actions .el-button + .el-button {
  margin-left: 0;
}
</style>
