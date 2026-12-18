<script setup>
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useToast } from '@/composables/useToast';

const auth = useAuthStore();
const router = useRouter();
const toast = useToast();

const forced = computed(() => auth.mustChangePassword);
const formRef = ref();
const loading = ref(false);
const error = ref('');
const form = reactive({ currentPassword: '', newPassword: '', confirm: '' });

const rules = {
  currentPassword: [{ required: true, message: 'Enter your current password', trigger: 'blur' }],
  newPassword: [
    { required: true, message: 'Enter a new password', trigger: 'blur' },
    { min: 8, max: 72, message: 'Use 8 to 72 characters', trigger: 'blur' },
    {
      validator: (rule, value, cb) =>
        /[A-Za-z]/.test(value) && /\d/.test(value) ? cb() : cb(new Error('Use at least one letter and one number')),
      trigger: 'blur',
    },
  ],
  confirm: [
    {
      validator: (rule, value, cb) => (value === form.newPassword ? cb() : cb(new Error('Passwords do not match'))),
      trigger: 'blur',
    },
  ],
};

async function submit() {
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;
  loading.value = true;
  error.value = '';
  try {
    await auth.changePassword(form.currentPassword, form.newPassword);
    toast.success('Password changed');
    router.push(auth.homePath);
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

function logout() {
  auth.logout();
  router.push('/login');
}
</script>

<template>
  <div class="auth-card">
    <div class="auth-logo"><el-icon :size="24"><Lock /></el-icon></div>
    <h2>Change password</h2>
    <p class="lead">
      {{ forced ? 'You are using a temporary password. Please choose a new one to continue.' : 'Choose a strong password you don’t use anywhere else.' }}
    </p>

    <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="alert" />

    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="submit">
      <el-form-item :label="forced ? 'Temporary password' : 'Current password'" prop="currentPassword">
        <el-input v-model="form.currentPassword" type="password" show-password autocomplete="current-password" />
      </el-form-item>
      <el-form-item label="New password" prop="newPassword">
        <el-input v-model="form.newPassword" type="password" show-password autocomplete="new-password" />
      </el-form-item>
      <el-form-item label="Confirm new password" prop="confirm">
        <el-input v-model="form.confirm" type="password" show-password autocomplete="new-password" />
      </el-form-item>
      <el-button type="primary" native-type="submit" :loading="loading" class="submit">Update password</el-button>
    </el-form>

    <div class="footer">
      <el-button v-if="!forced" link @click="router.push(auth.homePath)">← Back to dashboard</el-button>
      <el-button v-else link @click="logout">Log out</el-button>
    </div>
  </div>
</template>

<style scoped>
.footer {
  margin-top: 18px;
  text-align: center;
}
</style>
