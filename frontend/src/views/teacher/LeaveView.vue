<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import LeaveList from '@/components/leave/LeaveList.vue';
import LeaveRequestDialog from '@/components/leave/LeaveRequestDialog.vue';
import leaveService from '@/services/leave.service';

const route = useRoute();
const router = useRouter();
const tab = ref(route.query.tab === 'mine' ? 'mine' : 'students');
const pending = ref(0);
const dialog = ref(false);
const mine = ref();

function setTab(name) {
  router.replace({ query: name === 'mine' ? { tab: 'mine' } : {} });
}

function created() {
  tab.value = 'mine';
  setTab('mine');
  mine.value?.reload();
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Leave &amp; permission</h1>
        <p>Answer your students’ requests, or ask the admin for leave</p>
      </div>
      <el-button type="primary" :icon="'Plus'" @click="dialog = true">Request leave</el-button>
    </div>

    <div class="panel">
      <el-tabs v-model="tab" @tab-change="setTab">
        <el-tab-pane name="students">
          <template #label>
            <span class="tab-label">Student requests <el-badge v-if="pending" :value="pending" class="tab-badge" /></span>
          </template>
          <LeaveList
            mode="review"
            default-status="pending"
            :fetcher="leaveService.teacherInbox"
            :reviewer="leaveService.teacherReview"
            empty-text="No requests here"
            @pending="pending = $event"
          />
        </el-tab-pane>
        <el-tab-pane label="My leave" name="mine" lazy>
          <LeaveList
            ref="mine"
            mode="mine"
            :fetcher="leaveService.teacherMine"
            :canceler="leaveService.teacherCancel"
            empty-text="You haven't requested leave yet"
          />
        </el-tab-pane>
      </el-tabs>
    </div>

    <LeaveRequestDialog v-model="dialog" role="teacher" @created="created" />
  </div>
</template>

<style scoped>
.tab-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.tab-badge :deep(.el-badge__content) {
  position: static;
  transform: none;
}
</style>
