<template>
  <view v-if="!ready" class="page" />
  <view v-else-if="simpleMode" class="page simple">
    <text class="simple-title">{{ pageTitle }}</text>
    <view v-if="feedingHint" class="count-hint">
      <text class="count-hint-text">{{ feedingHint }}</text>
    </view>

    <view class="field">
      <text class="lab">发生日期</text>
      <picker mode="date" :value="occurredAt" @change="onOccurredAtChange">
        <view :class="['picker-input', !occurredAt && 'is-placeholder']">{{ occurredAt || "请选择日期" }}</view>
      </picker>
    </view>
    <view class="field">
      <text class="lab">发生时间</text>
      <picker mode="time" :value="occurredTime" @change="onOccurredTimeChange">
        <view class="picker-input">{{ occurredTime || "请选择时间" }}</view>
      </picker>
    </view>

    <view v-for="field in visibleFields" :key="field.key" class="field">
      <text class="lab">
        {{ field.label }}<text v-if="field.unit" class="unit-text">（{{ field.unit }}）</text><text v-if="isOptionalField(field)" class="opt-tag">选填</text>
      </text>
      <template v-if="field.type === 'select'">
        <view class="chip-row">
          <view
            v-for="opt in field.options || []"
            :key="opt.value"
            :class="['chip', extras[field.key] === opt.value && 'chip--on']"
            @click="extras[field.key] = opt.value"
          >
            {{ opt.label }}
          </view>
        </view>
      </template>
      <template v-else-if="field.type === 'date'">
        <picker mode="date" :value="extras[field.key] || ''" @change="(e) => extras[field.key] = e.detail.value">
          <view :class="['picker-input', !extras[field.key] && 'is-placeholder']">{{ extras[field.key] || "请选择日期" }}</view>
        </picker>
      </template>
      <template v-else>
        <view v-if="quickValuesFor(field).length" class="chip-row">
          <view
            v-for="v in quickValuesFor(field)"
            :key="v"
            :class="['chip', extras[field.key] === String(v) && 'chip--on']"
            @click="extras[field.key] = String(v)"
          >
            {{ v }}
          </view>
        </view>
        <input
          v-model="extras[field.key]"
          class="input"
          :type="field.type === 'number' ? 'digit' : 'text'"
          :placeholder="field.placeholder || ''"
          confirm-type="done"
        />
      </template>
    </view>

    <view class="field">
      <text class="lab">图片<text class="opt-tag">选填</text></text>
      <view class="quick-photos">
        <view v-for="(item, idx) in displayPhotos" :key="item.key" class="quick-photo">
          <image class="quick-photo-img" :src="item.src" mode="aspectFill" @click="previewPhoto(idx)" />
          <view class="quick-photo-remove" @click.stop="removePhoto(item)">
            <text class="quick-photo-remove-x">×</text>
          </view>
        </view>
        <view class="quick-photo-add" @click="pickImages('camera')"><text class="quick-photo-add-text">拍照</text></view>
        <view class="quick-photo-add" @click="pickImages('album')"><text class="quick-photo-add-text">相册</text></view>
      </view>
    </view>

    <view class="field">
      <text class="lab">备注<text class="opt-tag">选填</text></text>
      <input v-model="note" class="input" placeholder="补充一句话" confirm-type="done" />
    </view>

    <view v-if="session.canWrite" class="simple-actions">
      <button class="main-btn" :loading="loading" @click="save">保存</button>
      <button v-if="recordId" class="delete-link" :loading="deleting" @click="onDelete">删除这条记录</button>
    </view>
    <view v-else class="readonly-tip"><text>当前为只读成员，无法保存记录。</text></view>
  </view>

  <view v-else class="page">
    <view class="head">
      <text class="head-title">{{ pageTitle }}</text>
      <text v-if="currentTemplate?.mode === 'standard' && currentTemplate?.summaryPlaceholder" class="head-desc">
        {{ currentTemplate.summaryPlaceholder }}
      </text>
    </view>

    <view v-if="!recordId" class="section">
      <text class="section-label">阶段与类型</text>
      <view class="phase-type-stack">
        <picker :range="phaseLabels" :value="phaseIndex" @change="onPhase">
          <view class="picker-line">
            <text class="picker-k">阶段</text>
            <text class="picker-v">{{ phase === "prenatal" ? "怀孕期" : "成长期" }}</text>
          </view>
        </picker>
        <picker :range="typeLabels" :value="typeIndex" @change="onType">
          <view class="picker-line">
            <text class="picker-k">类型</text>
            <text class="picker-v">{{ currentTypeLabel }}</text>
          </view>
        </picker>
      </view>
    </view>

    
    <view class="section">
      <text class="section-label">日期</text>
      <view class="field">
        <text class="lab">发生日期</text>
        <picker mode="date" :value="occurredAt" @change="onOccurredAtChange">
          <view :class="['picker-input', !occurredAt && 'is-placeholder']">{{ occurredAt || "请选择日期" }}</view>
        </picker>
      </view>
      <view class="field">
        <text class="lab">发生时间</text>
        <picker mode="time" :value="occurredTime" @change="onOccurredTimeChange">
          <view class="picker-input">{{ occurredTime || "请选择时间" }}</view>
        </picker>
      </view>
    </view>

    
    <view v-if="visibleFields.length" class="section">
      <text class="section-label">填写内容</text>
      <view v-for="field in visibleFields" :key="field.key" class="field">
        <text class="lab">
          {{ field.label }}<text v-if="field.unit" class="unit-text">（{{ field.unit }}）</text><text v-if="isOptionalField(field)" class="opt-tag">选填</text>
        </text>

        <template v-if="field.type === 'select'">
          <view class="chip-row">
            <view
              v-for="opt in field.options || []"
              :key="opt.value"
              :class="['chip', extras[field.key] === opt.value && 'chip--on']"
              @click="extras[field.key] = opt.value"
            >
              {{ opt.label }}
            </view>
          </view>
        </template>

        <template v-else-if="field.type === 'date'">
          <picker mode="date" :value="extras[field.key] || ''" @change="(e) => extras[field.key] = e.detail.value">
            <view :class="['picker-input', !extras[field.key] && 'is-placeholder']">{{ extras[field.key] || "请选择日期" }}</view>
          </picker>
        </template>

        <template v-else>
          <view v-if="quickValuesFor(field).length" class="chip-row">
            <view
              v-for="v in quickValuesFor(field)"
              :key="v"
              :class="['chip', extras[field.key] === String(v) && 'chip--on']"
              @click="extras[field.key] = String(v)"
            >
              {{ v }}
            </view>
          </view>
          <input
            v-model="extras[field.key]"
            class="input"
            :type="field.type === 'number' ? 'digit' : 'text'"
            :placeholder="field.placeholder || ''"
          />
        </template>
      </view>
    </view>

    <view v-if="currentTemplate?.mode === 'standard'" class="section">
      <text class="section-label">摘要</text>
      <view class="field">
        <textarea
          v-model="summary"
          class="area area--compact"
          :placeholder="currentTemplate?.summaryPlaceholder || '一句话描述今天发生了什么'"
        />
      </view>
    </view>

    <view class="section">
      <text class="section-label">备注</text>
      <view class="field">
        <input v-model="note" class="input" placeholder="可选，补充一句话" />
      </view>
    </view>

    <view class="section">
      <text class="section-label">图片补充</text>
      <text v-if="currentTemplate?.attachmentHint" class="section-hint">{{ currentTemplate.attachmentHint }}</text>
      <text v-else class="section-hint">可选，点击图片可全屏预览</text>
      <view v-if="!displayPhotos.length" class="photo-placeholder">暂无图片，可点击下方添加。</view>
      <view v-else class="photo-grid">
        <view v-for="(item, idx) in displayPhotos" :key="item.key" class="photo-cell">
          <image class="photo-img" :src="item.src" mode="aspectFill" @click="previewPhoto(idx)" />
          <view class="photo-remove" @click.stop="removePhoto(item)">
            <text class="photo-remove-x">×</text>
          </view>
        </view>
      </view>
      <view class="photo-actions">
        <button class="add-photo-btn" @click="pickImages('camera')">拍照</button>
        <button class="add-photo-btn" @click="pickImages('album')">从相册选择</button>
      </view>
    </view>

    <view v-if="session.canWrite" :class="['bottom-actions', !recordId && 'bottom-actions--solo']">
      <button class="main-btn" :loading="loading" @click="save">保存记录</button>
      <button v-if="recordId" class="delete-btn" :loading="deleting" @click="onDelete">删除</button>
    </view>
    <view v-else class="readonly-tip"><text>当前为只读成员，无法保存记录。</text></view>
  </view>
