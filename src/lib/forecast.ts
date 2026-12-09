import type { DailyForecast, HourlyForecast, WeatherCondition } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * UNIX 時刻（UTC）を、その都市の現地の日付・時刻に変換する。
 * timezone（UTC との差、秒）を足してから UTC として読むことで、
 * 実行環境のタイムゾーンに関係なく現地の値が得られる。
 */
export function toLocal(dt: number, timezone: number) {
  const d = new Date((dt + timezone) * 1000);
  const hour = d.getUTCHours();
  return {
    date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    time: `${pad(hour)}:${pad(d.getUTCMinutes())}`,
    hour,
  };
}

/**
 * その日に一番多く出てくる天気を選ぶ。
 * 同じ数のものがある場合は、正午に近い時間帯のものを優先する。
 * アイコンは日別の表示なので、昼のもの（末尾 d）にそろえる。
 */
export function pickRepresentative(hours: HourlyForecast[]): WeatherCondition {
  const groups = new Map<string, { count: number; best: HourlyForecast; bestDistance: number }>();

  for (const h of hours) {
    const distance = Math.abs(Number(h.time.slice(0, 2)) - 12);
    const g = groups.get(h.weather.main);
    if (!g) {
      groups.set(h.weather.main, { count: 1, best: h, bestDistance: distance });
    } else {
      g.count += 1;
      if (distance < g.bestDistance) {
        g.best = h;
        g.bestDistance = distance;
      }
    }
  }

  const winner = [...groups.values()].sort(
    (a, b) => b.count - a.count || a.bestDistance - b.bestDistance,
  )[0];

  const { weather } = winner.best;
  return { ...weather, icon: weather.icon.replace(/n$/, "d") };
}

/** 3時間ごとの予報を、その都市の現地日付ごとにまとめる */
export function buildDaily(hours: HourlyForecast[], timezone: number): DailyForecast[] {
  const byDate = new Map<string, HourlyForecast[]>();
  for (const h of hours) {
    const { date } = toLocal(h.dt, timezone);
    const list = byDate.get(date);
    if (list) list.push(h);
    else byDate.set(date, [h]);
  }

  return [...byDate.entries()].map(([date, list]) => ({
    date,
    tempMax: Math.max(...list.map((h) => h.temp)),
    tempMin: Math.min(...list.map((h) => h.temp)),
    popMax: Math.max(...list.map((h) => h.pop)),
    humidityAvg: Math.round(list.reduce((sum, h) => sum + h.humidity, 0) / list.length),
    weather: pickRepresentative(list),
    hours: list,
  }));
}

/** 指定した時刻に一番近い予報の降水確率を返す */
export function nearestPop(hours: HourlyForecast[], dt: number): number | null {
  if (hours.length === 0) return null;
  let nearest = hours[0];
  for (const h of hours) {
    if (Math.abs(h.dt - dt) < Math.abs(nearest.dt - dt)) nearest = h;
  }
  return nearest.pop;
}
