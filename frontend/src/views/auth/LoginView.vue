<script setup>
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const formRef = ref();
const form = reactive({ email: '', password: '' });
const loading = ref(false);
const error = ref('');
if (route.query.expired) error.value = 'Your session has expired. Please log in again.';
else if (route.query.offline) error.value = 'Cannot reach the server. Check your connection and reload the page.';

const rules = {
  email: [
    { required: true, message: 'Email is required', trigger: 'blur' },
    { type: 'email', message: 'Enter a valid email', trigger: 'blur' },
  ],
  password: [{ required: true, message: 'Password is required', trigger: 'blur' }],
};

// The demo password is public, so a real website must not offer it: shown during development, or when
// the site is built as a demo with VITE_DEMO_LOGIN=true.
const showDemo = import.meta.env.DEV || import.meta.env.VITE_DEMO_LOGIN === 'true';
const demoPassword = showDemo ? 'Demo@1234' : '';
const demoAccounts = [
  { role: 'Admin', email: 'admin@demo.com', icon: 'Setting', color: '#4f46e5' },
  { role: 'Teacher', email: 'teacher@demo.com', icon: 'Reading', color: '#0d9488' },
  { role: 'Student', email: 'student@demo.com', icon: 'User', color: '#db2777' },
];
const selectedDemo = ref('');

function useDemo(d) {
  selectedDemo.value = d.email;
  form.email = d.email;
  form.password = demoPassword;
  formRef.value?.clearValidate();
}

async function submit() {
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  loading.value = true;
  error.value = '';
  try {
    const user = await auth.login(form.email.trim(), form.password);
    if (user.mustChangePassword) {
      router.push({ name: 'change-password' });
    } else {
      const redirect = route.query.redirect;
      router.push(typeof redirect === 'string' && redirect.startsWith(`/${user.role}`) ? redirect : auth.homePath);
    }
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-card">
    <div class="auth-logo"><el-icon :size="24"><School /></el-icon></div>
    <h2>Welcome back 👋</h2>
    <p class="lead">Sign in to your EduManage account to continue.</p>

    <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="alert" />

    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="submit">
      <el-form-item label="Email" prop="email">
        <el-input v-model="form.email" type="email" autocomplete="username" placeholder="you@school.com" :prefix-icon="'Message'" />
      </el-form-item>
      <el-form-item label="Password" prop="password">
        <el-input
          v-model="form.password"
          type="password"
          show-password
          autocomplete="current-password"
          placeholder="Your password"
          :prefix-icon="'Lock'"
        />
      </el-form-item>
      <el-button type="primary" native-type="submit" :loading="loading" class="submit">Sign in</el-button>
    </el-form>

    <div v-if="showDemo" class="divider"><span>or explore with a demo account</span></div>

    <div v-if="showDemo" class="demo">
      <button
        v-for="d in demoAccounts"
        :key="d.email"
        type="button"
        class="demo-tile"
        :class="{ selected: selectedDemo === d.email }"
        :style="{ '--c': d.color }"
        @click="useDemo(d)"
      >
        <span class="demo-icon"><el-icon :size="18"><component :is="d.icon" /></el-icon></span>
        <strong>{{ d.role }}</strong>
      </button>
    </div>
  </div>
</template>

<style scoped>
.divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 28px 0 16px;
  color: var(--app-muted);
  font-size: 12.5px;
}

.divider::before,
.divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--app-border);
}

.demo {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.demo-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px 8px;
  border-radius: 14px;
  border: 1px solid var(--app-border);
  background: var(--app-surface);
  color: var(--app-text);
  cursor: pointer;
  font: inherit;
  transition: all 0.15s ease;
}

.demo-tile:hover,
.demo-tile.selected {
  border-color: var(--c);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 15%, transparent);
  transform: translateY(-1px);
}

.demo-icon {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  color: var(--c);
  background: color-mix(in srgb, var(--c) 13%, transparent);
}

.demo-tile strong {
  font-size: 13px;
}
</style>
