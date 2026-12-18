<script setup>
import { computed, reactive, ref, watch } from 'vue';
import BaseModal from '@/components/common/BaseModal.vue';
import leaveService, { LEAVE_TYPES } from '@/services/leave.service';
import { useToast } from '@/composables/useToast';
import { newKey } from '@/utils/idempotency';
import { formatDate, todayISO } from '@/utils/formatDate';

/** New leave request. role 'student' asks the class teachers, 'teacher' asks the admin. */
const props = defineProps({
  modelValue: { type: Boolean, required: true },
  role: { type: String, required: true, validator: (v) => ['student', 'teacher'].includes(v) },
});
const emit = defineEmits(['update:modelValue', 'created']);

const toast = useToast();
const formRef = ref();
const saving = ref(false);
let key = newKey(); // same key until it succeeds, so a double click can't send two requests

const empty = () => ({
  type: 'sick',
  start_date: todayISO(),
  end_date: todayISO(),
  reason: '',
  announce: true,
  announce_message: '',
});
const form = reactive(empty());

watch(
  () => props.modelValue,
  (open) => {
    if (open) Object.assign(form, empty());
  },
);

// Same limits as the server: up to 30 days back, 180 days ahead.
const dayOffset = (iso) => Math.round((new Date(`${iso}T00:00`) - new Date(`${todayISO()}T00:00`)) / 86400000);
const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const disabledStart = (d) => {
  const off = dayOffset(toISO(d));
  return off < -30 || off > 180;
};
const disabledEnd = (d) => {
  const iso = toISO(d);
  return iso < form.start_date || dayOffset(iso) > 180;
};
watch(
  () => form.start_date,
  (start) => {
    if (start && (!form.end_date || form.end_date < start)) form.end_date = start;
  },
);

const days = computed(() =>
  form.start_date && form.end_date ? Math.round((new Date(`${form.end_date}T00:00`) - new Date(`${form.start_date}T00:00`)) / 86400000) + 1 : 0,
);
const defaultAnnouncement = computed(() => {
  const range = form.start_date === form.end_date ? formatDate(form.start_date) : `${formatDate(form.start_date)} – ${formatDate(form.end_date)}`;
  return `I can't come to school on ${range}.`;
});

const rules = {
  start_date: [{ required: true, message: 'Choose the first day', trigger: 'change' }],
  end_date: [{ required: true, message: 'Choose the last day', trigger: 'change' }],
  reason: [
    { required: true, message: 'Please explain the reason', trigger: 'blur' },
    { min: 3, message: 'A few more words, please', trigger: 'blur' },
  ],
};

const isTeacher = computed(() => props.role === 'teacher');
const title = computed(() => (isTeacher.value ? 'Request leave' : 'Ask for permission'));
const hint = computed(() =>
  isTeacher.value
    ? 'Your request goes to the administrator.'
    : 'Your request goes to the teachers of your class. You will get a notification when they answer.',
);

async function submit() {
  if (!(await formRef.value.validate().catch(() => false))) return;
  saving.value = true;
  try {
    const { type, start_date, end_date, reason } = form;
    let result;
    if (isTeacher.value) {
      result = await leaveService.teacherCreate(
        { type, start_date, end_date, reason, announce: form.announce, announce_message: form.announce ? form.announce_message.trim() || defaultAnnouncement.value : null },
        key,
      );
    } else {
      result = await leaveService.studentCreate({ type, start_date, end_date, reason }, key);
    }
    key = newKey();
    if (isTeacher.value && result.announced) {
      toast.success(`Request sent to the admin · ${result.announced} student${result.announced === 1 ? '' : 's'} notified`);
    } else {
      toast.success(isTeacher.value ? 'Request sent to the admin' : 'Request sent to your teachers');
    }
    emit('created', result);
    emit('update:modelValue', false);
  } catch (e) {
    toast.error(e);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal
    :model-value="modelValue"
    :title="title"
    :loading="saving"
    width="520px"
    submit-text="Send request"
    @update:model-value="emit('update:modelValue', $event)"
    @submit="submit"
  >
    <p class="hint muted">{{ hint }}</p>
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent>
      <el-form-item label="Reason type">
        <div class="types" role="radiogroup">
          <button
            v-for="t in LEAVE_TYPES"
            :key="t.value"
            type="button"
            role="radio"
            :aria-checked="form.type === t.value"
            class="type"
            :class="{ active: form.type === t.value }"
            @click="form.type = t.value"
          >
            <el-icon :size="18"><component :is="t.icon" /></el-icon>
            <span>{{ t.label }}</span>
          </button>
        </div>
      </el-form-item>

      <div class="dates">
        <el-form-item label="From" prop="start_date">
          <el-date-picker v-model="form.start_date" type="date" value-format="YYYY-MM-DD" format="DD MMM YYYY" :disabled-date="disabledStart" :clearable="false" :editable="false" style="width: 100%" />
        </el-form-item>
        <el-form-item label="To" prop="end_date">
          <el-date-picker v-model="form.end_date" type="date" value-format="YYYY-MM-DD" format="DD MMM YYYY" :disabled-date="disabledEnd" :clearable="false" :editable="false" style="width: 100%" />
        </el-form-item>
      </div>
      <p class="days muted">{{ days }} day{{ days === 1 ? '' : 's' }}</p>

      <el-form-item label="Reason" prop="reason">
        <el-input
          v-model="form.reason"
          type="textarea"
          :rows="3"
          maxlength="1000"
          show-word-limit
          :placeholder="isTeacher ? 'e.g. Doctor appointment in the morning' : 'e.g. I have a fever and the doctor told me to rest'"
        />
      </el-form-item>

      <template v-if="isTeacher">
        <div class="announce">
          <div>
            <strong>Tell my students</strong>
            <p class="muted">Sends an announcement to every class you teach.</p>
          </div>
          <el-switch v-model="form.announce" />
        </div>
        <el-form-item v-if="form.announce" label="Message to students" class="announce-msg">
          <el-input v-model="form.announce_message" type="textarea" :rows="2" maxlength="1000" :placeholder="defaultAnnouncement" />
        </el-form-item>
      </template>
    </el-form>
  </BaseModal>
</template>

<style scoped>
.hint {
  margin: -6px 0 16px;
  font-size: 13.5px;
}

.types {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  width: 100%;
}

.type {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 4px;
  border: 1px solid var(--app-border-strong);
  border-radius: var(--app-radius-sm);
  background: var(--app-surface);
  color: var(--app-text-2);
  font: inherit;
  font-size: 13px;
  font-weight: 550;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s, color 0.15s;
}

.type:hover {
  border-color: var(--app-primary);
}

.type.active {
  border-color: var(--app-primary);
  background: var(--app-primary-soft);
  color: var(--app-primary);
  box-shadow: var(--app-ring);
}

.type:focus-visible {
  outline: 2px solid var(--app-primary);
  outline-offset: 2px;
}

.dates {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.dates .el-form-item {
  margin-bottom: 4px;
}

.days {
  margin: 0 0 14px;
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}

.announce {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--app-radius-sm);
  background: var(--app-surface-2);
  border: 1px solid var(--app-border);
}

.announce p {
  margin: 2px 0 0;
  font-size: 12.5px;
}

.announce-msg {
  margin-top: 12px;
}

@media (max-width: 420px) {
  .dates {
    grid-template-columns: 1fr;
    gap: 0;
  }
}
</style>
