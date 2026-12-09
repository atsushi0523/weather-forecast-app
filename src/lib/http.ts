import "server-only";

import { WeatherApiError } from "./openweather";
import type { ApiErrorBody } from "./types";

/** 成功したレスポンス。Vercel の CDN で一定時間キャッシュさせる */
export function jsonCached(body: unknown, seconds: number) {
  return Response.json(body, {
    headers: {
      "Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${Math.floor(seconds / 2)}`,
    },
  });
}

/** エラーのレスポンス。キャッシュさせない */
export function jsonError(message: string, status: number) {
  const body: ApiErrorBody = { error: message };
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** 例外をエラーのレスポンスに変換する。想定外の例外の中身は画面に出さない */
export function handleError(error: unknown) {
  if (error instanceof WeatherApiError) return jsonError(error.message, error.status);
  console.error(error);
  return jsonError("サーバーでエラーが発生しました", 500);
}
