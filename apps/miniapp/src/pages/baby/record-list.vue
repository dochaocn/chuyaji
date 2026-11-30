<template>
  <view class="page">

    
    <view class="filter-bar">
      <view class="date-row">
        <view
          v-for="option in quickDateOptions"
          :key="option.value"
          :class="['filter-chip', quickDateActive(option.value) && 'active']"
          @click="selectQuickDate(option.value)"
        >
          <text class="filter-chip-text">{{ option.label }}</text>
        </view>
        <view class="date-range-picker">
          <picker mode="date" :value="fromDate" @change="(e) => onDateChange('from', e.detail.value)">
            <view :class="['date-range-value', !fromDate && 'date-range-value--empty']">{{ fromDate || "开始日期" }}</view>
          </picker>
          <text class="date-range-separator">至</text>
          <picker mode="date" :value="toDate" @change="(e) => onDateChange('to', e.detail.value)">
            <view :class="['date-range-value', !toDate && 'date-range-value--empty']">{{ toDate || "结束日期" }}</view>
          </picker>
        </view>
        <view v-if="fromDate || toDate" class="date-clear" @click="clearDates">清除</view>
      </view>
      <view class="filter-row filter-row--phase">
        <view
          v-for="opt in phaseFilterOptions"
          :key="`p-${opt.value}`"
          :class="['filter-chip', phaseChipActive(opt.value) && 'active']"
          @click="togglePhaseFilter(opt.value)"
        >
          <text class="filter-chip-text">{{ opt.label }}</text>
        </view>
      </view>
      <view class="filter-row filter-row--types">
        <view
          v-for="opt in typeFilterOptions"
          :key="`t-${opt.value}`"
          :class="['filter-chip', typeChipActive(opt.value) && 'active']"
          @click="toggleTypeFilter(opt.value)"
        >
          <text class="filter-chip-text">{{ opt.label }}</text>
        </view>
      </view>
    </view>

    
    <scroll-view
      scroll-y
      class="list-scroll"
      :refresher-enabled="true"
      :refresher-triggered="refreshing"
      @refresherrefresh="onPullRefresh"
      @scrolltolower="onScrollToBottom"
    >
      <view class="list-scroll-inner">
        <view v-if="rangeRecordCount !== null" class="range-summary">
          <view class="range-summary-head">
            <text class="range-summary-title">区间统计</text>
            <text class="range-summary-count">{{ rangeRecordCount }} 条</text>
          </view>
          <view v-if="feedingRangeStats" class="range-summary-line">
            <text class="range-summary-label">喂养</text>
            <text>日均 {{ feedingRangeStats.average }}ml</text>
            <text>总计 {{ feedingRangeStats.total }}ml</text>
          </view>
          <view v-if="diaperRangeStats" class="range-summary-line">
            <text class="range-summary-label">排便</text>
            <text>日均 {{ diaperRangeStats.average }}次</text>
            <text>总计 {{ diaperRangeStats.total }}次</text>
          </view>
        </view>

        <view v-if="loading && !records.length" class="placeholder">加载中…</view>
        <view v-else-if="!records.length" class="placeholder">
          {{ emptyText }}
        </view>

        <template v-else>
          <template v-for="(group, gi) in groupedRecords" :key="gi">
            
            <view class="group-header">
              <text class="group-title">{{ group.label }}</text>
            </view>

            
            <view
              v-for="entry in group.items"
              :key="entry.item.id"
              class="record-row"
              @click="openRecord(entry.item.id)"
            >
              <view class="record-body">
                <view class="record-head">
                  <text :class="['tag', entry.item.phase === 'prenatal' ? 'pre' : 'post']">
                    {{ entry.item.phase === "prenatal" ? "怀孕期" : "成长期" }}
                  </text>
                  <text class="record-type">{{ labelForType(entry.item.phase, entry.item.record_type) }}</text>
                  <text class="record-date">{{ formatDateTime(entry.item.occurred_at) }}</text>
                </view>
                <view v-if="entry.keyRows.length" class="record-key-grid">
                  <view v-for="(kv, ki) in entry.keyRows" :key="ki" class="record-key-line">
                    <text class="record-key-label">{{ kv.label }}</text>
                    <text class="record-key-value">{{ kv.value }}</text>
                  </view>
                </view>
                <text v-else class="record-summary">{{ entry.summary || "未填写内容" }}</text>
                <text v-if="entry.showSummaryNote" class="record-summary-note">{{ entry.summary }}</text>
              </view>
            </view>
          </template>

          
          <view class="load-more">
            <text v-if="loadingMore" class="load-more-text">加载中…</text>
            <text v-else-if="!hasMore" class="load-more-text">已到底部</text>
          </view>
        </template>
      </view>
    </scroll-view>

  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { apiGetBaby, apiListRecords, type RecordItem } from "@/api/chuyaji";
