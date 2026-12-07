"use client";

import { liveQuery } from "dexie";
import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";

export type LiveState<T> =
  | { status: "loading"; data: undefined; error: undefined }
  | { status: "ok"; data: T; error: undefined }
  | { status: "error"; data: undefined; error: unknown };

/**
 * Consulta reativa ao IndexedDB (atualiza também quando outra aba grava).
 * Só roda no navegador, depois da montagem, nunca na renderização do servidor.
 */
export function useLive<T>(query: () => Promise<T>, deps: DependencyList): LiveState<T> & { retry: () => void } {
  const [state, setState] = useState<LiveState<T>>({ status: "loading", data: undefined, error: undefined });
  const [nonce, setNonce] = useState(0);
  const queryRef = useRef(query);
  useEffect(() => {
    queryRef.current = query;
  });
  useEffect(() => {
    let active = true;
    const sub = liveQuery(() => queryRef.current()).subscribe({
      next: (data) => active && setState({ status: "ok", data, error: undefined }),
      error: (error) => active && setState({ status: "error", data: undefined, error }),
    });
    return () => {
      active = false;
      sub.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);
  const retry = useCallback(() => {
    setState({ status: "loading", data: undefined, error: undefined });
    setNonce((n) => n + 1);
  }, []);
  return { ...state, retry };
}

/** Cria e revoga a URL temporária de um Blob. */
export function useObjectUrl(blob: Blob | null | undefined): string | null {
  const [entry, setEntry] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    // Sincroniza com um recurso externo (URL temporária), revogada na limpeza.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEntry({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return blob && entry?.blob === blob ? entry.url : null;
}

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return "Ocorreu um erro inesperado.";
}
