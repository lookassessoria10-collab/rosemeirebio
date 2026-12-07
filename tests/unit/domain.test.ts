import { describe, expect, it } from "vitest";
import { catalog } from "@/catalog";
import { catalogStats, countSelection, validateCatalog } from "@/domain/catalog";
import { classify, distanceTo, assertRange, normalizedDistance } from "@/domain/classify";
import { demoStrategy } from "@/domain/engine";
import { summarizeSession, pct } from "@/domain/aggregate";
import { compareSessions, filterRows } from "@/domain/compare";
import { parseProfileInput, ageSchema, nameSchema } from "@/domain/profile";
import { matchesSearch, groupKey } from "@/domain/text";
import { selectSystems } from "@/domain/catalog";
import { sameMinuteIds } from "@/domain/format";
import type { ResultSystem } from "@/domain/types";

const faixa = { min: 40, max: 60 };
const escala = { min: 0, max: 100 };

describe("catálogo", () => {
  it("valida 38 sistemas e 262 pares com as contagens exigidas", () => {
    const stats = validateCatalog(catalog);
    expect(stats).toEqual({
      sistemas: 38,
      pares: 262,
      comuns: { sistemas: 32, itens: 234 },
      f: { sistemas: 35, itens: 252 },
      m: { sistemas: 35, itens: 244 },
    });
    expect(countSelection(catalog, "f")).toEqual({ sistemas: 35, itens: 252 });
    expect(countSelection(catalog, "m")).toEqual({ sistemas: 35, itens: 244 });
  });

  it("preserva o nome original e permite correção editorial sem mudar o ID", () => {
    const item = catalog.systems.flatMap((s) => s.itens).find((i) => i.nomeOriginal === "Gonadotrofinaa")!;
    expect(item.nome).toBe("Gonadotrofina");
    expect(item.id).toMatch(/^itm_/);
  });

  it("dá IDs distintos a nomes repetidos em sistemas diferentes", () => {
    const viscosidade = catalog.systems.flatMap((s) => s.itens).filter((i) => i.nomeOriginal === "Viscosidade do sangue");
    expect(viscosidade).toHaveLength(2);
    expect(viscosidade[0]!.id).not.toBe(viscosidade[1]!.id);
  });

  it("rejeita catálogo com contagem errada", () => {
    const broken = structuredClone(catalog);
    broken.systems[0]!.itens.pop();
    expect(() => validateCatalog(broken)).toThrow(/Contagem inválida/);
    expect(catalogStats(catalog).pares).toBe(262);
  });
});

describe("validação de perfil", () => {
  const base = { nome: "Ana", catalogo: "f", grupoId: null, avatar: "a1", temImagem: false };
  it("aceita idades 0 e 130", () => {
    expect(parseProfileInput({ ...base, idade: "0" }).success).toBe(true);
    expect(parseProfileInput({ ...base, idade: "130" }).success).toBe(true);
    expect(parseProfileInput({ ...base, idade: 130 }).success).toBe(true);
  });
  it("rejeita 131, decimais, negativos e vazio", () => {
    for (const idade of ["131", "12.5", "12,5", "-1", "", "abc", 12.5, 131]) {
      expect(ageSchema.safeParse(idade).success, String(idade)).toBe(false);
    }
  });
  it("apara o nome e exige 1 a 120 caracteres", () => {
    expect(nameSchema.parse("   Ana   Maria  ")).toBe("Ana Maria");
    expect(nameSchema.safeParse("    ").success).toBe(false);
    expect(nameSchema.safeParse("x".repeat(120)).success).toBe(true);
    expect(nameSchema.safeParse("x".repeat(121)).success).toBe(false);
  });
  it("exige catálogo e avatar ou foto", () => {
    expect(parseProfileInput({ ...base, idade: "3", catalogo: "" }).success).toBe(false);
    expect(parseProfileInput({ ...base, idade: "3", avatar: null }).success).toBe(false);
    expect(parseProfileInput({ ...base, idade: "3", avatar: null, temImagem: true }).success).toBe(true);
  });
});

describe("busca", () => {
  it("encontra Ágata por agata, ignorando caixa, espaços e acentos", () => {
    expect(matchesSearch("Ágata Moreira", "agata")).toBe(true);
    expect(matchesSearch("Ágata Moreira", "AGATA mor")).toBe(true);
    expect(matchesSearch("Ágata Moreira", "  ága  ")).toBe(true);
    expect(matchesSearch("Bruno", "agata")).toBe(false);
  });
  it("normaliza chaves de grupo", () => {
    expect(groupKey("  Clínica   Sul ")).toBe(groupKey("clinica sul"));
  });
});

