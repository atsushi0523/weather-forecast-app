import "server-only";

import { kv } from "./kv";
import { isValidOuting, type Outing } from "./umbrella";

/** LINE 通知の設定。画面から保存し、毎朝の定期実行で読む */
export type NotifyPlace = { name: string; lat: number; lon: number };
export type NotifySettings = Outing & { home: NotifyPlace; work: NotifyPlace };

const KEY = "weather-app:notify-settings";
const MAX_NAME_LENGTH = 100;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isCoord = (v: unknown, limit: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= limit;
const round2 = (n: number) => Math.round(n * 100) / 100;

function parsePlace(v: unknown): NotifyPlace | null {
  if (!isObject(v) || typeof v.name !== "string" || !isCoord(v.lat, 90) || !isCoord(v.lon, 180)) return null;
  // 通知の文面に入れるので、改行などは空白にする
  const name = v.name.replace(/[\p{Cc}\s]+/gu, " ").trim();
  if (!name || name.length > MAX_NAME_LENGTH) return null;
  // 正確な場所を残さないように、約1kmに丸める
  return { name, lat: round2(v.lat), lon: round2(v.lon) };
}

/** 外から受け取った値を確かめる。正しくなければ null。余計な項目は捨てる */
export function parseNotifySettings(v: unknown): NotifySettings | null {
  if (!isObject(v) || typeof v.leave !== "string" || typeof v.back !== "string") return null;
  const home = parsePlace(v.home);
  const work = parsePlace(v.work);
  const outing = { leave: v.leave, back: v.back };
  return home && work && isValidOuting(outing) ? { ...outing, home, work } : null;
}

export async function saveNotifySettings(settings: NotifySettings): Promise<void> {
  await kv(["SET", KEY, JSON.stringify(settings)]);
}

export async function deleteNotifySettings(): Promise<void> {
  await kv(["DEL", KEY]);
}

/** 保存されている設定を読む。保存がなければ null */
export async function loadNotifySettings(): Promise<NotifySettings | null> {
  const [raw] = await kv(["GET", KEY]);
  if (raw === null) return null;
  const settings = typeof raw === "string" ? parseNotifySettings(JSON.parse(raw)) : null;
  if (!settings) throw new Error("保存されている通知の設定が壊れています");
  return settings;
}