</template>

<script setup lang="ts">
import { onLoad } from "@dcloudio/uni-app";
import { computed, reactive, ref, watch } from "vue";
import {
  apiBabyDashboard, apiCreateRecord, apiDeleteAttachment, apiDeleteRecord, apiGetRecord, apiLatestRecord, apiListAttachments, apiPatchRecord,
  type AttachmentItem,
} from "@/api/chuyaji";
import { uploadRecordAttachment } from "@/api/upload";
import { ensureImageUnderMaxBytes } from "@/utils/imageCompress";
import { resolvePublicMediaUrl } from "@/utils/mediaUrl";
import { ACTIVE_POSTNATAL_TYPES, BABY_TEMPLATES, labelForType, type RecordTemplate, type TemplateField } from "@/utils/recordTypes";
import { useSessionStore } from "@/store/session";
import { shanghaiParts, shanghaiWallClockToISO } from "@/utils/datetime";

const session = useSessionStore();

/** 成长期日常记录：同一张表单，不选阶段和类型 */
const SIMPLE_RECORD_TYPES = new Set(["feeding", "diaper", "diaper_change", "growth", "development", "illness"]);

const babyId = ref(0);
const recordId = ref(0);
const phase = ref<"prenatal" | "postnatal">("prenatal");
const recordType = ref("prenatal_checkup");
const occurredAt = ref("");
const occurredTime = ref("");
const summary = ref("");
const loading = ref(false);
const ready = ref(false);
const feedingTodayCount = ref(0);
const deleting = ref(false);
const note = ref("");
const extras = reactive<Record<string, string>>({});
const serverAttachments = ref<AttachmentItem[]>([]);
const pendingPaths = ref<{ key: string; path: string }[]>([]);

