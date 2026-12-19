# 天気予報アプリ

[OpenWeatherMap](https://openweathermap.org/) の無料 API と連携した天気予報の Web アプリです。
都市名か現在地から、今の天気と5日間の予報を表示します。カレンダーで日付を選ぶと、その日の予報に切り替わります。

- 公開URL：https://weather-forecast-app1.vercel.app/

<!-- スクリーンショット：docs/screenshot.png を置いたら下の行のコメントを外す -->
<!-- ![スクリーンショット](docs/screenshot.png) -->

## 機能

| 機能 | 内容 |
|---|---|
| 都市の検索 | 日本語・英語の都市名で検索。候補が複数ある場合は一覧から選ぶ |
| 現在地 | ブラウザの位置情報から表示。許可されなかった場合は東京を表示 |
| 今の天気 | 気温、体感温度、天気、湿度、降水確率、風速 |
| カレンダー | 月表示。予報がある5日間だけ選べ、各日に天気アイコンを表示 |
| 選んだ日の予報 | 最高・最低気温、代表的な天気（その日に一番多く出てくる天気）、最大降水確率、平均湿度、3時間ごとの推移 |
| 都市の保存 | 表示中の都市を最大10件まで保存（ブラウザの localStorage） |
| 傘いる？判定 | 出発から帰宅までの予報だけを使い、「長い傘」「折りたたみ傘」「不要」を一言で表示 |
| 自宅と職場の雨チェック | 保存した都市から自宅と職場を選ぶと、2か所をまとめて判定 |
| LINE 通知 | 傘が要る日の朝に LINE へ知らせる（平日のみ。通知先は開発者本人だけ）。場所と時刻は画面から設定する |
| 背景の切り替え | 天気（晴れ・曇り・雨・雷雨・雪・霧）と昼夜で背景のグラデーションが変わる。カレンダーでほかの日を選ぶと、その日の天気に合わせて変わる |

## 使った技術

- Next.js 16（App Router）/ React 19 / TypeScript
- Tailwind CSS 4
- react-day-picker（カレンダー）
- OpenWeatherMap API（無料プラン）
  - Current Weather：今の天気
  - 5 Day / 3 Hour Forecast：5日間の予報（降水確率を含む）
  - Geocoding：都市名と緯度・経度の変換
- LINE Messaging API（傘の通知）
- Upstash Redis（通知の設定の保存）
- Vercel（ホスティング、Cron Jobs による定期実行）

## 構成とAPIキーの扱い

```
ブラウザ ──> /api/weather, /api/geocode（Next.js の Route Handler）──> OpenWeatherMap
                         ↑ ここでだけ API キーを使う
```

- API キーは環境変数 `OPENWEATHER_API_KEY` で管理し、コードには書いていません
- `NEXT_PUBLIC_` を付けていないので、キーはブラウザ向けの JS に含まれません
- OpenWeatherMap はサーバー側からだけ呼び、ブラウザは自分のアプリの `/api/...` だけを呼びます
- `src/lib/openweather.ts` は `server-only` を読み込んでいるので、ブラウザ側から import するとビルドエラーになります
- `.env.local` は `.gitignore` で除外しています。必要な変数名は `.env.example` にあります
- API の呼び出しを減らすため、レスポンスを Vercel の CDN でキャッシュしています（天気は10分、地名の検索は1日）

### 悪用への対策

- `/api/weather` は `lat` と `lon` だけを受け取り、サーバー側で小数第2位（約1km）に丸めます。
  桁の多い値や余計なパラメーターが付いたリクエストは、丸めた URL に転送（308）します。
  これにより、値を少しずつ変えてキャッシュをすり抜け、OpenWeatherMap の無料枠を使い切らせることができません
- 外から受け取った文字列をレスポンスに含めません（地名はサーバーが緯度・経度から調べます）
- すべてのレスポンスにセキュリティ用のヘッダーを付けています（`X-Content-Type-Options`、`Referrer-Policy`、
  `X-Frame-Options` / `frame-ancestors`、`Permissions-Policy`）。`X-Powered-By` は返しません
- 無料プラン（クレジットカード未登録）なので、仮に上限を超えても料金は発生しません

## 傘の判定と LINE 通知

朝に天気を見たのに、帰りの雨で濡れてしまう通勤・通学者のための機能です。
日別の天気アイコンは「その日に一番多い天気」なので、夕方だけの雨が隠れます。そこで、外にいる時間の予報だけで判定します。

| 結果 | 条件（外にいる時間のうち、どこかで当てはまれば採用） |
|---|---|
| 長い傘が必要 | 降水確率50%以上、かつ3時間の降水量が3mm以上 |
| 折りたたみ傘があると安心 | 降水確率30%以上 |
| 傘は不要 | すべて30%未満 |

```
画面で自宅・職場・時刻を保存（合言葉が必要）──> /api/notify-settings ──> Upstash Redis
                                                                        │
Vercel Cron（平日の朝6時台）──> /api/cron/umbrella <── 設定を読む ───────┘
                                        ├─ 予報を取得 ──> OpenWeatherMap（自宅・職場）
                                        └─ 傘が要る日だけ ──> LINE
```

- `/api/cron/umbrella` は `CRON_SECRET` が一致しないと401を返します
- 通知の設定を変えるには合言葉が必要です。同じ接続元からは1時間に10回までしか試せません
- データベースに保存するのは、都市名、約1kmに丸めた緯度・経度、時刻だけです。「通知を止める」で削除できます
- 同じ日に2回実行されても、`X-Line-Retry-Key` により LINE に届くのは1通だけです
- 天気を取得できなかった日は「判定ができませんでした」と送ります
- 3時間ごとの予報を使うため、短時間の急な雨は予測できません

LINE 通知を使うときは、[要件定義書.md](要件定義書.md) の「LINE通知の準備」を行い、`.env.example` にある
`LINE_`、`CRON_SECRET`、`NOTIFY_PASSPHRASE` の環境変数を Vercel に設定して、Upstash Redis をつなぎます。設定しなくても、ほかの機能は使えます。

## ローカルで動かす

必要なもの：Node.js 20 以上、OpenWeatherMap の API キー（[無料登録](https://home.openweathermap.org/users/sign_up)のあと、[API keys](https://home.openweathermap.org/api_keys) の画面で発行）

```bash
git clone https://github.com/<ユーザー名>/weather-forecast-app.git
cd weather-forecast-app
npm install

# .env.example をコピーして、API キーを入れる
cp .env.example .env.local
# .env.local を開いて OPENWEATHER_API_KEY=発行したキー と書く

npm run dev
```

http://localhost:3000 を開きます。

> API キーは、発行してから使えるようになるまで最大2時間ほどかかることがあります。
> その間は「APIキーが無効か、まだ有効になっていません」と表示されます。

## Vercel へのデプロイ

1. Vercel の画面で「Add New → Project」から、この GitHub リポジトリをインポートする
2. 「Environment Variables」に `OPENWEATHER_API_KEY` を追加し、API キーを入れる
3. 「Deploy」を押す

以降は `main` ブランチに push するたびに、自動でデプロイされます。

## ディレクトリ構成

```
src/
├── app/
│   ├── api/
│   │   ├── cron/umbrella/route.ts 傘の判定とLINE通知（サーバー側）
│   │   ├── notify-settings/route.ts LINE通知の設定の保存と削除（サーバー側）
│   │   ├── geocode/route.ts   都市名の検索（サーバー側）
│   │   └── weather/route.ts   今の天気と5日間の予報（サーバー側）
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/
│   ├── WeatherApp.tsx         画面全体と状態の管理
│   ├── SearchBox.tsx          都市の検索と現在地ボタン
│   ├── FavoritesBar.tsx       保存した都市
│   ├── UmbrellaCard.tsx       傘いる？判定、自宅と職場の雨チェック
│   ├── NotifySettingsForm.tsx LINE通知の設定
│   ├── CurrentWeatherCard.tsx 今の天気
│   ├── ForecastCalendar.tsx   カレンダー
│   ├── DayDetail.tsx          選んだ日の予報
│   └── WeatherIcon.tsx
└── lib/
    ├── openweather.ts         OpenWeatherMap を呼ぶ処理（サーバー専用）
    ├── forecast.ts            3時間ごとの予報を日ごとにまとめる処理
    ├── umbrella.ts            傘の判定（画面とLINE通知で共通）
    ├── umbrella-settings.ts   外出時刻、自宅・職場の設定（localStorage）
    ├── notify-settings.ts     LINE通知の設定の確認と保存（サーバー専用）
    ├── passphrase.ts          合言葉の確認（サーバー専用）
    ├── kv.ts                  Upstash Redis を呼ぶ処理（サーバー専用）
    ├── line.ts                LINE に送る処理（サーバー専用）
    ├── weather-client.ts      ブラウザから /api/weather を呼ぶ処理
    ├── local-store.ts         localStorage の共通処理
    ├── favorites.ts           都市の保存（localStorage）
    ├── theme.ts               天気による背景
    ├── format.ts              表示の整形
    ├── http.ts                API レスポンスの共通処理
    └── types.ts               型の定義
```

## 補足

- 無料プランの予報は5日分（3時間ごと）なので、カレンダーで選べるのは予報がある日だけです
- 日付は、その都市の現地時間で分けています（API の時刻は UTC のため）
- 要件定義は [要件定義書.md](要件定義書.md) にまとめています
