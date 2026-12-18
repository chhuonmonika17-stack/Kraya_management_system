import { defineStore } from 'pinia';
import { ElNotification } from 'element-plus';
import chatService from '@/services/chat.service';
import { on } from '@/services/socket';
import { useAuthStore } from './auth';
import { newKey } from '@/utils/idempotency';

const TYPING_SHOW_MS = 3000;

export const useChatStore = defineStore('chat', {
  state: () => ({
    initialized: false,
    conversations: [],
    loadingConversations: false,
    activeId: null,
    messages: {}, // conversationId -> [message]
    hasMore: {}, // conversationId -> boolean
    typing: {}, // conversationId -> timestamp until which "typing…" shows
    chatPageOpen: false, // true while the Messages page is visible
  }),

  getters: {
    unreadTotal: (state) => state.conversations.reduce((sum, c) => sum + (c.unread || 0), 0),
    active: (state) => state.conversations.find((c) => c.id === state.activeId) || null,
    activeMessages: (state) => state.messages[state.activeId] || [],
  },

  actions: {
    /** Called once after login: register socket listeners and load the conversation list. */
    init() {
      if (this.initialized) return;
      this.initialized = true;

      on('chat:message', (message) => this.receive(message));
      on('chat:read', ({ conversation_id: id, reader_id: readerId }) => this.applyRead(id, readerId));
      on('chat:typing', ({ conversation_id: id }) => {
        this.typing = { ...this.typing, [id]: Date.now() + TYPING_SHOW_MS };
        setTimeout(() => {
          if (this.typing[id] && this.typing[id] <= Date.now()) {
            const { [id]: _removed, ...rest } = this.typing;
            this.typing = rest;
          }
        }, TYPING_SHOW_MS + 50);
      });
      on('chat:presence', ({ user_id: userId, online }) => {
        this.conversations.forEach((c) => {
          if (c.other.id === userId) c.other.online = online;
        });
      });
      // After a reconnect, catch up on anything we missed.
      on('connect', () => this.fetchConversations().catch(() => {}));

      this.fetchConversations().catch(() => {});
    },

    async fetchConversations() {
      this.loadingConversations = true;
      try {
        this.conversations = await chatService.conversations();
      } finally {
        this.loadingConversations = false;
      }
    },

    async open(conversationId) {
      this.activeId = conversationId;
      if (!this.messages[conversationId]) {
        const page = await chatService.messages(conversationId);
        this.messages = { ...this.messages, [conversationId]: page.messages };
        this.hasMore = { ...this.hasMore, [conversationId]: page.has_more };
      }
      await this.markActiveRead();
    },

    close() {
      this.activeId = null;
    },

    async loadOlder() {
      const id = this.activeId;
      const list = this.messages[id] || [];
      if (!id || !this.hasMore[id] || !list.length) return 0;
      const page = await chatService.messages(id, list[0].id);
      this.messages = { ...this.messages, [id]: [...page.messages, ...list] };
      this.hasMore = { ...this.hasMore, [id]: page.has_more };
      return page.messages.length;
    },

    /** Start (or reuse) a conversation with a contact and open it. */
    async startWith(userId) {
      const conversation = await chatService.start(userId);
      if (!this.conversations.some((c) => c.id === conversation.id)) {
        this.conversations = [conversation, ...this.conversations];
      }
      await this.open(conversation.id);
      return conversation;
    },

    /**
     * Optimistic send: the message shows at once with status "sending", then is swapped for the
     * saved one. On failure it stays with status "failed" and can be retried with send(body, message).
     */
    async send(body, retryOf = null) {
      const auth = useAuthStore();
      const id = retryOf ? retryOf.conversation_id : this.activeId;
      const local = retryOf || {
        id: `local-${newKey()}`,
        client_id: newKey(),
        conversation_id: id,
        sender_id: auth.user?.id,
        body,
        read_at: null,
        created_at: new Date().toISOString(),
      };
      const patchLocal = (patch) => {
        this.messages = { ...this.messages, [id]: (this.messages[id] || []).map((m) => (m.id === local.id ? { ...m, ...patch } : m)) };
      };

      if (retryOf) patchLocal({ status: 'sending' });
      else this.messages = { ...this.messages, [id]: [...(this.messages[id] || []), { ...local, status: 'sending' }] };

      try {
        const message = await chatService.send(id, local.body, local.client_id);
        // The server also pushes the message to us via "chat:message", which may arrive first.
        const list = this.messages[id] || [];
        const alreadyThere = list.some((m) => m.id === message.id);
        this.messages = {
          ...this.messages,
          [id]: alreadyThere ? list.filter((m) => m.id !== local.id) : list.map((m) => (m.id === local.id ? message : m)),
        };
        this.receive(message);
        return message;
      } catch (error) {
        patchLocal({ status: 'failed' });
        throw error;
      }
    },

    sendTyping() {
      if (this.activeId) chatService.typing(this.activeId);
    },

    async receive(message) {
      const auth = useAuthStore();
      const id = message.conversation_id;
      const mine = message.sender_id === auth.user?.id;

      // Append to the open thread (skip duplicates: our own ack + the broadcast).
      if (this.messages[id] && !this.messages[id].some((m) => m.id === message.id)) {
        this.messages = { ...this.messages, [id]: [...this.messages[id], message] };
      }

      let conversation = this.conversations.find((c) => c.id === id);
      if (!conversation) {
        // A brand-new conversation someone started with us: reload the list (it already counts
        // this message as unread), then just show the pop-up.
        await this.fetchConversations().catch(() => {});
        conversation = this.conversations.find((c) => c.id === id);
        if (!mine && conversation && !this.chatPageOpen) this.toast(conversation, message);
        return;
      }
      if (conversation.last_body !== message.body || conversation.last_message_at !== message.created_at) {
        conversation.last_body = message.body;
        conversation.last_sender_id = message.sender_id;
        conversation.last_message_at = message.created_at;
        // Move it to the top of the list.
        this.conversations = [conversation, ...this.conversations.filter((c) => c.id !== id)];
      }

      if (mine) return;

      // Stop showing "typing…" once their message arrives.
      if (this.typing[id]) {
        const { [id]: _removed, ...rest } = this.typing;
        this.typing = rest;
      }

      const viewing = this.chatPageOpen && this.activeId === id && document.visibilityState === 'visible';
      if (viewing) {
        this.markActiveRead();
      } else if (conversation) {
        conversation.unread = (conversation.unread || 0) + 1;
        if (!this.chatPageOpen) this.toast(conversation, message);
      }
    },

    toast(conversation, message) {
      const who = `${conversation.other.first_name} ${conversation.other.last_name}`.trim();
      ElNotification({ title: `New message from ${who}`, message: message.body.slice(0, 120), type: 'info' });
    },

    async markActiveRead() {
      const conversation = this.active;
      if (!conversation || !conversation.unread) return;
      conversation.unread = 0;
      await chatService.markRead(conversation.id).catch(() => {});
    },

    /** The other person read my messages (or I read theirs in another tab). */
    applyRead(conversationId, readerId) {
      const auth = useAuthStore();
      const list = this.messages[conversationId];
      if (readerId === auth.user?.id) {
        const conversation = this.conversations.find((c) => c.id === conversationId);
        if (conversation) conversation.unread = 0;
        return;
      }
      if (!list) return;
      const now = new Date().toISOString();
      this.messages = {
        ...this.messages,
        [conversationId]: list.map((m) => (m.sender_id === auth.user?.id && !m.read_at ? { ...m, read_at: now } : m)),
      };
    },

    isTyping(conversationId) {
      return Boolean(this.typing[conversationId] && this.typing[conversationId] > Date.now());
    },
  },
});
