<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import UserAvatar from '@/components/common/UserAvatar.vue';
import chatService from '@/services/chat.service';
import { useChatStore } from '@/stores/chat';
import { useAuthStore } from '@/stores/auth';
import { useToast } from '@/composables/useToast';
import { dayKey, dayLabel, formatChatTime, formatTime } from '@/utils/formatDate';

const chat = useChatStore();
const auth = useAuthStore();
const toast = useToast();
const route = useRoute();
const router = useRouter();

const filter = ref('');
const draft = ref('');
const loadingThread = ref(false);
const loadingOlder = ref(false);
const threadEl = ref(null);
const composerEl = ref(null);

const MAX_LENGTH = 2000;
const fullName = (p) => `${p.first_name} ${p.last_name}`.trim();
const subtitle = (p) => (p.role === 'admin' ? 'Administrator' : p.role === 'teacher' ? 'Teacher' : p.class_name || 'Student');

const visibleConversations = computed(() => {
  const term = filter.value.trim().toLowerCase();
  if (!term) return chat.conversations;
  return chat.conversations.filter((c) => fullName(c.other).toLowerCase().includes(term));
});

// Messages with a date divider before the first message of each day.
const threadItems = computed(() => {
  const items = [];
  let lastDay = '';
  chat.activeMessages.forEach((m) => {
    const key = dayKey(m.created_at);
    if (key !== lastDay) {
      items.push({ type: 'day', key: `day-${key}`, label: dayLabel(m.created_at) });
      lastDay = key;
    }
    items.push({ type: 'message', key: m.id, message: m, mine: m.sender_id === auth.user?.id });
  });
  return items;
});

const otherTyping = computed(() => chat.activeId && chat.isTyping(chat.activeId));

function preview(c) {
  if (!c.last_body) return 'No messages yet';
  return `${c.last_sender_id === auth.user?.id ? 'You: ' : ''}${c.last_body}`;
}

function scrollToBottom() {
  nextTick(() => {
    if (threadEl.value) threadEl.value.scrollTop = threadEl.value.scrollHeight;
  });
}

async function openConversation(id) {
  if (chat.activeId === id) return;
  loadingThread.value = true;
  try {
    await chat.open(id);
    router.replace({ query: { ...route.query, c: id } });
    scrollToBottom();
    nextTick(() => composerEl.value?.focus());
  } catch (e) {
    toast.error(e);
  } finally {
    loadingThread.value = false;
  }
}

function backToList() {
  chat.close();
  const { c: _removed, ...rest } = route.query;
  router.replace({ query: rest });
}

async function loadOlder() {
  const el = threadEl.value;
  const previousHeight = el.scrollHeight;
  loadingOlder.value = true;
  try {
    await chat.loadOlder();
    // Keep the view anchored on the message the user was looking at.
    await nextTick();
    el.scrollTop = el.scrollHeight - previousHeight;
  } catch (e) {
    toast.error(e);
  } finally {
    loadingOlder.value = false;
  }
}

/** The message appears immediately (optimistic); the composer is ready for the next one at once. */
function send() {
  const body = draft.value.trim();
  if (!body) return;
  draft.value = '';
  chat.send(body).catch((e) => toast.error(e));
  nextTick(() => {
    scrollToBottom();
    composerEl.value?.focus();
  });
}

function retry(message) {
  chat.send(message.body, message).catch((e) => toast.error(e));
}

function onKeydown(event) {
  // Enter sends, Shift+Enter adds a new line.
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    send();
  }
}

let lastTypingSent = 0;
function onInput() {
  const now = Date.now();
  if (now - lastTypingSent > 1500) {
    lastTypingSent = now;
    chat.sendTyping();
  }
}

// Auto-scroll when a new message arrives in the open thread (if we're near the bottom).
watch(
  () => chat.activeMessages.length,
  (now, before) => {
    const el = threadEl.value;
    if (!el || now <= before) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    const last = chat.activeMessages[chat.activeMessages.length - 1];
    if (nearBottom || last?.sender_id === auth.user?.id) scrollToBottom();
  },
);
watch(otherTyping, (typing) => {
  if (typing) scrollToBottom();
});

// ---------- new conversation dialog ----------
const picker = reactive({ open: false, search: '', loading: false, contacts: [] });
let searchTimer;

async function loadContacts() {
  picker.loading = true;
  try {
    picker.contacts = await chatService.contacts(picker.search.trim());
  } catch (e) {
    toast.error(e);
  } finally {
    picker.loading = false;
  }
}

