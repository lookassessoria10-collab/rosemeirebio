import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { jsPDF } from "jspdf";
import { beforeAll, describe, expect, it } from "vitest";
import { compareSessions, filterRows } from "@/domain/compare";
import { buildSessionPdf } from "@/pdf/session-report";
import { buildComparePdf } from "@/pdf/compare-report";
import type { PdfFonts } from "@/pdf/writer";
import type { Session } from "@/domain/types";
import { baseProfile, later, makeRepo } from "./helpers";

const fonts: PdfFonts = {
  regular: readFileSync(resolve(__dirname, "../../public/fonts/DejaVuSans.ttf")).toString("base64"),
  bold: readFileSync(resolve(__dirname, "../../public/fonts/DejaVuSans-Bold.ttf")).toString("base64"),
};

async function extractPages(buf: ArrayBuffer): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), disableFontFace: true, useSystemFonts: false }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    pages.push(
      tc.items
        .map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : ""))
        .join("")
        .replace(/[ \t]+/g, " "),
    );
  }
  return pages;
}

const flat = (s: string) => s.replace(/\s+/g, "");

let s1: Session;
let s2: Session;

beforeAll(async () => {
  const { repo } = makeRepo();
  const p = await repo.createProfile({ ...baseProfile, nome: "Ágata Conceição de Albuquerque Maranhão Vasconcelos Bragança Teixeira" }, { kind: "keep" });
  const r1 = await repo.startRun(p.id, { catalogo: "f", cenario: "misto" });
  s1 = await repo.finalizeRun(r1.id, later(r1.vencimento));
  await repo.updateProfile(p.id, { ...baseProfile, catalogo: "m" }, { kind: "keep" });
  const r2 = await repo.startRun(p.id, { catalogo: "m", cenario: "padrao" });
  s2 = await repo.finalizeRun(r2.id, later(r2.vencimento));
});

function checkEveryPage(pages: string[]) {
  pages.forEach((t, i) => {
    expect(t, `página ${i + 1}`).toContain("Valores gerados pelo programa · sem medição do corpo");
    expect(t, `página ${i + 1}`).toContain("Dra. Rose Meire Sousa");
    expect(flat(t), `página ${i + 1}`).toContain(flat("sem medição do corpo e sem finalidade diagnóstica ou terapêutica"));
    expect(t, `página ${i + 1}`).toContain(`Página ${i + 1} de ${pages.length}`);
  });
}

describe("PDF de sessão", () => {
  it("resumo: texto selecionável, acentos, aviso e numeração em todas as páginas", async () => {
    const doc = buildSessionPdf(jsPDF, fonts, s1, {
      kind: "resumo",
      brand: "Estúdio de Simulações",
      filePrefix: "x",
      responsavel: { nome: "Responsável Fictício", espaco: "", contato: "", endereco: "" },
      avatar: { kind: "synthetic", color: [15, 94, 74], initials: "ÁC" },
    });
    const pages = await extractPages(doc.output("arraybuffer"));
    checkEveryPage(pages);
    const all = pages.join("\n");
    expect(all).toContain("Ágata Conceição");
    expect(flat(all)).toContain(flat("Dos 252 itens avaliados em 35 sistemas"));
    expect(all).toContain("Responsável Fictício");
    // Campos omitidos não geram linhas vazias.
    expect(all).not.toMatch(/Contato\s*\n/);
    expect(all).not.toContain("Endereço");
  });

  it("completo da primeira sessão mantém 252 itens após mudar o catálogo do perfil", async () => {
    const doc = buildSessionPdf(jsPDF, fonts, s1, { kind: "completo", brand: "Estúdio", filePrefix: "x" });
    const pages = await extractPages(doc.output("arraybuffer"));
    checkEveryPage(pages);
    const all = pages.join("\n");
    expect(all).toContain("Índice por sistema");
    expect(all).toContain("Ginecologia (9)");
    expect(all).toContain("Progesterona");
    expect(all).not.toContain("Próstata");
    expect(all).toContain("Ácido α-linolênico");
    expect(all).toContain("(continuação)");
    // Cada item aparece na tabela (contagem de intervalos ilustrativos 40–60 nas linhas de itens).
    const rows = (all.match(/40–60/g) ?? []).length;
    expect(rows).toBeGreaterThanOrEqual(252);
    expect(pages.length).toBeGreaterThan(5);
  });

  it("comentários multipágina continuam sem perder texto", async () => {
    const longo = Array.from({ length: 220 }, (_, i) => `Linha de comentário ${i + 1} com acentuação: ação, órgão, pêssego.`).join("\n");
    const base = buildSessionPdf(jsPDF, fonts, s2, { kind: "resumo", brand: "E", filePrefix: "x" });
    const doc = buildSessionPdf(jsPDF, fonts, s2, { kind: "resumo", brand: "E", filePrefix: "x", comentarios: longo });
    expect(doc.getNumberOfPages()).toBeGreaterThan(base.getNumberOfPages() + 2);
    const pages = await extractPages(doc.output("arraybuffer"));
    checkEveryPage(pages);
    const all = pages.join("\n");
    expect(all).toContain("Linha de comentário 1 com");
    expect(all).toContain("Linha de comentário 220 com");
    expect(flat(all)).toContain(flat("Dos 244 itens avaliados"));
  });
});

describe("PDF comparativo", () => {
  it("lista 262 pares, identifica exclusivos e filtro", async () => {
    const c = compareSessions(s1, s2);
    const doc = buildComparePdf(jsPDF, fonts, { a: s1, b: s2, comparison: c, rows: c.rows, filtro: null, brand: "E" });
    const pages = await extractPages(doc.output("arraybuffer"));
    checkEveryPage(pages);
    const all = pages.join("\n");
    expect(flat(all)).toContain(flat("Pares na união 262"));
    expect(flat(all)).toContain(flat("Só em A 18"));
    expect(flat(all)).toContain(flat("Só em B 10"));
    expect(all).toContain("Sem valor");
    expect(all).toContain("não indica melhora");

    const filtered = filterRows(c.rows, "so_b", null);
    const doc2 = buildComparePdf(jsPDF, fonts, { a: s1, b: s2, comparison: c, rows: filtered, filtro: "Só em B", brand: "E" });
    const all2 = (await extractPages(doc2.output("arraybuffer"))).join("\n");
    expect(flat(all2)).toContain(flat("Filtro aplicado Só em B"));
    expect(flat(all2)).toContain(flat("Linhas listadas 10"));
  });
});
