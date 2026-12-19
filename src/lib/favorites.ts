"use client";

import { useCallback, useSyncExternalStore } from "react";

import { createLocalStore } from "./local-store";

/** 保存した都市 */
export type FavoritePlace = {
  id: string;
  name: string;
  lat: number;
  lon: number;
};

export const MAX_FAVORITES = 10;
const EMPTY: FavoritePlace[] = [];

/** 緯度・経度を小数第2位（約1km）で丸めて、同じ場所かどうかの判定に使う */
export const placeId = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`;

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

const { read, write, subscribe } = createLocalStore("weather-app:favorites", EMPTY, (value) =>
  Array.isArray(value) ? value.filter(isFavorite).slice(0, MAX_FAVORITES) : EMPTY,
);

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