function openPicker() {
  Object.assign(picker, { open: true, search: '' });
  loadContacts();
}

function onPickerSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadContacts, 250);
}

async function startWith(contact) {
  try {
    const conversation = await chat.startWith(contact.id);
    picker.open = false;
    router.replace({ query: { ...route.query, c: conversation.id } });
    scrollToBottom();
    nextTick(() => composerEl.value?.focus());
  } catch (e) {
    toast.error(e);
  }
}

// ---------- page lifecycle ----------
function onVisibility() {
  if (document.visibilityState === 'visible') chat.markActiveRead();
}

onMounted(async () => {
  chat.chatPageOpen = true;
  chat.init();
  document.addEventListener('visibilitychange', onVisibility);
  try {
    await chat.fetchConversations();
    const fromQuery = Number(route.query.c);
    if (fromQuery && chat.conversations.some((c) => c.id === fromQuery)) await openConversation(fromQuery);
  } catch (e) {
    toast.error(e);
  }
});

onBeforeUnmount(() => {
  chat.chatPageOpen = false;
  chat.close();
  document.removeEventListener('visibilitychange', onVisibility);
});
</script>

<template>
  <div class="chat" :class="{ 'thread-open': chat.activeId }">
    <!-- Conversation list -->
    <aside class="list">
      <div class="list-head">
        <h2>Messages</h2>
        <el-button type="primary" :icon="'EditPen'" size="small" @click="openPicker">New</el-button>
      </div>
      <div class="list-search">
        <el-input v-model="filter" placeholder="Search conversations" :prefix-icon="'Search'" clearable size="small" />
      </div>

      <el-scrollbar class="list-body">
        <div v-if="chat.loadingConversations && !chat.conversations.length" class="list-empty">
          <el-skeleton :rows="4" animated />
        </div>
        <el-empty
          v-else-if="!chat.conversations.length"
          description="No conversations yet"
          :image-size="80"
        >
          <el-button type="primary" plain size="small" @click="openPicker">Start a conversation</el-button>
        </el-empty>

        <button
          v-for="c in visibleConversations"
          :key="c.id"
          type="button"
          class="conversation"
          :class="{ active: c.id === chat.activeId, unread: c.unread }"
          @click="openConversation(c.id)"
        >
          <span class="avatar-wrap">
            <UserAvatar :photo="c.other.photo" :name="fullName(c.other)" :size="42" />
            <span v-if="c.other.online" class="online-dot" title="Online" />
          </span>
          <span class="conversation-text">
            <span class="row">
              <strong class="name">{{ fullName(c.other) }}</strong>
              <span class="time">{{ formatChatTime(c.last_message_at || c.created_at) }}</span>
            </span>
            <span class="row">
              <span class="preview" :class="{ typing: chat.isTyping(c.id) }">
                {{ chat.isTyping(c.id) ? 'typing…' : preview(c) }}
              </span>
              <el-badge v-if="c.unread" :value="c.unread" :max="99" class="count" />
            </span>
          </span>
        </button>
      </el-scrollbar>
    </aside>

    <!-- Thread -->
    <section class="thread">
      <template v-if="chat.active">
        <header class="thread-head">
          <el-button class="back" text circle :icon="'ArrowLeft'" aria-label="Back to conversations" @click="backToList" />
          <span class="avatar-wrap">
            <UserAvatar :photo="chat.active.other.photo" :name="fullName(chat.active.other)" :size="38" />
            <span v-if="chat.active.other.online" class="online-dot" />
          </span>
          <div class="who">
            <strong>{{ fullName(chat.active.other) }}</strong>
            <span class="status" :class="{ typing: otherTyping }">
              {{ otherTyping ? 'typing…' : chat.active.other.online ? 'Online' : subtitle(chat.active.other) }}
            </span>
          </div>
        </header>

        <div ref="threadEl" v-loading="loadingThread" class="thread-body">
          <div v-if="chat.hasMore[chat.activeId]" class="older">
            <el-button size="small" round :loading="loadingOlder" @click="loadOlder">Load older messages</el-button>
          </div>

          <div v-if="!loadingThread && !chat.activeMessages.length" class="thread-empty">
            <el-icon :size="36"><ChatDotRound /></el-icon>
            <p>Say hello to {{ chat.active.other.first_name }} 👋</p>
          </div>

          <template v-for="item in threadItems" :key="item.key">
            <div v-if="item.type === 'day'" class="day"><span>{{ item.label }}</span></div>
            <div v-else class="bubble-row" :class="{ mine: item.mine, failed: item.message.status === 'failed' }">
              <div class="bubble" :class="{ pending: item.message.status === 'sending' }">
                <span class="text">{{ item.message.body }}</span>
                <span class="meta">
                  {{ formatTime(item.message.created_at) }}
                  <el-icon v-if="item.message.status === 'sending'" title="Sending…"><Clock /></el-icon>
                  <button v-else-if="item.message.status === 'failed'" type="button" class="retry" @click="retry(item.message)">
                    <el-icon><WarningFilled /></el-icon> Not sent · Retry
                  </button>
                  <span v-else-if="item.mine" class="ticks" :class="{ read: item.message.read_at }" :title="item.message.read_at ? 'Read' : 'Sent'">
                    <el-icon class="tick"><Check /></el-icon>
                    <el-icon v-if="item.message.read_at" class="tick second"><Check /></el-icon>
                  </span>
                </span>
              </div>
            </div>
          </template>

          <div v-if="otherTyping" class="bubble-row">
            <div class="bubble typing-bubble"><span /><span /><span /></div>
          </div>
        </div>

        <footer class="composer">
          <el-input
            ref="composerEl"
            v-model="draft"
            type="textarea"
            :autosize="{ minRows: 1, maxRows: 5 }"
            :maxlength="MAX_LENGTH"
            resize="none"
            placeholder="Write a message…  (Enter to send, Shift+Enter for a new line)"
            @keydown="onKeydown"
            @input="onInput"
          />
          <el-button type="primary" circle :icon="'Promotion'" :disabled="!draft.trim()" aria-label="Send" @click="send" />
        </footer>
      </template>

      <div v-else class="placeholder">
        <el-icon :size="48"><ChatLineRound /></el-icon>
        <h3>Your messages</h3>
        <p class="muted">Choose a conversation, or start a new one.</p>
        <el-button type="primary" :icon="'EditPen'" @click="openPicker">New message</el-button>
      </div>
    </section>

    <!-- New conversation -->
    <el-dialog v-model="picker.open" title="New message" width="440px">
      <el-input
        v-model="picker.search"
        placeholder="Search by name, email or class"
        :prefix-icon="'Search'"
        clearable
        @input="onPickerSearch"
      />
      <el-scrollbar max-height="360px" class="picker-list">
        <div v-loading="picker.loading">
          <el-empty v-if="!picker.loading && !picker.contacts.length" description="Nobody found" :image-size="60" />
          <button v-for="p in picker.contacts" :key="p.id" type="button" class="contact" @click="startWith(p)">
            <span class="avatar-wrap">
              <UserAvatar :photo="p.photo" :name="fullName(p)" :size="36" />
              <span v-if="p.online" class="online-dot" />
            </span>
            <span class="contact-text">
              <strong>{{ fullName(p) }}</strong>
              <small>{{ subtitle(p) }}</small>
            </span>
            <el-tag size="small" :type="p.role === 'admin' ? 'danger' : p.role === 'teacher' ? 'primary' : 'info'" effect="plain">
              {{ p.role }}
            </el-tag>
          </button>
        </div>
      </el-scrollbar>
      <p class="muted rule">
        {{
          auth.role === 'student'
            ? 'You can message your teachers and the school administration.'
            : auth.role === 'teacher'
              ? 'You can message staff and students in the classes you teach.'
              : 'You can message anyone in the school.'
        }}
      </p>
    </el-dialog>
  </div>