describe("classificação", () => {
  it("trata os limites 39/40/60/61", () => {
    expect(classify(39, faixa)).toEqual({ direcao: "abaixo", distancia: 1, classe: "leve" });
    expect(classify(40, faixa)).toEqual({ direcao: "dentro", distancia: 0, classe: "dentro" });
    expect(classify(60, faixa)).toEqual({ direcao: "dentro", distancia: 0, classe: "dentro" });
    expect(classify(61, faixa)).toEqual({ direcao: "acima", distancia: 1, classe: "leve" });
  });
  it("classes nas fronteiras de distância", () => {
    expect(classify(32, faixa).classe).toBe("leve");
    expect(classify(31, faixa).classe).toBe("moderada");
    expect(classify(80, faixa).classe).toBe("moderada");
    expect(classify(81, faixa).classe).toBe("acentuada");
    expect(classify(0, faixa).distancia).toBe(40);
  });
  it("rejeita intervalos inválidos e normaliza por largura", () => {
    expect(() => assertRange({ min: 60, max: 40 })).toThrow();
    expect(() => assertRange({ min: 50, max: 50 })).toThrow();
    expect(() => distanceTo(10, { min: Number.NaN, max: 3 })).toThrow();
    expect(normalizedDistance(10, { min: 0, max: 20 })).toBe(0.5);
  });
});

describe("motor demonstrativo", () => {
  const sistemas = selectSystems(catalog, "f");
  it("é reproduzível pela semente e não depende de outros dados", () => {
    const a = demoStrategy.generate({ semente: 123, cenario: "padrao", faixa, escala, sistemas });
    const b = demoStrategy.generate({ semente: 123, cenario: "padrao", faixa, escala, sistemas });
    const c = demoStrategy.generate({ semente: 124, cenario: "padrao", faixa, escala, sistemas });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a.reduce((n, s) => n + s.itens.length, 0)).toBe(252);
  });
  it("gera inteiros de 0 a 100 coerentes com a classificação", () => {
    for (let seed = 1; seed < 30; seed++) {
      const r = demoStrategy.generate({ semente: seed, cenario: "padrao", faixa, escala, sistemas });
      for (const it of r.flatMap((s) => s.itens)) {
        expect(Number.isInteger(it.valor)).toBe(true);
        expect(it.valor).toBeGreaterThanOrEqual(0);
        expect(it.valor).toBeLessThanOrEqual(100);
        expect(classify(it.valor, faixa)).toEqual({ direcao: it.direcao, distancia: it.distancia, classe: it.classe });
        expect(it.distancia).toBeLessThanOrEqual(40);
      }
    }
  });
  it("aproxima a distribuição de design em muitas amostras", () => {
    const counts = { dentro: 0, leve: 0, moderada: 0, acentuada: 0 };
    let total = 0;
    for (let seed = 1; seed <= 200; seed++) {
      for (const it of demoStrategy.generate({ semente: seed, cenario: "padrao", faixa, escala, sistemas }).flatMap((s) => s.itens)) {
        counts[it.classe]++;
        total++;
      }
    }
    // A classe "dentro" também recebe valores sorteados nas bordas, então a proporção é aproximada.
    expect(counts.dentro / total).toBeGreaterThan(0.5);
    expect(counts.dentro / total).toBeLessThan(0.6);
    expect(counts.leve / total).toBeGreaterThan(0.3);
    expect(counts.moderada / total).toBeGreaterThan(0.06);
    expect(counts.acentuada / total).toBeGreaterThan(0.01);
  });
  it("cenários dentro, extremos e misto", () => {
    const dentro = demoStrategy.generate({ semente: 9, cenario: "dentro", faixa, escala, sistemas }).flatMap((s) => s.itens);
    expect(dentro.every((i) => i.classe === "dentro")).toBe(true);
    const ext = demoStrategy.generate({ semente: 9, cenario: "extremos", faixa, escala, sistemas }).flatMap((s) => s.itens);
    expect(ext.every((i) => i.classe === "acentuada")).toBe(true);
    const misto = demoStrategy.generate({ semente: 9, cenario: "misto", faixa, escala, sistemas }).flatMap((s) => s.itens);
    expect(new Set(misto.map((i) => i.classe)).size).toBe(4);
  });
});

function sys(id: string, valores: number[]): ResultSystem {
  return {
    id,
    nome: `Sistema ${id}`,
    itens: valores.map((v, i) => ({ id: `${id}-${i}`, nome: `Item ${i}`, min: 40, max: 60, escalaMin: 0, escalaMax: 100, valor: v, ...classify(v, faixa) })),
  };
}

