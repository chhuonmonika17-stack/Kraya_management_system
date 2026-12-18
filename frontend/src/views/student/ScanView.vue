<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import jsQR from 'jsqr';
import attendanceService from '@/services/attendance.service';
import { formatDate } from '@/utils/formatDate';

/**
 * Student QR check-in. Two ways in:
 *  1. Phone camera app opens /student/scan?s=<session>&c=<code> → submitted automatically.
 *  2. The in-app scanner below reads the teacher's QR with the camera.
 * Only the session id and rotating code are sent; the server knows who the student is from the login.
 */
const route = useRoute();
const router = useRouter();

const state = ref('idle'); // idle | scanning | sending | done | error
const result = ref(null);
const errorText = ref('');
const cameraError = ref('');
const video = ref(null);

let stream = null;
let raf = 0;
let lastDecode = 0;
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const detector = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;

const cameraSupported = Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext;

/** Accepts the full check-in URL the teacher's QR contains. */
function parsePayload(text) {
  try {
    const url = new URL(text, window.location.origin);
    const s = Number(url.searchParams.get('s'));
    const c = url.searchParams.get('c');
    if (url.pathname.endsWith('/student/scan') && Number.isInteger(s) && s > 0 && /^[A-Za-z0-9_-]{16}$/.test(c || '')) {
      return { s, c };
    }
  } catch {
    // not a URL
  }
  return null;
}

async function submit({ s, c }) {
  stopCamera();
  state.value = 'sending';
  try {
    result.value = await attendanceService.scan(s, c);
    state.value = 'done';
    if (navigator.vibrate) navigator.vibrate(120);
  } catch (e) {
    errorText.value = e?.message || 'Could not check in. Try again.';
    state.value = 'error';
  }
}

async function startCamera() {
  cameraError.value = '';
  errorText.value = '';
  result.value = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    state.value = 'scanning';
    await nextTick();
    video.value.srcObject = stream;
    await video.value.play();
    raf = requestAnimationFrame(loop);
  } catch (e) {
    state.value = 'idle';
    cameraError.value =
      e?.name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow camera access in your browser settings, or scan with your phone’s camera app.'
        : 'Could not start the camera. Scan the code with your phone’s camera app instead.';
  }
}

async function loop(time) {
  if (state.value !== 'scanning') return;
  raf = requestAnimationFrame(loop);
  const v = video.value;
  if (!v || v.readyState < 2 || time - lastDecode < 250) return;
  lastDecode = time;

  let text = null;
  try {
    if (detector) {
      const codes = await detector.detect(v);
      text = codes[0]?.rawValue || null;
    } else {
      const w = Math.min(v.videoWidth, 640);
      const h = Math.round((v.videoHeight / v.videoWidth) * w);
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(v, 0, 0, w, h);
      text = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data || null;
    }
  } catch {
    return;
  }
  if (!text || state.value !== 'scanning') return;

  const payload = parsePayload(text);
  if (payload) submit(payload);
  else cameraError.value = 'That is not an attendance QR code. Point the camera at your teacher’s screen.';
}

function stopCamera() {
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}

function reset() {
  stopCamera();
  state.value = 'idle';
  result.value = null;
  errorText.value = '';
  cameraError.value = '';
}

onMounted(() => {
  const payload = route.query.s ? parsePayload(window.location.href) : null;
  if (payload) {
    // Remove the code from the address bar so a refresh or shared link doesn't re-use it.
    router.replace({ path: route.path });
    submit(payload);
  }
});

onBeforeUnmount(stopCamera);
</script>

