export type TemplateField = {
  key: string;
  label: string;
  placeholder?: string;
  type: "text" | "number" | "date" | "select";
  unit?: string;
  options?: { value: string; label: string }[];
};

export type RecordTemplate = {
  value: string;
  label: string;
  entryLabel: string;
  mode: "quick" | "standard";
  recommendedFields: TemplateField[];
  optionalFields: TemplateField[];
  summaryPlaceholder?: string;
  autoSummary?: (payload: Record<string, unknown>) => string;
  attachmentHint?: string;
  metricKeys?: string[];
};

const nextTimeField: TemplateField = { key: "next_time", label: "下次时间", type: "date" };

const prenatalTemplates: RecordTemplate[] = [
  {
    value: "prenatal_checkup",
    label: "产检",
    entryLabel: "产检",
    mode: "standard",
    recommendedFields: [
      { key: "gestational_weeks", label: "孕周", type: "number", placeholder: "例如 24", unit: "周" },
      { key: "doctor_advice", label: "医生建议", type: "text", placeholder: "医生有什么特别叮嘱？" },
      { key: "next_time", label: "下次时间", type: "date" },
    ],
    optionalFields: [
      { key: "hospital", label: "医院", type: "text", placeholder: "可选" },
      { key: "items", label: "检查项目", type: "text", placeholder: "例如：血常规、B超" },
      { key: "result", label: "检查结果", type: "text", placeholder: "总体结论" },
    ],
    summaryPlaceholder: "今天产检结果如何？有没有医生特别提醒？",
    attachmentHint: "可上传检查单、报告单",
  },
  {
    value: "ultrasound",
    label: "B 超",
    entryLabel: "B 超",
    mode: "standard",
    recommendedFields: [
      { key: "gestational_weeks", label: "孕周", type: "number", placeholder: "例如 20", unit: "周" },
      { key: "estimated_weight_g", label: "胎儿估重", type: "number", placeholder: "例如 300", unit: "g" },
      { key: "doctor_conclusion", label: "医生结论", type: "text", placeholder: "总体情况如何？" },
    ],
    optionalFields: [
      { key: "hospital", label: "医院", type: "text", placeholder: "可选" },
      { key: "bpd_mm", label: "BPD", type: "number", placeholder: "mm", unit: "mm" },
      { key: "hc_mm", label: "HC", type: "number", placeholder: "mm", unit: "mm" },
      { key: "ac_mm", label: "AC", type: "number", placeholder: "mm", unit: "mm" },
      { key: "fl_mm", label: "FL", type: "number", placeholder: "mm", unit: "mm" },
      { key: "fhr", label: "胎心", type: "number", placeholder: "次/分", unit: "次/分" },
      nextTimeField,
    ],
    summaryPlaceholder: "B 超整体情况如何？",
    attachmentHint: "可上传 B 超单、影像照片",
  },
  {
    value: "screening",
    label: "筛查",
    entryLabel: "筛查",
    mode: "standard",
    recommendedFields: [
      { key: "type", label: "筛查类型", type: "text", placeholder: "例如唐筛、无创DNA" },
      { key: "conclusion", label: "结论", type: "text", placeholder: "低风险 / 高风险 / 阴性" },
    ],
    optionalFields: [
      { key: "risk_hint", label: "风险提示", type: "text", placeholder: "如有特殊风险提示" },
      { key: "doctor_advice", label: "医生建议", type: "text", placeholder: "后续建议" },
      nextTimeField,
    ],
    summaryPlaceholder: "筛查结果和医生建议是什么？",
    attachmentHint: "可上传报告单",
  },
  {
    value: "ultrasound_4d",
    label: "四维",
    entryLabel: "四维",
    mode: "standard",
    recommendedFields: [
      { key: "gestational_weeks", label: "孕周", type: "number", placeholder: "例如 24", unit: "周" },
      { key: "doctor_conclusion", label: "医生结论", type: "text", placeholder: "结构筛查 / 总体情况" },
    ],
    optionalFields: [
      { key: "hospital", label: "医院", type: "text", placeholder: "可选" },
      { key: "estimated_weight_g", label: "胎儿估重", type: "number", placeholder: "例如 800", unit: "g" },
      { key: "note", label: "备注", type: "text", placeholder: "例如面部成像、配合度等" },
      nextTimeField,
    ],
    summaryPlaceholder: "四维检查印象最深的是什么？",
    attachmentHint: "可上传四维报告或影像截图",
  },
  {
    value: "glucose_test",
    label: "糖耐",
    entryLabel: "糖耐",
    mode: "standard",
    recommendedFields: [
      { key: "conclusion", label: "结论", type: "text", placeholder: "正常 / 异常" },
    ],
    optionalFields: [
      { key: "fasting", label: "空腹", type: "number", placeholder: "mmol/L", unit: "mmol/L" },
      { key: "one_hour", label: "1 小时", type: "number", placeholder: "mmol/L", unit: "mmol/L" },
      { key: "two_hour", label: "2 小时", type: "number", placeholder: "mmol/L", unit: "mmol/L" },
      nextTimeField,
    ],
    summaryPlaceholder: "糖耐结果是否正常？",
    attachmentHint: "可上传化验单",
    metricKeys: ["fasting", "one_hour", "two_hour"],
  },
  {
    value: "nt",
    label: "NT",
    entryLabel: "NT",
    mode: "standard",
    recommendedFields: [
      { key: "nt_mm", label: "NT 值", type: "number", placeholder: "例如 1.2", unit: "mm" },
      { key: "conclusion", label: "结论", type: "text", placeholder: "低风险 / 高风险" },
    ],
    optionalFields: [
      { key: "hospital", label: "医院", type: "text", placeholder: "可选" },
      { key: "gestational_weeks", label: "孕周", type: "number", placeholder: "例如 12", unit: "周" },
      nextTimeField,
    ],
    summaryPlaceholder: "NT 检查结果如何？",
    attachmentHint: "可上传检查报告",
  },
];