</template>

<style scoped>
.chat {
  display: grid;
  grid-template-columns: 320px 1fr;
  height: calc(100vh - 72px - 48px);
  margin-top: 8px;
  min-height: 420px;
  background: var(--app-surface);
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius);
  box-shadow: var(--app-shadow);
  overflow: hidden;
}

/* ---------- list ---------- */
.list {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--app-border);
  min-height: 0;
}

.list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 16px 10px;
}

.list-head h2 {
  margin: 0;
  font-size: 18px;
}

.list-search {
  padding: 0 16px 10px;
}

.list-body {
  flex: 1;
  min-height: 0;
}

.list-empty {
  padding: 16px;
}

.conversation {
  display: flex;
  gap: 12px;
  width: 100%;
  padding: 12px 16px;
  border: none;
  background: none;
  text-align: left;
  cursor: pointer;
  font: inherit;
  color: inherit;
  border-left: 3px solid transparent;
}

.conversation:hover {
  background: var(--app-bg);
}

.conversation.active {
  background: var(--el-color-primary-light-9);
  border-left-color: var(--el-color-primary);
}

.conversation-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.name {
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.conversation.unread .name {
  font-weight: 700;
}

.time {
  font-size: 11px;
  color: var(--app-muted);
  flex-shrink: 0;
}

.preview {
  font-size: 13px;
  color: var(--app-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.conversation.unread .preview {
  color: var(--app-text);
  font-weight: 500;
}

.preview.typing,
.status.typing {
  color: var(--el-color-primary);
  font-style: italic;
}

.count :deep(.el-badge__content) {
  position: static;
  transform: none;
}

.avatar-wrap {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
}

.online-dot {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #16a34a;
  border: 2px solid var(--app-surface);
}

/* ---------- thread ---------- */
.thread {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--app-surface-2);
}

.thread-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--app-surface);
  border-bottom: 1px solid var(--app-border);
}