<template>
  <div class="scan-page">
    <div class="page-header">
      <div><h1>Scan attendance QR</h1><p>Point your camera at the QR code on your teacher’s screen</p></div>
    </div>

    <div class="panel card">
      <!-- result -->
      <div v-if="state === 'done'" class="result" :class="result.already ? 'info' : result.status">
        <div class="badge-icon">
          <el-icon :size="44"><component :is="result.already ? 'InfoFilled' : result.status === 'late' ? 'Clock' : 'CircleCheckFilled'" /></el-icon>
        </div>
        <h2 v-if="result.already">Already recorded</h2>
        <h2 v-else-if="result.status === 'late'">Checked in — late</h2>
        <h2 v-else>You’re checked in!</h2>
        <p class="muted">
          {{ result.class_name }} · {{ formatDate(result.date) }}<br />
          Status: <strong class="cap">{{ result.status }}</strong>
        </p>
        <div class="actions">
          <el-button @click="$router.push('/student/attendance')">My attendance</el-button>
          <el-button type="primary" @click="$router.push('/student/dashboard')">Done</el-button>
        </div>
      </div>

      <div v-else-if="state === 'error'" class="result bad">
        <div class="badge-icon"><el-icon :size="44"><CircleCloseFilled /></el-icon></div>
        <h2>Check-in failed</h2>
        <p class="muted">{{ errorText }}</p>
        <div class="actions">
          <el-button type="primary" :icon="'Camera'" @click="cameraSupported ? startCamera() : reset()">Scan again</el-button>
        </div>
      </div>

      <div v-else-if="state === 'sending'" v-loading="true" class="sending">Checking you in…</div>

      <!-- camera -->
      <div v-else-if="state === 'scanning'" class="viewfinder">
        <video ref="video" playsinline muted />
        <div class="frame"><span /><span /><span /><span /></div>
        <div class="laser" />
      </div>

      <!-- idle -->
      <div v-else class="idle">
        <div class="hero-icon"><el-icon :size="40"><Iphone /></el-icon></div>
        <template v-if="cameraSupported">
          <el-button type="primary" size="large" :icon="'Camera'" class="cta" @click="startCamera">Open camera</el-button>
          <p class="muted small">Or use your phone’s normal camera app — scanning the code opens this page and checks you in.</p>
        </template>
        <template v-else>
          <p class="strong">Scan the code with your phone’s camera app.</p>
          <p class="muted small">
            The in-app scanner needs a secure (https) connection. Your phone’s camera app works anyway — it opens a
            link that checks you in.
          </p>
        </template>
      </div>

      <el-alert v-if="cameraError" :title="cameraError" type="warning" show-icon :closable="false" class="cam-alert" />
      <div v-if="state === 'scanning'" class="actions">
        <el-button @click="reset">Cancel</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.card {
  max-width: 520px;
  margin: 0 auto;
}

.idle,
.result {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 18px 6px;
}

.hero-icon,
.badge-icon {
  width: 84px;
  height: 84px;
  border-radius: 26px;
  display: grid;
  place-items: center;
  margin-bottom: 18px;
  color: #fff;
  background: var(--app-gradient);
  box-shadow: 0 16px 30px -14px rgba(79, 70, 229, 0.8);
}

.result.present .badge-icon {
  background: linear-gradient(135deg, #22c55e, #16a34a);
  box-shadow: 0 16px 30px -14px rgba(22, 163, 74, 0.8);
}

.result.late .badge-icon {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  box-shadow: 0 16px 30px -14px rgba(245, 158, 11, 0.8);
}

.result.bad .badge-icon {
  background: linear-gradient(135deg, #f87171, #dc2626);
  box-shadow: 0 16px 30px -14px rgba(220, 38, 38, 0.8);
}

.result h2 {
  margin: 0 0 6px;
  font-size: 22px;
}

.result p {
  margin: 0;
  line-height: 1.6;
}

.cta {
  width: 100%;
  max-width: 280px;
  height: 48px;
}

.small {
  font-size: 13px;
  line-height: 1.5;
  margin: 14px 0 0;
}

.strong {
  font-weight: 650;
  margin: 0;
}

.cap {
  text-transform: capitalize;
}

.actions {
  display: flex;
  gap: 10px;
  justify-content: center;
  margin-top: 20px;
}

.sending {
  height: 220px;
  display: grid;
  place-items: center;
  color: var(--app-muted);
}

.viewfinder {
  position: relative;
  aspect-ratio: 1;
  border-radius: 20px;
  overflow: hidden;
  background: #000;
}

.viewfinder video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.frame {
  position: absolute;
  inset: 16%;
}

.frame span {
  position: absolute;
  width: 34px;
  height: 34px;
  border: 4px solid #fff;
  border-radius: 6px;
}

.frame span:nth-child(1) { top: 0; left: 0; border-right: 0; border-bottom: 0; }
.frame span:nth-child(2) { top: 0; right: 0; border-left: 0; border-bottom: 0; }
.frame span:nth-child(3) { bottom: 0; left: 0; border-right: 0; border-top: 0; }
.frame span:nth-child(4) { bottom: 0; right: 0; border-left: 0; border-top: 0; }

.laser {
  position: absolute;
  left: 18%;
  right: 18%;
  height: 2px;
  background: #a78bfa;
  box-shadow: 0 0 12px 2px #8b5cf6;
  animation: sweep 2s ease-in-out infinite alternate;
}

@keyframes sweep {
  from { top: 18%; }
  to { top: 82%; }
}

.cam-alert {
  margin-top: 16px;
}
</style>
