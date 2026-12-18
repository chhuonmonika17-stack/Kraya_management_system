<script setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import BaseTable from '@/components/common/BaseTable.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import UserAvatar from '@/components/common/UserAvatar.vue';
import TempPasswordDialog from '@/components/common/TempPasswordDialog.vue';
import studentService from '@/services/student.service';
import classService from '@/services/class.service';
import adminService from '@/services/admin.service';
import { usePagination } from '@/composables/usePagination';
import { useToast } from '@/composables/useToast';
import { newKey } from '@/utils/idempotency';
import { formatDate } from '@/utils/formatDate';

const toast = useToast();
const classes = ref([]);
const route = useRoute();
const filters = reactive({ search: String(route.query.search || ''), class_id: null });
// The command menu opens /admin/students?search=STU-0001
watch(
  () => route.query.search,
  (search) => {
    if (search === undefined) return;
    filters.search = String(search);
    reset();
  },
);

const { items, total, page, pageSize, loading, load, reset } = usePagination((params) =>
  studentService.list({ ...params, search: filters.search || undefined, class_id: filters.class_id || undefined }),
);

let searchTimer;
function onSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(reset, 300);
}

// ---------- add / edit ----------
const MAX_PHOTO = 2 * 1024 * 1024;
const emptyForm = () => ({
  email: '',
  first_name: '',
  last_name: '',
  gender: null,
  date_of_birth: null,
  phone: '',
  address: '',
  class_id: null,
  is_active: true,
});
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

function resetPhoto() {
  photoFile.value = null;
  photoPreview.value = null;
}

let createKey = null; // one key per "Add" form, so a double submit creates one record

function openCreate() {
  createKey = newKey();
  modal.editingId = null;
  modal.photo = null;
  form.value = emptyForm();
  resetPhoto();
  modal.open = true;
}

function openEdit(row) {
  modal.editingId = row.id;
  modal.photo = row.photo;
  form.value = {
    email: row.email,
    first_name: row.first_name,
    last_name: row.last_name,
    gender: row.gender,
    date_of_birth: row.date_of_birth,
    phone: row.phone || '',
    address: row.address || '',
    class_id: row.class_id,
    is_active: Boolean(row.is_active),
  };
  resetPhoto();
  modal.open = true;
}

function onPhotoSelected(uploadFile) {
  const file = uploadFile.raw;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    toast.error('Please choose a JPEG, PNG or WEBP image');
    return;
  }
  if (file.size > MAX_PHOTO) {
    toast.error('Photo must be 2 MB or smaller');
    return;
  }
  photoFile.value = file;
  photoPreview.value = URL.createObjectURL(file);
}

async function save() {
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  modal.saving = true;
  try {
    let student;
    let temporaryPassword = null;
    if (modal.editingId) {
      student = await studentService.update(modal.editingId, form.value);
    } else {
      const { is_active: _ignored, ...payload } = form.value;
      ({ student, temporaryPassword } = await studentService.create(payload, createKey));
    }

    if (photoFile.value) {
      try {
        await studentService.uploadPhoto(student.id, photoFile.value);
      } catch (e) {
        toast.error(`Student saved, but the photo upload failed: ${e.message}`);
      }
    }

    modal.open = false;
    toast.success(modal.editingId ? 'Student updated' : `Student ${student.student_code} created`);
    if (temporaryPassword) Object.assign(temp, { open: true, email: student.email, password: temporaryPassword });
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
    commit: () => studentService.remove(row.id),
    restore: load,
    done: load,
  });
}

async function resetPassword(row) {
  const ok = await toast.confirm(
    `Generate a new temporary password for ${row.email}? Their current password will stop working.`,
    'Reset password',
    'Reset',
  );
  if (!ok) return;
  try {
    const result = await adminService.resetPassword(row.user_id);
    Object.assign(temp, { open: true, email: result.email, password: result.temporaryPassword });
  } catch (e) {
    toast.error(e);
  }
}

