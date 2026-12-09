"use client";

import { useRef, useState, type FormEvent } from "react";

import type { ApiErrorBody, PlaceCandidate } from "@/lib/types";

type Props = {
  onSelectPlace: (place: PlaceCandidate) => void;
  onLocate: () => void;
  locating: boolean;
};

/** 都市名の検索と、現在地ボタン */
export function SearchBox({ onSelectPlace, onLocate, locating }: Props) {
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<PlaceCandidate[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;

    const id = ++requestId.current;
    setSearching(true);
    setError(null);
    setCandidates(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const body = (await res.json().catch(() => null)) as PlaceCandidate[] | ApiErrorBody | null;
      if (id !== requestId.current) return;
      if (!res.ok || !Array.isArray(body)) {
        throw new Error((body as ApiErrorBody | null)?.error ?? "検索に失敗しました");
      }
      if (body.length === 0) {
        setError(`「${q}」に一致する都市が見つかりませんでした`);
      } else if (body.length === 1) {
        select(body[0]);
      } else {
        setCandidates(body);
      }
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err instanceof Error ? err.message : "検索に失敗しました");
    } finally {
      if (id === requestId.current) setSearching(false);
    }
  }

  function select(place: PlaceCandidate) {
    setCandidates(null);
    setQuery("");
    setError(null);
    onSelectPlace(place);
  }

  return (
    <div className="relative">
      <form onSubmit={handleSubmit} className="flex flex-wrap gap-2" role="search">
        <label htmlFor="city-search" className="sr-only">
          都市名
        </label>
        <input
          id="city-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setCandidates(null);
          }}
          placeholder="都市名を入力（例：大阪、札幌、London）"
          maxLength={100}
          className="min-w-0 flex-1 rounded-xl border border-white/60 bg-white/85 px-4 py-2.5 text-slate-800 shadow-sm outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-sky-400"
        />
        <button
          type="submit"
          disabled={searching || query.trim() === ""}
          className="rounded-xl bg-sky-600 px-4 py-2.5 font-medium text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {searching ? "検索中…" : "検索"}
        </button>
        <button
          type="button"
          onClick={onLocate}
          disabled={locating}
          className="rounded-xl bg-white/85 px-4 py-2.5 font-medium text-slate-700 shadow-sm transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {locating ? "取得中…" : "📍 現在地"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50/95 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {candidates && (
        <ul
          aria-label="検索結果"
          className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl bg-white text-slate-800 shadow-lg ring-1 ring-black/5"
        >
          <li className="px-4 py-2 text-xs text-slate-500">候補が複数あります。選んでください</li>
          {candidates.map((c) => (
            <li key={`${c.lat},${c.lon}`}>
              <button
                type="button"
                onClick={() => select(c)}
                className="w-full px-4 py-2.5 text-left transition hover:bg-sky-50 focus:bg-sky-50 focus:outline-none"
              >
                <span className="font-medium">{c.name}</span>
                <span className="ml-2 text-sm text-slate-500">
                  {[c.state, c.country].filter(Boolean).join("・")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
