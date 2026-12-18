<script setup>
import { computed } from 'vue';
import AppShell from '@/components/layout/AppShell.vue';
import { useChatStore } from '@/stores/chat';

const chat = useChatStore();

const menu = computed(() => [
  { section: 'Overview', path: '/admin/dashboard', label: 'Dashboard', icon: 'Odometer' },
  { section: 'Overview', path: '/admin/reports', label: 'Reports', icon: 'DataAnalysis' },
  { section: 'People', path: '/admin/students', label: 'Students', icon: 'User' },
  { section: 'People', path: '/admin/teachers', label: 'Teachers', icon: 'Avatar' },
  { section: 'Academics', path: '/admin/classes', label: 'Classes', icon: 'School' },
  { section: 'Academics', path: '/admin/subjects', label: 'Subjects', icon: 'Notebook' },
  { section: 'Academics', path: '/admin/assign-teachers', label: 'Assign teachers', icon: 'Connection' },
  { section: 'Communication', path: '/admin/messages', label: 'Messages', icon: 'ChatDotRound', badge: chat.unreadTotal },
  { section: 'Communication', path: '/admin/announcements', label: 'Announcements', icon: 'Bell' },
  { section: 'Communication', path: '/admin/leave', label: 'Leave requests', icon: 'Tickets' },
]);
</script>

<template>
  <AppShell :menu="menu" />
</template>
