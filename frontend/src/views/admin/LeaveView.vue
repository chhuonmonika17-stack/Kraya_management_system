<script setup>
import { ref } from 'vue';
import LeaveList from '@/components/leave/LeaveList.vue';
import leaveService from '@/services/leave.service';

const pending = ref(0);
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Leave requests</h1>
        <p>
          Teachers ask you for leave here. Student requests go to their class teachers, and you can answer them too.
        </p>
      </div>
      <el-tag v-if="pending" type="warning" size="large" round>{{ pending }} waiting for an answer</el-tag>
    </div>

    <div class="panel">
      <LeaveList
        mode="review"
        role-filter
        default-status="pending"
        :fetcher="leaveService.adminInbox"
        :reviewer="leaveService.adminReview"
        empty-text="No requests here"
        @pending="pending = $event"
      />
    </div>
  </div>
</template>