onMounted(async () => {
  load();
  classes.value = await classService.all().catch(() => []);
});
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Students</h1>
        <p>{{ total }} student{{ total === 1 ? '' : 's' }} enrolled</p>
      </div>
      <el-button type="primary" :icon="'Plus'" @click="openCreate">Add student</el-button>
    </div>

    <div class="panel">
      <div class="toolbar">
        <el-input v-model="filters.search" placeholder="Search name, code or email" clearable :prefix-icon="'Search'" @input="onSearch" />
        <el-select v-model="filters.class_id" placeholder="All classes" clearable @change="reset">
          <el-option v-for="c in classes" :key="c.id" :label="`${c.name} (${c.academic_year})`" :value="c.id" />
        </el-select>
      </div>

      <BaseTable v-model:page="page" v-model:page-size="pageSize" :data="items" :loading="loading" :total="total" @change="load">
        <el-table-column label="Student" min-width="220">
          <template #default="{ row }">
            <div class="name-cell">
              <UserAvatar :photo="row.photo" :name="`${row.first_name} ${row.last_name}`" />
              <div>
                {{ row.first_name }} {{ row.last_name }}
                <small>{{ row.student_code }}</small>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="email" label="Email" min-width="200" show-overflow-tooltip />
        <el-table-column label="Class" min-width="130">
          <template #default="{ row }">
            <span v-if="row.class_name">{{ row.class_name }}</span>
            <el-tag v-else type="info" size="small">Unassigned</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Gender" width="90">
          <template #default="{ row }"><span class="cap">{{ row.gender || '–' }}</span></template>
        </el-table-column>
        <el-table-column label="Date of birth" width="130">
          <template #default="{ row }">{{ formatDate(row.date_of_birth) }}</template>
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

    <BaseModal v-model="modal.open" :title="modal.editingId ? 'Edit student' : 'Add student'" :loading="modal.saving" width="640px" @submit="save">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <div class="photo-row">
          <img v-if="photoPreview" :src="photoPreview" class="preview" alt="New photo preview" />
          <UserAvatar v-else :photo="modal.photo" :name="`${form.first_name} ${form.last_name}`" :size="64" />
          <el-upload :auto-upload="false" :show-file-list="false" accept="image/jpeg,image/png,image/webp" :on-change="onPhotoSelected">
            <el-button :icon="'Upload'">{{ photoPreview || modal.photo ? 'Change photo' : 'Upload photo' }}</el-button>
          </el-upload>
          <span class="muted hint">JPEG, PNG or WEBP, max 2 MB</span>
        </div>

        <el-row :gutter="16">
          <el-col :xs="24" :sm="12"><el-form-item label="First name" prop="first_name"><el-input v-model="form.first_name" /></el-form-item></el-col>
          <el-col :xs="24" :sm="12"><el-form-item label="Last name" prop="last_name"><el-input v-model="form.last_name" /></el-form-item></el-col>
          <el-col :xs="24" :sm="12"><el-form-item label="Email (login)" prop="email"><el-input v-model="form.email" type="email" /></el-form-item></el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item label="Class">
              <el-select v-model="form.class_id" placeholder="Select class" clearable style="width: 100%">
                <el-option v-for="c in classes" :key="c.id" :label="`${c.name} (${c.academic_year})`" :value="c.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item label="Gender">
              <el-select v-model="form.gender" placeholder="Select" clearable style="width: 100%">
                <el-option label="Male" value="male" /><el-option label="Female" value="female" /><el-option label="Other" value="other" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item label="Date of birth">
              <el-date-picker v-model="form.date_of_birth" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12"><el-form-item label="Phone"><el-input v-model="form.phone" /></el-form-item></el-col>
          <el-col :xs="24" :sm="12"><el-form-item label="Address"><el-input v-model="form.address" /></el-form-item></el-col>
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
.cap {
  text-transform: capitalize;
}

.photo-row {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.preview {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
}

.hint {
  font-size: 12px;
}
</style>
