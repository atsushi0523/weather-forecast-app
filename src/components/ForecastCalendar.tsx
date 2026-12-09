"use client";

import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { DayPicker, type DayButtonProps } from "react-day-picker";
import { ja } from "react-day-picker/locale";
import "react-day-picker/style.css";

import { iconUrl, parseYmd, toYmd } from "@/lib/format";
import type { DailyForecast } from "@/lib/types";

type Props = {
  daily: DailyForecast[];
  selectedDate: string;
  today: string;
  onSelectDate: (date: string) => void;
};

/** 日付ごとのアイコンを、カレンダーのマスに渡すためのコンテキスト */
const DayIconContext = createContext<Map<string, { icon: string; label: string }>>(new Map());

/** 予報がある日に天気アイコンを出すマス */
function DayButtonWithIcon({ day, modifiers, children, ...buttonProps }: DayButtonProps) {
  const icons = useContext(DayIconContext);
  const ref = useRef<HTMLButtonElement>(null);
  const info = modifiers.outside ? undefined : icons.get(toYmd(day.date));

  // 元の DayButton と同じく、キーボード操作でフォーカスを移す
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <button ref={ref} {...buttonProps}>
      <span className="flex flex-col items-center leading-none">
        <span>{children}</span>
        {info && (
          // カレンダーのマスに入れる小さな飾りなので、next/image は使わない
          // eslint-disable-next-line @next/next/no-img-element
          <img src={iconUrl(info.icon)} alt={info.label} width={28} height={28} className="-mb-1" />
        )}
      </span>
    </button>
  );
}

/** 予報がある日だけ選べる月表示のカレンダー */
export function ForecastCalendar({ daily, selectedDate, today, onSelectDate }: Props) {
  const { icons, available, first, last } = useMemo(() => {
    const icons = new Map(daily.map((d) => [d.date, { icon: d.weather.icon, label: d.weather.description }]));
    return {
      icons,
      available: new Set(daily.map((d) => d.date)),
      first: parseYmd(daily[0].date),
      last: parseYmd(daily[daily.length - 1].date),
    };
  }, [daily]);

  return (
    <section className="card p-4 sm:p-5" aria-labelledby="calendar-title">
      <h2 id="calendar-title" className="font-bold">
        日付を選ぶ
      </h2>
      <p className="mt-0.5 text-xs text-slate-500">予報がある5日間だけ選べます</p>

      <DayIconContext value={icons}>
        <DayPicker
          mode="single"
          required
          locale={ja}
          selected={parseYmd(selectedDate)}
          onSelect={(date) => onSelectDate(toYmd(date))}
          disabled={(date) => !available.has(toYmd(date))}
          today={parseYmd(today)}
          defaultMonth={first}
          startMonth={first}
          endMonth={last}
          components={{ DayButton: DayButtonWithIcon }}
          className="forecast-calendar mt-2"
        />
      </DayIconContext>
    </section>
  );
}