.back {
  display: none;
}

.who {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.status {
  font-size: 12px;
  color: var(--app-muted);
}

.thread-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.older {
  text-align: center;
  margin-bottom: 8px;
}

.thread-empty {
  margin: auto;
  text-align: center;
  color: var(--app-muted);
}

.day {
  text-align: center;
  margin: 12px 0 8px;
}

.day span {
  font-size: 12px;
  color: var(--app-muted);
  background: var(--app-surface);
  border: 1px solid var(--app-border);
  border-radius: 999px;
  padding: 2px 10px;
}

.bubble-row {
  display: flex;
}

.bubble-row.mine {
  justify-content: flex-end;
}

.bubble {
  max-width: min(72%, 560px);
  padding: 8px 12px 6px;
  border-radius: 16px 16px 16px 4px;
  background: var(--app-surface);
  border: 1px solid var(--app-border);
  display: flex;
  flex-direction: column;
}

.mine .bubble {
  background: var(--app-gradient);
  border-color: transparent;
  box-shadow: 0 6px 16px -8px rgba(79, 70, 229, 0.6);
  color: #fff;
  border-radius: 16px 16px 4px 16px;
}

.text {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.45;
}

.meta {
  align-self: flex-end;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  opacity: 0.7;
  margin-top: 2px;
}

.ticks {
  display: inline-flex;
}

.bubble.pending {
  opacity: 0.75;
}

.failed .bubble {
  background: color-mix(in srgb, var(--app-danger) 85%, black);
  box-shadow: none;
}

.retry {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border: none;
  background: none;
  padding: 0;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.ticks .second {
  margin-left: -7px;
}

.ticks.read {
  color: #6ee7b7;
}

.typing-bubble {
  flex-direction: row;
  gap: 4px;
  padding: 12px 14px;
}

.typing-bubble span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--app-muted);
  animation: blink 1.2s infinite ease-in-out;
}

.typing-bubble span:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-bubble span:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes blink {
  0%,
  80%,
  100% {
    opacity: 0.25;
  }
  40% {
    opacity: 1;
  }
}

.composer {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding: 12px 16px;
  background: var(--app-surface);
  border-top: 1px solid var(--app-border);
}

.placeholder {
  margin: auto;
  text-align: center;
  color: var(--app-muted);
  padding: 24px;
}

.placeholder h3 {
  color: var(--app-text);
  margin: 12px 0 4px;
}

.placeholder p {
  margin: 0 0 16px;
}

/* ---------- new conversation dialog ---------- */
.picker-list {
  margin-top: 12px;
}

.contact {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 8px;
  border: none;
  background: none;
  cursor: pointer;
  text-align: left;
  font: inherit;
  color: inherit;
  border-radius: 8px;
}

.contact:hover {
  background: var(--app-bg);
}

.contact-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.contact-text small {
  color: var(--app-muted);
  font-size: 12px;
}

.rule {
  font-size: 12px;
  margin: 12px 0 0;
}

/* ---------- mobile: one pane at a time ---------- */
@media (max-width: 768px) {
  .chat {
    grid-template-columns: 1fr;
    height: calc(100vh - 64px - 36px);
  }

  .chat.thread-open .list,
  .chat:not(.thread-open) .thread {
    display: none;
  }

  .back {
    display: inline-flex;
  }

  .bubble {
    max-width: 85%;
  }
}
</style>
