import type { NextRequest } from "next/server";

import { toLocal } from "@/lib/forecast";
import { jsonError } from "@/lib/http";
import { pushLineText } from "@/lib/line";
import { loadNotifySettings, type NotifyPlace, type NotifySettings } from "@/lib/notify-settings";
import { getWeatherBundle } from "@/lib/openweather";
import {
  combineJudgements,
  describeJudgement,
  judgeUmbrella,
  type UmbrellaJudgement,
  type UmbrellaLevel,
} from "@/lib/umbrella";

const JST_SECONDS = 9 * 60 * 60;

const HEADLINES: Record<Exclude<UmbrellaLevel, "none">, string> = {
  long: "☔ 長い傘を持って出ましょう",
  folding: "🌂 折りたたみ傘があると安心です",
};
const FAILED_HEADLINE = "⚠️ 傘の判定ができませんでした";

/** 環境変数を読む。足りないときは変数名だけをエラーに入れる（値は入れない） */
function readEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`環境変数 ${name} が設定されていません`);
  return value;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "");

/** 自宅と職場を判定して、送る文面を作る。傘が不要なら null */
async function buildMessage(settings: NotifySettings, now: number): Promise<string | null> {
  const places: { label: string; place: NotifyPlace }[] = [
    { label: "自宅", place: settings.home },
    { label: "職場", place: settings.work },
  ];

  const judgements = await Promise.all(
    places.map(async ({ label, place }): Promise<UmbrellaJudgement | null> => {
      try {
        return judgeUmbrella(await getWeatherBundle(place.lat, place.lon), settings, now);
      } catch (error) {
        console.error(`${label}の天気を取得できませんでした`, messageOf(error));
        return null;
      }
    }),
  );

  const level = combineJudgements(judgements);
  if (level === "none") return null;

  const lines = places.map(({ label, place }, i) => {
    const j = judgements[i];
    return `${label}（${place.name}）：${j ? describeJudgement(j) : "予報を取得できませんでした"}`;
  });
  return [level ? HEADLINES[level] : FAILED_HEADLINE, ...lines].join("\n");
}

/**
 * GET /api/cron/umbrella  自宅と職場の傘の判定をして、必要な日だけ LINE に送る
 *
 * Vercel Cron（vercel.json）から平日の朝に呼ばれる。CRON_SECRET を知らない人は実行できない。
 * 場所と時刻は、画面から保存した設定を使う。場所や判定の内容は、レスポンスとログに出さない。
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return jsonError("認証に失敗しました", 401);
  }

  try {
    const line = { token: readEnv("LINE_CHANNEL_ACCESS_TOKEN"), userId: readEnv("LINE_USER_ID") };
    const now = Math.floor(Date.now() / 1000);

    let message: string | null;
    try {
      const settings = await loadNotifySettings();
      if (!settings) return respond("not-configured");
      message = await buildMessage(settings, now);
    } catch (error) {
      // 判定できなかったことも知らせる（「通知がない＝傘は不要」と誤解させないため）
      console.error("傘の判定に失敗しました", messageOf(error));
      message = `${FAILED_HEADLINE}\n設定を読み込めませんでした`;
    }
    if (message === null) return respond("not-needed");

    // 同じ日に2回実行されても1通だけにするため、日本時間の日付をキーにする
    const today = toLocal(now, JST_SECONDS).date;
    return respond(await pushLineText(line, message, `umbrella:${today}:${line.userId}`));
  } catch (error) {
    console.error("傘の通知に失敗しました", messageOf(error));
    return jsonError("傘の通知に失敗しました", 500);
  }
}

const respond = (result: "not-configured" | "not-needed" | "sent" | "duplicate") =>
  Response.json({ result }, { headers: { "Cache-Control": "no-store" } });
