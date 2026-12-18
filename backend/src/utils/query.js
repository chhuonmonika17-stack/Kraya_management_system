// Small helpers shared by list endpoints and reports.

/** Escape % and _ so user search text is matched literally inside LIKE. */
function likeTerm(search) {
  return `%${String(search).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

function paginate({ page = 1, limit = 10 }) {
  return { page, limit, offset: (page - 1) * limit };
}

function pageResult(items, total, { page, limit }) {
  return { items, total, page, limit };
}

/** Local calendar date as YYYY-MM-DD (the server's "today"). */
function todayISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysAgoISO(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return todayISO(date);
}

/** Percentage rounded to 1 decimal, 0 when there is nothing to divide. */
function percent(part, whole) {
  return whole ? Math.round((part / whole) * 1000) / 10 : 0;
}

/** Shape data the way Chart.js expects it. */
function chartData(labels, datasets) {
  return { labels, datasets };
}

module.exports = { likeTerm, paginate, pageResult, todayISO, daysAgoISO, percent, chartData };
