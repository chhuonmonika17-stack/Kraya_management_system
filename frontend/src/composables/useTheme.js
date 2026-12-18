import { ref, watch } from 'vue';

const STORAGE_KEY = 'sms_theme';

function initialDark() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return saved === 'dark';
  } catch {
    /* storage blocked */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

// One shared value for the whole app.
const isDark = ref(initialDark());

function apply(dark) {
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

apply(isDark.value);
watch(isDark, (dark) => {
  apply(dark);
  try {
    localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light');
  } catch {
    /* storage blocked */
  }
});

export function useTheme() {
  return {
    isDark,
    toggle: () => {
      isDark.value = !isDark.value;
    },
  };
}
