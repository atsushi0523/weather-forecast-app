"use client";

import { useCallback, useSyncExternalStore } from "react";

import { createLocalStore } from "./local-store";

/** 傘の判定の設定。自宅と職場は、保存した都市の id で持つ */
export type UmbrellaSettings = {
  leave: string;
  back: string;
  homeId: string | null;
  workId: string | null;
};

const DEFAULTS: UmbrellaSettings = { leave: "08:00", back: "19:00", homeId: null, workId: null };

function parse(value: unknown): UmbrellaSettings {
  if (typeof value !== "object" || value === null) return DEFAULTS;
  const o = value as Record<string, unknown>;
  return {
    leave: typeof o.leave === "string" ? o.leave : DEFAULTS.leave,
    back: typeof o.back === "string" ? o.back : DEFAULTS.back,
    homeId: typeof o.homeId === "string" ? o.homeId : null,
    workId: typeof o.workId === "string" ? o.workId : null,
  };
}

const store = createLocalStore("weather-app:umbrella", DEFAULTS, parse);

/** 傘の判定の設定と、変更の関数 */
export function useUmbrellaSettings() {
  const settings = useSyncExternalStore(store.subscribe, store.read, () => DEFAULTS);

  const update = useCallback((patch: Partial<UmbrellaSettings>) => {
    store.write({ ...store.read(), ...patch });
  }, []);

  /** 保存した都市が削除されたとき、自宅・職場に選ばれていれば未設定に戻す */
  const forgetPlace = useCallback((id: string) => {
    const s = store.read();
    if (s.homeId !== id && s.workId !== id) return;
    store.write({
      ...s,
      homeId: s.homeId === id ? null : s.homeId,
      workId: s.workId === id ? null : s.workId,
    });
  }, []);

  return { settings, update, forgetPlace };
}