type DisplayPhoto =
  | { key: string; kind: "server"; id: number; src: string }
  | { key: string; kind: "pending"; src: string; path: string };

const displayPhotos = computed<DisplayPhoto[]>(() => {
  const server: DisplayPhoto[] = serverAttachments.value.map((a) => ({
    key: `s-${a.id}`, kind: "server" as const, id: a.id,
    src: resolvePublicMediaUrl((a.thumb_url?.trim()) || a.url),
  }));
  const local: DisplayPhoto[] = pendingPaths.value.map((p) => ({
    key: p.key, kind: "pending" as const, src: p.path, path: p.path,
  }));
  return [...server, ...local];
});

/** 新建时成长期只暴露三个日常类型；编辑历史记录时把当前类型补回列表 */
const typeOptions = computed<RecordTemplate[]>(() => {
  const all = BABY_TEMPLATES[phase.value];
  if (phase.value === "prenatal") return all;
  const allowed: readonly string[] = ACTIVE_POSTNATAL_TYPES;
  const list = all.filter((t) => allowed.includes(t.value));
  const current = all.find((t) => t.value === recordType.value);
  if (current && !allowed.includes(current.value)) list.unshift(current);
  return list;
});

const phaseLabels = ["怀孕期", "成长期"];
const phaseIndex = computed(() => (phase.value === "prenatal" ? 0 : 1));
const typeLabels = computed(() => typeOptions.value.map((t) => t.label));
const typeIndex = computed(() => {
  const idx = typeOptions.value.findIndex((t) => t.value === recordType.value);
  return idx >= 0 ? idx : 0;
});
const currentTypeLabel = computed(() => labelForType(phase.value, recordType.value));

