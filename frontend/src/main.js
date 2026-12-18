import { createApp } from 'vue';
import { createPinia } from 'pinia';
import ElementPlus from 'element-plus';
import 'element-plus/dist/index.css';
import 'element-plus/theme-chalk/dark/css-vars.css';
import * as ElementPlusIcons from '@element-plus/icons-vue';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import App from './App.vue';
import router from './router';
import './composables/useTheme'; // applies light/dark before the first render (no flash)
import './assets/styles/main.css';

const app = createApp(App);

// Register every Element Plus icon so they can be used by name (e.g. <component is="User" />).
Object.entries(ElementPlusIcons).forEach(([name, component]) => app.component(name, component));

app.use(createPinia());
app.use(router);
app.use(ElementPlus);
app.mount('#app');
