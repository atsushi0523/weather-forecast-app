"use client";

import { useCallback, useSyncExternalStore } from "react";

/** 保存した都市 */
export type FavoritePlace = {
  id: string;
  name: string;
  lat: number;
  lon: number;
};

export const MAX_FAVORITES = 10;
const STORAGE_KEY = "weather-app:favorites";
const EMPTY: FavoritePlace[] = [];

/** 緯度・経度を小数第2位（約1km）で丸めて、同じ場所かどうかの判定に使う */
export const placeId = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`;

/* ---------- localStorage を外部ストアとして扱う ---------- */

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedValue: FavoritePlace[] = EMPTY;

function isFavorite(v: unknown): v is FavoritePlace {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.name === "string" &&
    typeof o.lat === "number" &&
    typeof o.lon === "number"
  );
}

function read(): FavoritePlace[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return EMPTY;
  }
  // 同じ文字列なら同じ配列を返す（useSyncExternalStore の無限ループを防ぐ）
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cachedValue = Array.isArray(parsed) ? parsed.filter(isFavorite).slice(0, MAX_FAVORITES) : EMPTY;
  } catch {
    cachedValue = EMPTY;
  }
  return cachedValue;
}

function write(list: FavoritePlace[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // 容量オーバーやプライベートモードで保存できない場合は何もしない
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 別のタブで変更されたときも反映する
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** 保存した都市の一覧と、追加・削除の関数 */
export function useFavorites() {
  const favorites = useSyncExternalStore(subscribe, read, () => EMPTY);

  const add = useCallback((place: Omit<FavoritePlace, "id">) => {
    const list = read();
    const id = placeId(place.lat, place.lon);
    if (list.some((f) => f.id === id) || list.length >= MAX_FAVORITES) return;
    write([...list, { ...place, id }]);
  }, []);

  const remove = useCallback((id: string) => {
    write(read().filter((f) => f.id !== id));
  }, []);

  return { favorites, add, remove };
}