const currentTemplate = computed<RecordTemplate | undefined>(() =>
  BABY_TEMPLATES[phase.value].find((t) => t.value === recordType.value)
);

const pageTitle = computed(() => currentTemplate.value?.label || "宝宝记录");
const simpleMode = computed(() => phase.value === "postnatal" && SIMPLE_RECORD_TYPES.has(recordType.value));
const feedingHint = computed(() => {
  if (!simpleMode.value || recordType.value !== "feeding" || recordId.value) return "";
  return `今日第 ${feedingTodayCount.value + 1} 次喂养`;
});

const recommendedFields = computed(() => currentTemplate.value?.recommendedFields ?? []);
const optionalFields = computed(() => currentTemplate.value?.optionalFields ?? []);
/** 必填 + 选填平铺展示，不做折叠 */
const visibleFields = computed<TemplateField[]>(() => [
  ...recommendedFields.value,
  ...optionalFields.value,
].filter((field) => {
  if (recordType.value !== "feeding") return true;
  if (field.key === "feeding_method") return extras.feeding_type === "breast";
  if (field.key === "duration_min") return extras.feeding_type === "breast" && extras.feeding_method === "direct";
  return true;
}));

function isOptionalField(field: TemplateField): boolean {
  return optionalFields.value.some((f) => f.key === field.key);
}

/** 数值字段的常用值，点一下直接填入，避免手动键盘输入 */
const QUICK_VALUES: Record<string, number[]> = {
  amount_ml: [60, 90, 120, 150, 180],
  times: [1, 2, 3, 4, 5],
  temperature_celsius: [37, 37.5, 38, 38.5],
};

function quickValuesFor(field: TemplateField): number[] {
  if (field.type !== "number") return [];
  return QUICK_VALUES[field.key] || [];
}

function selectIndex(field: TemplateField): number {
  const opts = field.options || [];
  const idx = opts.findIndex((o) => o.value === extras[field.key]);
  return idx >= 0 ? idx : 0;
}

function selectLabel(field: TemplateField): string {
  const opts = field.options || [];
  const hit = opts.find((o) => o.value === extras[field.key]);
  return hit ? hit.label : "";
}

function onSelectChange(field: TemplateField, event: { detail: { value: string } }) {
  const opts = field.options || [];
  const opt = opts[Number(event.detail.value)];
  if (opt) extras[field.key] = opt.value;
}

watch(
  () => phase.value,
  () => {
    recordType.value = BABY_TEMPLATES[phase.value][0].value;
    for (const key of Object.keys(extras)) delete extras[key];
  },
  { flush: "sync" }
);

watch(
  () => recordType.value,
  () => {
    for (const key of Object.keys(extras)) delete extras[key];
  },
  { flush: "sync" }
);

onLoad(async (query: Record<string, string | undefined>) => {
  babyId.value = Number(query.baby_id || 0);
  recordId.value = Number(query.id || 0);
  if (query.phase === "prenatal" || query.phase === "postnatal") phase.value = query.phase;
  if (query.type) recordType.value = query.type;
  const nowParts = shanghaiParts(new Date());
  if (nowParts) {
    const pad = (n: number) => String(n).padStart(2, "0");
    occurredAt.value = `${nowParts.y}-${pad(nowParts.m)}-${pad(nowParts.d)}`;
    occurredTime.value = `${pad(nowParts.hh)}:${pad(nowParts.mm)}`;
  }
  if (recordId.value) {
    await loadExisting();
  } else {
    await loadPreset(query.prefill);
    if (recordType.value === "feeding" && babyId.value) {
      try {
        const data = await apiBabyDashboard(babyId.value, 1, 1);
        feedingTodayCount.value = data.daily_summary?.feeding?.count ?? 0;
      } catch (error) {
        console.error(error);
      }
    }
  }
  ready.value = true;
});

