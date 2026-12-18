<script setup>
import { useToast } from '@/composables/useToast';

/** Shows a newly generated temporary password once, with a copy button. */
const props = defineProps({
  modelValue: { type: Boolean, required: true },
  email: { type: String, default: '' },
  password: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);
const toast = useToast();

async function copy() {
  try {
    await navigator.clipboard.writeText(`Email: ${props.email}\nTemporary password: ${props.password}`);
    toast.success('Copied to clipboard');
  } catch {
    toast.error('Could not copy. Please select and copy it manually.');
  }
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    title="Temporary password"
    width="440px"
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <el-alert type="warning" :closable="false" show-icon>
      This password is shown only once. Give it to the user — they must change it when they first log in.
    </el-alert>
    <dl class="creds">
      <dt>Email</dt>
      <dd>{{ email }}</dd>
      <dt>Temporary password</dt>
      <dd><code>{{ password }}</code></dd>
    </dl>
    <template #footer>
      <el-button :icon="'CopyDocument'" @click="copy">Copy</el-button>
      <el-button type="primary" @click="emit('update:modelValue', false)">Done</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.creds {
  margin: 16px 0 0;
}

.creds dt {
  font-size: 12px;
  color: var(--app-muted);
  margin-top: 10px;
}

.creds dd {
  margin: 2px 0 0;
  font-size: 15px;
  word-break: break-all;
}

.creds code {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 1px;
  background: var(--app-bg);
  padding: 4px 8px;
  border-radius: 6px;
}
</style>
