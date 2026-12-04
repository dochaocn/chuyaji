<template>
  <view class="page">
    <view class="page-head">
      <text class="head-kicker">就诊</text>
      <text class="head-title">就诊近况</text>
      <text class="head-sub">{{ headSub }}</text>
    </view>

    <view class="range-switch">
      <button v-for="days in [3, 7]" :key="days" :class="['range-btn', rangeDays === days && 'range-btn--active']" @click="selectRange(days as 3 | 7)">近 {{ days }} 天</button>
    </view>

    <view v-if="loading" class="panel">
      <text class="empty">加载中…</text>
    </view>
    <view v-else-if="errorText" class="panel">
      <text class="empty">{{ errorText }}</text>
    </view>
    <template v-else>
      <view v-for="day in brief?.days" :key="day.date" class="panel">
        <text class="day-title">{{ day.title }}</text>
        <view v-for="line in day.lines" :key="line.label" class="line">
          <text class="line-label">{{ line.label }}</text>
          <text class="line-value">{{ line.value }}</text>
        </view>
      </view>
      <view class="panel">
        <text class="day-title">想问医生的问题<text class="optional">选填</text></text>
        <textarea v-model="questions" class="editor questions" :maxlength="-1" auto-height placeholder="写下想咨询的问题" />
      </view>
      <view class="panel">
        <text class="day-title">复制内容预览与编辑</text>
        <textarea v-model="editableText" class="editor preview" :maxlength="-1" auto-height />
        <text class="editor-hint">可直接修改摘要，问题会在复制时附在末尾。</text>
      </view>
      <view class="action-row">
        <button class="action-btn action-btn--ghost" @click="goNewIllness">记一次生病</button>
        <button class="action-btn" @click="copyBrief">复制近况</button>
      </view>
      <text class="hint">复制后可粘贴发给家人或医生。</text>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { apiGetBaby, apiListRecords, type RecordItem } from "@/api/chuyaji";
import { copyToClipboard } from "@/utils/export";
import { shanghaiAddDays, shanghaiYmd } from "@/utils/datetime";
import { buildVisitBrief, type VisitBrief } from "@/utils/visitBrief";
import { useSessionStore } from "@/store/session";

const session = useSessionStore();
const babyId = ref(0);
const nickname = ref("");
const loading = ref(true);
const errorText = ref("");
const brief = ref<VisitBrief | null>(null);
const rangeDays = ref<3 | 7>(3);
const questions = ref("");
const drafts = ref<Record<3 | 7, string>>({ 3: "", 7: "" });
const generated = ref<Record<3 | 7, string>>({ 3: "", 7: "" });
const briefs = ref<Partial<Record<3 | 7, VisitBrief>>>({});
const editableText = computed({
  get: () => drafts.value[rangeDays.value],
  set: (value: string) => { drafts.value[rangeDays.value] = value; },
});

function selectRange(days: 3 | 7) {
  rangeDays.value = days;
  brief.value = briefs.value[days] || null;
}

const headSub = computed(() => {
  const name = nickname.value.trim();
  const range = brief.value?.rangeLabel || "";
  return [name, range].filter(Boolean).join(" · ");
});

onLoad((query: Record<string, string | undefined>) => {
  session.load();
  babyId.value = Number(query.baby_id || session.babyId || 0);
});

onShow(() => {
  void load();
});

function goNewIllness() {
  if (!babyId.value) return;
  uni.navigateTo({
    url: `/pages/baby/record-edit?baby_id=${babyId.value}&phase=postnatal&type=illness`,
  });
}

async function loadRecords(from: string, to: string) {
  const all: RecordItem[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await apiListRecords(babyId.value, {
      limit: 100,
      cursor,
      phase: "postnatal",
      from,
      to,
    });
    all.push(...(page.items || []));
    if (!page.next_cursor) break;
    cursor = page.next_cursor;
  }
  return all;
}