function onPhase(event: { detail: { value: string } }) {
  phase.value = Number(event.detail.value) === 0 ? "prenatal" : "postnatal";
}

function onType(event: { detail: { value: string } }) {
  const next = typeOptions.value[Number(event.detail.value)]?.value;
  if (next) recordType.value = next;
}

function onOccurredAtChange(event: { detail: { value: string } }) {
  occurredAt.value = event.detail.value || "";
}

function onOccurredTimeChange(event: { detail: { value: string } }) {
  occurredTime.value = event.detail.value || "";
}

async function loadExisting() {
  try {
    const item = await apiGetRecord(recordId.value);
    phase.value = item.phase;
    recordType.value = item.record_type;
    const occurred = shanghaiParts(item.occurred_at);
    if (!occurred) {
      occurredAt.value = item.occurred_at.slice(0, 10);
      occurredTime.value = "00:00";
    } else {
      const pad = (n: number) => String(n).padStart(2, "0");
      occurredAt.value = `${occurred.y}-${pad(occurred.m)}-${pad(occurred.d)}`;
      occurredTime.value = `${pad(occurred.hh)}:${pad(occurred.mm)}`;
    }
    summary.value = item.summary || "";
    const pl = item.payload || {};
    for (const key of Object.keys(extras)) delete extras[key];
    note.value = String((pl as Record<string, unknown>).note || "");
    for (const [key, val] of Object.entries(pl)) {
      if (key === "note") continue;
      if (val != null && val !== "") extras[key] = String(val);
    }
    pendingPaths.value = [];
    const att = await apiListAttachments(recordId.value);
    serverAttachments.value = att.items || [];
  } catch (error) {
    console.error(error);
    uni.showToast({ title: "加载失败", icon: "none" });
  }
}

async function loadPreset(prefill?: string) {
  const storageKey = "chuyaji_baby_record_prefill";
  let preset: { payload?: Record<string, unknown>; summary?: string } | null = null;
  try {
    preset = uni.getStorageSync(storageKey) as typeof preset;
    uni.removeStorageSync(storageKey);
  } catch {}
  if (!preset && prefill !== "last" && recordType.value === "feeding" && phase.value === "postnatal" && babyId.value) {
    try {
      const latest = await apiLatestRecord(babyId.value, "feeding", "postnatal");
      const payload = latest.item?.payload;
      if (payload) {
        const feedingType = payload.feeding_type;
        const feedingMethod = payload.feeding_method;
        if (typeof feedingType === "string" && ["breast", "formula", "mixed"].includes(feedingType)) extras.feeding_type = feedingType;
        if (feedingType === "breast" && typeof feedingMethod === "string" && ["direct", "bottle"].includes(feedingMethod)) extras.feeding_method = feedingMethod;
      }
    } catch (error) { console.error(error); }
  }
  if (!preset && prefill === "last" && babyId.value && recordType.value) {
    try {
      const latest = await apiLatestRecord(babyId.value, recordType.value, phase.value);
      if (latest.item) preset = { payload: latest.item.payload as Record<string, unknown>, summary: latest.item.summary };
    } catch (error) {
      console.error(error);
    }
  }
  if (!preset?.payload) return;
  for (const key of Object.keys(extras)) delete extras[key];
  note.value = String((preset.payload as Record<string, unknown>).note || "");
  for (const [key, val] of Object.entries(preset.payload)) {
    if (key === "note") continue;
    if (val != null && val !== "") extras[key] = String(val);
  }
  if (currentTemplate.value?.mode === "standard") {
    summary.value = preset.summary || "";
  }
  pendingPaths.value = [];
  serverAttachments.value = [];
}

function buildPayload(): Record<string, unknown> {
  const base: Record<string, unknown> = {};
  const allFields = [...recommendedFields.value, ...optionalFields.value];
  for (const field of allFields) {
    const raw = extras[field.key]?.trim();
    if (!raw) continue;
    const maybeNumber = Number(raw);
    const wantsNumber = field.type === "number";
    base[field.key] = wantsNumber && Number.isFinite(maybeNumber) ? maybeNumber : raw;
  }
  if (recordType.value === "feeding") {
    if (extras.feeding_type !== "breast") delete base.feeding_method;
    if (extras.feeding_type !== "breast" || extras.feeding_method !== "direct") delete base.duration_min;
  }
  const noteText = note.value.trim();
  if (noteText) base.note = noteText;
  return base;
}

