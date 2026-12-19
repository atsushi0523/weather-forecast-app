import { toLocal } from "./forecast";
import type { HourlyForecast, WeatherBundle } from "./types";

/*
 * 外にいる時間の予報から、傘が要るかを判定する処理。
 * 画面（UmbrellaCard）と LINE 通知（/api/cron/umbrella）の両方から使い、同じ結果になるようにする。
 */

/** 判定の基準。調整するときはここだけを変える */
export const UMBRELLA_RULES = {
  /** 折りたたみ傘をすすめる降水確率（0〜1） */
  foldingPop: 0.3,
  /** 長い傘をすすめる降水確率（0〜1）。降水量の条件も満たす必要がある */
  longPop: 0.5,
  /** 長い傘をすすめる3時間の降水量（mm） */
  longPrecipitation: 3,
};

/** 傘の段階。none：不要、folding：折りたたみ傘、long：長い傘 */
export type UmbrellaLevel = "none" | "folding" | "long";

const LEVEL_ORDER: UmbrellaLevel[] = ["none", "folding", "long"];

export type Outing = {
  /** 出発時刻（HH:MM） */
  leave: string;
  /** 帰宅時刻（HH:MM） */
  back: string;
};

export type UmbrellaJudgement = {
  /** 判定した日（その都市の現地日付、YYYY-MM-DD） */
  date: string;
  level: UmbrellaLevel;
  /** 外にいる時間の最大降水確率（0〜1） */
  popMax: number;
  /** 傘が要る時間帯（例：["15〜21時頃"]） */
  periods: string[];
  /** 雪の可能性があるか */
  snow: boolean;
};

const SLOT_SECONDS = 3 * 60 * 60;
const DAY_SECONDS = 24 * 60 * 60;

const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** 出発時刻と帰宅時刻が正しい形で、帰宅が出発より後か */
export function isValidOuting({ leave, back }: Outing): boolean {
  return isTime(leave) && isTime(back) && back > leave;
}

function slotLevel(h: HourlyForecast): UmbrellaLevel {
  if (h.pop >= UMBRELLA_RULES.longPop && h.precipitation >= UMBRELLA_RULES.longPrecipitation) {
    return "long";
  }
  return h.pop >= UMBRELLA_RULES.foldingPop ? "folding" : "none";
}

/** 現地の日付と時刻（HH:MM）を UNIX 時刻にする */
const toUnix = (date: string, time: string, timezone: number) =>
  Date.parse(`${date}T${time}:00Z`) / 1000 - timezone;

/** 「18〜21時頃」の形にする。時差が30分単位の都市では「17:30〜20:30頃」にする */
function formatPeriod(start: number, end: number, timezone: number): string {
  const s = toLocal(start, timezone).time;
  const endTime = toLocal(end, timezone).time;
  const e = endTime === "00:00" ? "24:00" : endTime;
  if (s.endsWith(":00") && e.endsWith(":00")) return `${Number(s.slice(0, 2))}〜${Number(e.slice(0, 2))}時頃`;
  return `${s}〜${e}頃`;
}

/**
 * 外にいる時間（出発〜帰宅）の予報から、傘が要るかを判定する。
 * - 出発後は now から帰宅まで、帰宅時刻を過ぎていれば翌日で判定する
 * - 予報が足りず「不要」と言い切れない場合は null を返す
 */
export function judgeUmbrella(
  bundle: Pick<WeatherBundle, "daily" | "timezone">,
  outing: Outing,
  now: number,
): UmbrellaJudgement | null {
  if (!isValidOuting(outing)) return null;
  const { timezone } = bundle;

  let date = toLocal(now, timezone).date;
  if (now >= toUnix(date, outing.back, timezone)) date = toLocal(now + DAY_SECONDS, timezone).date;
  const from = Math.max(now, toUnix(date, outing.leave, timezone));
  const to = toUnix(date, outing.back, timezone);

  // 予報の時刻 dt は「dt までの3時間」を表すものとして扱う
  const slots = bundle.daily
    .flatMap((d) => d.hours)
    .filter((h) => h.dt > from && h.dt - SLOT_SECONDS < to);
  if (slots.length === 0) return null;

  const wet = slots.filter((h) => slotLevel(h) !== "none");
  const covered = slots[0].dt - SLOT_SECONDS <= from && slots[slots.length - 1].dt >= to;
  if (wet.length === 0 && !covered) return null;

  // 続いている時間帯は1つにまとめる
  const ranges: { start: number; end: number }[] = [];
  for (const h of wet) {
    const start = h.dt - SLOT_SECONDS;
    const last = ranges[ranges.length - 1];
    if (last && last.end === start) last.end = h.dt;
    else ranges.push({ start, end: h.dt });
  }

  return {
    date,
    level: highest(slots.map(slotLevel)),
    popMax: Math.max(...slots.map((h) => h.pop)),
    periods: ranges.map((r) => formatPeriod(r.start, r.end, timezone)),
    snow: wet.some((h) => h.weather.main === "Snow"),
  };
}

const highest = (levels: UmbrellaLevel[]): UmbrellaLevel =>
  LEVEL_ORDER[Math.max(...levels.map((l) => LEVEL_ORDER.indexOf(l)))];

/**
 * 複数の場所の判定をまとめる。どこか1か所でも傘が要れば、上の段階を採用する。
 * 判定できない場所があり、残りが「不要」の場合は、不要と言い切れないので null を返す。
 */
export function combineJudgements(list: (UmbrellaJudgement | null)[]): UmbrellaLevel | null {
  const known = list.filter((j) => j !== null);
  if (known.length === 0) return null;
  const level = highest(known.map((j) => j.level));
  return level === "none" && known.length < list.length ? null : level;
}

/** 判定の理由を1行にする。予報なので「降ります」とは書かない */
export function describeJudgement(j: UmbrellaJudgement): string {
  const pop = `最大${Math.round(j.popMax * 100)}%`;
  if (j.level === "none") return `傘は不要（${pop}）`;
  return `${j.periods.join("、")}に${j.snow ? "雨や雪" : "雨"}の可能性（${pop}）`;
}
