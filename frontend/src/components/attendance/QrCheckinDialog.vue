<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import QRCode from 'qrcode';
import UserAvatar from '@/components/common/UserAvatar.vue';
import attendanceService from '@/services/attendance.service';
import { on, off } from '@/services/socket';
import { useToast } from '@/composables/useToast';
import { useIsMobile } from '@/composables/useBreakpoint';
import { formatTime } from '@/utils/formatDate';

/**
 * Teacher QR check-in. Shows a QR code whose code rotates every 30 s; students scan it
 * (phone camera or the in-app scanner) and are marked present/late automatically.
 * Emits `scanned` whenever new check-ins arrive so the attendance list can update live.
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  classId: { type: Number, default: null },
  className: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue', 'scanned']);

const toast = useToast();
const isMobile = useIsMobile();

const minutes = ref(10);
const lateAfter = ref(0); // 0 = never late
const session = ref(null);
const qrImage = ref('');
const starting = ref(false);
const ending = ref(false);
const big = ref(false);
const secondsLeft = ref(0);

let pollTimer = null;
let tickTimer = null;
let lastCode = '';
let lastScanCount = 0;

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
});

const scanUrl = computed(() =>
  session.value?.code ? `${window.location.origin}/student/scan?s=${session.value.id}&c=${session.value.code}` : '',
);
const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
const progress = computed(() =>
  session.value?.total_students ? Math.round((session.value.scanned.length / session.value.total_students) * 100) : 0,
);
const countdown = computed(() => {
  const s = Math.max(0, secondsLeft.value);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
});

async function render() {
  if (!scanUrl.value || session.value.code === lastCode) return;
  lastCode = session.value.code;
  qrImage.value = await QRCode.toDataURL(scanUrl.value, { width: 520, margin: 1, errorCorrectionLevel: 'M' });
}

function apply(data) {
  session.value = data;
  secondsLeft.value = data.seconds_left;
  if (data.scanned.length !== lastScanCount) {
    lastScanCount = data.scanned.length;
    emit('scanned');
  }
  if (!data.active) stopTimers();
  render();
}

async function refresh() {
  if (!session.value) return;
  try {
    apply(await attendanceService.qrGet(session.value.id));
  } catch (e) {
    toast.error(e);
    stopTimers();
  }
}

function onScanEvent(payload) {
  if (payload?.session_id === session.value?.id) refresh();
}

function startTimers() {
  stopTimers();
  // Poll for the rotating code (and as a fallback if the socket drops); scans also arrive live via socket.
  pollTimer = setInterval(refresh, 5000);
  tickTimer = setInterval(() => {
    secondsLeft.value -= 1;
    if (secondsLeft.value <= 0) refresh();
  }, 1000);
  on('attendance:scan', onScanEvent);
}

function stopTimers() {
  clearInterval(pollTimer);
  clearInterval(tickTimer);
  pollTimer = null;
  tickTimer = null;
  off('attendance:scan', onScanEvent);
}

async function start() {
  starting.value = true;
  try {
    lastCode = '';
    lastScanCount = 0;
    apply(await attendanceService.qrOpen(props.classId, minutes.value, lateAfter.value || null));
    startTimers();
  } catch (e) {
    toast.error(e);
  } finally {
    starting.value = false;
  }
}

async function end() {
  if (!session.value?.active) return;
  ending.value = true;
  try {
    apply(await attendanceService.qrClose(session.value.id));
  } catch (e) {
    toast.error(e);
  } finally {
    ending.value = false;
  }
}

/** Closing the window ends the check-in — the QR is only valid while the teacher shows it. */
async function onClosed() {
  if (session.value?.active) await end();
  stopTimers();
  emit('scanned');
  session.value = null;
  qrImage.value = '';
  big.value = false;
}

watch(visible, (v) => {
  if (!v) return;
  session.value = null;
  qrImage.value = '';
});

