<script setup>
import { onMounted, reactive, ref } from 'vue';
import BaseTable from '@/components/common/BaseTable.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import subjectService from '@/services/subject.service';
import { usePagination } from '@/composables/usePagination';
import { useToast } from '@/composables/useToast';

const toast = useToast();
const search = ref('');
const { items, total, page, pageSize, loading, load, reset } = usePagination((params) =>
  subjectService.list({ ...params, search: search.value || undefined }),
);

let timer;
function onSearch() {
  clearTimeout(timer);
  timer = setTimeout(reset, 300);
}

const modal = reactive({ open: false, saving: false, editingId: null });
const form = ref({ code: '', name: '' });
const formRef = ref();
const rules = {
  code: [
    { required: true, message: 'Code is required', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9-]{2,20}$/, message: '2-20 letters, numbers or dashes', trigger: 'blur' },
  ],
  name: [{ required: true, message: 'Name is required', trigger: 'blur' }],
};

function open(row = null) {
  modal.editingId = row?.id ?? null;
  form.value = row ? { code: row.code, name: row.name } : { code: '', name: '' };
  modal.open = true;
}

async function save() {
  if (!(await formRef.value.validate().catch(() => false))) return;
  modal.saving = true;
  try {
    if (modal.editingId) await subjectService.update(modal.editingId, form.value);
    else await subjectService.create(form.value);
    toast.success(modal.editingId ? 'Subject updated' : 'Subject created');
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
    commit: () => subjectService.remove(row.id),
    restore: load,
    done: load,
  });
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>Subjects</h1><p>Courses that can be taught in any class</p></div>
      <el-button type="primary" :icon="'Plus'" @click="open()">Add subject</el-button>
    </div>

    <div class="panel">
      <div class="toolbar">
        <el-input v-model="search" placeholder="Search code or name" clearable :prefix-icon="'Search'" @input="onSearch" />
      </div>
      <BaseTable v-model:page="page" v-model:page-size="pageSize" :data="items" :loading="loading" :total="total" @change="load">
        <el-table-column label="Code" width="140">
          <template #default="{ row }"><el-tag effect="plain">{{ row.code }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="name" label="Name" min-width="200" />
        <el-table-column prop="class_count" label="Used in classes" width="150" align="center" />
        <el-table-column label="Actions" width="110" align="right">
          <template #default="{ row }">
            <el-button :icon="'Edit'" circle size="small" @click="open(row)" />
            <el-button :icon="'Delete'" circle size="small" type="danger" plain @click="remove(row)" />
          </template>
        </el-table-column>
      </BaseTable>
    </div>

    <BaseModal v-model="modal.open" :title="modal.editingId ? 'Edit subject' : 'Add subject'" :loading="modal.saving" width="440px" @submit="save">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent="save">
        <el-form-item label="Code" prop="code"><el-input v-model="form.code" placeholder="e.g. MATH101" /></el-form-item>
        <el-form-item label="Name" prop="name"><el-input v-model="form.name" placeholder="e.g. Mathematics" /></el-form-item>
      </el-form>
    </BaseModal>
  </div>
</template>