async function load() {
  if (!babyId.value) {
    loading.value = false;
    errorText.value = "缺少宝宝档案";
    return;
  }
  loading.value = true;
  errorText.value = "";
  try {
    const baby = await apiGetBaby(babyId.value);
    nickname.value = baby.nickname || "";
    const now = new Date();
    const today = shanghaiYmd(now);
    const from = shanghaiAddDays(today, -6);
    const records = await loadRecords(from, today);
    for (const days of [3, 7] as const) {
      const next = buildVisitBrief(nickname.value, now, records, days);
      if (drafts.value[days] === generated.value[days]) drafts.value[days] = next.text;
      generated.value[days] = next.text;
      briefs.value[days] = next;
    }
    brief.value = briefs.value[rangeDays.value] || null;
  } catch (error) {
    console.error(error);
    errorText.value = "加载失败";
  } finally {
    loading.value = false;
  }
}

async function copyBrief() {
  if (!brief.value) return;
  try {
    const questionText = questions.value.trim();
    const content = [editableText.value.trim(), questionText ? `想问医生的问题\n${questionText}` : ""].filter(Boolean).join("\n\n");
    if (!content) { uni.showToast({ title: "请先填写内容", icon: "none" }); return; }
    await copyToClipboard(content);
    uni.showToast({ title: "已复制", icon: "none" });
  } catch (error) {
    console.error(error);
    uni.showToast({ title: "复制失败", icon: "none" });
  }
}
</script>

<style lang="scss" scoped>
.page {
  padding: $cj-page-pad-y $cj-page-pad-x 64rpx;
}

.page-head {
  margin-bottom: $cj-gap-md;
  padding-top: 4rpx;
}

.head-kicker {
  display: block;
  font-size: 21rpx;
  letter-spacing: 5rpx;
  color: $cj-mint;
  margin-bottom: 8rpx;
  font-weight: 500;
}

.head-title {
  display: block;
  font-size: 40rpx;
  color: $cj-ink;
  font-weight: $cj-fw-display;
  letter-spacing: -0.5rpx;
}

.head-sub {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $cj-text-secondary;
}

.range-switch { display: flex; gap: 12rpx; margin-bottom: $cj-gap-md; }
.range-btn { flex: 1; margin: 0; font-size: 25rpx; color: $cj-text-secondary; background: $cj-surface; border-radius: $cj-radius-pill; }
.range-btn::after { border: none; }
.range-btn--active { color: #fffefb; background: $cj-primary-dark; }
.optional { margin-left: 12rpx; font-size: 21rpx; font-weight: 400; color: $cj-text-muted; }
.editor { box-sizing: border-box; width: 100%; min-height: 100rpx; padding: 18rpx; font-size: 25rpx; line-height: 1.6; color: $cj-text; background: $cj-surface-2; border-radius: $cj-radius-lg; }
.preview { min-height: 220rpx; white-space: pre-wrap; }
.editor-hint { display: block; margin-top: 12rpx; font-size: 21rpx; color: $cj-text-muted; }

.panel {
  background: $cj-surface;
  border: 1rpx solid $cj-border-faint;
  border-radius: $cj-radius-xl;
  box-shadow: $cj-shadow-card;
  padding: 26rpx $cj-gap-md;
  margin-bottom: $cj-gap-md;
}

.day-title {
  display: block;
  margin-bottom: 16rpx;
  font-size: 30rpx;
  font-weight: $cj-fw-display;
  color: $cj-ink;
}

.line {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 10rpx 0;
}

.line-label {
  flex: 0 0 72rpx;
  font-size: 24rpx;
  color: $cj-text-muted;
}

.line-value {
  flex: 1;
  min-width: 0;
  font-size: 26rpx;
  line-height: 1.5;
  color: $cj-text;
}

.empty {
  font-size: 26rpx;
  color: $cj-text-secondary;
}

.action-row {
  display: flex;
  gap: 16rpx;
  margin-top: 8rpx;
}

.action-btn {
  flex: 1;
  margin: 0;
  padding: 20rpx 0;
  font-size: 28rpx;
  line-height: 1.4;
  color: #fffefb;
  background: linear-gradient(160deg, $cj-primary-gradient-top 0%, $cj-primary-dark 100%);
  border-radius: $cj-radius-pill;
  box-shadow: $cj-shadow-soft;

  &::after {
    border: none;
  }
}

.action-btn--ghost {
  color: $cj-primary-dark;
  background: $cj-surface;
  border: 1rpx solid $cj-border;
  box-shadow: none;
}

.hint {
  display: block;
  margin-top: 16rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: $cj-text-muted;
  text-align: center;
}
</style>
