<script setup>
import { onMounted, ref } from 'vue';
import ReportsPanel from '@/components/common/ReportsPanel.vue';
import teacherService from '@/services/teacher.service';

const classes = ref([]);
onMounted(async () => {
  const mine = await teacherService.myClasses().catch(() => []);
  classes.value = mine.map((c) => ({ id: c.class_id, name: c.class_name }));
});
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>Reports</h1><p>Attendance and grades for the classes you teach</p></div>
    </div>
    <ReportsPanel :fetcher="teacherService.reports" :exporter="teacherService.exportReport" :classes="classes" />
  </div>
</template>
