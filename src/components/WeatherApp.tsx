"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { MAX_FAVORITES, placeId, useFavorites } from "@/lib/favorites";
import { getBackground } from "@/lib/theme";
import type { ApiErrorBody, PlaceCandidate, WeatherBundle } from "@/lib/types";

import { CurrentWeatherCard } from "./CurrentWeatherCard";
import { DayDetail } from "./DayDetail";
import { FavoritesBar } from "./FavoritesBar";
import { ForecastCalendar } from "./ForecastCalendar";
import { SearchBox } from "./SearchBox";

/**
 * 表示する場所。
 * name は画面に出す地名で、サーバーには送らない（検索で選んだ都市名を優先して表示するため）。
 * name がない場合（現在地）は、サーバーが緯度・経度から調べた地名を表示する
 */
type Target = { lat: number; lon: number; name?: string };

const DEFAULT_TARGET: Target = { lat: 35.6895, lon: 139.6917, name: "東京" };

/** 小数第2位（約1km）に丸める。サーバー側と同じ丸め方にして、リダイレクトなしでキャッシュに乗せる */
const round2 = (n: number) => Math.round(n * 100) / 100;

/** 自分のアプリの /api/weather を呼ぶ（OpenWeatherMap は直接呼ばない） */
async function requestWeather(target: Target): Promise<WeatherBundle> {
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

export function WeatherApp() {
  const [data, setData] = useState<WeatherBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const requestId = useRef(0);
  const { favorites, add, remove } = useFavorites();

  /** 天気を取得して反映する。state の更新は Promise のコールバックの中だけで行う */
  const fetchWeather = useCallback((target: Target) => {
    // 連続で切り替えたときに、古いレスポンスで上書きしないための番号
    const id = ++requestId.current;
    const isLatest = () => id === requestId.current;

    requestWeather(target).then(
      (body) => {
        if (!isLatest()) return;
        setData(body);
        setSelectedDate(body.today);
        setLoading(false);
      },
      (err: unknown) => {
        if (!isLatest()) return;
        setError(err instanceof Error ? err.message : "天気情報を取得できませんでした");
        setLoading(false);
      },
    );
  }, []);

  /** 場所を切り替えるとき（ボタン操作など）に呼ぶ */
  function load(target: Target) {
    setLoading(true);
    setError(null);
    fetchWeather(target);
  }

  // 最初は東京を表示する（loading の初期値は true）
  useEffect(() => {
    fetchWeather(DEFAULT_TARGET);
  }, [fetchWeather]);

  function handleSelectPlace(place: PlaceCandidate) {
    setNotice(null);
    load({ lat: place.lat, lon: place.lon, name: place.name });
  }

  function handleLocate() {
    const fallback = (reason: string) => {
      setNotice(`${reason}東京の天気を表示します。`);
      load(DEFAULT_TARGET);
    };

    if (!("geolocation" in navigator)) {
      fallback("このブラウザは位置情報に対応していません。");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setNotice(null);
        load({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      (err) => {
        setLocating(false);
        fallback(
          err.code === err.PERMISSION_DENIED
            ? "位置情報の利用が許可されませんでした。"
            : err.code === err.TIMEOUT
              ? "位置情報の取得に時間がかかりすぎました。"
              : "位置情報を取得できませんでした。",
        );
      },
      { timeout: 10_000, maximumAge: 10 * 60_000 },
    );
  }

  const currentId = data ? placeId(data.place.lat, data.place.lon) : null;
  const isFavorite = favorites.some((f) => f.id === currentId);

  function handleToggleFavorite() {
    if (!data || !currentId) return;
    if (isFavorite) remove(currentId);
    else add({ name: data.place.name, lat: data.place.lat, lon: data.place.lon });
  }

  // 選んだ日がない場合（夜遅くで今日の予報が残っていないときなど）は最初の日にする
  const selectedDay = data
    ? (data.daily.find((d) => d.date === selectedDate) ?? data.daily[0])
    : undefined;
  const isToday = !!data && selectedDay?.date === data.today;

  // 背景：今日を選んでいるときは今の天気（昼夜を含む）、ほかの日はその日の代表的な天気（昼）
  const background =
    data && selectedDay && !isToday
      ? getBackground(selectedDay.weather.main, true)
      : getBackground(data?.current.weather.main, data?.current.isDay ?? true);

  return (
    <div
      className={`min-h-screen bg-fixed transition-colors duration-700 ${background.className} ${background.textClassName}`}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 sm:py-10">
        <header>
          <h1 className="text-2xl font-bold sm:text-3xl">天気予報</h1>
          <p className="text-sm opacity-80">都市名か現在地から、今の天気と5日間の予報を表示します</p>
        </header>

        <SearchBox onSelectPlace={handleSelectPlace} onLocate={handleLocate} locating={locating} />

        <FavoritesBar
          favorites={favorites}
          currentId={currentId}
          onSelect={(f) => {
            setNotice(null);
            load({ lat: f.lat, lon: f.lon, name: f.name });
          }}
          onRemove={remove}
        />

        {notice && (
          <p role="status" className="rounded-lg bg-amber-50/95 px-4 py-2 text-sm text-amber-900">
            {notice}
          </p>
        )}

        {error && (
          <div role="alert" className="rounded-lg bg-red-50/95 px-4 py-3 text-sm text-red-700">
            <p>{error}</p>
            {data && <p className="mt-1 text-red-600/80">前に表示していた天気をそのまま表示しています。</p>}
          </div>
        )}

        {!data && loading && <LoadingCards />}

        {data && selectedDay && (
          <div
            className={`grid gap-4 transition-opacity md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] ${
              loading ? "opacity-60" : ""
            }`}
            aria-busy={loading}
          >
            <div className="flex flex-col gap-4">
              <CurrentWeatherCard
                data={data}
                isFavorite={isFavorite}
                canAddFavorite={favorites.length < MAX_FAVORITES}
                onToggleFavorite={handleToggleFavorite}
              />
              <ForecastCalendar
                key={currentId}
                daily={data.daily}
                selectedDate={selectedDay.date}
                today={data.today}
                onSelectDate={setSelectedDate}
              />
            </div>
            <DayDetail day={selectedDay} isToday={isToday} />
          </div>
        )}

        <footer className="mt-4 text-center text-xs opacity-70">
          天気データ：
          <a
            href="https://openweathermap.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            OpenWeatherMap
          </a>
        </footer>
      </div>
    </div>
  );
}

function LoadingCards() {
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]" aria-busy="true">
      <p className="sr-only">天気情報を読み込んでいます</p>
      <div className="flex flex-col gap-4">
        <div className="card h-64 animate-pulse" />
        <div className="card h-80 animate-pulse" />
      </div>
      <div className="card h-96 animate-pulse" />
    </div>
  );
}
