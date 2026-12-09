/**
 * 天気の種類と昼夜から、背景のグラデーションを決める。
 * Tailwind はソースコード中の文字列からクラスを拾うので、クラス名は省略せずに書く。
 */

type ThemeKey = "clear" | "clouds" | "rain" | "thunder" | "snow" | "mist";

const THEMES: Record<ThemeKey, { day: string; night: string }> = {
  clear: {
    day: "from-sky-400 via-sky-500 to-blue-600",
    night: "from-slate-900 via-indigo-950 to-blue-950",
  },
  clouds: {
    day: "from-slate-300 via-slate-400 to-slate-500",
    night: "from-slate-700 via-slate-800 to-slate-900",
  },
  rain: {
    day: "from-slate-400 via-sky-700 to-slate-700",
    night: "from-slate-800 via-sky-950 to-slate-950",
  },
  thunder: {
    day: "from-slate-600 via-purple-900 to-slate-800",
    night: "from-gray-950 via-purple-950 to-black",
  },
  snow: {
    day: "from-sky-50 via-sky-100 to-slate-300",
    night: "from-slate-600 via-sky-900 to-slate-900",
  },
  mist: {
    day: "from-stone-300 via-gray-300 to-gray-400",
    night: "from-gray-700 via-gray-800 to-gray-900",
  },
};

function toThemeKey(main: string): ThemeKey {
  switch (main) {
    case "Clear":
      return "clear";
    case "Clouds":
      return "clouds";
    case "Rain":
    case "Drizzle":
      return "rain";
    case "Thunderstorm":
      return "thunder";
    case "Snow":
      return "snow";
    default:
      // Mist / Fog / Haze / Smoke / Dust / Sand / Ash / Squall / Tornado
      return "mist";
  }
}

/** 背景のクラスを返す。背景が明るいときは文字を暗くする */
export function getBackground(main: string | undefined, isDay: boolean) {
  const key = main ? toThemeKey(main) : "clear";
  const gradient = THEMES[key][isDay ? "day" : "night"];
  const isLight = isDay && (key === "snow" || key === "mist" || key === "clouds");
  return {
    className: `bg-gradient-to-br ${gradient}`,
    textClassName: isLight ? "text-slate-800" : "text-white",
  };
}
