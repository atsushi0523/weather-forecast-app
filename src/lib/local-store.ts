"use client";

/**
 * localStorage の1つのキーを、useSyncExternalStore で使える外部ストアにする。
 * parse には、保存がないとき（null）や壊れた値のときも安全な値を返す関数を渡す。
 */
export function createLocalStore<T>(key: string, empty: T, parse: (value: unknown) => T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedValue = empty;

  function read(): T {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return empty;
    }
    // 同じ文字列なら同じ値を返す（useSyncExternalStore の無限ループを防ぐ）
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    try {
      cachedValue = raw ? parse(JSON.parse(raw)) : empty;
    } catch {
      cachedValue = empty;
    }
    return cachedValue;
  }

  function write(value: T) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 容量オーバーやプライベートモードで保存できない場合は何もしない
    }
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    // 別のタブで変更されたときも反映する
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  return { read, write, subscribe };
}
