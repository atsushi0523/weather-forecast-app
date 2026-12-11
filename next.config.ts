import type { NextConfig } from "next";

/** すべてのページと API に付けるセキュリティ用のヘッダー */
const securityHeaders = [
  // ファイルの種類をブラウザに推測させない（JSON を HTML として扱わせない）
  { key: "X-Content-Type-Options", value: "nosniff" },
  // 外部サイトへのリンクで、URL のパスやクエリ（緯度・経度など）を送らない
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // ほかのサイトの iframe に埋め込ませない（クリックジャッキング対策）
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  // 使う機能だけ許可する。位置情報は「現在地」ボタンで使うので自分のサイトにだけ許可する
  {
    key: "Permissions-Policy",
    value: "geolocation=(self), camera=(), microphone=(), payment=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  // 「X-Powered-By: Next.js」を返さない（使っている技術を外に出さない）
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