import { isPostnatal } from "@/utils/gestation";
import {
  BABY_PHASE_FILTER_OPTIONS,
  BABY_RECORD_TYPE_FILTER_OPTIONS,
  RECORD_TYPES,
  getBabyRecordPreviewRows,
  labelForType,
  resolveRecordSummary,
  templateForType,
} from "@/utils/recordTypes";
import { formatDateTime, shanghaiMonthKey, shanghaiParts } from "@/utils/datetime";

/** 首屏与每次触底加载条数 */
const PAGE_SIZE = 30;

const babyId = ref(0);
const records = ref<RecordItem[]>([]);
const nextCursor = ref<string | undefined>(undefined);
const hasMore = ref(true);
const loading = ref(false);
const loadingMore = ref(false);
const refreshing = ref(false);

const filtersPrimed = ref(false);

/** 未出生的宝宝：筛选条优先展示怀孕期及孕期类型；已出生则成长期优先 */
const preferPostnatalFirst = ref(false);

type BabyPhase = "prenatal" | "postnatal";
type PhaseChipValue = "all" | BabyPhase;

/** 阶段单选：全部 / 怀孕期 / 成长期（chip 顺序随宝宝阶段调整） */
const selectedPhase = ref<PhaseChipValue>("all");
const selectedTypes = ref<Set<string>>(new Set());
const fromDate = ref("");
const toDate = ref("");
const quickDateOptions = [
  { value: "today", label: "今日" },
  { value: "yesterday", label: "昨日" },
] as const;

const hiddenTimelineTypeFilters = new Set(["development", "checkup", "vaccine", "sleep"]);

const phaseFilterOptions = computed(() => {
  const opts = BABY_PHASE_FILTER_OPTIONS;
  if (preferPostnatalFirst.value) {
    return [opts[0], opts[2], opts[1]];
  }
  return [...opts];
});

/** 二级联动：「全部」下展示所有类型（顺序随宝宝阶段）；选定某一时期后仅展示该期类型（类型可多选） */
function allTypeOptionsForPhase() {
  let options: { value: string; label: string }[];
  if (selectedPhase.value === "all") {
    if (preferPostnatalFirst.value) {
      options = [...RECORD_TYPES.postnatal, ...RECORD_TYPES.prenatal];
    } else {
      options = BABY_RECORD_TYPE_FILTER_OPTIONS;
    }
  } else if (selectedPhase.value === "prenatal") {
    options = [...RECORD_TYPES.prenatal];
  } else {
    options = [...RECORD_TYPES.postnatal];
  }
  return options.filter((option) => !hiddenTimelineTypeFilters.has(option.value));
}

/** 类型清单固定跟随阶段，不随筛选结果收缩（否则选中一个类型后其余选项会消失） */
const typeFilterOptions = computed(() => allTypeOptionsForPhase());

function pruneSelectedTypesToPhase() {
  const allowed = new Set(typeFilterOptions.value.map((o) => o.value));
  const next = new Set<string>();
  for (const t of selectedTypes.value) {
    if (allowed.has(t)) next.add(t);
  }
  selectedTypes.value = next;
}

const filteredRecords = computed(() => {
  return records.value.filter((r) => {
    const phaseOk = selectedPhase.value === "all" || r.phase === selectedPhase.value;
    const typeOk = selectedTypes.value.size === 0 || selectedTypes.value.has(r.record_type);
    return phaseOk && typeOk;
  });
});

type BabyListEntry = {
  item: RecordItem;
  keyRows: ReturnType<typeof getBabyRecordPreviewRows>;
  showSummaryNote: boolean;
  summary: string;
};

