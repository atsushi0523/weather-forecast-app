import type { NextRequest } from "next/server";

import { toLocal } from "@/lib/forecast";
import { jsonError } from "@/lib/http";
import { pushLineText } from "@/lib/line";
import { getWeatherBundle } from "@/lib/openweather";
import {
  combineJudgements,
  describeJudgement,
  isValidOuting,
  judgeUmbrella,
  type UmbrellaJudgement,
  type UmbrellaLevel,
} from "@/lib/umbrella";

const JST_SECONDS = 9 * 60 * 60;

const HEADLINES: Record<Exclude<UmbrellaLevel, "none">, string> = {
  long: "☔ 長い傘を持って出ましょう",
  folding: "🌂 折りたたみ傘があると安心です",
};

/** 環境変数を読む。足りないときは変数名だけをエラーに入れる（値は入れない） */
function readConfig() {
  const text = (name: string) => {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`環境変数 ${name} が設定されていません`);
    return value;
  };
  const coord = (name: string, limit: number) => {
    const n = Number(text(name));
    if (!Number.isFinite(n) || Math.abs(n) > limit) throw new Error(`環境変数 ${name} の値が正しくありません`);
    return n;
  };

  const outing = { leave: text("NOTIFY_LEAVE_TIME"), back: text("NOTIFY_RETURN_TIME") };
  if (!isValidOuting(outing)) {
    throw new Error("環境変数 NOTIFY_LEAVE_TIME と NOTIFY_RETURN_TIME は、08:00 の形で、帰宅を出発より後にしてください");
  }
  return {
    line: { token: text("LINE_CHANNEL_ACCESS_TOKEN"), userId: text("LINE_USER_ID") },
    outing,
    places: [
      { label: "自宅", lat: coord("NOTIFY_HOME_LAT", 90), lon: coord("NOTIFY_HOME_LON", 180) },
      { label: "職場", lat: coord("NOTIFY_WORK_LAT", 90), lon: coord("NOTIFY_WORK_LON", 180) },
    ],
  };
}

/**
 * GET /api/cron/umbrella  自宅と職場の傘の判定をして、必要な日だけ LINE に送る
 *
 * Vercel Cron（vercel.json）から平日の朝に呼ばれる。CRON_SECRET を知らない人は実行できない。
 * 場所や判定の内容は、レスポンスとログに出さない。
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return jsonError("認証に失敗しました", 401);
  }

  try {
    const { line, outing, places } = readConfig();
    const now = Math.floor(Date.now() / 1000);

    const judgements = await Promise.all(
      places.map(async ({ label, lat, lon }): Promise<UmbrellaJudgement | null> => {
        try {
          return judgeUmbrella(await getWeatherBundle(lat, lon), outing, now);
        } catch (error) {
          console.error(`${label}の天気を取得できませんでした`, error instanceof Error ? error.message : "");
          return null;
        }
      }),
    );

    const level = combineJudgements(judgements);
    if (level === "none") return respond("not-needed");

    // 判定できなかったことも知らせる（「通知がない＝傘は不要」と誤解させないため）
    const headline = level ? HEADLINES[level] : "⚠️ 傘の判定ができませんでした";
    const lines = places.map(({ label }, i) => {
      const j = judgements[i];
      return `${label}：${j ? describeJudgement(j) : "予報を取得できませんでした"}`;
    });

    // 同じ日に2回実行されても1通だけにするため、日本時間の日付をキーにする
    const today = toLocal(now, JST_SECONDS).date;
    return respond(await pushLineText(line, [headline, ...lines].join("\n"), `umbrella:${today}:${line.userId}`));
  } catch (error) {
    console.error("傘の通知に失敗しました", error instanceof Error ? error.message : "");
    return jsonError("傘の通知に失敗しました", 500);
  }
}

const respond = (result: "not-needed" | "sent" | "duplicate") =>
  Response.json({ result }, { headers: { "Cache-Control": "no-store" } });
