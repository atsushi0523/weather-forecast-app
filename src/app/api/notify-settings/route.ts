import type { NextRequest } from "next/server";

import { jsonError } from "@/lib/http";
import { isKvConfigured } from "@/lib/kv";
import { deleteNotifySettings, parseNotifySettings, saveNotifySettings } from "@/lib/notify-settings";
import { checkPassphrase, isPassphraseConfigured } from "@/lib/passphrase";

const MAX_BODY_LENGTH = 2000;

/** 本文を読み、合言葉を確かめる。問題があればエラーのレスポンスを返す */
async function authorize(request: NextRequest): Promise<Record<string, unknown> | Response> {
  if (!isKvConfigured() || !isPassphraseConfigured()) {
    return jsonError("LINE通知の準備ができていません（サーバーの環境変数を確認してください）", 503);
  }

  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) return jsonError("送信内容が大きすぎます", 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return jsonError("送信内容の形が正しくありません", 400);
  }
  if (typeof body !== "object" || body === null || !("passphrase" in body) || typeof body.passphrase !== "string") {
    return jsonError("合言葉を入力してください", 400);
  }

  // Vercel では、x-forwarded-for は Vercel が付けた接続元の値になる
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const result = await checkPassphrase(body.passphrase, ip);
  if (result === "locked") return jsonError("合言葉の間違いが続いたため、1時間ほど受け付けを止めています", 429);
  if (result === "wrong") return jsonError("合言葉が違います", 401);
  return body as Record<string, unknown>;
}

async function handle(request: NextRequest, action: (body: Record<string, unknown>) => Promise<Response>) {
  try {
    const body = await authorize(request);
    return body instanceof Response ? body : await action(body);
  } catch (error) {
    console.error("通知の設定を処理できませんでした", error instanceof Error ? error.message : "");
    return jsonError("サーバーでエラーが発生しました。しばらくしてからもう一度お試しください", 500);
  }
}

const ok = () => Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });

/** PUT /api/notify-settings  LINE 通知の場所と時刻を保存する（合言葉が必要） */
export function PUT(request: NextRequest) {
  return handle(request, async (body) => {
    const settings = parseNotifySettings(body.settings);
    if (!settings) return jsonError("場所か時刻の指定が正しくありません", 400);
    await saveNotifySettings(settings);
    return ok();
  });
}

/** DELETE /api/notify-settings  保存した設定を消して、LINE 通知を止める（合言葉が必要） */
export function DELETE(request: NextRequest) {
  return handle(request, async () => {
    await deleteNotifySettings();
    return ok();
  });
}