const postnatalTemplates: RecordTemplate[] = [
  {
    value: "feeding",
    label: "喂养",
    entryLabel: "喂养",
    mode: "quick",
    recommendedFields: [
      {
        key: "feeding_type",
        label: "奶的类型",
        type: "select",
        options: [
          { value: "formula", label: "奶粉" },
          { value: "breast", label: "母乳" },
          { value: "mixed", label: "混合" },
        ],
      },
      {
        key: "feeding_method",
        label: "喂养方式",
        type: "select",
        options: [
          { value: "direct", label: "亲喂" },
          { value: "bottle", label: "奶瓶" },
        ],
      },
    ],
    optionalFields: [
      { key: "amount_ml", label: "奶量", type: "number", placeholder: "未知可留空", unit: "ml" },
      { key: "duration_min", label: "亲喂时长", type: "number", placeholder: "例如 15", unit: "分钟" },
      {
        key: "spit_up",
        label: "是否吐奶",
        type: "select",
        options: [
          { value: "no", label: "否" },
          { value: "yes", label: "是" },
        ],
      },
    ],
    autoSummary: (payload) => {
      const ml = Number(payload.amount_ml);
      if (Number.isFinite(ml) && ml > 0) return `喂养 ${ml}ml`;
      return "喂养已记录";
    },
  },
  {
    value: "diaper",
    label: "排便",
    entryLabel: "排便",
    mode: "quick",
    recommendedFields: [
      { key: "times", label: "次数", type: "number", placeholder: "例如 3" },
      {
        key: "stool_amount",
        label: "便量",
        type: "select",
        options: [
          { value: "heavy", label: "多" },
          { value: "normal", label: "适中" },
          { value: "light", label: "少" },
        ],
      },
      {
        key: "consistency",
        label: "性状",
        type: "select",
        options: [
          { value: "normal", label: "正常" },
          { value: "loose", label: "偏稀" },
          { value: "hard", label: "偏硬" },
          { value: "watery", label: "水样" },
        ],
      },
    ],
    optionalFields: [
      {
        key: "color",
        label: "颜色",
        type: "select",
        options: [
          { value: "yellow", label: "黄色" },
          { value: "green", label: "绿色" },
          { value: "brown", label: "棕色" },
          { value: "black", label: "黑色" },
          { value: "red", label: "带血丝" },
          { value: "other", label: "其他" },
        ],
      },
    ],
    autoSummary: (payload) => {
      const times = payload.times;
      if (typeof times === "number" && times > 0) return `排便 ${times} 次`;
      return "排便已记录";
    },
  },
  {
    value: "diaper_change",
    label: "尿不湿",
    entryLabel: "尿不湿",
    mode: "quick",
    recommendedFields: [
      { key: "times", label: "次数", type: "number", placeholder: "例如 1" },
      {
        key: "urine_amount",
        label: "尿量",
        type: "select",
        options: [
          { value: "heavy", label: "多" },
          { value: "normal", label: "适中" },
          { value: "light", label: "少" },
        ],
      },
      {
        key: "with_stool",
        label: "伴随大便",
        type: "select",
        options: [
          { value: "no", label: "否" },
          { value: "yes", label: "是" },
        ],
      },
    ],
    optionalFields: [],
    autoSummary: (payload) => {
      const times = Number(payload.times);
      if (Number.isFinite(times) && times > 0) return `尿不湿 ${times} 次`;
      return "尿不湿已记录";
    },
  },
  {
    value: "growth",
    label: "生长",
    entryLabel: "生长",
    mode: "standard",
    recommendedFields: [
      { key: "weight_g", label: "体重", type: "number", placeholder: "例如 5200", unit: "g" },
      { key: "height_cm", label: "身长", type: "number", placeholder: "例如 58", unit: "cm" },
    ],
    optionalFields: [
      { key: "method", label: "记录方式", type: "text", placeholder: "例如医院测量、家中体重秤" },
    ],
    summaryPlaceholder: "今天测得的生长数据如何？",
    metricKeys: ["weight_g", "height_cm"],
    autoSummary: (payload) => {
      const parts: string[] = [];
      const weight = Number(payload.weight_g);
      const height = Number(payload.height_cm);
      if (Number.isFinite(weight) && weight > 0) parts.push(`体重 ${weight}g`);
      if (Number.isFinite(height) && height > 0) parts.push(`身长 ${height}cm`);
      return parts.length ? parts.join("，") : "生长已记录";
    },
  },
  {
    value: "development",
    label: "发育",
    entryLabel: "发育",
    mode: "standard",
    recommendedFields: [
      {
        key: "milestone",
        label: "里程碑类型",
        type: "select",
        options: [
          { value: "smile", label: "第一次微笑" },
          { value: "head_up", label: "抬头" },
          { value: "roll", label: "翻身" },
          { value: "sit", label: "独坐" },
          { value: "crawl", label: "爬行" },
          { value: "stand", label: "扶站" },
          { value: "walk", label: "行走" },
          { value: "first_word", label: "第一个词" },
          { value: "other", label: "其他" },
        ],
      },
      { key: "milestone_date", label: "出现日期", type: "date" },
    ],
    optionalFields: [
      { key: "description", label: "表现描述", type: "text", placeholder: "详细描述这个里程碑" },
    ],
    summaryPlaceholder: "今天出现了什么新的成长表现？",
    autoSummary: (payload) => {
      const labels: Record<string, string> = {
        smile: "第一次微笑",
        head_up: "抬头",
        roll: "翻身",
        sit: "独坐",
        crawl: "爬行",
        stand: "扶站",
        walk: "行走",
        first_word: "第一个词",
        other: "其他",
      };
      const key = String(payload.milestone || "");
      return labels[key] || "发育已记录";
    },
  },
  {
    value: "checkup",
    label: "体检",
    entryLabel: "体检",
    mode: "standard",
    recommendedFields: [
      { key: "age_months", label: "月龄", type: "number", placeholder: "例如 6", unit: "月" },
      { key: "conclusion", label: "结论", type: "text", placeholder: "总体正常 / 有需关注项" },
      { key: "next_time", label: "下次时间", type: "date" },
    ],
    optionalFields: [
      { key: "hospital", label: "医院", type: "text", placeholder: "可选" },
      { key: "advice", label: "建议", type: "text", placeholder: "医生建议" },
    ],
    summaryPlaceholder: "体检结果和医生建议是什么？",
    attachmentHint: "可上传体检报告",
  },
  {
    value: "vaccine",
    label: "疫苗",
    entryLabel: "疫苗",
    mode: "standard",
    recommendedFields: [
      { key: "vaccine_key", label: "疫苗标识", type: "text", placeholder: "例如 hepatitis_b" },
      { key: "dose_key", label: "剂次标识", type: "text", placeholder: "例如 dose_1" },
      { key: "name", label: "疫苗名称", type: "text", placeholder: "例如乙肝疫苗第二针" },
      { key: "dose_label", label: "剂次", type: "text", placeholder: "例如 第 2 剂" },
      { key: "scheduled_date", label: "计划日期", type: "date" },
      { key: "vaccine_date", label: "接种日期", type: "date" },
      { key: "next_time", label: "下次时间", type: "date" },
    ],
    optionalFields: [
      { key: "site", label: "部位", type: "text", placeholder: "例如左大腿" },
      { key: "reaction", label: "接种反应", type: "text", placeholder: "例如无异常、低热" },
    ],
    summaryPlaceholder: "接种后状态如何？",
  },
  {
    value: "illness",
    label: "疾病",
    entryLabel: "疾病",
    mode: "standard",
    recommendedFields: [
      { key: "symptom", label: "症状", type: "text", placeholder: "例如发热、咳嗽、流涕" },
      { key: "temperature_celsius", label: "体温", type: "number", placeholder: "例如 38.2", unit: "℃" },
      { key: "diagnosis", label: "诊断", type: "text", placeholder: "例如上呼吸道感染" },
    ],
    optionalFields: [
      { key: "medication", label: "用药", type: "text", placeholder: "例如美林 5ml" },
      { key: "hospital", label: "就诊医院", type: "text", placeholder: "可选" },
    ],
    summaryPlaceholder: "这次生病主要情况是什么？",
    autoSummary: (payload) => {
      const parts: string[] = [];
      const symptom = String(payload.symptom || "").trim();
      const temp = Number(payload.temperature_celsius);
      if (symptom) parts.push(symptom);
      if (Number.isFinite(temp) && temp > 0) parts.push(`${temp}℃`);
      return parts.length ? parts.join("，") : "生病已记录";
    },
    metricKeys: ["temperature_celsius"],
  },
];

