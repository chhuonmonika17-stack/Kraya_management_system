import { createRouter, createWebHistory } from 'vue-router';
import { installGuards } from './guards';

const page = (title, extra = {}) => ({ title, ...extra });

const routes = [
  {
    path: '/',
    redirect: '/login',
    component: () => import('@/layouts/AuthLayout.vue'),
    children: [
      {
        path: 'login',
        name: 'login',
        component: () => import('@/views/auth/LoginView.vue'),
        meta: page('Login', { public: true, guestOnly: true }),
      },
      {
        path: 'change-password',
        name: 'change-password',
        component: () => import('@/views/auth/ChangePasswordView.vue'),
        meta: page('Change password'),
      },
    ],
  },
  {
    path: '/admin',
    component: () => import('@/layouts/AdminLayout.vue'),
    meta: { role: 'admin' },
    redirect: '/admin/dashboard',
    children: [
      { path: 'dashboard', component: () => import('@/views/admin/DashboardView.vue'), meta: page('Dashboard') },
      { path: 'students', component: () => import('@/views/admin/StudentsView.vue'), meta: page('Students') },
      { path: 'teachers', component: () => import('@/views/admin/TeachersView.vue'), meta: page('Teachers') },
      { path: 'classes', component: () => import('@/views/admin/ClassesView.vue'), meta: page('Classes') },
      { path: 'subjects', component: () => import('@/views/admin/SubjectsView.vue'), meta: page('Subjects') },
      {
        path: 'assign-teachers',
        component: () => import('@/views/admin/AssignTeachersView.vue'),
        meta: page('Assign teachers'),
      },
      {
        path: 'announcements',
        component: () => import('@/views/admin/AnnouncementsView.vue'),
        meta: page('Announcements'),
      },
      { path: 'reports', component: () => import('@/views/admin/ReportsView.vue'), meta: page('Reports') },
      { path: 'leave', component: () => import('@/views/admin/LeaveView.vue'), meta: page('Leave requests') },
      { path: 'messages', component: () => import('@/views/MessagesView.vue'), meta: page('Messages') },
    ],
  },
  {
    path: '/teacher',
    component: () => import('@/layouts/TeacherLayout.vue'),
    meta: { role: 'teacher' },
    redirect: '/teacher/dashboard',
    children: [
      { path: 'dashboard', component: () => import('@/views/teacher/DashboardView.vue'), meta: page('Dashboard') },
      { path: 'classes', component: () => import('@/views/teacher/MyClassesView.vue'), meta: page('My classes') },
      { path: 'attendance', component: () => import('@/views/teacher/AttendanceView.vue'), meta: page('Attendance') },
      { path: 'grades', component: () => import('@/views/teacher/GradesView.vue'), meta: page('Grades') },
      { path: 'reports', component: () => import('@/views/teacher/ReportsView.vue'), meta: page('Reports') },
      { path: 'leave', component: () => import('@/views/teacher/LeaveView.vue'), meta: page('Leave & permission') },
      {
        path: 'announcements',
        component: () => import('@/views/teacher/AnnouncementsView.vue'),
        meta: page('Announcements'),
      },
      { path: 'messages', component: () => import('@/views/MessagesView.vue'), meta: page('Messages') },
    ],
  },
  {
    path: '/student',
    component: () => import('@/layouts/StudentLayout.vue'),
    meta: { role: 'student' },
    redirect: '/student/dashboard',
    children: [
      { path: 'dashboard', component: () => import('@/views/student/DashboardView.vue'), meta: page('Dashboard') },
      { path: 'profile', component: () => import('@/views/student/ProfileView.vue'), meta: page('My profile') },
      { path: 'grades', component: () => import('@/views/student/GradesView.vue'), meta: page('My grades') },
      { path: 'attendance', component: () => import('@/views/student/AttendanceView.vue'), meta: page('My attendance') },
      { path: 'subjects', component: () => import('@/views/student/SubjectsView.vue'), meta: page('My subjects') },
      { path: 'scan', component: () => import('@/views/student/ScanView.vue'), meta: page('Scan QR') },
      { path: 'leave', component: () => import('@/views/student/LeaveView.vue'), meta: page('Permission') },
      { path: 'messages', component: () => import('@/views/MessagesView.vue'), meta: page('Messages') },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: page('Page not found', { public: true }),
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

installGuards(router);

export default router;
