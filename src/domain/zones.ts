import type { ClassKey } from "./types";

export interface ZoneInput {
  min: number;
  max: number;
  escalaMin: number;
  escalaMax: number;
}

/** Zonas simétricas em pontos (centro, leve, moderado, acentuado), recortadas à escala. */
export function zones(it: ZoneInput): Array<{ from: number; to: number; key: ClassKey }> {
  const z: Array<{ from: number; to: number; key: ClassKey }> = [
    { from: it.escalaMin, to: it.min - 20, key: "acentuada" },
    { from: it.min - 20, to: it.min - 8, key: "moderada" },
    { from: it.min - 8, to: it.min, key: "leve" },
    { from: it.min, to: it.max, key: "dentro" },
    { from: it.max, to: it.max + 8, key: "leve" },
    { from: it.max + 8, to: it.max + 20, key: "moderada" },
    { from: it.max + 20, to: it.escalaMax, key: "acentuada" },
  ];
  return z
    .map((s) => ({ ...s, from: Math.max(it.escalaMin, s.from), to: Math.min(it.escalaMax, s.to) }))
    .filter((s) => s.to > s.from);
}

/** Posição percentual do marcador, limitada ao desenho (o valor textual não é truncado). */
export function markerPercent(valor: number, it: ZoneInput): number {
  const v = Math.min(it.escalaMax, Math.max(it.escalaMin, valor));
  return ((v - it.escalaMin) / (it.escalaMax - it.escalaMin)) * 100;
}