describe("agregações", () => {
  it("trata sessão vazia sem divisão por zero", () => {
    const s = summarizeSession([]);
    expect(s.total).toBe(0);
    expect(s.pctDentro).toBe(0);
    expect(s.frases[0]).toMatch(/não contém itens/);
    expect(pct(1, 0)).toBe(0);
  });
  it("trata ausência de externos", () => {
    const s = summarizeSession([sys("a", [40, 50, 60])]);
    expect(s.fora).toBe(0);
    expect(s.topSistemasFora).toEqual([]);
    expect(s.maioresDistancias).toEqual([]);
    expect(s.sistemasTotalmenteDentro).toHaveLength(1);
    expect(s.frases.join(" ")).toMatch(/Nenhum item ficou fora/);
  });
  it("conta classes, lados, top 3 e top 5 com desempate por ID", () => {
    const s = summarizeSession([sys("b", [39, 61, 70, 10]), sys("a", [39, 61, 70, 10]), sys("c", [50, 0]), sys("d", [50])]);
    expect(s.total).toBe(11);
    expect(s.fora).toBe(9);
    expect(s.abaixo).toBe(5);
    expect(s.acima).toBe(4);
    expect(s.porClasse).toEqual({ dentro: 2, leve: 4, moderada: 2, acentuada: 3 });
    expect(s.topSistemasFora.map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(s.maioresDistancias.map((x) => x.id)).toEqual(["c-1", "a-3", "b-3", "a-2", "b-2"]);
    expect(s.sistemasTotalmenteDentro.map((x) => x.id)).toEqual(["d"]);
    const b = s.sistemas.find((x) => x.id === "b")!;
    expect(b).toMatchObject({ total: 4, abaixo: 2, acima: 2, maiorDistancia: 30, pctFora: 100 });
  });
});

describe("comparação", () => {
  it("une por ID, não trata ausência como zero e marca escala incompatível", () => {
    const A = { sistemas: [sys("x", [50, 39]), sys("onlyA", [61])] };
    const B = { sistemas: [sys("x", [52, 39]), sys("onlyB", [10])] };
    B.sistemas[0]!.itens[1]!.escalaMax = 200;
    const c = compareSessions(A, B);
    expect(c.total).toBe(4);
    expect(c.comuns).toBe(2);
    expect(c.soA).toBe(1);
    expect(c.soB).toBe(1);
    const [r0, r1, r2, r3] = c.rows;
    expect(r0!.diferenca).toBe(2);
    expect(r1!.comparavel).toBe(false);
    expect(r1!.diferenca).toBeNull();
    expect(r2!.presenca).toBe("so_a");
    expect(r2!.diferenca).toBeNull();
    expect(r3!.presenca).toBe("so_b");
    expect(c.naoComparaveis).toBe(1);
    expect(filterRows(c.rows, "alterados", null)).toHaveLength(1);
    expect(filterRows(c.rows, "exclusivos", null)).toHaveLength(2);
    expect(filterRows(c.rows, "todos", "x")).toHaveLength(2);
  });
});

describe("formatação", () => {
  it("detecta sessões no mesmo minuto", () => {
    const ids = sameMinuteIds([
      { id: "1", data: "2026-12-05T10:00:05Z" },
      { id: "2", data: "2026-12-05T10:00:50Z" },
      { id: "3", data: "2026-12-05T10:01:00Z" },
    ]);
    expect([...ids].sort()).toEqual(["1", "2"]);
  });
});

describe("validação de arquivos de imagem e parâmetros de entrada", async () => {
  const { sniffImage, fitWithin } = await import("@/media/sniff");
  const { parseEntryParams } = await import("@/lib/dashboard-store");
  it("identifica imagens pelo conteúdo e recusa arquivos inválidos", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("RIFF1234WEBPVP8 "))).toBe("image/webp");
    expect(sniffImage(new TextEncoder().encode("isto não é uma imagem"))).toBeNull();
    expect(sniffImage(new Uint8Array([]))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("GIF89a"))).toBeNull();
  });
  it("limita dimensões preservando proporção", () => {
    expect(fitWithin(4000, 2000, 1600)).toEqual({ w: 1600, h: 800 });
    expect(fitWithin(800, 600, 1600)).toEqual({ w: 800, h: 600 });
  });
  it("valida q, gender e view do link de entrada", () => {
    expect(parseEntryParams(new URLSearchParams("q=ágata&gender=female&view=list"))).toEqual({ q: "ágata", gender: "f", view: "list" });
    expect(parseEntryParams(new URLSearchParams("gender=xyz&view=mosaico"))).toEqual({ q: null, gender: null, view: null });
    expect(parseEntryParams(new URLSearchParams("gender=all&view=grid")).gender).toBe("all");
  });
});