function buildSummary(payload: Record<string, unknown>): string {
  // 日常类型（喂养/排便）摘要必须按字段重算，否则改了奶量摘要还是旧的
  if (currentTemplate.value?.autoSummary) return currentTemplate.value.autoSummary(payload);
  if (summary.value.trim()) return summary.value.trim();
  return currentTemplate.value?.label + "已记录";
}

function previewPhoto(index: number) {
  const urls = displayPhotos.value.map((p) =>
    p.kind === "server" ? resolvePublicMediaUrl(serverAttachments.value.find((a) => a.id === p.id)?.url || "") : p.path
  );
  uni.previewImage({ current: urls[index], urls });
}

function pickImages(source: "camera" | "album") {
  const remain = 27 - displayPhotos.value.length;
  if (remain <= 0) { uni.showToast({ title: "图片数量已达上限", icon: "none" }); return; }
  uni.chooseImage({
    count: source === "camera" ? 1 : Math.min(9, remain),
    sourceType: source === "camera" ? ["camera"] : ["album"],
    sizeType: ["original"],
    success: async (res) => {
      for (const path of res.tempFilePaths) {
        try {
          const finalPath = await ensureImageUnderMaxBytes(path);
          pendingPaths.value.push({ key: `p-${Date.now()}-${Math.random().toString(36).slice(2)}`, path: finalPath });
        } catch (e) {
          console.error(e);
          uni.showToast({ title: "图片处理失败", icon: "none" });
        }
      }
    },
  });
}

async function removePhoto(item: DisplayPhoto) {
  if (item.kind === "pending") { pendingPaths.value = pendingPaths.value.filter((p) => p.key !== item.key); return; }
  try {
    await apiDeleteAttachment(item.id);
    serverAttachments.value = serverAttachments.value.filter((a) => a.id !== item.id);
  } catch (error) { console.error(error); uni.showToast({ title: "移除失败", icon: "none" }); }
}

async function uploadPendingForRecord(id: number) {
  let failed = 0;
  for (const item of [...pendingPaths.value]) {
    try { await uploadRecordAttachment(id, item.path); pendingPaths.value = pendingPaths.value.filter((p) => p.key !== item.key); }
    catch (e) { console.error(e); failed++; }
  }
  return failed;
}

async function onDelete() {
  if (!recordId.value) return;
  const ok = await new Promise<boolean>((resolve) => {
    uni.showModal({
      title: "删除记录",
      content: "删除后无法恢复，记录里的图片也会一并删除。",
      confirmColor: "#c96b5c",
      success: (r) => resolve(!!r.confirm),
      fail: () => resolve(false),
    });
  });
  if (!ok) return;
  deleting.value = true;
  try {
    await apiDeleteRecord(recordId.value);
    uni.showToast({ title: "已删除", icon: "success" });
    setTimeout(() => uni.navigateBack({ delta: 1 }), 300);
  } catch (error) {
    console.error(error);
    uni.showToast({ title: "删除失败", icon: "none" });
  } finally {
    deleting.value = false;
  }
}

