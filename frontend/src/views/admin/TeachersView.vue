<script setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import BaseTable from '@/components/common/BaseTable.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import UserAvatar from '@/components/common/UserAvatar.vue';
import TempPasswordDialog from '@/components/common/TempPasswordDialog.vue';
import teacherService from '@/services/teacher.service';
import adminService from '@/services/admin.service';
import { usePagination } from '@/composables/usePagination';
import { useToast } from '@/composables/useToast';
import { newKey } from '@/utils/idempotency';
import { formatDateTime } from '@/utils/formatDate';

const toast = useToast();
const route = useRoute();
const search = ref(String(route.query.search || ''));
watch(
  () => route.query.search,
  (value) => {
    if (value === undefined) return;
    search.value = String(value);
    reset();
  },
);

const { items, total, page, pageSize, loading, load, reset } = usePagination((params) =>
  teacherService.list({ ...params, search: search.value || undefined }),
);

let searchTimer;
function onSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(reset, 300);
}

const MAX_PHOTO = 2 * 1024 * 1024;
const emptyForm = () => ({ email: '', first_name: '', last_name: '', gender: null, phone: '', is_active: true });
const modal = reactive({ open: false, saving: false, editingId: null, photo: null });
const form = ref(emptyForm());
const formRef = ref();
const photoFile = ref(null);
const photoPreview = ref(null);
const temp = reactive({ open: false, email: '', password: '' });

const required = (label) => ({ required: true, message: `${label} is required`, trigger: 'blur' });
const rules = {
  email: [required('Email'), { type: 'email', message: 'Enter a valid email', trigger: 'blur' }],
  first_name: [required('First name')],
  last_name: [required('Last name')],
};

let createKey = null; // one key per "Add" form, so a double submit creates one record

function openCreate() {
  createKey = newKey();
  Object.assign(modal, { editingId: null, photo: null, open: true });
  form.value = emptyForm();
  photoFile.value = null;
  photoPreview.value = null;
}

function openEdit(row) {
  Object.assign(modal, { editingId: row.id, photo: row.photo, open: true });
  form.value = {
    email: row.email,
    first_name: row.first_name,
    last_name: row.last_name,
    gender: row.gender,
    phone: row.phone || '',
    is_active: Boolean(row.is_active),
  };
  photoFile.value = null;
  photoPreview.value = null;
}

function onPhotoSelected(uploadFile) {
  const file = uploadFile.raw;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.error('Please choose a JPEG, PNG or WEBP image');
  if (file.size > MAX_PHOTO) return toast.error('Photo must be 2 MB or smaller');
  photoFile.value = file;
  photoPreview.value = URL.createObjectURL(file);
  return undefined;
}

