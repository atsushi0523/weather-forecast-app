import "server-only";

import { createHash } from "node:crypto";

const PUSH_URL = "https://api.line.me/v2/bot/message/push";
const MAX_ATTEMPTS = 3;

/** 文字列から、毎回同じになる UUID を作る */
function toUuid(seed: string): string {
  const h = createHash("sha256").update(seed).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

/**
 * LINE にテキストを1通送る。
 * dedupeKey が同じものは、24時間以内なら LINE 側で2通目が拒否される（409）。
 * 戻り値は、今回送れたら "sent"、すでに送信済みなら "duplicate"。
 */
export async function pushLineText(
  config: { token: string; userId: string },
  text: string,
  dedupeKey: string,
): Promise<"sent" | "duplicate"> {
  const retryKey = toUuid(dedupeKey);
  let lastError = "";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (attempt > 1) await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt - 1)));

    let res: Response;
    try {
      res = await fetch(PUSH_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.token}`,
          "X-Line-Retry-Key": retryKey,
        },
        body: JSON.stringify({ to: config.userId, messages: [{ type: "text", text }] }),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      lastError = "接続できませんでした";
      continue;
    }

    if (res.ok) return "sent";
    if (res.status === 409) return "duplicate";
    lastError = `HTTP ${res.status}`;
    // 4xx は送り直しても結果が変わらない
    if (res.status < 500) break;
  }

  // トークンや送信先はメッセージに含めない
  throw new Error(`LINEの送信に失敗しました（${lastError}）`);
}