/** 首页日常记录类型（喂养/排便/尿不湿）；生长改由生长趋势页进入 */
export const ACTIVE_POSTNATAL_TYPES = ["feeding", "diaper", "diaper_change"] as const;

export const BABY_TEMPLATES = {
  prenatal: prenatalTemplates,
  postnatal: postnatalTemplates,
} as const;

export const RECORD_TYPES = {
  prenatal: prenatalTemplates.map((t) => ({ value: t.value, label: t.label })),
  postnatal: postnatalTemplates.map((t) => ({ value: t.value, label: t.label })),
} as const;

export const BABY_PHASE_FILTER_OPTIONS: { value: "all" | "prenatal" | "postnatal"; label: string }[] = [
  { value: "all", label: "全部" },
  { value: "prenatal", label: "怀孕期" },
  { value: "postnatal", label: "成长期" },
];

export const BABY_RECORD_TYPE_FILTER_OPTIONS: { value: string; label: string }[] = [
  ...RECORD_TYPES.prenatal,
  ...RECORD_TYPES.postnatal,
];

/**
 * 摘要展示统一入口：带 autoSummary 的类型（喂养/排便）一律按 payload 重新推导，
 * 避免历史记录里 summary 与字段值不一致（例如 summary 写「2 次」但 times=1）。
 */
