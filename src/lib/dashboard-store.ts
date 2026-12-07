"use client";

import { useSyncExternalStore } from "react";

export type Gender = "all" | "f" | "m";
export type View = "grid" | "list";

/**
 * Estado do painel mantido em memória (não vai para a URL nem para o armazenamento),
 * para que nomes buscados não fiquem no histórico. Sobrevive à navegação no cliente,
 * o que permite restaurar filtros e rolagem ao voltar.
 */
export interface DashboardState {
  q: string;
  gender: Gender;
  group: string; // "all" | "none" | id
  scrollY: number;
}

let state: DashboardState = { q: "", gender: "all", group: "all", scrollY: 0 };
const listeners = new Set<() => void>();

export function setDashboard(patch: Partial<DashboardState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function getDashboard() {
  return state;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useDashboard(): DashboardState {
  return useSyncExternalStore(subscribe, getDashboard, getDashboard);
}

// ——— Preferências visuais não identificáveis (localStorage) ———

const VIEW_KEY = "estudio:view";
const BANNER_KEY = "estudio:banner-recolhido";
const prefListeners = new Set<() => void>();
const subscribePrefs = (l: () => void) => {
  prefListeners.add(l);
  const onStorage = () => l();
  window.addEventListener("storage", onStorage);
  return () => {
    prefListeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
};
function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeKey(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* armazenamento indisponível */
  }
  prefListeners.forEach((l) => l());
}

export const readView = (): View => (readKey(VIEW_KEY) === "list" ? "list" : "grid");
export const writeView = (v: View) => writeKey(VIEW_KEY, v);
export const readBannerCollapsed = () => readKey(BANNER_KEY) === "1";
export const writeBannerCollapsed = (v: boolean) => writeKey(BANNER_KEY, v ? "1" : "0");

/** Lido via useSyncExternalStore: o servidor sempre renderiza o padrão, sem divergência de hidratação. */
export const useView = () => useSyncExternalStore(subscribePrefs, readView, () => "grid" as View);
export const useBannerCollapsed = () => useSyncExternalStore(subscribePrefs, readBannerCollapsed, () => false);

/** Valida parâmetros de entrada compatíveis com a referência (q, gender, view). */
export function parseEntryParams(params: URLSearchParams): { q: string | null; gender: Gender | null; view: View | null } {
  const rawQ = params.get("q");
  const q = rawQ === null ? null : rawQ.slice(0, 120);
  const g = (params.get("gender") ?? "").toLowerCase();
  const gender: Gender | null =
    g === "all" || g === "todos" ? "all" : ["f", "female", "feminino"].includes(g) ? "f" : ["m", "male", "masculino"].includes(g) ? "m" : null;
  const v = (params.get("view") ?? "").toLowerCase();
  const view: View | null = v === "grid" || v === "grade" ? "grid" : v === "list" || v === "lista" ? "list" : null;
  return { q, gender, view };
}
