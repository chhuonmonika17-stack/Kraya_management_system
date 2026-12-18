<script setup>
import { ref } from 'vue';
import LeaveList from '@/components/leave/LeaveList.vue';
import LeaveRequestDialog from '@/components/leave/LeaveRequestDialog.vue';
import leaveService from '@/services/leave.service';

const dialog = ref(false);
const list = ref();
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Permission</h1>
        <p>Ask your teachers for permission to miss school</p>
      </div>
      <el-button type="primary" :icon="'Plus'" @click="dialog = true">Ask for permission</el-button>
    </div>

    <div class="panel">
      <LeaveList
        ref="list"
        mode="mine"
        :fetcher="leaveService.studentMine"
        :canceler="leaveService.studentCancel"
        empty-text="You haven't asked for permission yet"
      />
    </div>

    <LeaveRequestDialog v-model="dialog" role="student" @created="list.reload()" />
  </div>
</template>
