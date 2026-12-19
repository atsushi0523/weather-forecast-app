import type { ApiErrorBody, WeatherBundle } from "./types";

/**
 * 表示する場所。
 * name は画面に出す地名で、サーバーには送らない（検索で選んだ都市名を優先して表示するため）。
 * name がない場合（現在地）は、サーバーが緯度・経度から調べた地名を表示する
 */
export type Target = { lat: number; lon: number; name?: string };

/** 小数第2位（約1km）に丸める。サーバー側と同じ丸め方にして、リダイレクトなしでキャッシュに乗せる */
const round2 = (n: number) => Math.round(n * 100) / 100;

/** 自分のアプリの /api/weather を呼ぶ（OpenWeatherMap は直接呼ばない） */
export async function requestWeather(target: Target): Promise<WeatherBundle> {
  let res: Response;
  try {
    res = await fetch(`/api/weather?lat=${round2(target.lat)}&lon=${round2(target.lon)}`);
  } catch {
    throw new Error("通信に失敗しました。ネットワークを確認してください");
  }
  const body = (await res.json().catch(() => null)) as WeatherBundle | ApiErrorBody | null;
  if (!res.ok || !body || "error" in body) {
    throw new Error((body as ApiErrorBody | null)?.error ?? "天気情報を取得できませんでした");
  }
  // 検索や保存から選んだ都市は、その名前で表示する
  return target.name ? { ...body, place: { ...body.place, name: target.name } } : body;
}
