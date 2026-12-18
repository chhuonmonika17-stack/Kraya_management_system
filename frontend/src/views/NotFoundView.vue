<script setup>
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
</script>

<template>
  <div class="not-found">
    <el-result icon="warning" title="404" sub-title="Sorry, this page doesn't exist.">
      <template #extra>
        <el-button type="primary" @click="$router.push(auth.isLoggedIn ? auth.homePath : '/login')">Go home</el-button>
      </template>
    </el-result>
  </div>
</template>

<style scoped>
.not-found {
  min-height: 100vh;
  display: grid;
  place-items: center;
}
</style>
