import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

import { kv } from "./kv";

const MIN_LENGTH = 12;
const MAX_ATTEMPTS = 10;
const WINDOW_SECONDS = 60 * 60;

const sha256 = (v: string) => createHash("sha256").update(v).digest();

/** 合言葉が設定されているか。短すぎるものは推測されやすいので、未設定として扱う */
export const isPassphraseConfigured = () => (process.env.NOTIFY_PASSPHRASE ?? "").length >= MIN_LENGTH;

/**
 * 合言葉を確かめる。
 * 総当たりを防ぐため、同じ接続元からは1時間に10回まで試せる。成功すると回数を0に戻す。
 */
export async function checkPassphrase(input: string, ip: string): Promise<"ok" | "wrong" | "locked"> {
  // IP アドレスはそのまま保存しない
  const key = `weather-app:passphrase-attempts:${sha256(ip).toString("hex")}`;
  const [count] = await kv(["INCR", key], ["EXPIRE", key, WINDOW_SECONDS, "NX"]);
  if (Number(count) > MAX_ATTEMPTS) return "locked";

  // 比べる時間の差から推測されないように、同じ長さのハッシュにしてから比べる
  if (!isPassphraseConfigured() || !timingSafeEqual(sha256(input), sha256(process.env.NOTIFY_PASSPHRASE!))) {
    return "wrong";
  }
  await kv(["DEL", key]);
  return "ok";
}
