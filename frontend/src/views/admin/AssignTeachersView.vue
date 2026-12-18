<script setup>
import { onMounted, reactive, ref } from 'vue';
import BaseModal from '@/components/common/BaseModal.vue';
import classService from '@/services/class.service';
import subjectService from '@/services/subject.service';
import teacherService from '@/services/teacher.service';
import { useToast } from '@/composables/useToast';

const toast = useToast();
const loading = ref(false);
const rows = ref([]);
const classes = ref([]);
const subjects = ref([]);
const teachers = ref([]);
const classFilter = ref(null);

const teacherName = (t) => `${t.first_name} ${t.last_name}`;

async function load() {
  loading.value = true;
  try {
    rows.value = await classService.listAssignments(classFilter.value);
  } catch (e) {
    toast.error(e);
  } finally {
    loading.value = false;
  }
}

async function changeTeacher(row, teacherId) {
  try {
    await classService.setTeacher(row.id, teacherId ?? null);
    toast.success(teacherId ? 'Teacher assigned' : 'Teacher unassigned');
    load();
  } catch (e) {
    toast.error(e);
    load();
  }
}

async function remove(row) {
  rows.value = rows.value.filter((r) => r.id !== row.id);
  toast.undoable(`Removed ${row.subject_name} from ${row.class_name}`, {
    commit: () => classService.removeAssignment(row.id),
    restore: load,
    done: load,
  });
}

// ---------- add ----------
const modal = reactive({ open: false, saving: false });
const form = ref({ class_id: null, subject_id: null, teacher_id: null });
const formRef = ref();
const rules = {
  class_id: [{ required: true, message: 'Choose a class', trigger: 'change' }],
  subject_id: [{ required: true, message: 'Choose a subject', trigger: 'change' }],
};

function openAdd() {
  form.value = { class_id: classFilter.value, subject_id: null, teacher_id: null };
  modal.open = true;
}

async function save() {
  if (!(await formRef.value.validate().catch(() => false))) return;
  modal.saving = true;
  try {
    await classService.assign(form.value);
    toast.success('Saved');
    modal.open = false;
    load();
  } catch (e) {
    toast.error(e);
  } finally {
    modal.saving = false;
  }
}

onMounted(async () => {
  load();
  [classes.value, subjects.value, teachers.value] = await Promise.all([
    classService.all(),
    subjectService.all(),
    teacherService.all(),
  ]).catch((e) => {
    toast.error(e);
    return [[], [], []];
  });
});
</script>

<template>
  <div>
    <div class="page-header">
      <div><h1>Assign teachers</h1><p>Choose which subjects each class takes, and who teaches them</p></div>
      <el-button type="primary" :icon="'Plus'" @click="openAdd">Add subject to class</el-button>
    </div>

    <div class="panel">
      <div class="toolbar">
        <el-select v-model="classFilter" placeholder="All classes" clearable @change="load">
          <el-option v-for="c in classes" :key="c.id" :label="`${c.name} (${c.academic_year})`" :value="c.id" />
        </el-select>
      </div>

      <el-table v-loading="loading" :data="rows" empty-text="No subjects assigned yet">
        <el-table-column label="Class" min-width="150">
          <template #default="{ row }">{{ row.class_name }} <small class="muted">{{ row.academic_year }}</small></template>
        </el-table-column>
        <el-table-column label="Subject" min-width="180">
          <template #default="{ row }"><el-tag effect="plain" size="small">{{ row.subject_code }}</el-tag> {{ row.subject_name }}</template>
        </el-table-column>
        <el-table-column label="Teacher" min-width="220">
          <template #default="{ row }">
            <el-select
              :model-value="row.teacher_id"
              placeholder="Unassigned"
              clearable
              filterable
              size="small"
              style="width: 100%"
              @change="changeTeacher(row, $event)"
            >
              <el-option v-for="t in teachers" :key="t.id" :label="teacherName(t)" :value="t.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column width="70" align="right">
          <template #default="{ row }">
            <el-button :icon="'Delete'" circle size="small" type="danger" plain @click="remove(row)" />
          </template>
        </el-table-column>
      </el-table>
    </div>

    <BaseModal v-model="modal.open" title="Add subject to class" :loading="modal.saving" width="460px" @submit="save">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-form-item label="Class" prop="class_id">
          <el-select v-model="form.class_id" placeholder="Select class" style="width: 100%">
            <el-option v-for="c in classes" :key="c.id" :label="`${c.name} (${c.academic_year})`" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="Subject" prop="subject_id">
          <el-select v-model="form.subject_id" placeholder="Select subject" filterable style="width: 100%">
            <el-option v-for="s in subjects" :key="s.id" :label="`${s.code} – ${s.name}`" :value="s.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="Teacher (optional)">
          <el-select v-model="form.teacher_id" placeholder="Assign later" clearable filterable style="width: 100%">
            <el-option v-for="t in teachers" :key="t.id" :label="teacherName(t)" :value="t.id" />
          </el-select>
        </el-form-item>
      </el-form>
    </BaseModal>
  </div>
</template>
