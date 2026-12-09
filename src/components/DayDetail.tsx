import { formatDateJa, formatPop, formatTemp } from "@/lib/format";
import type { DailyForecast } from "@/lib/types";

import { WeatherIcon } from "./WeatherIcon";

type Props = { day: DailyForecast; isToday: boolean };

/** 選んだ日の予報（まとめと3時間ごとの推移） */
export function DayDetail({ day, isToday }: Props) {
  return (
    <section className="card p-5 sm:p-6" aria-labelledby="day-title">
      <p className="text-sm text-slate-500">選んだ日の予報</p>
      <h2 id="day-title" className="text-xl font-bold">
        {formatDateJa(day.date)}
        {isToday && (
          <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 align-middle text-xs font-medium text-sky-700">
            今日
          </span>
        )}
      </h2>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-1">
          <WeatherIcon icon={day.weather.icon} alt={day.weather.description} size={72} className="-my-2 -ml-2" />
          <p className="font-medium">{day.weather.description}</p>
        </div>
        <p className="text-lg">
          <span className="font-bold text-rose-600">{formatTemp(day.tempMax)}</span>
          <span className="mx-1 text-slate-400">/</span>
          <span className="font-bold text-sky-700">{formatTemp(day.tempMin)}</span>
        </p>
        <p>
          <span className="text-sm text-slate-500">降水確率（最大）</span>{" "}
          <span className="font-semibold">{formatPop(day.popMax)}</span>
        </p>
        <p>
          <span className="text-sm text-slate-500">湿度（平均）</span>{" "}
          <span className="font-semibold">{day.humidityAvg}%</span>
        </p>
      </div>

      {day.hours.length < 8 && (
        <p className="mt-2 text-xs text-slate-500">
          ※ 予報がある時間帯（{day.hours[0].time}〜{day.hours[day.hours.length - 1].time}）だけで集計しています
        </p>
      )}

      <h3 className="mt-5 text-sm font-semibold text-slate-600">3時間ごとの推移</h3>
      <div className="mt-2 overflow-x-auto pb-1">
        <ol className="flex min-w-max gap-2">
          {day.hours.map((h) => (
            <li
              key={h.dt}
              className="flex w-[4.75rem] flex-col items-center rounded-xl bg-slate-100/80 px-1 py-2 text-center"
            >
              <span className="text-sm font-medium text-slate-600">{h.time}</span>
              <WeatherIcon icon={h.weather.icon} alt={h.weather.description} size={48} className="-my-1" />
              <span className="font-semibold">{formatTemp(h.temp)}</span>
              <span className="mt-1 text-xs text-sky-700" title="降水確率">
                ☂ {formatPop(h.pop)}
              </span>
              <span className="text-xs text-slate-500" title="湿度">
                💧 {h.humidity}%
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
