const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** "YYYY-MM-DD" をブラウザのローカル時刻の Date（その日の 0 時）にする。カレンダーで使う */
export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Date（ブラウザのローカル時刻）を "YYYY-MM-DD" にする */
export function toYmd(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "YYYY-MM-DD" を「12月9日（水）」の形にする */
export function formatDateJa(ymd: string): string {
  const date = parseYmd(ymd);
  return `${date.getMonth() + 1}月${date.getDate()}日（${WEEKDAYS[date.getDay()]}）`;
}

export const formatTemp = (t: number) => `${Math.round(t)}℃`;

export const formatPop = (pop: number | null) =>
  pop === null ? "—" : `${Math.round(pop * 100)}%`;

export const iconUrl = (icon: string) => `https://openweathermap.org/img/wn/${icon}@2x.png`;