type BabyRecordGroup = {
  label: string;
  items: BabyListEntry[];
};

const feedingRangeStats = ref<{ average: number; total: number } | null>(null);
const diaperRangeStats = ref<{ average: number; total: number } | null>(null);
const rangeRecordCount = ref<number | null>(null);
let feedingStatsRequestId = 0;
let diaperStatsRequestId = 0;
let rangeCountRequestId = 0;

function phaseChipActive(val: PhaseChipValue) {
  return selectedPhase.value === val;
}

function togglePhaseFilter(val: PhaseChipValue) {
  if (val === "all") {
    selectedPhase.value = "all";
    selectedTypes.value = new Set();
    void loadRecords(true);
    return;
  }
  if (selectedPhase.value === val) return;
  selectedPhase.value = val;
  pruneSelectedTypesToPhase();
  void loadRecords(true);
}

function typeChipActive(val: string) {
  return selectedTypes.value.has(val);
}

function toggleTypeFilter(val: string) {
  const next = new Set(selectedTypes.value);
  if (next.has(val)) next.delete(val);
  else next.add(val);
  selectedTypes.value = next;
  void loadRecords(true);
}

const emptyText = computed(() => {
  if (selectedPhase.value !== "all" || selectedTypes.value.size > 0 || fromDate.value || toDate.value) return "当前筛选下暂无记录。";
  return "还没有记录，回首页记一条吧。";
});

function dateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function quickDateRange(value: "today" | "yesterday") {
  const date = new Date();
  if (value === "yesterday") date.setDate(date.getDate() - 1);
  const day = dateInputValue(date);
  return { from: day, to: day };
}

function quickDateActive(value: "today" | "yesterday") {
  const range = quickDateRange(value);
  return fromDate.value === range.from && toDate.value === range.to;
}

function selectQuickDate(value: "today" | "yesterday") {
  const range = quickDateRange(value);
  fromDate.value = range.from;
  toDate.value = range.to;
  void loadRecords(true);
}

async function primeDefaultFilters() {
  if (!babyId.value || filtersPrimed.value) return;
  try {
    const baby = await apiGetBaby(babyId.value);
    const post = isPostnatal(baby.birth_date);
    preferPostnatalFirst.value = post;
    const boot = queryBootstrap.value;
    if (boot?.phase) {
      selectedPhase.value = boot.phase;
    } else {
      selectedPhase.value = post ? "postnatal" : "prenatal";
    }
    if (boot?.record_type) {
      selectedTypes.value = new Set([boot.record_type]);
    }
  } catch (e) {
    console.error(e);
    preferPostnatalFirst.value = false;
    selectedPhase.value = "all";
    selectedTypes.value = new Set();
  } finally {
    filtersPrimed.value = true;
  }
}

const groupedRecords = computed(() => {
  const map = new Map<string, BabyRecordGroup>();
  for (const r of filteredRecords.value) {
    const key = shanghaiMonthKey(r.occurred_at);
    if (!map.has(key)) {
      const [y, m] = key.split("-");
      map.set(key, { label: `${y} 年 ${Number(m)} 月`, items: [] });
    }
    const keyRows = getBabyRecordPreviewRows(
      {
        phase: r.phase,
        record_type: r.record_type,
        payload: r.payload as Record<string, unknown>,
      },
      12
    );
    const tmpl = templateForType(r.phase, r.record_type);
    const sum = r.summary?.trim() || "";
    const resolved = resolveRecordSummary(r);
    const showSummaryNote = tmpl?.mode === "standard" && !!resolved && keyRows.length > 0;
    map.get(key)!.items.push({ item: r, keyRows, showSummaryNote, summary: resolved });
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([, v]) => v);
});

const queryBootstrap = ref<{
  phase?: PhaseChipValue;
  record_type?: string;
  from?: string;
  to?: string;
} | null>(null);

onLoad((query: Record<string, string | undefined>) => {
  babyId.value = Number(query.baby_id || 0);
  const phase = query.phase;
  queryBootstrap.value = {
    phase: phase === "prenatal" || phase === "postnatal" || phase === "all" ? phase : undefined,
    record_type: query.record_type || undefined,
    from: query.from || undefined,
    to: query.to || undefined,
  };
  if (query.from) fromDate.value = query.from;
  if (query.to) toDate.value = query.to;
});

