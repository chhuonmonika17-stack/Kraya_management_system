<script setup>
import { computed } from 'vue';
import { Doughnut, Line, Bar } from 'vue-chartjs';
import { COLORS, useChartTheme, verticalGradient } from './setup';
import { formatDate } from '@/utils/formatDate';

/**
 * type="trend"     line chart of attendance rate per day ({ labels: dates, datasets })
 * type="breakdown" doughnut of Present / Late / Absent
 * type="byClass"   bar chart of attendance rate per class
 */
const props = defineProps({
  data: { type: Object, required: true },
  type: { type: String, default: 'trend' },
});

const theme = useChartTheme();
const isEmpty = computed(() => !props.data?.labels?.length || props.data.datasets?.[0]?.data.every((v) => !v));
const total = computed(() => (props.data.datasets?.[0]?.data || []).reduce((a, b) => a + Number(b || 0), 0));

const chartData = computed(() => {
  const ds = props.data.datasets[0];
  if (props.type === 'breakdown') {
    return {
      labels: props.data.labels,
      datasets: [
        {
          ...ds,
          backgroundColor: [COLORS.present, COLORS.late, COLORS.absent],
          borderColor: theme.value.isDark ? '#111727' : '#ffffff',
          borderWidth: 4,
          hoverOffset: 6,
          borderRadius: 6,
        },
      ],
    };
  }
  if (props.type === 'byClass') {
    return {
      labels: props.data.labels,
      datasets: [{ ...ds, backgroundColor: verticalGradient('#10b981', 0.95, 0.55), borderRadius: 10, maxBarThickness: 46 }],
    };
  }
  return {
    labels: props.data.labels.map((d) => formatDate(d).slice(0, 6)),
    datasets: [
      {
        ...ds,
        borderColor: COLORS.primary,
        backgroundColor: verticalGradient('#6366f1', 0.32, 0),
        fill: true,
        tension: 0.4,
        borderWidth: 2.5,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: COLORS.primary,
        pointHoverBorderColor: '#fff',
        pointHoverBorderWidth: 2,
      },
    ],
  };
});

const options = computed(() => {
  const t = theme.value;
  if (props.type === 'breakdown') {
    return {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: { position: 'bottom', labels: { color: t.text, usePointStyle: true, pointStyle: 'circle', padding: 16 } },
        tooltip: t.tooltip,
      },
    };
  }
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: false }, tooltip: { ...t.tooltip, callbacks: { label: (c) => `${c.parsed.y}%` } } },
    scales: {
      x: t.axis({ grid: { display: false }, ticks: { color: t.text, padding: 6 } }),
      y: t.axis({ min: 0, max: 100, ticks: { color: t.text, padding: 8, stepSize: 25, callback: (v) => `${v}%` } }),
    },
  };
});
</script>

<template>
  <div class="chart-box">
    <el-empty v-if="isEmpty" description="No attendance data yet" :image-size="80" />
    <template v-else-if="type === 'breakdown'">
      <Doughnut :data="chartData" :options="options" />
      <div class="center">
        <strong>{{ total }}</strong>
        <span>records</span>
      </div>
    </template>
    <Bar v-else-if="type === 'byClass'" :data="chartData" :options="options" />
    <Line v-else :data="chartData" :options="options" />
  </div>
</template>

<style scoped>
.center {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(50% - 30px);
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
}

.center strong {
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 800;
  color: var(--app-text);
}

.center span {
  font-size: 12px;
  color: var(--app-muted);
}
</style>
