/**
 * Comparação entre duas sessões pela união dos IDs estáveis dos itens.
 * Ausência nunca é tratada como zero. Não conclui melhora ou piora.
 */
import type { ResultItem, Session } from "./types";

export type Presence = "ambos" | "so_a" | "so_b";

export interface CompareRow {
  sistemaId: string;
  sistemaNome: string;
  itemId: string;
  itemNome: string;
  a: ResultItem | null;
  b: ResultItem | null;
  presenca: Presence;
  comparavel: boolean;
  /** B − A quando comparável; null caso contrário. */
  diferenca: number | null;
  alterado: boolean;
}

export interface Comparison {
  rows: CompareRow[];
  total: number;
  comuns: number;
  soA: number;
  soB: number;
  alterados: number;
  naoComparaveis: number;
}

export function sameScale(a: ResultItem, b: ResultItem): boolean {
  return a.escalaMin === b.escalaMin && a.escalaMax === b.escalaMax;
}

export function compareSessions(A: Pick<Session, "sistemas">, B: Pick<Session, "sistemas">): Comparison {
  type Entry = { sistemaId: string; sistemaNome: string; item: ResultItem };
  const mapA = new Map<string, Entry>();
  const mapB = new Map<string, Entry>();
  const order: string[] = [];
  const seen = new Set<string>();
  for (const [sessao, map] of [
    [A, mapA],
    [B, mapB],
  ] as const) {
    for (const s of sessao.sistemas) {
      for (const it of s.itens) {
        map.set(it.id, { sistemaId: s.id, sistemaNome: s.nome, item: it });
        if (!seen.has(it.id)) {
          seen.add(it.id);
          order.push(it.id);
        }
      }
    }
  }
  const rows: CompareRow[] = order.map((id) => {
    const ea = mapA.get(id) ?? null;
    const eb = mapB.get(id) ?? null;
    const base = (ea ?? eb)!;
    const a = ea?.item ?? null;
    const b = eb?.item ?? null;
    const presenca: Presence = a && b ? "ambos" : a ? "so_a" : "so_b";
    const comparavel = !!(a && b && sameScale(a, b));
    const diferenca = comparavel ? b!.valor - a!.valor : null;
    return {
      sistemaId: base.sistemaId,
      sistemaNome: base.sistemaNome,
      itemId: id,
      itemNome: b?.nome ?? a!.nome,
      a,
      b,
      presenca,
      comparavel,
      diferenca,
      alterado: comparavel && diferenca !== 0,
    };
  });
  return {
    rows,
    total: rows.length,
    comuns: rows.filter((r) => r.presenca === "ambos").length,
    soA: rows.filter((r) => r.presenca === "so_a").length,
    soB: rows.filter((r) => r.presenca === "so_b").length,
    alterados: rows.filter((r) => r.alterado).length,
    naoComparaveis: rows.filter((r) => r.presenca === "ambos" && !r.comparavel).length,
  };
}

export type CompareFilter = "todos" | "comuns" | "so_a" | "so_b" | "exclusivos" | "alterados";

export const COMPARE_FILTER_LABEL: Record<CompareFilter, string> = {
  todos: "Todos os pares",
  comuns: "Presentes nas duas",
  so_a: "Só em A",
  so_b: "Só em B",
  exclusivos: "Exclusivos (A ou B)",
  alterados: "Com valor alterado",
};

export function filterRows(rows: CompareRow[], filter: CompareFilter, sistemaId: string | null): CompareRow[] {
  return rows.filter((r) => {
    if (sistemaId && r.sistemaId !== sistemaId) return false;
    switch (filter) {
      case "comuns":
        return r.presenca === "ambos";
      case "so_a":
        return r.presenca === "so_a";
      case "so_b":
        return r.presenca === "so_b";
      case "exclusivos":
        return r.presenca !== "ambos";
      case "alterados":
        return r.alterado;
      default:
        return true;
    }
  });
}
