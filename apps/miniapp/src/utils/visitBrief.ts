import type { RecordItem } from "@/api/chuyaji";
import { shanghaiAddDays, shanghaiHm, shanghaiYmd } from "@/utils/datetime";

const CONSISTENCY: Record<string, string> = {
  normal: "正常",
  loose: "偏稀",
  hard: "偏硬",
  watery: "水样",
};

export type VisitLine = { label: string; value: string };

export type VisitDay = {
  date: string;
  title: string;
  lines: VisitLine[];
};

export type VisitBrief = {
  rangeLabel: string;
  days: VisitDay[];
  text: string;
};

function payloadNumber(payload: Record<string, unknown>, key: string) {
  const n = Number(payload[key]);
  return Number.isFinite(n) ? n : 0;
}

function payloadText(payload: Record<string, unknown>, key: string) {
  return String(payload[key] ?? "").trim();
}

function monthDay(ymd: string) {
  const [, m, d] = ymd.split("-");
  return `${Number(m)}月${Number(d)}日`;
}

function consistencySummary(values: string[]) {
  const counts = new Map<string, number>();
  for (const raw of values) {
    const label = CONSISTENCY[raw] || raw;
    if (!label) continue;
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  if (!counts.size) return "";
  return [...counts.entries()].map(([label, count]) => (count > 1 ? `${label} ${count}` : label)).join("、");
}

function dayBrief(date: string, today: string, records: RecordItem[]): VisitDay {
  const feedings = records.filter((item) => item.record_type === "feeding");
  const diapers = records.filter((item) => item.record_type === "diaper");
  const diaperChanges = records.filter((item) => item.record_type === "diaper_change");
  const illnesses = records
    .filter((item) => item.record_type === "illness")
    .slice()
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));

  let feedingMl = 0;
  let measuredCount = 0;
  let directCount = 0;
  let unknownDirectCount = 0;
  let spitUp = 0;
  for (const item of feedings) {
    const amount = item.payload.amount_ml;
    const known = (typeof amount === "number" || (typeof amount === "string" && amount.trim() !== "")) && Number.isFinite(Number(amount)) && Number(amount) >= 0;
    if (known) { feedingMl += Number(amount); measuredCount += 1; }
    if (item.payload.feeding_method === "direct") {
      directCount += 1;
      if (!known) unknownDirectCount += 1;
    }
    if (payloadText(item.payload, "spit_up") === "yes") spitUp += 1;
  }
  const feedingParts = [`${feedings.length} 次`, measuredCount ? `已填奶量 ${Math.round(feedingMl)} ml` : "奶量未填写", `亲喂 ${directCount} 次`];
  if (unknownDirectCount) feedingParts.push(`奶量未知的亲喂 ${unknownDirectCount} 次`);
  if (spitUp > 0) feedingParts.push(`吐奶 ${spitUp} 次`);

  let diaperTimes = 0;
  const consistencies: string[] = [];
  for (const item of diapers) {
    const times = payloadNumber(item.payload, "times");
    diaperTimes += times > 0 ? times : 1;
    const consistency = payloadText(item.payload, "consistency");
    if (consistency) consistencies.push(consistency);
  }
  const consistency = consistencySummary(consistencies);
  const diaperValue = diapers.length
    ? `${Math.round(diaperTimes)} 次${consistency ? ` · ${consistency}` : ""}`
    : "没有记录";

  let changeTimes = 0;
  const urineCounts = new Map<string, number>();
  let stoolCount = 0;
  for (const item of diaperChanges) {
    const times = payloadNumber(item.payload, "times");
    changeTimes += times > 0 ? times : 1;
    const urine = payloadText(item.payload, "urine_amount");
    if (urine) urineCounts.set(urine, (urineCounts.get(urine) || 0) + 1);
    if (payloadText(item.payload, "with_stool") === "yes") stoolCount += 1;
  }
  const urineLabels: Record<string, string> = { heavy: "多", normal: "适中", light: "少" };
  const changeParts: string[] = [];
  if (changeTimes > 0) changeParts.push(`${Math.round(changeTimes)} 次`);
  for (const [key, count] of urineCounts) {
    const label = urineLabels[key] || key;
    changeParts.push(`${label} ${count}`);
  }
  if (stoolCount > 0) changeParts.push(`伴随大便 ${stoolCount}`);
  const diaperChangeValue = diaperChanges.length
    ? (changeParts.length ? changeParts.join(" · ") : "已记录")
    : "没有记录";

  const fevers: string[] = [];
  const meds: string[] = [];
  for (const item of illnesses) {
    const time = shanghaiHm(item.occurred_at);
    const temp = payloadNumber(item.payload, "temperature_celsius");
    const symptom = payloadText(item.payload, "symptom");
    const diagnosis = payloadText(item.payload, "diagnosis");
    const medication = payloadText(item.payload, "medication");
    const feverBits = [time, temp > 0 ? `${temp}℃` : "", symptom, diagnosis].filter(Boolean);
    if (temp > 0 || symptom || diagnosis) fevers.push(feverBits.join(" "));
    if (medication) meds.push([time, medication].filter(Boolean).join(" "));
  }
  const notes = records.filter((item) => ["feeding", "diaper", "diaper_change", "illness"].includes(item.record_type))
    .map((item) => {
      const note = payloadText(item.payload, "note");
      const label = item.record_type === "feeding" ? "喂养" : item.record_type === "diaper" ? "排便" : item.record_type === "diaper_change" ? "尿不湿" : "生病";
      return note ? [shanghaiHm(item.occurred_at), label, note].filter(Boolean).join(" ") : "";
    }).filter(Boolean);

  const lines: VisitLine[] = [
    { label: "喂养", value: feedings.length ? feedingParts.join(" · ") : "没有记录" },
    { label: "大便", value: diaperValue },
    { label: "尿不湿", value: diaperChangeValue },
    { label: "发热", value: fevers.length ? fevers.join("；") : "未记录" },
    { label: "用药", value: meds.length ? meds.join("；") : "未记录" },
    ...(notes.length ? [{ label: "备注", value: notes.join("；") }] : []),
  ];
  return {
    date,
    title: date === today ? `${monthDay(date)} 今天` : monthDay(date),
    lines,
  };
}

export function buildVisitBrief(nickname: string, now: Date, records: RecordItem[], rangeDays: 3 | 7 = 3): VisitBrief {
  const today = shanghaiYmd(now);
  const dates = Array.from({ length: rangeDays }, (_, i) => shanghaiAddDays(today, i - rangeDays + 1));
  const byDate = new Map<string, RecordItem[]>();
  for (const date of dates) byDate.set(date, []);
  for (const item of records) {
    if (item.record_type !== "feeding" && item.record_type !== "diaper" && item.record_type !== "diaper_change" && item.record_type !== "illness") continue;
    const date = shanghaiYmd(item.occurred_at);
    const bucket = byDate.get(date);
    if (bucket) bucket.push(item);
  }
  const days = dates.map((date) => dayBrief(date, today, byDate.get(date) || []));
  const name = nickname.trim() || "宝宝";
  const rangeLabel = `${monthDay(dates[0])}–${monthDay(dates[dates.length - 1])}`;
  const text = [
    `初芽记就诊近况`,
    name,
    rangeLabel,
    "",
    ...days.flatMap((day) => [day.title, ...day.lines.map((line) => `${line.label} ${line.value}`), ""]),
  ]
    .join("\n")
    .trim();
  return { rangeLabel, days, text };
}