onShow(async () => {
  if (!babyId.value) return;
  await primeDefaultFilters();
  await loadRecords(true);
});

async function loadRecords(reset = false) {
  if (!babyId.value) return;
  if (reset) {
    loading.value = true;
    records.value = [];
    nextCursor.value = undefined;
    hasMore.value = true;
    void loadRangeRecordCount();
    void loadFeedingRangeStats();
    void loadDiaperRangeStats();
  } else {
    if (!hasMore.value || loadingMore.value) return;
    loadingMore.value = true;
  }
  try {
    const singleType = selectedTypes.value.size === 1 ? [...selectedTypes.value][0] : undefined;
    const res = await apiListRecords(babyId.value, {
      limit: PAGE_SIZE,
      cursor: reset ? undefined : nextCursor.value,
      phase: selectedPhase.value === "all" ? undefined : selectedPhase.value,
      record_type: singleType,
      from: fromDate.value || undefined,
      to: toDate.value || undefined,
    });
    const items = res.items ?? [];
    if (reset) {
      records.value = items;
    } else {
      records.value = [...records.value, ...items];
    }
    nextCursor.value = res.next_cursor || undefined;
    hasMore.value = !!res.next_cursor;
  } catch (e) {
    console.error(e);
    uni.showToast({ title: "加载失败", icon: "none" });
  } finally {
    loading.value = false;
    loadingMore.value = false;
    refreshing.value = false;
  }
}

async function loadRangeRecordCount() {
  const requestId = ++rangeCountRequestId;
  rangeRecordCount.value = null;
  if (!babyId.value) return;

  const selectedTypesSnapshot = new Set(selectedTypes.value);
  const singleType = selectedTypesSnapshot.size === 1 ? [...selectedTypesSnapshot][0] : undefined;
  const excludeToday = shouldExcludeTodayFromRange();
  const today = shanghaiTodayValue();
  let count = 0;
  let cursor: string | undefined;
  try {
    do {
      const page = await apiListRecords(babyId.value, {
        limit: 100,
        cursor,
        phase: selectedPhase.value === "all" ? undefined : selectedPhase.value,
        record_type: singleType,
        from: fromDate.value || undefined,
        to: toDate.value || undefined,
      });
      if (requestId !== rangeCountRequestId) return;
      const items = page.items ?? [];
      count += items.filter((item) => {
        const typeMatches = selectedTypesSnapshot.size <= 1 || selectedTypesSnapshot.has(item.record_type);
        const dayMatches = !excludeToday || today === null || recordDayValue(item.occurred_at) !== today;
        return typeMatches && dayMatches;
      }).length;
      cursor = page.next_cursor || undefined;
    } while (cursor);
    if (requestId === rangeCountRequestId) rangeRecordCount.value = count;
  } catch (error) {
    if (requestId === rangeCountRequestId) console.error(error);
  }
}

function dateValue(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return null;
  const [, year, month, day] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
}

function recordDayValue(value: string): number | null {
  const parts = shanghaiParts(value);
  return parts ? Date.UTC(parts.y, parts.m - 1, parts.d) : null;
}

function shanghaiTodayValue(): number | null {
  const parts = shanghaiParts(Date.now());
  return parts ? Date.UTC(parts.y, parts.m - 1, parts.d) : null;
}

function shouldExcludeTodayFromRange(): boolean {
  const today = shanghaiTodayValue();
  if (today === null) return false;
  const start = fromDate.value ? dateValue(fromDate.value) : null;
  const end = toDate.value ? dateValue(toDate.value) : today;
  if (start === today && end === today) return false;
  return end !== null && end >= today && (start === null || start < today);
}

function shouldShowRangeStats(recordType: "feeding" | "diaper") {
  return selectedPhase.value !== "prenatal" &&
    (selectedTypes.value.size === 0 || selectedTypes.value.has(recordType));
}

async function loadFeedingRangeStats() {
  const requestId = ++feedingStatsRequestId;
  feedingRangeStats.value = null;
  if (!babyId.value || !shouldShowRangeStats("feeding")) return;
  feedingRangeStats.value = await loadRecordRangeStats("feeding", "amount_ml", () => requestId === feedingStatsRequestId);
}

