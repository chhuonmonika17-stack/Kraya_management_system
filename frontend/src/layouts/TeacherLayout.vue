<script setup>
import { computed } from 'vue';
import AppShell from '@/components/layout/AppShell.vue';
import { useChatStore } from '@/stores/chat';

const chat = useChatStore();

const menu = computed(() => [
  { section: 'Overview', path: '/teacher/dashboard', label: 'Dashboard', icon: 'Odometer' },
  { section: 'Overview', path: '/teacher/reports', label: 'Reports', icon: 'DataAnalysis' },
  { section: 'Teaching', path: '/teacher/classes', label: 'My classes', icon: 'School' },
  { section: 'Teaching', path: '/teacher/attendance', label: 'Attendance', icon: 'Calendar' },
  { section: 'Teaching', path: '/teacher/grades', label: 'Grades', icon: 'EditPen' },
  { section: 'Communication', path: '/teacher/messages', label: 'Messages', icon: 'ChatDotRound', badge: chat.unreadTotal },
  { section: 'Communication', path: '/teacher/announcements', label: 'Announcements', icon: 'Bell' },
  { section: 'Communication', path: '/teacher/leave', label: 'Leave & permission', icon: 'Tickets' },
]);
</script>

<template>
  <AppShell :menu="menu" />
</template>
