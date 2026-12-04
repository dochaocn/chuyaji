<template>
  <view class="page">
    <view class="page-head">
      <text class="head-kicker">就诊</text>
      <text class="head-title">近 3 天近况</text>
      <text class="head-sub">{{ headSub }}</text>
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
    const today = shanghaiYmd(new Date());
    const from = shanghaiAddDays(today, -2);
    const records = await loadRecords(from, today);
    brief.value = buildVisitBrief(nickname.value, new Date(), records);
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
    await copyToClipboard(brief.value.text);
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
