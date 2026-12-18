<script setup>
import { computed } from 'vue';
import UserAvatar from '@/components/common/UserAvatar.vue';
import { LEAVE_STATUS, LEAVE_TYPES } from '@/services/leave.service';
import { formatDate, timeAgo } from '@/utils/formatDate';

/** One leave request. `showPerson` shows who asked (for teachers/admin reviewing). */
const props = defineProps({
  item: { type: Object, required: true },
  showPerson: { type: Boolean, default: false },
});

const status = computed(() => LEAVE_STATUS[props.item.status]);
const type = computed(() => LEAVE_TYPES.find((t) => t.value === props.item.type));
const name = computed(() => `${props.item.first_name || ''} ${props.item.last_name || ''}`.trim());
const range = computed(() =>
  props.item.start_date === props.item.end_date
    ? formatDate(props.item.start_date)
    : `${formatDate(props.item.start_date)} – ${formatDate(props.item.end_date)}`,
);
</script>

<template>
  <article class="leave-card" :class="`is-${item.status}`">
    <header class="head">
      <div v-if="showPerson" class="person">
        <UserAvatar :photo="item.photo" :name="name" :size="38" />
        <div class="who">
          <strong>{{ name }}</strong>
          <span class="muted">
            <template v-if="item.requester_role === 'student'">{{ item.class_name || 'Student' }}<template v-if="item.student_code"> · {{ item.student_code }}</template></template>
            <template v-else>Teacher</template>
          </span>
        </div>
      </div>
      <div v-else class="when-big">
        <el-icon><Calendar /></el-icon>
        <strong>{{ range }}</strong>
      </div>
      <el-tag :type="status.type" effect="light" round class="status">
        <el-icon><component :is="status.icon" /></el-icon>
        {{ status.label }}
      </el-tag>
    </header>

    <div class="meta">
      <span class="chip"><el-icon><component :is="type?.icon || 'More'" /></el-icon>{{ type?.label || item.type }}</span>
      <span v-if="showPerson" class="chip"><el-icon><Calendar /></el-icon>{{ range }}</span>
      <span class="chip num">{{ item.days }} day{{ item.days === 1 ? '' : 's' }}</span>
      <span class="sent muted">Sent {{ timeAgo(item.created_at) }}</span>
    </div>

    <p class="reason">{{ item.reason }}</p>

    <div v-if="item.reviewer_name" class="answer" :class="`is-${item.status}`">
      <strong>{{ item.reviewer_name }}</strong>
      <span class="muted"> · {{ timeAgo(item.reviewed_at) }}</span>
      <p v-if="item.review_note">{{ item.review_note }}</p>
    </div>

    <footer v-if="$slots.actions" class="actions">
      <slot name="actions" />
    </footer>
  </article>
</template>

<style scoped>
.leave-card {
  position: relative;
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius-md);
  background: var(--app-surface);
  padding: 16px 18px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.leave-card.is-pending {
  border-color: color-mix(in srgb, var(--app-warning) 45%, var(--app-border));
  box-shadow: inset 3px 0 0 var(--app-warning);
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.person {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.who {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.who strong,
.who span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.who span {
  font-size: 13px;
}

.when-big {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
}

.status {
  flex-shrink: 0;
}

.status .el-icon {
  margin-right: 3px;
  vertical-align: -2px;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--app-surface-3);
  color: var(--app-text-2);
  font-size: 12.5px;
  font-weight: 550;
}

.sent {
  font-size: 12.5px;
  margin-left: auto;
}

.reason {
  margin: 12px 0 0;
  white-space: pre-line;
  overflow-wrap: anywhere;
  color: var(--app-text);
  font-size: 14px;
  line-height: 1.55;
}

.answer {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: var(--app-radius-sm);
  background: var(--app-surface-2);
  font-size: 13px;
}

.answer.is-approved {
  background: color-mix(in srgb, var(--app-success) 9%, var(--app-surface));
}

.answer.is-rejected {
  background: color-mix(in srgb, var(--app-danger) 8%, var(--app-surface));
}

.answer p {
  margin: 4px 0 0;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

@media (max-width: 640px) {
  .leave-card {
    padding: 14px;
  }

  .sent {
    margin-left: 0;
    width: 100%;
  }

  .actions > * {
    flex: 1;
    margin: 0;
  }
}
</style>
