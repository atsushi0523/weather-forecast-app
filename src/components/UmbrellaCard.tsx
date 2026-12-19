"use client";

import { useEffect, useState } from "react";

import type { FavoritePlace } from "@/lib/favorites";
import { formatDateJa } from "@/lib/format";
import type { WeatherBundle } from "@/lib/types";
import {
  combineJudgements,
  describeJudgement,
  isValidOuting,
  judgeUmbrella,
  type UmbrellaLevel,
} from "@/lib/umbrella";
import type { UmbrellaSettings } from "@/lib/umbrella-settings";
import { requestWeather } from "@/lib/weather-client";

import { NotifySettingsForm } from "./NotifySettingsForm";

type Props = {
  /** 表示中の都市の天気。自宅と職場が決まっていないときの判定に使う */
  data: WeatherBundle;
  favorites: FavoritePlace[];
  settings: UmbrellaSettings;
  onChange: (patch: Partial<UmbrellaSettings>) => void;
};

const RESULTS: Record<UmbrellaLevel, { icon: string; text: string; className: string }> = {
  long: { icon: "☔", text: "長い傘が必要", className: "text-sky-800" },
  folding: { icon: "🌂", text: "折りたたみ傘があると安心", className: "text-sky-700" },
  none: { icon: "🙆", text: "傘は不要", className: "text-slate-700" },
};

/** 取得の結果。error は取得に失敗したことを表す */
type Fetched = WeatherBundle | "error";

/** 場所ごとの天気を取得する。まだ届いていない場所は undefined になる */
function usePlacesWeather(places: FavoritePlace[]) {
  const [results, setResults] = useState<Record<string, Fetched>>({});
  const [attempt, setAttempt] = useState(0);
  // 配列は毎回作り直されるので、中身が同じなら取得し直さないように文字列で比べる
  const key = JSON.stringify(places.map(({ id, lat, lon }) => ({ id, lat, lon })));

  useEffect(() => {
    let active = true;
    const targets = JSON.parse(key) as { id: string; lat: number; lon: number }[];
    for (const { id, lat, lon } of targets) {
      const save = (value: Fetched) => {
        if (active) setResults((prev) => ({ ...prev, [id]: value }));
      };
      requestWeather({ lat, lon }).then(save, () => save("error"));
    }
    return () => {
      active = false;
    };
  }, [key, attempt]);

  function retry() {
    setResults({});
    setAttempt((n) => n + 1);
  }

  return { results, retry };
}

/** 傘いる？判定。自宅と職場が決まっていれば2か所、なければ表示中の都市で判定する */
export function UmbrellaCard({ data, favorites, settings, onChange }: Props) {
  const home = favorites.find((f) => f.id === settings.homeId);
  const work = favorites.find((f) => f.id === settings.workId);
  const both = home && work ? [home, work] : null;
  const unique = both ? both.filter((p, i) => both.findIndex((q) => q.id === p.id) === i) : [];
  const { results, retry } = usePlacesWeather(unique);

  const validOuting = isValidOuting(settings);
  const bundles: (Fetched | undefined)[] = both ? both.map((p) => results[p.id]) : [data];
  const loading = bundles.some((b) => b === undefined);
  const failed = bundles.some((b) => b === "error");

  // 2か所で「今日か翌日か」がずれないように、同じ時刻で判定する
  const loaded = bundles.filter((b) => b !== undefined && b !== "error");
  const now = Math.max(...loaded.map((b) => b.current.dt));
  const judgements = bundles.map((b) =>
    b === undefined || b === "error" ? null : judgeUmbrella(b, settings, now),
  );
  const level = combineJudgements(judgements);
  const date = judgements.find((j) => j !== null)?.date;

  const rowText = (i: number) => {
    if (bundles[i] === undefined) return "判定中…";
    if (bundles[i] === "error") return "予報を取得できませんでした";
    const j = judgements[i];
    return j ? describeJudgement(j) : "予報が足りず判定できません";
  };

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="umbrella-title">
      <h2 id="umbrella-title" className="text-sm text-slate-500">
        傘いる？{validOuting && !loading && date && `　${formatDateJa(date)}`}
      </h2>

      <div aria-live="polite">
        {!validOuting ? (
          <p className="mt-1 text-red-700">帰宅時刻は、出発時刻より後にしてください（日付をまたぐ外出には対応していません）</p>
        ) : loading ? (
          <p className="mt-1 text-2xl font-bold text-slate-500">判定中…</p>
        ) : level ? (
          <p className={`mt-1 text-2xl font-bold ${RESULTS[level].className}`}>
            <span aria-hidden="true">{RESULTS[level].icon}</span> {RESULTS[level].text}
          </p>
        ) : (
          <p className="mt-1 text-2xl font-bold text-amber-800">判定できませんでした</p>
        )}
      </div>

      {validOuting && (
        <dl className="mt-2 space-y-1">
          {(both ?? [data.place]).map((p, i) => (
            <div key={i} className="flex flex-wrap gap-x-2">
              <dt className="font-medium">{both ? `${i === 0 ? "自宅" : "職場"}（${p.name}）` : p.name}</dt>
              <dd className="text-slate-600">{rowText(i)}</dd>
            </div>
          ))}
        </dl>
      )}

      {failed && (
        <button
          type="button"
          onClick={retry}
          className="mt-2 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-200"
        >
          もう一度取得する
        </button>
      )}

      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <TimeField label="出発" value={settings.leave} onChange={(leave) => onChange({ leave })} />
        <TimeField label="帰宅" value={settings.back} onChange={(back) => onChange({ back })} />
        {favorites.length > 0 && (
          <>
            <PlaceField
              label="自宅"
              value={home?.id ?? null}
              favorites={favorites}
              onChange={(homeId) => onChange({ homeId })}
            />
            <PlaceField
              label="職場"
              value={work?.id ?? null}
              favorites={favorites}
              onChange={(workId) => onChange({ workId })}
            />
          </>
        )}
      </div>

      <p className="mt-3 text-xs text-slate-500">
        {!both &&
          (favorites.length > 0
            ? "自宅と職場を両方選ぶと、2か所をまとめて判定します。今は表示中の都市で判定しています。"
            : "「☆ 保存」で都市を保存すると、自宅と職場に選べます。今は表示中の都市で判定しています。")}
        3時間ごとの予報で判定するため、短時間の急な雨は予測できません。
      </p>

      <NotifySettingsForm outing={settings} home={home} work={work} />
    </section>
  );
}

const FIELD_CLASS =
  "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-800 outline-none focus:ring-2 focus:ring-sky-400";

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="text-slate-600">{label}</span>
      <input type="time" value={value} onChange={(e) => onChange(e.target.value)} className={FIELD_CLASS} />
    </label>
  );
}

function PlaceField({
  label,
  value,
  favorites,
  onChange,
}: {
  label: string;
  value: string | null;
  favorites: FavoritePlace[];
  onChange: (id: string | null) => void;
}) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="text-slate-600">{label}</span>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={FIELD_CLASS}>
        <option value="">未設定</option>
        {favorites.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
    </label>
  );
}