async function save() {
  if (loading.value) return;
  if (!babyId.value) { uni.showToast({ title: "缺少宝宝档案", icon: "none" }); return; }
  if (!occurredAt.value.trim()) { uni.showToast({ title: "请选择发生日期", icon: "none" }); return; }
  loading.value = true;
  try {
    // 只提交当前模板里的字段，模板已下线的字段不再带回 payload
    const payload = buildPayload();
    const finalSummary = buildSummary(payload);
    const time = occurredTime.value || "00:00";
    const body = {
      phase: phase.value,
      record_type: recordType.value,
      occurred_at: shanghaiWallClockToISO(occurredAt.value, time),
      summary: finalSummary,
      payload,
    };
    if (recordId.value) {
      await apiPatchRecord(recordId.value, body);
      const failed = await uploadPendingForRecord(recordId.value);
      uni.showToast({ title: failed ? `已保存，${failed} 张图片上传失败` : "已保存", icon: failed ? "none" : "success" });
    } else {
      const created = await apiCreateRecord(babyId.value, body);
      const failed = await uploadPendingForRecord(created.id);
      uni.showToast({ title: failed ? `已保存，${failed} 张图片上传失败` : "已保存", icon: failed ? "none" : "success" });
    }
    setTimeout(() => uni.navigateBack(), 250);
  } catch (error) {
    console.error(error);
    uni.showToast({ title: "保存失败", icon: "none" });
  } finally { loading.value = false; }
}
</script>

<style lang="scss" scoped>
.page { padding: $cj-page-pad-y $cj-page-pad-x 64rpx; }

.head { margin-bottom: $cj-gap-lg; padding-top: 4rpx; }
.head-title { display: block; font-size: 42rpx; font-weight: $cj-fw-display; color: $cj-ink; letter-spacing: -0.5rpx; }
.head-desc { display: block; margin-top: $cj-gap-sm; font-size: 25rpx; color: $cj-text-secondary; line-height: 1.65; }

.section {
  background: $cj-surface;
  border-radius: $cj-radius-xl;
  border: 1rpx solid $cj-border-faint;
  box-shadow: $cj-shadow-card;
  padding: 28rpx;
  margin-bottom: $cj-gap-md;
}

.section-label {
  display: block;
  margin-bottom: $cj-gap-md;
  font-size: 21rpx;
  color: $cj-text-muted;
  letter-spacing: 3rpx;
  font-weight: 500;
}

.picker-line, .field { margin-bottom: $cj-gap-md; }
.field:last-child { margin-bottom: 0; }

.phase-type-stack > picker:not(:last-child) {
  display: block;
  margin-bottom: $cj-gap-md;
}

.phase-type-stack .picker-line {
  margin-bottom: 0;
}

.picker-k, .lab {
  display: block;
  margin-bottom: 10rpx;
  font-size: 23rpx;
  color: $cj-text-muted;
  font-weight: 500;
  letter-spacing: 0.3rpx;
}

.unit-text { font-size: 21rpx; }

.picker-v, .input, .picker-input, .area {
  width: 100%;
  box-sizing: border-box;
  background: $cj-surface-2;
  border: 1rpx solid $cj-border-faint;
  border-radius: $cj-radius-md;
  padding: $cj-gap-md;
  color: $cj-text;
  font-size: 28rpx;
}

.input, .picker-v, .picker-input { min-height: 108rpx; line-height: 1.55; padding-top: 26rpx; padding-bottom: 26rpx; }
.picker-v, .picker-input { display: flex; align-items: center; }
.picker-input.is-placeholder { color: $cj-text-muted; }
.area { min-height: 200rpx; line-height: 1.55; padding-top: 28rpx; padding-bottom: 28rpx; }

.section-hint { display: block; margin-top: 8rpx; font-size: 21rpx; color: $cj-text-muted; line-height: 1.5; }

.chip-row { display: flex; flex-wrap: wrap; gap: 12rpx; margin-bottom: 12rpx; }
.chip { padding: 12rpx 26rpx; font-size: 24rpx; color: $cj-text; background: $cj-surface-2; border: 1rpx solid $cj-border-faint; border-radius: $cj-radius-pill; }
.chip--on { color: $cj-primary-dark; border-color: $cj-primary; background: rgba(201, 107, 92, 0.1); font-weight: 500; }
.opt-tag { margin-left: 10rpx; font-size: 19rpx; color: $cj-text-muted; }
.area--compact { min-height: 132rpx; }
.photo-actions { display: flex; gap: 14rpx; }
.photo-actions .add-photo-btn { flex: 1; }