export function resolveRecordSummary(record: {
  phase: "prenatal" | "postnatal";
  record_type: string;
  payload: Record<string, unknown>;
  summary?: string;
}): string {
  const tmpl = templateForType(record.phase, record.record_type);
  if (tmpl?.autoSummary && record.payload) {
    try {
      const derived = tmpl.autoSummary(record.payload as Record<string, unknown>);
      if (derived) return derived;
    } catch {}
  }
  return String(record.summary || "").trim();
}

export function labelForType(phase: "prenatal" | "postnatal", type: string): string {
  const hit = BABY_TEMPLATES[phase].find((x) => x.value === type);
  return hit ? hit.label : type;
}

export function templateForType(
  phase: "prenatal" | "postnatal",
  type: string
): RecordTemplate | undefined {
  return BABY_TEMPLATES[phase].find((t) => t.value === type);
}

export function formatFieldValueForDisplay(
  field: TemplateField,
  payload: Record<string, unknown>
): string | null {
  const raw = payload[field.key];
  if (raw === null || raw === undefined || raw === "") return null;
  if (field.type === "select") {
    const hit = field.options?.find((o) => o.value === String(raw));
    return hit?.label ?? String(raw);
  }
  return String(raw);
}

/** 列表/卡片预览：日期截断、数字带单位（与宝妈记录预览一致） */
export function previewValueForTemplateField(field: TemplateField, display: string): string {
  if (field.type === "date") {
    const s = display.trim();
    return s.length >= 10 ? s.slice(0, 10) : s;
  }
  if (field.unit && field.type === "number") {
    return `${display}${field.unit.startsWith("/") ? "" : " "}${field.unit}`;
  }
  return display;
}

const BABY_RECORD_PREVIEW_MAX_FIELDS = 5;

/** 宝宝记录首页/列表：按阶段模板展示已填关键字段 */
export function getBabyRecordPreviewRows(
  record: {
    phase: "prenatal" | "postnatal";
    record_type: string;
    payload: Record<string, unknown>;
  },
  maxFields = BABY_RECORD_PREVIEW_MAX_FIELDS
): { label: string; value: string }[] {
  const tmpl = templateForType(record.phase, record.record_type);
  if (!tmpl) return [];
  const payload = (record.payload || {}) as Record<string, unknown>;
  const rows: { label: string; value: string }[] = [];
  const fields = [...tmpl.recommendedFields, ...tmpl.optionalFields];
  for (const field of fields) {
    if (rows.length >= maxFields) break;
    if (record.record_type === "feeding" && field.key === "feeding_method" && payload.feeding_type !== "breast") continue;
    const raw = formatFieldValueForDisplay(field, payload);
    if (field.key === "amount_ml" && record.record_type === "feeding" && payload.feeding_method === "direct" && raw === null) {
      rows.push({ label: "奶量", value: "未知" });
      continue;
    }
    if (raw === null) continue;
    rows.push({ label: field.label, value: previewValueForTemplateField(field, raw) });
  }
  return rows;
}
