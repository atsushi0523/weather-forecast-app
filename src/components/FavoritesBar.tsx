"use client";

import type { FavoritePlace } from "@/lib/favorites";

type Props = {
  favorites: FavoritePlace[];
  currentId: string | null;
  onSelect: (place: FavoritePlace) => void;
  onRemove: (id: string) => void;
};

/** 保存した都市の一覧。押すと切り替え、× で削除 */
export function FavoritesBar({ favorites, currentId, onSelect, onRemove }: Props) {
  if (favorites.length === 0) {
    return (
      <p className="text-sm opacity-80">
        ☆ を押すと、表示中の都市を保存できます（最大10件）
      </p>
    );
  }

  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="保存した都市">
      {favorites.map((f) => {
        const active = f.id === currentId;
        return (
          <li
            key={f.id}
            className={`flex items-center overflow-hidden rounded-full text-sm shadow-sm ${
              active ? "bg-sky-600 text-white" : "bg-white/85 text-slate-700"
            }`}
          >
            <button
              type="button"
              onClick={() => onSelect(f)}
              aria-current={active ? "true" : undefined}
              className="py-1.5 pl-3 pr-1 hover:underline"
            >
              {f.name}
            </button>
            <button
              type="button"
              onClick={() => onRemove(f.id)}
              aria-label={`${f.name}を削除`}
              className="px-2 py-1.5 opacity-70 hover:opacity-100"
            >
              ×
            </button>
          </li>
        );
      })}
    </ul>
  );
}
