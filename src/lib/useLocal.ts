'use client';
import { useCallback, useEffect, useState } from 'react';

export function useLocal<T>(key: string, init: T): [T, (v: T | ((p: T) => T)) => void, boolean] {
  const [v, setV] = useState<T>(init);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      if (s) setV(JSON.parse(s) as T);
    } catch { /* ignore corrupt storage */ }
    setReady(true);
  }, [key]);
  const set = useCallback((n: T | ((p: T) => T)) => {
    setV((p) => {
      const x = typeof n === 'function' ? (n as (p: T) => T)(p) : n;
      try { localStorage.setItem(key, JSON.stringify(x)); } catch { /* storage full */ }
      return x;
    });
  }, [key]);
  return [v, set, ready];
}