onBeforeUnmount(() => {
  if (session.value?.active) attendanceService.qrClose(session.value.id).catch(() => {});
  stopTimers();
});
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="`QR check-in · ${className}`"
    :width="session ? '880px' : '460px'"
    :fullscreen="big || (isMobile && Boolean(session))"
    :close-on-click-modal="!session?.active"
    class="qr-dialog"
    append-to-body
    @closed="onClosed"
  >
    <!-- step 1: settings -->
    <div v-if="!session" class="setup">
      <p class="muted lead">
        Students scan the code with their phone and are marked automatically. The code changes every
        30 seconds, so a photo sent to a friend stops working quickly.
      </p>
      <el-form label-position="top">
        <el-form-item label="Keep check-in open for">
          <el-select v-model="minutes">
            <el-option v-for="m in [5, 10, 15, 20, 30]" :key="m" :label="`${m} minutes`" :value="m" />
          </el-select>
        </el-form-item>
        <el-form-item label="Mark as late after">
          <el-select v-model="lateAfter">
            <el-option label="Never — everyone who scans is present" :value="0" />
            <el-option v-for="m in [5, 10, 15]" :key="m" :label="`${m} minutes`" :value="m" />
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="Students who already have a mark today are not changed. You can still edit anyone afterwards."
      />
    </div>

    <!-- step 2: live -->
    <div v-else class="live" :class="{ big }">
      <div class="qr-side">
        <div class="qr-frame" :class="{ ended: !session.active }">
          <img v-if="qrImage && session.active" :src="qrImage" alt="Attendance QR code" />
          <div v-else class="ended-box">
            <el-icon :size="46"><CircleCheck /></el-icon>
            <strong>Check-in closed</strong>
          </div>
        </div>
        <div v-if="session.active" class="timer">
          <span class="pulse" /> Open · closes in <strong>{{ countdown }}</strong>
        </div>
        <p v-if="session.active && isLocalhost" class="hint">
          Phones can’t open <code>localhost</code>. Open this site on your computer’s network address
          (e.g. <code>http://192.168.x.x:5173</code>) so the code works on students’ phones.
        </p>
      </div>

      <div class="list-side">
        <div class="count">
          <div>
            <span class="num">{{ session.scanned.length }}</span>
            <span class="muted"> / {{ session.total_students }} checked in</span>
          </div>
          <el-tag v-if="session.late_after_minutes" type="warning" size="small">Late after {{ session.late_after_minutes }} min</el-tag>
        </div>
        <el-progress :percentage="progress" :stroke-width="10" :show-text="false" />

        <div class="scans">
          <el-empty v-if="!session.scanned.length" description="Waiting for students to scan…" :image-size="70" />
          <TransitionGroup name="scan">
            <div v-for="s in session.scanned" :key="s.student_id" class="scan-row">
              <UserAvatar :photo="s.photo" :name="`${s.first_name} ${s.last_name}`" :size="32" />
              <div class="grow">
                <strong>{{ s.first_name }} {{ s.last_name }}</strong>
                <small class="muted">{{ s.student_code }} · {{ formatTime(s.scanned_at) }}</small>
              </div>
              <el-tag :type="s.status === 'late' ? 'warning' : 'success'" size="small" class="cap">{{ s.status }}</el-tag>
            </div>
          </TransitionGroup>
        </div>
      </div>
    </div>

    <template #footer>
      <template v-if="!session">
        <el-button @click="visible = false">Cancel</el-button>
        <el-button type="primary" :icon="'Iphone'" :loading="starting" @click="start">Show QR code</el-button>
      </template>
      <template v-else>
        <el-button v-if="!isMobile" :icon="big ? 'Close' : 'FullScreen'" @click="big = !big">
          {{ big ? 'Exit full screen' : 'Full screen' }}
        </el-button>
        <el-button v-if="session.active" type="danger" plain :loading="ending" @click="end">End check-in</el-button>
        <el-button v-else type="primary" :loading="starting" @click="start">Start again</el-button>
        <el-button type="primary" @click="visible = false">Done</el-button>
      </template>
    </template>
  </el-dialog>
</template>

<style scoped>
.lead {
  margin: 0 0 16px;
  line-height: 1.55;
}

.setup :deep(.el-select) {
  width: 100%;
}

.live {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}

.qr-side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.qr-frame {
  width: 100%;
  max-width: 400px;
  aspect-ratio: 1;
  padding: 14px;
  border-radius: 22px;
  background: #fff;
  border: 1px solid var(--app-border);
  box-shadow: var(--app-shadow-lg);
  display: grid;
  place-items: center;
}

.live.big .qr-frame {
  max-width: min(72vh, 640px);
}

.qr-frame img {
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
}

.ended-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: var(--app-success);
}

.ended-box strong {
  color: #0f172a;
}

.timer {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--app-text-2);
  font-size: 14px;
}

.timer strong {
  font-variant-numeric: tabular-nums;
}

.pulse {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--app-success);
  box-shadow: 0 0 0 0 color-mix(in srgb, var(--app-success) 60%, transparent);
  animation: pulse 1.6s infinite;
}

@keyframes pulse {
  to {
    box-shadow: 0 0 0 10px transparent;
  }
}

.hint {
  margin: 0;
  max-width: 400px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--app-warning);
  text-align: center;
}

.count {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.num {
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 800;
}

.scans {
  margin-top: 14px;
  max-height: 380px;
  overflow-y: auto;
}

.live.big .scans {
  max-height: calc(100vh - 260px);
}

.scan-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--app-border);
}

.grow {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.grow small {
  font-size: 12px;
}

.cap {
  text-transform: capitalize;
}

.scan-enter-active {
  transition: all 0.35s ease;
}

.scan-enter-from {
  opacity: 0;
  transform: translateY(-8px);
  background: var(--app-primary-soft);
}

@media (max-width: 760px) {
  .live {
    grid-template-columns: 1fr;
    gap: 18px;
  }

  .scans {
    max-height: none;
  }
}
</style>
