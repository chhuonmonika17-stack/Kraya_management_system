<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import LeaveCard from './LeaveCard.vue';
import { on, off } from '@/services/socket';
import { useToast } from '@/composables/useToast';

/**
 * Paginated list of leave requests.
 *   mode 'mine'   → the user's own requests, pending ones can be cancelled
 *   mode 'review' → requests to answer (approve / decline with an optional note)
 */
const props = defineProps({
  fetcher: { type: Function, required: true },
  mode: { type: String, default: 'mine' },
  canceler: { type: Function, default: null },
  reviewer: { type: Function, default: null },
  roleFilter: { type: Boolean, default: false },
  defaultStatus: { type: String, default: 'all' },
  emptyText: { type: String, default: 'No requests yet' },
});
const emit = defineEmits(['pending']);

const toast = useToast();
const filters = reactive({ status: props.defaultStatus, role: 'all' });
const items = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);
const loaded = ref(false);
const busy = ref(null); // id of the request being changed

async function load() {
  loading.value = true;
  try {
    const params = { page: page.value, limit: pageSize, status: filters.status };
    if (props.roleFilter) params.role = filters.role;
    const result = await props.fetcher(params);
    items.value = result.items;
    total.value = result.total;
    emit('pending', result.pending);
    if (!items.value.length && page.value > 1) {
      page.value -= 1;
      return load();
    }
  } catch (e) {
    toast.error(e);
  } finally {
    loading.value = false;
    loaded.value = true;
  }
}

watch(filters, () => {
  page.value = 1;
  load();
});

// ----- cancel (own requests) -----
async function cancel(item) {
  busy.value = item.id;
  try {
    const updated = await props.canceler(item.id);
    Object.assign(item, updated);
    toast.success('Request cancelled');
    load();
  } catch (e) {
    toast.error(e);
  } finally {
    busy.value = null;
  }
}

// ----- answer (review) -----
const answer = reactive({ open: false, item: null, status: 'approved', note: '', saving: false });

function openAnswer(item, status) {
  Object.assign(answer, { open: true, item, status, note: '', saving: false });
}

async function sendAnswer() {
  answer.saving = true;
  try {
    const updated = await props.reviewer(answer.item.id, { status: answer.status, note: answer.note.trim() || null });
    Object.assign(answer.item, updated);
    toast.success(answer.status === 'approved' ? 'Request approved' : 'Request declined');
    answer.open = false;
    load();
  } catch (e) {
    toast.error(e);
    load(); // someone else may have answered first
    answer.open = false;
  } finally {
    answer.saving = false;
  }
}

// A new request (or an answer to mine) arrives as a "leave" notification: refresh quietly.
function onNotification(n) {
  if (n?.type === 'leave') load();
}

onMounted(() => {
  load();
  on('notification', onNotification);
});
onBeforeUnmount(() => off('notification', onNotification));

defineExpose({ reload: load });
</script>

<template>
  <div>
    <div class="filters">
      <el-radio-group v-model="filters.status" size="default" class="status-filter">
        <el-radio-button value="all">All</el-radio-button>
        <el-radio-button value="pending">Pending</el-radio-button>
        <el-radio-button value="approved">Approved</el-radio-button>
        <el-radio-button value="rejected">Declined</el-radio-button>
      </el-radio-group>
      <el-select v-if="roleFilter" v-model="filters.role" class="role-filter" aria-label="Who asked">
        <el-option value="all" label="Teachers & students" />
        <el-option value="teacher" label="Teachers only" />
        <el-option value="student" label="Students only" />
      </el-select>
    </div>

    <div v-if="loading && !loaded" class="list">
      <el-skeleton v-for="i in 3" :key="i" animated class="sk">
        <template #template>
          <el-skeleton-item variant="text" style="width: 40%; height: 18px" />
          <el-skeleton-item variant="text" style="width: 70%; margin-top: 14px" />
          <el-skeleton-item variant="text" style="width: 90%; margin-top: 10px" />
        </template>
      </el-skeleton>
    </div>

    <el-empty v-else-if="!items.length" :description="emptyText" :image-size="110" />

    <TransitionGroup v-else name="list" tag="div" class="list" :class="{ dim: loading }">
      <LeaveCard v-for="item in items" :key="item.id" :item="item" :show-person="mode === 'review'">
        <template v-if="item.status === 'pending' && mode === 'mine' && canceler" #actions>
          <el-button size="small" :loading="busy === item.id" @click="cancel(item)">Cancel request</el-button>
        </template>
        <template v-else-if="item.status === 'pending' && mode === 'review' && reviewer" #actions>
          <el-button size="small" type="danger" plain :icon="'Close'" @click="openAnswer(item, 'rejected')">Decline</el-button>
          <el-button size="small" type="success" :icon="'Check'" @click="openAnswer(item, 'approved')">Approve</el-button>
        </template>
      </LeaveCard>
    </TransitionGroup>

    <el-pagination
      v-if="total > pageSize"
      v-model:current-page="page"
      class="pager"
      layout="prev, pager, next"
      :page-size="pageSize"
      :total="total"
      background
      small
      @current-change="load"
    />

    <el-dialog v-model="answer.open" :title="answer.status === 'approved' ? 'Approve request' : 'Decline request'" width="440px" append-to-body>
      <template v-if="answer.item">
        <p class="answer-who">
          <strong>{{ answer.item.first_name }} {{ answer.item.last_name }}</strong>
          <span class="muted"> · {{ answer.item.days }} day{{ answer.item.days === 1 ? '' : 's' }}</span>
        </p>
        <el-input
          v-model="answer.note"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          :placeholder="answer.status === 'approved' ? 'Optional note, e.g. Get well soon' : 'Optional: tell them why'"
        />
      </template>
      <template #footer>
        <el-button @click="answer.open = false">Back</el-button>
        <el-button :type="answer.status === 'approved' ? 'success' : 'danger'" :loading="answer.saving" @click="sendAnswer">
          {{ answer.status === 'approved' ? 'Approve' : 'Decline' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.role-filter {
  width: 200px;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: opacity 0.2s;
}

.list.dim {
  opacity: 0.6;
}

.sk {
  padding: 18px;
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius-md);
}

.pager {
  margin-top: 18px;
  justify-content: center;
}

.answer-who {
  margin: 0 0 12px;
}

.list-enter-active,
.list-leave-active {
  transition: all 0.25s ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (max-width: 640px) {
  .status-filter {
    display: flex;
    width: 100%;
  }

  .status-filter :deep(.el-radio-button) {
    flex: 1;
  }

  .status-filter :deep(.el-radio-button__inner) {
    width: 100%;
    padding-inline: 4px;
  }

  .role-filter {
    width: 100%;
  }
}
</style>
