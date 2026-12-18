<script setup>
import { useCachedData } from '@/composables/useCachedData';
import PageSkeleton from '@/components/common/PageSkeleton.vue';
import { ref } from 'vue';
import UserAvatar from '@/components/common/UserAvatar.vue';
import studentService from '@/services/student.service';
import { formatDate } from '@/utils/formatDate';
import { useIsMobile } from '@/composables/useBreakpoint';

const isMobile = useIsMobile();
const { data: profile, loading } = useCachedData('student-profile', studentService.profile);
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>My profile</h1><p>Contact the school office if anything here is wrong.</p></div>
    </div>

    <PageSkeleton v-if="loading" variant="profile" />
    <div v-if="profile" class="panel profile">
      <div class="hero">
        <UserAvatar :photo="profile.photo" :name="`${profile.first_name} ${profile.last_name}`" :size="96" />
        <div>
          <h2>{{ profile.first_name }} {{ profile.last_name }}</h2>
          <el-tag effect="plain">{{ profile.student_code }}</el-tag>
          <span class="muted class">{{ profile.class_name ? `${profile.class_name} · ${profile.academic_year}` : 'No class assigned' }}</span>
        </div>
      </div>

      <el-descriptions :column="isMobile ? 1 : 2" border class="details">
        <el-descriptions-item label="Email">{{ profile.email }}</el-descriptions-item>
        <el-descriptions-item label="Phone">{{ profile.phone || '–' }}</el-descriptions-item>
        <el-descriptions-item label="Gender"><span class="cap">{{ profile.gender || '–' }}</span></el-descriptions-item>
        <el-descriptions-item label="Date of birth">{{ formatDate(profile.date_of_birth) }}</el-descriptions-item>
        <el-descriptions-item label="Address" :span="isMobile ? 1 : 2">{{ profile.address || '–' }}</el-descriptions-item>
      </el-descriptions>
    </div>
  </div>
</template>

<style scoped>
.hero {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.hero h2 {
  margin: 0 0 8px;
}

.class {
  margin-left: 10px;
  font-size: 14px;
}

.cap {
  text-transform: capitalize;
}

@media (max-width: 640px) {
  .details :deep(.el-descriptions__label) {
    width: 110px;
  }

  .details :deep(.el-descriptions__content) {
    word-break: break-word;
  }
}
</style>