async function save() {
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;
  modal.saving = true;
  try {
    let teacher;
    let temporaryPassword = null;
    if (modal.editingId) {
      teacher = await teacherService.update(modal.editingId, form.value);
    } else {
      const { is_active: _ignored, ...payload } = form.value;
      ({ teacher, temporaryPassword } = await teacherService.create(payload, createKey));
    }
    if (photoFile.value) {
      try {
        await teacherService.uploadPhoto(teacher.id, photoFile.value);
      } catch (e) {
        toast.error(`Teacher saved, but the photo upload failed: ${e.message}`);
      }
    }
    modal.open = false;
    toast.success(modal.editingId ? 'Teacher updated' : 'Teacher created');
    if (temporaryPassword) Object.assign(temp, { open: true, email: teacher.email, password: temporaryPassword });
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
  toast.undoable(`Deleted ${row.first_name} ${row.last_name}`, {
    commit: () => teacherService.remove(row.id),
    restore: load,
    done: load,
  });
}

async function resetPassword(row) {
  const ok = await toast.confirm(`Generate a new temporary password for ${row.email}?`, 'Reset password', 'Reset');
  if (!ok) return;
  try {
    const result = await adminService.resetPassword(row.user_id);
    Object.assign(temp, { open: true, email: result.email, password: result.temporaryPassword });
  } catch (e) {
    toast.error(e);
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Teachers</h1>
        <p>{{ total }} teacher{{ total === 1 ? '' : 's' }}</p>
      </div>
      <el-button type="primary" :icon="'Plus'" @click="openCreate">Add teacher</el-button>
    </div>

    <div class="panel">
      <div class="toolbar">
        <el-input v-model="search" placeholder="Search name, email or phone" clearable :prefix-icon="'Search'" @input="onSearch" />
      </div>

      <BaseTable v-model:page="page" v-model:page-size="pageSize" :data="items" :loading="loading" :total="total" @change="load">
        <el-table-column label="Teacher" min-width="200">
          <template #default="{ row }">
            <div class="name-cell">
              <UserAvatar :photo="row.photo" :name="`${row.first_name} ${row.last_name}`" />
              <div>{{ row.first_name }} {{ row.last_name }}<small>{{ row.phone || 'No phone' }}</small></div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="email" label="Email" min-width="200" show-overflow-tooltip />
        <el-table-column label="Classes taught" width="130" align="center">
          <template #default="{ row }">
            <el-tag :type="row.assignment_count ? 'primary' : 'info'" size="small">{{ row.assignment_count }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Last login" width="170">
          <template #default="{ row }">{{ row.last_login_at ? formatDateTime(row.last_login_at) : 'Never' }}</template>
        </el-table-column>
        <el-table-column label="Status" width="100">
          <template #default="{ row }">
            <el-tag :type="row.is_active ? 'success' : 'info'" size="small">{{ row.is_active ? 'Active' : 'Disabled' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Actions" width="140" fixed="right" align="right">
          <template #default="{ row }">
            <el-tooltip content="Edit"><el-button :icon="'Edit'" circle size="small" @click="openEdit(row)" /></el-tooltip>
            <el-tooltip content="Reset password"><el-button :icon="'Key'" circle size="small" @click="resetPassword(row)" /></el-tooltip>
            <el-tooltip content="Delete"><el-button :icon="'Delete'" circle size="small" type="danger" plain @click="remove(row)" /></el-tooltip>
          </template>
        </el-table-column>
      </BaseTable>
    </div>

    <BaseModal v-model="modal.open" :title="modal.editingId ? 'Edit teacher' : 'Add teacher'" :loading="modal.saving" @submit="save">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <div class="photo-row">
          <img v-if="photoPreview" :src="photoPreview" class="preview" alt="New photo preview" />
          <UserAvatar v-else :photo="modal.photo" :name="`${form.first_name} ${form.last_name}`" :size="64" />
          <el-upload :auto-upload="false" :show-file-list="false" accept="image/jpeg,image/png,image/webp" :on-change="onPhotoSelected">
            <el-button :icon="'Upload'">{{ photoPreview || modal.photo ? 'Change photo' : 'Upload photo' }}</el-button>
          </el-upload>
        </div>
        <el-row :gutter="16">
          <el-col :xs="24" :sm="12"><el-form-item label="First name" prop="first_name"><el-input v-model="form.first_name" /></el-form-item></el-col>
          <el-col :xs="24" :sm="12"><el-form-item label="Last name" prop="last_name"><el-input v-model="form.last_name" /></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="Email (login)" prop="email"><el-input v-model="form.email" type="email" /></el-form-item></el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item label="Gender">
              <el-select v-model="form.gender" placeholder="Select" clearable style="width: 100%">
                <el-option label="Male" value="male" /><el-option label="Female" value="female" /><el-option label="Other" value="other" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12"><el-form-item label="Phone"><el-input v-model="form.phone" /></el-form-item></el-col>
          <el-col v-if="modal.editingId" :span="24">
            <el-form-item label="Account">
              <el-switch v-model="form.is_active" active-text="Active (can log in)" inactive-text="Disabled" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-alert v-if="!modal.editingId" type="info" :closable="false" show-icon title="A temporary password will be generated and shown once after saving." />
      </el-form>
    </BaseModal>

    <TempPasswordDialog v-model="temp.open" :email="temp.email" :password="temp.password" />
  </div>
</template>

<style scoped>
.photo-row {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
}

.preview {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
}
</style>
