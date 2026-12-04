<template>
  <view class="page">
    <view class="head">
      <text class="head-kicker">成长</text>
      <text class="head-title">成长相册</text>
    </view>

    <view v-if="loading && !groups.length" class="empty-card">
      <text class="empty-title">加载中…</text>
    </view>
    <view v-else-if="!groups.length" class="empty-card">
      <text class="empty-title">还没有照片</text>
      <text class="empty-desc">在宝宝记录里上传检查单、日常照片后，会自动出现在这里。</text>
      <button class="main-btn" @click="goTimeline">去看时间线</button>
    </view>
    <view v-else class="album-content">
      <view v-for="group in groups" :key="group.type" class="album-group">
        <view class="group-heading">
          <text class="group-title">{{ typeLabel(group.type) }}</text>
          <text class="group-caption">{{ group.next_cursor ? '已加载 ' : '' }}{{ group.records.length }} 条记录</text>
        </view>
        <scroll-view class="photo-scroll" scroll-x :show-scrollbar="false" @scrolltolower="loadMore(group)" :lower-threshold="50">
        <view class="photo-wall">
          <view v-for="record in group.records" :key="record.id" class="cell">
            <view class="cover" @click="previewAt(record)">
              <image class="thumb" :src="record.thumb_url || record.url" mode="aspectFill" />
              <text v-if="record.photo_count > 1" class="photo-count">{{ record.photo_count }} 张</text>
            </view>
            <view class="cell-meta">
              <text class="cell-date">{{ formatDateTime(record.occurred_at).slice(0, 10) }}</text>
              <text class="cell-link" @click="openRecord(record.id)">查看记录 ›</text>
            </view>
          </view>
          <view v-if="group.next_cursor" class="scroll-more" @click="loadMore(group)">{{ group.loading ? "加载中…" : "滑动加载更多 ›" }}</view>
        </view>
        </scroll-view>
      </view>
    </view>

  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { apiListAttachments, apiListAlbumRecords, type AlbumRecordPage } from "@/api/chuyaji";
import { useSessionStore } from "@/store/session";
import { BABY_TEMPLATES } from "@/utils/recordTypes";
import { formatDateTime } from "@/utils/datetime";

const session = useSessionStore();
const babyId = ref(0);
type AlbumGroup = AlbumRecordPage & { loading: boolean };
const groups = ref<AlbumGroup[]>([]);
const loading = ref(false);

onLoad((query: Record<string, string | undefined>) => {
  session.load();
  babyId.value = Number(query.baby_id || session.babyId || 0);
});

onShow(() => {
  if (!babyId.value) return;
  void load();
});

function typeLabel(recordType: string) {
  const hit =
    BABY_TEMPLATES.postnatal.find((t) => t.value === recordType) ||
    BABY_TEMPLATES.prenatal.find((t) => t.value === recordType);
  return hit?.label || recordType;
}

async function load() {
  if (!babyId.value) return;
  loading.value = true;
  groups.value = [];
  try {
    const res = await apiListAlbumRecords(babyId.value);
    groups.value = res.groups.map((group) => ({ ...group, loading: false }));
  } catch (error) {
    console.error(error);
    uni.showToast({ title: "加载失败", icon: "none" });
  } finally {
    loading.value = false;
  }
}

async function loadMore(group: AlbumGroup) {
  if (!group.next_cursor || group.loading) return;
  group.loading = true;
  try {
    const res = await apiListAlbumRecords(babyId.value, group.type, group.next_cursor);
    const page = res.groups[0];
    if (page) {
      group.records.push(...page.records);
      group.next_cursor = page.next_cursor;
    }
  } catch (error) {
    console.error(error);
    uni.showToast({ title: "加载失败，请重试", icon: "none" });
  } finally {
    group.loading = false;
  }
}

async function previewAt(record: AlbumRecordPage["records"][number]) {
  try {
    const res = await apiListAttachments(record.id);
    const urls = res.items.map((item) => item.url);
    if (urls.length) uni.previewImage({ urls, current: record.url });
  } catch (error) {
    console.error(error);
    uni.showToast({ title: "照片加载失败", icon: "none" });
  }
}

function openRecord(recordId: number) {
  uni.navigateTo({ url: `/pages/baby/record-edit?id=${recordId}&baby_id=${babyId.value}` });
}

function goTimeline() {
  if (!babyId.value) return;
  uni.navigateTo({ url: `/pages/baby/record-list?baby_id=${babyId.value}` });
}
</script>

<style lang="scss" scoped>
.page {
  padding: $cj-page-pad-y $cj-page-pad-x 80rpx;
}

.head {
  margin-bottom: $cj-gap-lg;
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

.empty-card {
  background: $cj-surface;
  border: 1rpx solid $cj-border-faint;
  border-radius: $cj-radius-xl;
  box-shadow: $cj-shadow-card;
  padding: 28rpx;
}

.empty-title {
  display: block;
  color: $cj-ink;
  font-size: 30rpx;
  font-weight: $cj-fw-display;
}

.empty-desc {
  display: block;
  margin-top: 10rpx;
  color: $cj-text-secondary;
  font-size: 25rpx;
  line-height: 1.65;
}

.main-btn {
  margin-top: $cj-gap-md;
  border-radius: $cj-radius-pill !important;
  background: linear-gradient(160deg, $cj-primary-gradient-top 0%, $cj-primary-dark 100%) !important;
  color: #fffefb !important;
  border: none !important;
}

.album-group { margin-bottom: 36rpx; }
.group-heading { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 16rpx; }
.group-title { font-size: 30rpx; font-weight: $cj-fw-display; color: $cj-ink; }
.group-caption { font-size: 21rpx; color: $cj-text-muted; }
.photo-scroll { width: 100%; white-space: nowrap; }
.photo-wall { display: inline-flex; gap: 12rpx; }
.scroll-more { display: flex; align-items: center; justify-content: center; width: 150rpx; flex-shrink: 0; font-size: 21rpx; color: $cj-text-muted; }
.cell { width: 205rpx; flex-shrink: 0; min-width: 0; overflow: hidden; border-radius: $cj-radius-lg; background: $cj-surface; }
.cover { position: relative; }
.photo-count { position: absolute; right: 8rpx; bottom: 8rpx; padding: 3rpx 10rpx; border-radius: 20rpx; background: rgba(0, 0, 0, .55); color: #fff; font-size: 19rpx; }
.thumb { display: block; width: 100%; height: 205rpx; background: $cj-surface-2; }
.cell-meta { padding: 10rpx 10rpx 12rpx; }
.cell-date { display: block; font-size: 18rpx; color: $cj-text-muted; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cell-link { display: inline-block; margin-top: 6rpx; padding: 4rpx 0; font-size: 21rpx; color: $cj-primary-dark; }

.more-wrap {
  margin-top: $cj-gap-lg;
}

.ghost-btn {
  width: 100%;
  border-radius: $cj-radius-pill !important;
  background: $cj-surface-2 !important;
  color: $cj-text !important;
  border: 1rpx solid $cj-border-faint !important;
}
</style>
