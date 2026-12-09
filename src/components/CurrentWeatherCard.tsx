import { formatPop, formatTemp } from "@/lib/format";
import type { WeatherBundle } from "@/lib/types";

import { WeatherIcon } from "./WeatherIcon";

type Props = {
  data: WeatherBundle;
  isFavorite: boolean;
  canAddFavorite: boolean;
  onToggleFavorite: () => void;
};

/** 今の天気 */
export function CurrentWeatherCard({ data, isFavorite, canAddFavorite, onToggleFavorite }: Props) {
  const { place, current } = data;
  const favoriteDisabled = !isFavorite && !canAddFavorite;

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="current-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">今の天気</p>
          <h2 id="current-title" className="text-2xl font-bold">
            {place.name}
            {place.country && (
              <span className="ml-2 text-base font-normal text-slate-500">{place.country}</span>
            )}
          </h2>
        </div>
        <button
          type="button"
          onClick={onToggleFavorite}
          disabled={favoriteDisabled}
          title={favoriteDisabled ? "保存できるのは10件までです" : undefined}
          aria-pressed={isFavorite}
          className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
            isFavorite
              ? "bg-amber-400 text-amber-950 hover:bg-amber-300"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          {isFavorite ? "★ 保存済み" : "☆ 保存"}
        </button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <WeatherIcon
          icon={current.weather.icon}
          alt={current.weather.description}
          size={96}
          className="-my-3 -ml-3"
        />
        <div>
          <p className="text-5xl font-bold tracking-tight">{formatTemp(current.temp)}</p>
          <p className="mt-1 text-slate-600">
            {current.weather.description}・体感 {formatTemp(current.feelsLike)}
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat label="湿度" value={`${current.humidity}%`} />
        <Stat label="降水確率" value={formatPop(current.pop)} />
        <Stat label="風速" value={`${current.windSpeed.toFixed(1)}m/s`} />
      </dl>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-100/80 px-2 py-2.5">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-lg font-semibold">{value}</dd>
    </div>
  );
}
