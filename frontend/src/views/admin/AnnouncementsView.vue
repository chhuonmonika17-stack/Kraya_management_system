<script setup>
import { onMounted, reactive, ref } from 'vue';
import BaseTable from '@/components/common/BaseTable.vue';
import adminService from '@/services/admin.service';
import classService from '@/services/class.service';
import { usePagination } from '@/composables/usePagination';
import { useToast } from '@/composables/useToast';
import { newKey } from '@/utils/idempotency';
import { formatDateTime } from '@/utils/formatDate';

const toast = useToast();
const classes = ref([]);
const { items, total, page, pageSize, loading, load, reset } = usePagination((params) => adminService.listAnnouncements(params));

const formRef = ref();
const sending = ref(false);
const emptyForm = () => ({ title: '', message: '', target_role: 'all', target_class_id: null });
const form = reactive(emptyForm());
let sendKey = newKey(); // same key until it succeeds, so a retry can't notify everyone twice
const rules = {
  title: [{ required: true, message: 'Title is required', trigger: 'blur' }],
  message: [{ required: true, message: 'Message is required', trigger: 'blur' }],
};

const AUDIENCE = { all: 'Everyone', teacher: 'Teachers', student: 'Students' };

async function send() {
  if (!(await formRef.value.validate().catch(() => false))) return;
  sending.value = true;
  try {
    const result = await adminService.createAnnouncement({ ...form }, sendKey);
    sendKey = newKey();
    toast.success(`Announcement sent to ${result.recipients} user${result.recipients === 1 ? '' : 's'}`);
    Object.assign(form, emptyForm());
    formRef.value.clearValidate();
    reset();
  } catch (e) {
    toast.error(e);
  } finally {
    sending.value = false;
  }
}

async function remove(row) {
  items.value = items.value.filter((r) => r.id !== row.id);
  total.value -= 1;
  toast.undoable(`Deleted "${row.title}"`, {
    commit: () => adminService.removeAnnouncement(row.id),
    restore: load,
    done: load,
  });
}

onMounted(async () => {
  load();
  classes.value = await classService.all().catch(() => []);
});
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>Announcements</h1><p>Send a message that appears instantly in users’ notifications</p></div>
    </div>

    <div class="layout">
      <div class="panel">
        <h3 class="panel-title">New announcement</h3>
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
          <el-form-item label="Title" prop="title">
            <el-input v-model="form.title" maxlength="150" show-word-limit />
          </el-form-item>
          <el-form-item label="Message" prop="message">
            <el-input v-model="form.message" type="textarea" :rows="5" maxlength="2000" show-word-limit />
          </el-form-item>
          <el-form-item label="Send to">
            <el-radio-group v-model="form.target_role">
              <el-radio-button value="all">Everyone</el-radio-button>
              <el-radio-button value="teacher">Teachers</el-radio-button>
              <el-radio-button value="student">Students</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="Only one class (optional)">
            <el-select v-model="form.target_class_id" placeholder="All classes" clearable style="width: 100%">
              <el-option v-for="c in classes" :key="c.id" :label="`${c.name} (${c.academic_year})`" :value="c.id" />
            </el-select>
          </el-form-item>
          <el-button type="primary" :icon="'Promotion'" :loading="sending" @click="send">Send announcement</el-button>
        </el-form>
      </div>

      <div class="panel">
        <h3 class="panel-title">History</h3>
        <BaseTable v-model:page="page" v-model:page-size="pageSize" :data="items" :loading="loading" :total="total" empty-text="No announcements yet" @change="load">
          <el-table-column label="Announcement" min-width="240">
            <template #default="{ row }">
              <strong>{{ row.title }}</strong>
              <div class="muted msg">{{ row.message }}</div>
            </template>
          </el-table-column>
          <el-table-column label="Audience" width="150">
            <template #default="{ row }">
              <el-tag size="small">{{ AUDIENCE[row.target_role] }}</el-tag>
              <div v-if="row.class_name" class="muted small">{{ row.class_name }}</div>
              <div v-if="row.created_by_role === 'teacher'" class="muted small">by {{ row.created_by_name }}</div>
            </template>
          </el-table-column>
          <el-table-column label="Sent" width="170">
            <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
          </el-table-column>
          <el-table-column width="60" align="right">
            <template #default="{ row }">
              <el-button :icon="'Delete'" circle size="small" type="danger" plain @click="remove(row)" />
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
  margin-top: 4px;
}

@media (max-width: 1000px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
