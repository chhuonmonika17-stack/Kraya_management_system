const dateFmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Parses 'YYYY-MM-DD' as a local date (not UTC) and 'YYYY-MM-DD HH:MM:SS' as local time. */
function parse(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(String(value).replace(' ', 'T'));
}

export function formatDate(value) {
  const d = parse(value);
  return d && !Number.isNaN(d.getTime()) ? dateFmt.format(d) : '–';
}

export function formatDateTime(value) {
  const d = parse(value);
  return d && !Number.isNaN(d.getTime()) ? dateTimeFmt.format(d) : '–';
}

export function timeAgo(value) {
  const d = parse(value);
  if (!d) return '';
  const seconds = Math.round((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} d ago`;
  return formatDate(d);
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const shortDateFmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' });

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** 14:05 */
export function formatTime(value) {
  const d = parse(value);
  return d && !Number.isNaN(d.getTime()) ? timeFmt.format(d) : '';
}

/** Chat list: time if today, "Yesterday", otherwise "27 Nov". */
export function formatChatTime(value) {
  const d = parse(value);
  if (!d || Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (sameDay(d, now)) return timeFmt.format(d);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return 'Yesterday';
  return shortDateFmt.format(d);
}

/** Divider label in a chat thread: "Today", "Yesterday" or the full date. */
export function dayLabel(value) {
  const d = parse(value);
  if (!d || Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (sameDay(d, now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return 'Yesterday';
  return formatDate(d);
}

export function dayKey(value) {
  const d = parse(value);
  return d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : '';
}

/** "Good morning" / "Good afternoon" / "Good evening" */
export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** "Saturday, 28 November 2026" */
export function longToday() {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(),
  );
}
