<script setup>
import { useCachedData } from '@/composables/useCachedData';
import PageSkeleton from '@/components/common/PageSkeleton.vue';
import { ref } from 'vue';
import studentService from '@/services/student.service';

const { data: subjects, loading } = useCachedData('student-subjects', studentService.subjects, { initial: [] });
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>My subjects</h1><p>Subjects your class takes this year</p></div>
    </div>

    <PageSkeleton v-if="loading" variant="cards" />
    <el-empty v-if="!loading && !subjects.length" description="No subjects yet — you may not be assigned to a class." />

    <div class="cards">
      <div v-for="s in subjects" :key="s.class_subject_id" class="panel subject">
        <div class="icon"><el-icon :size="22"><Reading /></el-icon></div>
        <div>
          <h3>{{ s.name }}</h3>
          <el-tag size="small" effect="plain">{{ s.code }}</el-tag>
          <p class="muted">
            <el-icon><Avatar /></el-icon>
            {{ s.teacher_first_name ? `${s.teacher_first_name} ${s.teacher_last_name}` : 'Teacher not assigned yet' }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}

.cards .panel + .panel {
  margin-top: 0;
}

.subject {
  display: flex;
  gap: 14px;
}

.icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

h3 {
  margin: 0 0 6px;
  font-size: 16px;
}

p {
  margin: 10px 0 0;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}
</style>
