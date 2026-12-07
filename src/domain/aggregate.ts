/**
 * Agregações puras compartilhadas pela interface e pelos PDFs.
 * Frases factuais montadas por regras locais, sem IA e sem interpretação clínica.
 */
import { CLASS_LABEL, normalizedDistance } from "./classify";
import type { ClassKey, ResultItem, ResultSystem } from "./types";

export function pct(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export interface SystemSummary {
  id: string;
  nome: string;
  total: number;
  dentro: number;
  fora: number;
  abaixo: number;
  acima: number;
  pctFora: number;
  maiorDistancia: number;
  itemMaiorDistancia: string | null;
}

export interface Highlight extends ResultItem {
  sistemaId: string;
  sistemaNome: string;
  normalizada: number;
}

export interface SessionSummary {
  totalSistemas: number;
  total: number;
  dentro: number;
  fora: number;
  abaixo: number;
  acima: number;
  pctDentro: number;
  pctFora: number;
  porClasse: Record<ClassKey, number>;
  sistemas: SystemSummary[];
  topSistemasFora: SystemSummary[];
  sistemasTotalmenteDentro: SystemSummary[];
  maioresDistancias: Highlight[];
  frases: string[];
}

export function summarizeSystem(s: ResultSystem): SystemSummary {
  let dentro = 0,
    abaixo = 0,
    acima = 0,
    maior = 0;
  let itemMaior: ResultItem | null = null;
  for (const it of s.itens) {
    if (it.direcao === "dentro") dentro++;
    else if (it.direcao === "abaixo") abaixo++;
    else acima++;
    if (it.distancia > maior || (it.distancia === maior && maior > 0 && itemMaior && it.id < itemMaior.id)) {
      maior = it.distancia;
      itemMaior = it;
    }
  }
  const total = s.itens.length;
  const fora = abaixo + acima;
  return {
    id: s.id,
    nome: s.nome,
    total,
    dentro,
    fora,
    abaixo,
    acima,
    pctFora: pct(fora, total),
    maiorDistancia: maior,
    itemMaiorDistancia: maior > 0 && itemMaior ? itemMaior.nome : null,
  };
}

const nf = (n: number) => n.toLocaleString("pt-BR");
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

export function summarizeSession(sistemas: ResultSystem[]): SessionSummary {
  const porClasse: Record<ClassKey, number> = { dentro: 0, leve: 0, moderada: 0, acentuada: 0 };
  const highlights: Highlight[] = [];
  for (const s of sistemas) {
    for (const it of s.itens) {
      porClasse[it.classe]++;
      if (it.distancia > 0) {
        highlights.push({
          ...it,
          sistemaId: s.id,
          sistemaNome: s.nome,
          normalizada: normalizedDistance(it.distancia, { min: it.min, max: it.max }),
        });
      }
    }
  }
  const sys = sistemas.map(summarizeSystem);
  const total = sys.reduce((n, s) => n + s.total, 0);
  const dentro = sys.reduce((n, s) => n + s.dentro, 0);
  const abaixo = sys.reduce((n, s) => n + s.abaixo, 0);
  const acima = sys.reduce((n, s) => n + s.acima, 0);
  const fora = abaixo + acima;

  const topSistemasFora = sys
    .filter((s) => s.fora > 0)
    .sort((a, b) => b.fora - a.fora || b.pctFora - a.pctFora || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, 3);
  const sistemasTotalmenteDentro = sys.filter((s) => s.total > 0 && s.fora === 0);
  const maioresDistancias = highlights
    .sort((a, b) => b.normalizada - a.normalizada || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, 5);

  const frases: string[] = [];
  if (total === 0) {
    frases.push("Esta sessão não contém itens.");
  } else {
    frases.push(
      `Dos ${nf(total)} itens avaliados em ${nf(sys.length)} ${plural(sys.length, "sistema", "sistemas")}, ` +
        `${nf(dentro)} (${pct(dentro, total)}%) ficaram dentro da faixa de referência e ${nf(fora)} (${pct(fora, total)}%) fora dela.`,
    );
    if (fora === 0) {
      frases.push("Nenhum item ficou fora da faixa de referência.");
    } else {
      frases.push(
        `Entre os itens fora da faixa, ${nf(abaixo)} ${plural(abaixo, "ficou", "ficaram")} abaixo e ${nf(acima)} acima.`,
      );
      frases.push(
        `Por classe: ${nf(porClasse.leve)} ${CLASS_LABEL.leve.toLowerCase()}, ${nf(porClasse.moderada)} ${CLASS_LABEL.moderada.toLowerCase()} e ${nf(porClasse.acentuada)} ${CLASS_LABEL.acentuada.toLowerCase()}.`,
      );
      frases.push(
        `${topSistemasFora.length === 1 ? "Sistema" : "Sistemas"} com mais itens fora da faixa: ` +
          topSistemasFora.map((s) => `${s.nome} (${s.fora} de ${s.total}, ${s.pctFora}%)`).join("; ") +
          ".",
      );
    }
    if (sistemasTotalmenteDentro.length === 0) {
      frases.push("Nenhum sistema ficou com todos os itens dentro da faixa.");
    } else {
      frases.push(
        `${nf(sistemasTotalmenteDentro.length)} ${plural(sistemasTotalmenteDentro.length, "sistema ficou", "sistemas ficaram")} com todos os itens dentro da faixa.`,
      );
    }
  }

  return {
    totalSistemas: sys.length,
    total,
    dentro,
    fora,
    abaixo,
    acima,
    pctDentro: pct(dentro, total),
    pctFora: pct(fora, total),
    porClasse,
    sistemas: sys,
    topSistemasFora,
    sistemasTotalmenteDentro,
    maioresDistancias,
    frases,
  };
}