async function loadDiaperRangeStats() {
  const requestId = ++diaperStatsRequestId;
  diaperRangeStats.value = null;
  if (!babyId.value || !shouldShowRangeStats("diaper")) return;
  diaperRangeStats.value = await loadRecordRangeStats("diaper", "times", () => requestId === diaperStatsRequestId);
}

async function loadRecordRangeStats(
  recordType: "feeding" | "diaper",
  amountKey: "amount_ml" | "times",
  isCurrent: () => boolean
) {
  try {
    const recordsInRange: RecordItem[] = [];
    const excludeToday = shouldExcludeTodayFromRange();
    const today = shanghaiTodayValue();
    let cursor: string | undefined;
    do {
      const page = await apiListRecords(babyId.value, {
        limit: 100,
        cursor,
        phase: "postnatal",
        record_type: recordType,
        from: fromDate.value || undefined,
        to: toDate.value || undefined,
      });
      if (!isCurrent()) return null;
      recordsInRange.push(...(page.items ?? []));
      cursor = page.next_cursor || undefined;
    } while (cursor);

    const completedDayRecords = excludeToday && today !== null
      ? recordsInRange.filter((record) => recordDayValue(record.occurred_at) !== today)
      : recordsInRange;
    const amounts = completedDayRecords
      .map((record) => Number(record.payload?.[amountKey]))
      .filter((amount) => Number.isFinite(amount) && amount > 0);
    if (!amounts.length) return null;

    const recordDays = completedDayRecords
      .map((record) => recordDayValue(record.occurred_at))
      .filter((day): day is number => day !== null);
    if (!recordDays.length) return null;
    const start = fromDate.value ? dateValue(fromDate.value) : Math.min(...recordDays);
    let end = toDate.value ? dateValue(toDate.value) : Math.max(...recordDays);
    if (end !== null && excludeToday && today !== null) end = Math.min(end, today - 86_400_000);
    if (start === null || end === null || end < start) return null;

    const total = amounts.reduce((sum, amount) => sum + amount, 0);
    const days = Math.floor((end - start) / 86_400_000) + 1;
    return { average: Math.round(total / days), total };
  } catch (error) {
    if (isCurrent()) console.error(error);
    return null;
  }
}

async function onPullRefresh() {
  refreshing.value = true;
  await loadRecords(true);
}

function onScrollToBottom() {
  loadRecords(false);
}

function onDateChange(which: "from" | "to", value: string) {
  if (which === "from") fromDate.value = value;
  else toDate.value = value;
  void loadRecords(true);
}

function clearDates() {
  fromDate.value = "";
  toDate.value = "";
  void loadRecords(true);
}

function openRecord(id: number) {
  uni.navigateTo({ url: `/pages/baby/record-edit?id=${id}&baby_id=${babyId.value}` });
}
</script>

<style lang="scss" scoped>
.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
  background: $cj-page-bg;
}

.filter-bar {
  flex-shrink: 0;
  padding: 12rpx $cj-page-pad-x 0;
  background: $cj-page-bg;
}

.date-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 10rpx;
}

.date-clear {
  flex-shrink: 0;
  padding: 9rpx 16rpx;
  border-radius: $cj-radius-pill;
  background: $cj-surface;
  border: 1rpx solid $cj-border-faint;
  color: $cj-text-secondary;
  font-size: 21rpx;
  white-space: nowrap;
}

.date-range-picker {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: center;
  justify-content: space-around;
  gap: 12rpx;
  padding: 9rpx 16rpx;
  border-radius: $cj-radius-pill;
  background: $cj-surface;
  border: 1rpx solid $cj-border-faint;
}

.date-range-value {
  color: $cj-text-secondary;
  font-size: 21rpx;
  white-space: nowrap;
}

.date-range-value--empty,
.date-range-separator {
  color: $cj-text-muted;
}

.date-range-separator {
  flex-shrink: 0;
  font-size: 21rpx;
}

.date-clear {
  color: $cj-primary;
  font-weight: 500;
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  width: 100%;
}

.filter-row--phase {
  margin-top: 12rpx;
}

