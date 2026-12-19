"use client";

import { useState, type FormEvent } from "react";

import type { FavoritePlace } from "@/lib/favorites";
import type { ApiErrorBody } from "@/lib/types";
import { isValidOuting, type Outing } from "@/lib/umbrella";

type Props = { outing: Outing; home?: FavoritePlace; work?: FavoritePlace };

const toPlace = ({ name, lat, lon }: FavoritePlace) => ({ name, lat, lon });

/** 画面で選んだ自宅・職場・時刻を、LINE 通知の設定としてサーバーに保存する（管理者だけが使える） */
export function NotifySettingsForm({ outing, home, work }: Props) {
  const [passphrase, setPassphrase] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const ready = home && work && isValidOuting(outing);

  async function send(method: "PUT" | "DELETE", body: object, done: string) {
    setSending(true);
    setResult(null);
    try {
      const res = await fetch("/api/notify-settings", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passphrase, ...body }),
      });
      if (!res.ok) {
        const error = (await res.json().catch(() => null)) as ApiErrorBody | null;
        setResult({ ok: false, text: error?.error ?? "保存できませんでした" });
        return;
      }
      setPassphrase("");
      setResult({ ok: true, text: done });
    } catch {
      setResult({ ok: false, text: "通信に失敗しました。ネットワークを確認してください" });
    } finally {
      setSending(false);
    }
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const settings = { leave: outing.leave, back: outing.back, home: toPlace(home), work: toPlace(work) };
    void send(
      "PUT",
      { settings },
      `保存しました。平日の朝、${home.name}と${work.name}（${outing.leave}〜${outing.back}）で判定し、傘が要る日だけLINEに届きます。`,
    );
  }

  const disabled = sending || passphrase === "";

  return (
    <details className="mt-4 border-t border-slate-300/70 pt-3 text-sm">
      <summary className="cursor-pointer font-medium text-slate-700">LINE通知の設定（管理者用）</summary>
      <form onSubmit={handleSave} className="mt-2 space-y-2">
        <p className="text-slate-600">
          {ready
            ? `上で選んだ内容（自宅：${home.name}、職場：${work.name}、${outing.leave}〜${outing.back}）を、LINE通知に使います。上の内容を変えたときは、もう一度保存してください。`
            : "上で自宅と職場を両方選び、正しい時刻を入れると保存できます。"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5">
            <span className="text-slate-600">合言葉</span>
            <input
              type="password"
              autoComplete="current-password"
              value={passphrase}
              maxLength={200}
              onChange={(e) => setPassphrase(e.target.value)}
              className="w-44 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-800 outline-none focus:ring-2 focus:ring-sky-400"
            />
          </label>
          <button
            type="submit"
            disabled={disabled || !ready}
            className="rounded-lg bg-sky-600 px-3 py-1.5 font-medium text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sending ? "送信中…" : "LINE通知に保存"}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => void send("DELETE", {}, "LINE通知を止めました。保存していた場所と時刻も削除しました。")}
            className="rounded-lg bg-slate-100 px-3 py-1.5 font-medium text-slate-700 shadow-sm transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            通知を止める
          </button>
        </div>
        {result && (
          <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-emerald-800" : "text-red-700"}>
            {result.text}
          </p>
        )}
      </form>
    </details>
  );
}
