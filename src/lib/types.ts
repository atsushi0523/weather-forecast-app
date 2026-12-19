/** 天気の状態（OpenWeatherMap の weather[0] を整形したもの） */
export type WeatherCondition = {
  /** 天気の種類（Clear / Clouds / Rain など）。背景の切り替えに使う */
  main: string;
  /** 日本語の説明（lang=ja） */
  description: string;
  /** アイコンのコード（例: 01d）。末尾が d なら昼、n なら夜 */
  icon: string;
};

/** 都市名検索の候補 */
export type PlaceCandidate = {
  name: string;
  state?: string;
  country: string;
  lat: number;
  lon: number;
};

/** 今の天気 */
export type CurrentWeather = {
  dt: number;
  temp: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  /** 降水確率（0〜1）。予報の一番近い時間帯の値。取れない場合は null */
  pop: number | null;
  weather: WeatherCondition;
  isDay: boolean;
};

/** 3時間ごとの予報 */
export type HourlyForecast = {
  dt: number;
  /** その都市の現地時刻（HH:MM） */
  time: string;
  temp: number;
  feelsLike: number;
  humidity: number;
  /** 降水確率（0〜1） */
  pop: number;
  /** 3時間の降水量（雨＋雪、mm） */
  precipitation: number;
  windSpeed: number;
  weather: WeatherCondition;
};

/** 日ごとにまとめた予報 */
export type DailyForecast = {
  /** その都市の現地日付（YYYY-MM-DD） */
  date: string;
  tempMax: number;
  tempMin: number;
  /** その日の最大降水確率（0〜1） */
  popMax: number;
  humidityAvg: number;
  /** その日に一番多く出てくる天気 */
  weather: WeatherCondition;
  hours: HourlyForecast[];
};

/** /api/weather のレスポンス */
export type WeatherBundle = {
  place: { name: string; country: string; lat: number; lon: number };
  /** UTC との差（秒） */
  timezone: number;
  /** その都市の現地の今日（YYYY-MM-DD） */
  today: string;
  current: CurrentWeather;
  daily: DailyForecast[];
};

/** API のエラーレスポンス */
export type ApiErrorBody = { error: string };
