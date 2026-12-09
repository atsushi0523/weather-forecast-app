import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "天気予報",
  description: "OpenWeatherMap の API を使った天気予報アプリ。都市名か現在地から、今の天気と5日間の予報を表示します。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
