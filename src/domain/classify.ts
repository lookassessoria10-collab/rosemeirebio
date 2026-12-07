import type { ClassKey, Direction, Range } from "./types";

export interface ClassDef {
  key: ClassKey;
  label: string;
  /** Distância mínima e máxima (inclusivas) em pontos. */
  min: number;
  max: number;
}

/**
 * Classes ilustrativas por distância em pontos até a faixa.
 * Parâmetros arbitrários de interface, sem significado clínico.
 */
export const CLASSES: readonly ClassDef[] = [
  { key: "dentro", label: "Dentro da faixa", min: 0, max: 0 },
  { key: "leve", label: "Desvio leve", min: 1, max: 8 },
  { key: "moderada", label: "Desvio moderado", min: 9, max: 20 },
  { key: "acentuada", label: "Desvio acentuado", min: 21, max: Number.POSITIVE_INFINITY },
];

export const CLASS_LABEL: Record<ClassKey, string> = {
  dentro: "Dentro da faixa",
  leve: "Desvio leve",
  moderada: "Desvio moderado",
  acentuada: "Desvio acentuado",
};

export const DIRECTION_LABEL: Record<Direction, string> = {
  abaixo: "Abaixo",
  dentro: "Dentro",
  acima: "Acima",
};

export class InvalidRangeError extends Error {}

/** Rejeita intervalos inválidos (não finitos ou com largura não positiva). */
export function assertRange(r: Range): void {
  if (!Number.isFinite(r.min) || !Number.isFinite(r.max) || r.max - r.min <= 0) {
    throw new InvalidRangeError(`Intervalo inválido: ${r.min}–${r.max}`);
  }
}

/** Distância é zero dentro da faixa, min − valor abaixo e valor − max acima. */
export function distanceTo(valor: number, r: Range): number {
  assertRange(r);
  if (valor < r.min) return r.min - valor;
  if (valor > r.max) return valor - r.max;
  return 0;
}

export function directionOf(valor: number, r: Range): Direction {
  assertRange(r);
  if (valor < r.min) return "abaixo";
  if (valor > r.max) return "acima";
  return "dentro";
}

export function classOfDistance(d: number): ClassKey {
  if (d <= 0) return "dentro";
  if (d <= 8) return "leve";
  if (d <= 20) return "moderada";
  return "acentuada";
}

/** Classifica pelo valor armazenado. */
export function classify(valor: number, r: Range) {
  const distancia = distanceTo(valor, r);
  return { direcao: directionOf(valor, r), distancia, classe: classOfDistance(distancia) };
}

/** Distância normalizada pela largura positiva da faixa (para ordenar desvios com faixas variáveis). */
export function normalizedDistance(distancia: number, r: Range): number {
  assertRange(r);
  return distancia / (r.max - r.min);
}
