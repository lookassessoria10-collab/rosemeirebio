/**
 * Motor demonstrativo de geração fictícia.
 *
 * Não reproduz nenhuma fórmula de outro produto. Usa um gerador reproduzível
 * semeado por execução, independente de nome, foto, idade ou datas.
 * Todos os parâmetros abaixo são arbitrários e servem apenas para a interface.
 */
import { classify, assertRange } from "./classify";
import { fnv1a, mulberry32, randInt } from "./rng";
import type { CatalogSystemSnapshot, ClassKey, Range, ResultSystem, ScenarioKey } from "./types";

export interface EngineInput {
  semente: number;
  cenario: ScenarioKey;
  faixa: Range;
  escala: Range;
  sistemas: CatalogSystemSnapshot[];
}

/** Estratégia substituível de geração fictícia. */
export interface GenerationStrategy {
  id: string;
  version: string;
  generate(input: EngineInput): ResultSystem[];
}

/** Distribuição de design por item (soma 1). */
export const DESIGN_DISTRIBUTION: ReadonlyArray<{ classe: ClassKey; p: number; dist: [number, number] }> = [
  { classe: "dentro", p: 0.55, dist: [0, 0] },
  { classe: "leve", p: 0.35, dist: [1, 8] },
  { classe: "moderada", p: 0.08, dist: [9, 20] },
  { classe: "acentuada", p: 0.02, dist: [21, 40] },
];

export const SCENARIOS: Record<ScenarioKey, { label: string; descricao: string }> = {
  padrao: { label: "Padrão", descricao: "Distribuição de design: 55% dentro, 35% leve, 8% moderado, 2% acentuado." },
  dentro: { label: "Tudo dentro", descricao: "Cenário de teste com todos os itens dentro da faixa ilustrativa." },
  extremos: { label: "Extremos", descricao: "Cenário de teste com todos os itens a 21–40 pontos da faixa." },
  misto: { label: "Misto", descricao: "Cenário de teste que alterna as quatro classes de forma determinística." },
};

function pickClass(r: number): (typeof DESIGN_DISTRIBUTION)[number] {
  let acc = 0;
  for (const c of DESIGN_DISTRIBUTION) {
    acc += c.p;
    if (r < acc) return c;
  }
  return DESIGN_DISTRIBUTION[DESIGN_DISTRIBUTION.length - 1]!;
}

function clamp(v: number, r: Range) {
  return Math.min(r.max, Math.max(r.min, v));
}

export const demoStrategy: GenerationStrategy = {
  id: "demo-uniforme",
  version: "1.0.0",
  generate({ semente, cenario, faixa, escala, sistemas }) {
    assertRange(faixa);
    assertRange(escala);
    let index = 0;
    return sistemas.map((s) => ({
      id: s.id,
      nome: s.nome,
      itens: s.itens.map((item) => {
        // Cada item tem seu próprio fluxo derivado de (semente, id): a ordem não altera valores.
        const rand = mulberry32(fnv1a(item.id, semente ^ 0x9e3779b9));
        let def: (typeof DESIGN_DISTRIBUTION)[number];
        if (cenario === "dentro") def = DESIGN_DISTRIBUTION[0]!;
        else if (cenario === "extremos") def = DESIGN_DISTRIBUTION[3]!;
        else if (cenario === "misto") def = DESIGN_DISTRIBUTION[index % 4]!;
        else def = pickClass(rand());
        index++;
        let valor: number;
        if (def.classe === "dentro") {
          valor = randInt(rand, faixa.min, faixa.max);
        } else {
          const d = randInt(rand, def.dist[0], def.dist[1]);
          const abaixo = rand() < 0.5;
          valor = clamp(abaixo ? faixa.min - d : faixa.max + d, escala);
        }
        const c = classify(valor, faixa);
        return {
          id: item.id,
          nome: item.nome,
          min: faixa.min,
          max: faixa.max,
          escalaMin: escala.min,
          escalaMax: escala.max,
          valor,
          ...c,
        };
      }),
    }));
  },
};

export const ENGINE = demoStrategy;
