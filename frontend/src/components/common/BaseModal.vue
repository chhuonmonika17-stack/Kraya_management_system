<script setup>
/** el-dialog with Cancel / Save buttons. Emits "submit" when Save is clicked. */
defineProps({
  modelValue: { type: Boolean, required: true },
  title: { type: String, required: true },
  loading: { type: Boolean, default: false },
  width: { type: String, default: '560px' },
  submitText: { type: String, default: 'Save' },
});
const emit = defineEmits(['update:modelValue', 'submit', 'closed']);
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    :width="width"
    :close-on-click-modal="false"
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
    @closed="emit('closed')"
  >
    <slot />
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">Cancel</el-button>
      <el-button type="primary" :loading="loading" @click="emit('submit')">{{ submitText }}</el-button>
    </template>
  </el-dialog>
</template>
