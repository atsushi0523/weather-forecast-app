import "server-only";

/*
 * Upstash Redis を REST API で呼ぶ処理。
 * 接続先は、Vercel でデータベースをつなぐと自動で設定される環境変数を使う。
 */

type Command = (string | number)[];

export const isKvConfigured = () =>
  Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);

/** 複数のコマンドをまとめて（途中に割り込まれずに）実行し、結果を順番に返す */
export async function kv(...commands: Command[]): Promise<unknown[]> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("データベースが設定されていません（環境変数 KV_REST_API_URL / KV_REST_API_TOKEN）");

  let res: Response;
  try {
    res = await fetch(`${url.replace(/\/$/, "")}/multi-exec`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // URL やトークンを含めない
    throw new Error("データベースに接続できませんでした");
  }

  const body = (await res.json().catch(() => null)) as { result?: unknown; error?: string }[] | null;
  if (!res.ok || !Array.isArray(body) || body.some((r) => r.error)) {
    throw new Error(`データベースでエラーが発生しました（${res.status}）`);
  }
  return body.map((r) => r.result);
}
