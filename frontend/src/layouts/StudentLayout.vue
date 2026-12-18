<script setup>
import { computed } from 'vue';
import AppShell from '@/components/layout/AppShell.vue';
import { useChatStore } from '@/stores/chat';

const chat = useChatStore();

const menu = computed(() => [
  { section: 'Overview', path: '/student/dashboard', label: 'Dashboard', icon: 'Odometer' },
  { section: 'Overview', path: '/student/scan', label: 'Scan QR', icon: 'Iphone' },
  { section: 'Overview', path: '/student/profile', label: 'My profile', icon: 'User' },
  { section: 'Learning', path: '/student/grades', label: 'My grades', icon: 'Medal' },
  { section: 'Learning', path: '/student/attendance', label: 'My attendance', icon: 'Calendar' },
  { section: 'Learning', path: '/student/subjects', label: 'My subjects', icon: 'Reading' },
  { section: 'Communication', path: '/student/messages', label: 'Messages', icon: 'ChatDotRound', badge: chat.unreadTotal },
  { section: 'Communication', path: '/student/leave', label: 'Permission', icon: 'Tickets' },
]);
</script>

<template>
  <AppShell :menu="menu" />
</template>
