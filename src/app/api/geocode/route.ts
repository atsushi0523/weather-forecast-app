import type { NextRequest } from "next/server";

import { handleError, jsonCached, jsonError } from "@/lib/http";
import { searchPlaces } from "@/lib/openweather";

/** GET /api/geocode?q=東京  都市名から候補を返す */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length === 0) return jsonError("都市名を入力してください", 400);
  if (q.length > 100) return jsonError("都市名が長すぎます", 400);

  try {
    const places = await searchPlaces(q);
    // 地名の候補はほとんど変わらないので、1日キャッシュする
    return jsonCached(places, 60 * 60 * 24);
  } catch (error) {
    return handleError(error);
  }
}