.filter-row--types {
  margin-top: 4rpx;
  padding-bottom: 6rpx;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  padding: 9rpx 24rpx;
  border-radius: $cj-radius-pill;
  border: 1rpx solid $cj-border-faint;
  background: $cj-surface;
  transition: all 0.15s;

  &.active {
    background: $cj-primary;
    border-color: $cj-primary;
    box-shadow: $cj-shadow-soft;

    .filter-chip-text {
      color: #fffefb;
    }
  }
}

.filter-chip-text {
  font-size: 23rpx;
  color: $cj-text-secondary;
  letter-spacing: 0.3rpx;
}

.list-scroll {
  flex: 1;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  padding-bottom: 72rpx;
}

.list-scroll-inner {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  padding: 0 $cj-page-pad-x;
}

.placeholder {
  padding: 80rpx 0;
  text-align: center;
  color: $cj-text-muted;
  font-size: 25rpx;
}

.range-summary {
  margin: $cj-gap-md 0 $cj-gap-sm;
  padding: 20rpx 24rpx;
  background: $cj-surface;
  border: 1rpx solid $cj-border-faint;
  border-radius: $cj-radius-lg;
  box-shadow: $cj-shadow-card;
}

.range-summary-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.range-summary-title {
  font-size: 22rpx;
  color: $cj-text-muted;
}

.range-summary-count {
  font-size: 24rpx;
  font-weight: $cj-fw-title;
  color: $cj-primary-dark;
}

.range-summary-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6rpx 24rpx;
  font-size: 22rpx;
  color: $cj-text-secondary;

  & + & {
    margin-top: 6rpx;
  }
}

.range-summary-label {
  flex-shrink: 0;
  width: 72rpx;
  color: $cj-text-muted;
}

.group-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10rpx;
  padding: $cj-gap-md 0 $cj-gap-sm;
}

.group-title {
  font-size: 25rpx;
  font-weight: $cj-fw-display;
  color: $cj-ink;
  letter-spacing: 0.3rpx;
}

.record-row {
  margin-bottom: 0;
}

.record-body {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  background: $cj-surface;
  border: 1rpx solid $cj-border-faint;
  border-radius: $cj-radius-xl;
  box-shadow: $cj-shadow-card;
  padding: 26rpx;
  margin-bottom: $cj-gap-sm;

  &:active {
    opacity: 0.92;
  }
}

.record-head {
  display: flex;
  align-items: center;
  gap: $cj-gap-sm;
  min-width: 0;
}

.tag {
  flex-shrink: 0;
  padding: 4rpx 12rpx;
  border-radius: $cj-radius-pill;
  font-size: 19rpx;
  font-weight: $cj-fw-title;
  letter-spacing: 0.3rpx;

  &.pre {
    background: $cj-tag-prenatal-bg;
    color: $cj-tag-prenatal-text;
  }

  &.post {
    background: $cj-tag-postnatal-bg;
    color: $cj-tag-postnatal-text;
  }
}

.record-type {
  flex: 1;
  min-width: 0;
  font-size: 28rpx;
  font-weight: $cj-fw-title;
  color: $cj-ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  letter-spacing: 0.2rpx;
}

.record-date {
  flex-shrink: 0;
  font-size: 21rpx;
  color: $cj-text-muted;
}

.record-summary {
  display: block;
  margin-top: 12rpx;
  font-size: 25rpx;
  color: $cj-text-secondary;
  line-height: 1.6;
  overflow-wrap: break-word;
  word-break: break-word;
}

.record-key-grid {
  margin-top: 12rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.record-key-line {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
}

.record-key-label {
  flex-shrink: 0;
  width: 148rpx;
}

.record-key-value {
  flex: 1;
  min-width: 0;
}

.record-summary-note {
  display: block;
  margin-top: 10rpx;
  padding-top: 10rpx;
  border-top: 1rpx solid $cj-border-faint;
  font-size: 22rpx;
  color: $cj-text-muted;
  line-height: 1.55;
}

.load-more {
  padding: 32rpx 0 16rpx;
  text-align: center;
}

.load-more-text {
  font-size: 23rpx;
  color: $cj-text-muted;
}

@import "@/styles/cj-record-kv-fields.scss";
</style>
