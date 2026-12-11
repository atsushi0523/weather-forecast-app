import type { NextRequest } from "next/server";

import { handleError, jsonCached, jsonError } from "@/lib/http";
import { getWeatherBundle } from "@/lib/openweather";

function parseCoord(value: string | null, limit: number): number | null {
  if (value === null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

/** 小数第2位（約1km）に丸める */
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * GET /api/weather?lat=35.69&lon=139.69  今の天気と5日間の予報を返す
 *
 * 悪用対策：
 * - 受け取る値は lat と lon だけ。ほかのパラメーターは無視する
 * - 緯度・経度をサーバー側で丸め、丸めた値の URL にリダイレクトする。
 *   こうすると 35.6901 と 35.6902 のように少しずつ値を変えても、同じ URL（= 同じキャッシュ）になり、
 *   OpenWeatherMap の呼び出し回数を増やせない
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawLat = parseCoord(params.get("lat"), 90);
  const rawLon = parseCoord(params.get("lon"), 180);
  if (rawLat === null || rawLon === null) return jsonError("緯度・経度の指定が正しくありません", 400);

  const lat = round2(rawLat);
  const lon = round2(rawLon);

  // 丸めた値と違う形で来たリクエスト（桁が多い、余計なパラメーターがある）は、正しい URL へ転送する
  const canonical = `lat=${lat}&lon=${lon}`;
  if (request.nextUrl.search !== `?${canonical}`) {
    const url = request.nextUrl.clone();
    url.search = canonical;
    return Response.redirect(url.toString(), 308);
  }

  try {
    const bundle = await getWeatherBundle(lat, lon);
    // 予報は3時間ごとにしか更新されないので、10分キャッシュして API の呼び出しを減らす
    return jsonCached(bundle, 60 * 10);
  } catch (error) {
    return handleError(error);
  }
}
