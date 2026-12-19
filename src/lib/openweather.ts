import "server-only";

import { buildDaily, nearestPop, toLocal } from "./forecast";
import type { HourlyForecast, PlaceCandidate, WeatherBundle, WeatherCondition } from "./types";

/*
 * OpenWeatherMap を呼ぶ処理。サーバー側（Route Handler）からだけ使う。
 * "server-only" を読み込んでいるので、ブラウザ向けのコードから import するとビルドエラーになる。
 * これで API キーがブラウザに渡ることを防いでいる。
 */

const BASE_URL = "https://api.openweathermap.org";

/** 画面に出してよいメッセージと、返す HTTP ステータスを持つエラー */
export class WeatherApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "WeatherApiError";
  }
}

function getApiKey(): string {
  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) {
    throw new WeatherApiError(
      "サーバーにAPIキーが設定されていません（環境変数 OPENWEATHER_API_KEY）",
      500,
    );
  }
  return key;
}

async function callApi<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(path, BASE_URL);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("appid", getApiKey());

  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    // URL には API キーが入っているので、エラーメッセージに含めない
    throw new WeatherApiError("天気APIに接続できませんでした", 502);
  }

  if (!res.ok) {
    switch (res.status) {
      case 401:
        throw new WeatherApiError(
          "APIキーが無効か、まだ有効になっていません（発行してから使えるようになるまで最大2時間ほどかかります）",
          502,
        );
      case 404:
        throw new WeatherApiError("指定した場所の天気が見つかりませんでした", 404);
      case 429:
        throw new WeatherApiError(
          "APIの呼び出し回数の上限に達しました。しばらくしてからもう一度お試しください",
          503,
        );
      default:
        throw new WeatherApiError(`天気APIでエラーが発生しました（${res.status}）`, 502);
    }
  }

  return (await res.json()) as T;
}

/* ---------- OpenWeatherMap のレスポンスの型（使う項目だけ） ---------- */

type RawWeather = { main: string; description: string; icon: string };

type RawGeocode = {
  name: string;
  local_names?: Record<string, string>;
  state?: string;
  country: string;
  lat: number;
  lon: number;
};

type RawCurrent = {
  dt: number;
  name: string;
  timezone: number;
  sys: { country?: string };
  coord: { lat: number; lon: number };
  main: { temp: number; feels_like: number; humidity: number };
  wind: { speed: number };
  weather: RawWeather[];
};

type RawForecast = {
  list: {
    dt: number;
    main: { temp: number; feels_like: number; humidity: number };
    wind: { speed: number };
    pop?: number;
    rain?: { "3h"?: number };
    snow?: { "3h"?: number };
    weather: RawWeather[];
  }[];
  city: { timezone: number };
};

/* ---------- 整形 ---------- */

function toCondition(raw: RawWeather[]): WeatherCondition {
  const w = raw[0] ?? { main: "Clear", description: "", icon: "01d" };
  return { main: w.main, description: w.description, icon: w.icon };
}

function toPlace(raw: RawGeocode): PlaceCandidate {
  return {
    name: raw.local_names?.ja ?? raw.name,
    state: raw.state,
    country: raw.country,
    lat: raw.lat,
    lon: raw.lon,
  };
}

/* ---------- 公開する関数 ---------- */

/** 都市名から候補を探す（Geocoding API） */
export async function searchPlaces(query: string): Promise<PlaceCandidate[]> {
  const raw = await callApi<RawGeocode[]>("/geo/1.0/direct", { q: query, limit: "5" });

  // 同じ場所が重複して返ることがあるので、緯度・経度で重複を除く
  const seen = new Set<string>();
  return raw.map(toPlace).filter((p) => {
    const key = `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** 緯度・経度から地名を調べる（現在地の表示用） */
async function reverseName(lat: number, lon: number): Promise<string | null> {
  try {
    const raw = await callApi<RawGeocode[]>("/geo/1.0/reverse", {
      lat: String(lat),
      lon: String(lon),
      limit: "1",
    });
    return raw[0] ? toPlace(raw[0]).name : null;
  } catch {
    // 地名が取れなくても天気は表示できるので、失敗は無視する
    return null;
  }
}

/**
 * 今の天気と5日間の予報をまとめて取得する。地名は緯度・経度から調べる。
 * 外から受け取った文字列はレスポンスに含めない（緯度・経度だけで結果が決まるので、キャッシュも効く）。
 */
export async function getWeatherBundle(lat: number, lon: number): Promise<WeatherBundle> {
  const common = { lat: String(lat), lon: String(lon), units: "metric", lang: "ja" };

  const [current, forecast, resolvedName] = await Promise.all([
    callApi<RawCurrent>("/data/2.5/weather", common),
    callApi<RawForecast>("/data/2.5/forecast", common),
    reverseName(lat, lon),
  ]);

  const timezone = forecast.city.timezone;

  const hours: HourlyForecast[] = forecast.list.map((item) => ({
    dt: item.dt,
    time: toLocal(item.dt, timezone).time,
    temp: item.main.temp,
    feelsLike: item.main.feels_like,
    humidity: item.main.humidity,
    pop: item.pop ?? 0,
    precipitation: (item.rain?.["3h"] ?? 0) + (item.snow?.["3h"] ?? 0),
    windSpeed: item.wind.speed,
    weather: toCondition(item.weather),
  }));

  const currentWeather = toCondition(current.weather);

  return {
    place: {
      name: resolvedName ?? current.name,
      country: current.sys.country ?? "",
      lat,
      lon,
    },
    timezone,
    today: toLocal(current.dt, timezone).date,
    current: {
      dt: current.dt,
      temp: current.main.temp,
      feelsLike: current.main.feels_like,
      humidity: current.main.humidity,
      windSpeed: current.wind.speed,
      pop: nearestPop(hours, current.dt),
      weather: currentWeather,
      isDay: currentWeather.icon.endsWith("d"),
    },
    daily: buildDaily(hours, timezone),
  };
}