.photo-placeholder { margin-top: $cj-gap-md; padding: 32rpx 0; text-align: center; font-size: 23rpx; color: $cj-text-muted; background: $cj-surface-2; border-radius: $cj-radius-lg; border: 1rpx dashed $cj-border-faint; }
.photo-grid { display: flex; flex-wrap: wrap; gap: 14rpx; margin-top: $cj-gap-md; }
.photo-cell { position: relative; width: calc((100% - 28rpx) / 3); box-sizing: border-box; }
.photo-img { display: block; width: 100%; height: 200rpx; border-radius: $cj-radius-lg; background: $cj-surface-2; }
.photo-remove { position: absolute; top: 6rpx; right: 6rpx; width: 40rpx; height: 40rpx; border-radius: 50%; background: rgba(0,0,0,.4); display: flex; align-items: center; justify-content: center; }
.photo-remove-x { color: #fff; font-size: 30rpx; line-height: 1; }
.add-photo-btn { margin-top: $cj-gap-md; border-radius: $cj-radius-pill !important; background: $cj-surface !important; color: $cj-text !important; border: 1rpx solid $cj-border-faint !important; }

.bottom-actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: stretch;
  gap: 16rpx;
  margin-top: $cj-gap-sm;
}
.bottom-actions .main-btn,
.bottom-actions .delete-btn {
  flex: 1 1 0;
  width: 0 !important;
  min-width: 0;
  box-sizing: border-box;
  margin: 0 !important;
  padding: 0 !important;
  height: 88rpx;
  line-height: 88rpx !important;
  font-size: 28rpx;
}

.delete-btn {
  border-radius: $cj-radius-pill !important;
  background: $cj-danger-bg !important;
  color: $cj-danger-text !important;
  border: 1rpx solid rgba(140, 58, 52, 0.18) !important;
}

.main-btn, .ghost-btn { border-radius: $cj-radius-pill !important; }
.main-btn { margin-top: $cj-gap-sm; background: linear-gradient(160deg, $cj-primary-gradient-top 0%, $cj-primary-dark 100%) !important; color: #fffefb !important; border: none !important; box-shadow: $cj-shadow-soft; }
.ghost-btn { background: $cj-surface !important; color: $cj-text !important; border: 1rpx solid $cj-border-faint !important; }

.simple-title {
  display: block;
  margin-bottom: $cj-gap-lg;
  font-size: 40rpx;
  font-weight: $cj-fw-display;
  color: $cj-ink;
}

.count-hint {
  margin-bottom: $cj-gap-md;
  padding: 16rpx 22rpx;
  background: $cj-surface-2;
  border: 1rpx solid $cj-border-faint;
  border-radius: $cj-radius-md;
}

.count-hint-text {
  font-size: 24rpx;
  color: $cj-primary-dark;
  font-weight: 500;
}

.quick-photos {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.quick-photo {
  position: relative;
  width: 132rpx;
  height: 132rpx;
}

.quick-photo-img {
  width: 132rpx;
  height: 132rpx;
  border-radius: 14rpx;
  background: $cj-surface-2;
}

.quick-photo-remove {
  position: absolute;
  top: 4rpx;
  right: 4rpx;
  width: 34rpx;
  height: 34rpx;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
}

.quick-photo-remove-x {
  color: #fff;
  font-size: 24rpx;
  line-height: 1;
}

.quick-photo-add {
  width: 132rpx;
  height: 132rpx;
  border-radius: 14rpx;
  border: 1rpx dashed $cj-border-light;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $cj-surface;
}

.quick-photo-add-text {
  font-size: 22rpx;
  color: $cj-text-secondary;
}

.simple-actions {
  margin-top: $cj-gap-lg;
}

.simple-actions .main-btn {
  margin-top: 0;
}

.delete-link {
  margin-top: 20rpx;
  background: transparent !important;
  color: $cj-danger-text !important;
  border: none !important;
  font-size: 26rpx;
}

.delete-link::after {
  border: none;
}

.readonly-tip {
  margin-top: $cj-gap-md;
  font-size: 24rpx;
  color: $cj-text-muted;
  text-align: center;
}
</style>
