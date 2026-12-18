<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import Sidebar from './Sidebar.vue';
import Topbar from './Topbar.vue';
import CommandMenu from './CommandMenu.vue';
import { useSwipeToClose } from '@/composables/useSwipeToClose';
import { prefetchWhenIdle } from '@/utils/prefetch';
import { useNotificationStore } from '@/stores/notification';
import { useChatStore } from '@/stores/chat';

const props = defineProps({ menu: { type: Array, required: true } });

const MOBILE_WIDTH = 992;
const isMobile = ref(window.innerWidth < MOBILE_WIDTH);
const collapsed = ref(false);
const drawerOpen = ref(false);
const searchOpen = ref(false);
const swipe = useSwipeToClose(() => {
  drawerOpen.value = false;
});

function onResize() {
  isMobile.value = window.innerWidth < MOBILE_WIDTH;
  if (!isMobile.value) drawerOpen.value = false;
}

function toggleMenu() {
  if (isMobile.value) drawerOpen.value = !drawerOpen.value;
  else collapsed.value = !collapsed.value;
}

const notifications = useNotificationStore();
const chat = useChatStore();

onMounted(() => {
  window.addEventListener('resize', onResize);
  chat.init(); // registers chat listeners on the shared socket
  notifications.start(); // opens the socket
  prefetchWhenIdle(props.menu.map((m) => m.path)); // load the other pages' code in the background
});
onBeforeUnmount(() => window.removeEventListener('resize', onResize));
</script>

<template>
  <div class="shell">
    <Sidebar v-if="!isMobile" :items="menu" :collapsed="collapsed" />

    <el-drawer v-else v-model="drawerOpen" direction="ltr" size="272px" :with-header="false" class="menu-drawer">
      <div class="swipe-area" v-on="swipe">
        <Sidebar :items="menu" @navigate="drawerOpen = false" />
      </div>
    </el-drawer>

    <div class="shell-main">
      <Topbar :collapsed="isMobile ? !drawerOpen : collapsed" @toggle-menu="toggleMenu" @open-search="searchOpen = true" />
      <main class="shell-content">
        <router-view v-slot="{ Component, route }">
          <transition name="page" mode="out-in">
            <component :is="Component" :key="route.path" />
          </transition>
        </router-view>
      </main>
    </div>

    <CommandMenu v-model="searchOpen" :menu="menu" />
  </div>
</template>

<style>
.menu-drawer .el-drawer__body {
  padding: 0;
}

.menu-drawer .swipe-area {
  height: 100%;
  touch-action: pan-y;
}

.menu-drawer .sidebar {
  width: 100%;
  border-right: none;
}
</style>
