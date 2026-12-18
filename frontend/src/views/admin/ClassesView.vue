<script setup>
import { onMounted, reactive, ref } from 'vue';
import BaseTable from '@/components/common/BaseTable.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import classService from '@/services/class.service';
import { usePagination } from '@/composables/usePagination';
import { useToast } from '@/composables/useToast';

const toast = useToast();
const search = ref('');
const { items, total, page, pageSize, loading, load, reset } = usePagination((params) =>
  classService.list({ ...params, search: search.value || undefined }),
);

let timer;
function onSearch() {
  clearTimeout(timer);
  timer = setTimeout(reset, 300);
}

const year = new Date().getFullYear();
const defaultYear = `${year}-${year + 1}`;
const modal = reactive({ open: false, saving: false, editingId: null });
const form = ref({ name: '', academic_year: defaultYear });
const formRef = ref();
const rules = {
  name: [{ required: true, message: 'Name is required', trigger: 'blur' }],
  academic_year: [
    { required: true, message: 'Academic year is required', trigger: 'blur' },
    { pattern: /^\d{4}-\d{4}$/, message: 'Use the format 2026-2027', trigger: 'blur' },
  ],
};

function open(row = null) {
  modal.editingId = row?.id ?? null;
  form.value = row ? { name: row.name, academic_year: row.academic_year } : { name: '', academic_year: defaultYear };
  modal.open = true;
}

async function save() {
  if (!(await formRef.value.validate().catch(() => false))) return;
  modal.saving = true;
  try {
    if (modal.editingId) await classService.update(modal.editingId, form.value);
    else await classService.create(form.value);
    toast.success(modal.editingId ? 'Class updated' : 'Class created');
    modal.open = false;
    load();
  } catch (e) {
    toast.error(e);
  } finally {
    modal.saving = false;
  }
}

async function remove(row) {
  items.value = items.value.filter((r) => r.id !== row.id);
  total.value -= 1;
  toast.undoable(`Deleted ${row.name}`, {
    commit: () => classService.remove(row.id),
    restore: load,
    done: load,
  });
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>Classes</h1><p>Groups of students for an academic year</p></div>
      <el-button type="primary" :icon="'Plus'" @click="open()">Add class</el-button>
    </div>

    <div class="panel">
      <div class="toolbar">
        <el-input v-model="search" placeholder="Search classes" clearable :prefix-icon="'Search'" @input="onSearch" />
      </div>
      <BaseTable v-model:page="page" v-model:page-size="pageSize" :data="items" :loading="loading" :total="total" @change="load">
        <el-table-column prop="name" label="Class" min-width="160" />
        <el-table-column prop="academic_year" label="Academic year" width="150" />
        <el-table-column prop="student_count" label="Students" width="110" align="center" />
        <el-table-column prop="subject_count" label="Subjects" width="110" align="center" />
        <el-table-column label="Actions" width="110" align="right">
          <template #default="{ row }">
            <el-button :icon="'Edit'" circle size="small" @click="open(row)" />
            <el-button :icon="'Delete'" circle size="small" type="danger" plain @click="remove(row)" />
          </template>
        </el-table-column>
      </BaseTable>
    </div>

    <BaseModal v-model="modal.open" :title="modal.editingId ? 'Edit class' : 'Add class'" :loading="modal.saving" width="440px" @submit="save">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent="save">
        <el-form-item label="Name" prop="name"><el-input v-model="form.name" placeholder="e.g. Grade 10 - A" /></el-form-item>
        <el-form-item label="Academic year" prop="academic_year"><el-input v-model="form.academic_year" placeholder="2026-2027" /></el-form-item>
      </el-form>
    </BaseModal>
  </div>
</template>
