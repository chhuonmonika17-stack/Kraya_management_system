import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { computed } from 'vue';
import { useTheme } from '@/composables/useTheme';

Chart.register(ArcElement, BarElement, CategoryScale, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip);
Chart.defaults.font.family = "'Inter Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
Chart.defaults.font.size = 12;

export const COLORS = {
  primary: '#6366f1',
  violet: '#8b5cf6',
  present: '#10b981',
  late: '#f59e0b',
  absent: '#f43f5e',
  good: '#6366f1',
  ok: '#f59e0b',
  bad: '#f43f5e',
};

/** Shared, theme-aware chart options (re-computed when dark mode is toggled). */
export function useChartTheme() {
  const { isDark } = useTheme();
  return computed(() => {
    const text = isDark.value ? '#8b95ad' : '#64748b';
    const grid = isDark.value ? 'rgba(148, 163, 184, 0.10)' : 'rgba(15, 23, 42, 0.06)';
    return {
      isDark: isDark.value,
      text,
      grid,
      tooltip: {
        backgroundColor: isDark.value ? '#1d263e' : '#0f172a',
        titleColor: '#fff',
        bodyColor: '#e2e8f0',
        padding: 10,
        cornerRadius: 10,
        displayColors: false,
      },
      axis: (extra = {}) => ({
        grid: { color: grid, drawTicks: false },
        border: { display: false },
        ticks: { color: text, padding: 8 },
        ...extra,
      }),
    };
  });
}

/** Vertical gradient for area/bar fills (scriptable Chart.js colour). */
export function verticalGradient(color, from = 0.35, to = 0.02) {
  return (context) => {
    const { chart } = context;
    const { ctx, chartArea } = chart;
    if (!chartArea) return color;
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    const hex = (alpha) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
    gradient.addColorStop(0, hex(from));
    gradient.addColorStop(1, hex(to));
    return gradient;
  };
}
