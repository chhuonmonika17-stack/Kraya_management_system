<script setup>
import { onMounted, ref } from 'vue';
import ReportsPanel from '@/components/common/ReportsPanel.vue';
import adminService from '@/services/admin.service';
import classService from '@/services/class.service';

const classes = ref([]);
onMounted(async () => {
  classes.value = await classService.all().catch(() => []);
});
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>Reports</h1><p>Attendance and grade performance across the school</p></div>
    </div>
    <ReportsPanel :fetcher="adminService.reports" :exporter="adminService.exportReport" :classes="classes" />
  </div>
</template>
