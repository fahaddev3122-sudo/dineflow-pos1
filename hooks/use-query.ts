'use client';
import { useCallback, useEffect, useState } from 'react';

type Result<T> = { data: T | null; error: { message: string } | null; count?: number | null };
export function useQuery<T>(fn: () => PromiseLike<Result<T>>, deps: unknown[]) {
  const [state, set] = useState<{ data: T | null; error: string; loading: boolean; count: number }>({ data: null, error: '', loading: true, count: 0 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    const r = await fn();
    set({ data: r.data, error: r.error ? (/fetch/i.test(r.error.message) ? 'This screen needs an internet connection.' : r.error.message) : '', loading: false, count: r.count ?? 0 });
  }, deps);
  useEffect(() => { void run(); }, [run]);
  return { ...state, reload: run };
}
