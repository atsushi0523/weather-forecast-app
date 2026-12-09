import type { NextRequest } from "next/server";

import { handleError, jsonCached, jsonError } from "@/lib/http";
import { getWeatherBundle } from "@/lib/openweather";

function parseCoord(value: string | null, limit: number): number | null {
  if (value === null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

/** GET /api/weather?lat=35.69&lon=139.69&name=東京  今の天気と5日間の予報を返す */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const lat = parseCoord(params.get("lat"), 90);
  const lon = parseCoord(params.get("lon"), 180);
  if (lat === null || lon === null) return jsonError("緯度・経度の指定が正しくありません", 400);

  const name = params.get("name")?.trim().slice(0, 100) || undefined;

  try {
    const bundle = await getWeatherBundle(lat, lon, name);
    // 予報は3時間ごとにしか更新されないので、10分キャッシュして API の呼び出しを減らす
    return jsonCached(bundle, 60 * 10);
  } catch (error) {
    return handleError(error);
  }
}
