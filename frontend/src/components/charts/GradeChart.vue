<script setup>
import { computed } from 'vue';
import { Bar } from 'vue-chartjs';
import { COLORS, useChartTheme } from './setup';

/** Bar chart of average scores (0-100). data = { labels, datasets: [{ label, data }] } */
const props = defineProps({
  data: { type: Object, required: true },
  horizontal: { type: Boolean, default: false },
});

const theme = useChartTheme();
const isEmpty = computed(() => !props.data?.labels?.length);

// Colour each bar by performance: ≥75 indigo, ≥50 amber, below rose.
const colorFor = (v) => (v >= 75 ? COLORS.good : v >= 50 ? COLORS.ok : COLORS.bad);

const chartData = computed(() => ({
  labels: props.data.labels,
  datasets: props.data.datasets.map((ds) => ({
    ...ds,
    backgroundColor: ds.data.map((v) => `${colorFor(v)}d9`),
    hoverBackgroundColor: ds.data.map((v) => colorFor(v)),
    borderRadius: 10,
    borderSkipped: false,
    maxBarThickness: props.horizontal ? 22 : 42,
  })),
}));

const options = computed(() => {
  const t = theme.value;
  const valueAxis = t.axis({ min: 0, max: 100, ticks: { color: t.text, padding: 8, stepSize: 25 } });
  const categoryAxis = t.axis({ grid: { display: false }, ticks: { color: t.text, padding: 6 } });
  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: props.horizontal ? 'y' : 'x',
    plugins: {
      legend: { display: false },
      tooltip: { ...t.tooltip, callbacks: { label: (c) => `Average ${props.horizontal ? c.parsed.x : c.parsed.y}` } },
    },
    scales: props.horizontal ? { x: valueAxis, y: categoryAxis } : { x: categoryAxis, y: valueAxis },
  };
});
</script>

<template>
  <div class="chart-box">
    <el-empty v-if="isEmpty" description="No grades yet" :image-size="80" />
    <Bar v-else :data="chartData" :options="options" />
  </div>
</template>
