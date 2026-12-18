<script setup>
import { onMounted, reactive, ref } from 'vue';
import BaseTable from '@/components/common/BaseTable.vue';
import leaveService from '@/services/leave.service';
import teacherService from '@/services/teacher.service';
import { usePagination } from '@/composables/usePagination';
import { useToast } from '@/composables/useToast';
import { newKey } from '@/utils/idempotency';
import { formatDateTime } from '@/utils/formatDate';

const toast = useToast();
const classes = ref([]);
const { items, total, page, pageSize, loading, load, reset } = usePagination((params) => leaveService.announcements(params));

const formRef = ref();
const sending = ref(false);
const emptyForm = () => ({ title: '', message: '', class_id: null });
const form = reactive(emptyForm());
let sendKey = newKey(); // same key until it succeeds, so a retry can't notify the class twice
const rules = {
  title: [{ required: true, message: 'Title is required', trigger: 'blur' }],
  message: [{ required: true, message: 'Message is required', trigger: 'blur' }],
};

const TEMPLATES = [
  { label: "I can't come today", title: "No class today", message: "I can't come to school today. Please study the last lesson on your own." },
  { label: 'Homework', title: 'Homework', message: 'Homework: ' },
  { label: 'Test reminder', title: 'Test reminder', message: 'Reminder: we have a test on ' },
];

function useTemplate(t) {
  form.title = t.title;
  form.message = t.message;
}

async function send() {
  if (!(await formRef.value.validate().catch(() => false))) return;
  sending.value = true;
  try {
    const result = await leaveService.announce({ ...form }, sendKey);
    sendKey = newKey();
    toast.success(`Sent to ${result.recipients} student${result.recipients === 1 ? '' : 's'}`);
    Object.assign(form, emptyForm());
    formRef.value.clearValidate();
    reset();
  } catch (e) {
    toast.error(e);
  } finally {
    sending.value = false;
  }
}

function remove(row) {
  items.value = items.value.filter((r) => r.id !== row.id);
  total.value -= 1;
  toast.undoable(`Deleted "${row.title}"`, {
    commit: () => leaveService.removeAnnouncement(row.id),
    restore: load,
    done: load,
  });
}

onMounted(async () => {
  load();
  classes.value = await teacherService.myClasses().catch(() => []);
});
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>Announcements</h1><p>Send a message to the students of your classes</p></div>
    </div>

    <div class="layout">
      <div class="panel">
        <h3 class="panel-title">New announcement</h3>
        <div class="templates">
          <span class="muted">Quick start:</span>
          <el-button v-for="t in TEMPLATES" :key="t.label" size="small" round @click="useTemplate(t)">{{ t.label }}</el-button>
        </div>
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
          <el-form-item label="Send to">
            <el-select v-model="form.class_id" placeholder="All my classes" clearable style="width: 100%">
              <el-option v-for="c in classes" :key="c.class_id" :label="`${c.class_name} (${c.student_count} students)`" :value="c.class_id" />
            </el-select>
          </el-form-item>
          <el-form-item label="Title" prop="title">
            <el-input v-model="form.title" maxlength="150" show-word-limit />
          </el-form-item>
          <el-form-item label="Message" prop="message">
            <el-input v-model="form.message" type="textarea" :rows="5" maxlength="2000" show-word-limit />
          </el-form-item>
          <el-button type="primary" :icon="'Promotion'" :loading="sending" :disabled="!classes.length" @click="send">Send announcement</el-button>
          <p v-if="!classes.length" class="muted small">You are not assigned to any class yet.</p>
        </el-form>
      </div>

      <div class="panel">
        <h3 class="panel-title">Sent</h3>
        <BaseTable v-model:page="page" v-model:page-size="pageSize" :data="items" :loading="loading" :total="total" empty-text="You haven't sent any announcements yet" @change="load">
          <el-table-column label="Announcement" min-width="220">
            <template #default="{ row }">
              <strong>{{ row.title }}</strong>
              <div class="muted msg">{{ row.message }}</div>
            </template>
          </el-table-column>
          <el-table-column label="Class" width="130">
            <template #default="{ row }"><el-tag size="small">{{ row.class_name }}</el-tag></template>
          </el-table-column>
          <el-table-column label="Sent" width="170">
            <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
          </el-table-column>
          <el-table-column width="60" align="right">
            <template #default="{ row }">
              <el-button :icon="'Delete'" circle size="small" type="danger" plain aria-label="Delete" @click="remove(row)" />
            </template>
          </el-table-column>
        </BaseTable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(280px, 380px) 1fr;
  gap: 20px;
  align-items: start;
}

.layout .panel + .panel {
  margin-top: 0;
}

.templates {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: -6px 0 16px;
  font-size: 13px;
}

.templates .el-button + .el-button {
  margin-left: 0;
}

.msg {
  font-size: 13px;
  white-space: pre-line;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.small {
  font-size: 12px;
  margin-top: 8px;
}

@media (max-width: 1000px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
