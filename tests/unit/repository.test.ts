import Dexie from "dexie";
import { describe, expect, it } from "vitest";
import { CATALOG_VERSION } from "@/catalog";
import { compareSessions } from "@/domain/compare";
import { SCHEMA_V1, createDB } from "@/data/db";
import { ActiveRunError, StorageQuotaError } from "@/data/repository";
import { LocalRepository } from "@/data/local-repository";
import { analyzeBackup } from "@/data/backup";
import { baseProfile, freshName, later, makeRepo } from "./helpers";

const keep = { kind: "keep" } as const;

async function completeRun(repo: LocalRepository, perfilId: string, catalogo: "f" | "m" = "f") {
  const run = await repo.startRun(perfilId, { catalogo, cenario: "padrao" });
  return repo.finalizeRun(run.id, later(run.vencimento));
}

describe("perfis e identidade", () => {
  it("mantém ID e códigos demonstrativos após edição e após reabrir o banco", async () => {
    const { db, repo, name } = makeRepo();
    const p = await repo.createProfile(baseProfile, keep);
    expect(p.codigoA).toMatch(/^ASS-/);
    expect(p.codigoB).toMatch(/^SIN-/);
    expect(p.codigoA).not.toBe(p.codigoB);
    const edited = await repo.updateProfile(p.id, { ...baseProfile, nome: "Ágata Editada", catalogo: "m" }, keep);
    expect(edited.codigoA).toBe(p.codigoA);
    expect(edited.codigoB).toBe(p.codigoB);
    const s = await completeRun(repo, p.id);
    db.close();

    const db2 = createDB(name, CATALOG_VERSION);
    const repo2 = new LocalRepository(db2);
    const again = await repo2.getProfile(p.id);
    expect(again).toMatchObject({ id: p.id, nome: "Ágata Editada", codigoA: p.codigoA, codigoB: p.codigoB });
    const s2 = await repo2.getSession(s.id);
    expect(s2).toEqual(s);
    db2.close();
  });

  it("exclui perfil com sessões e dados associados", async () => {
    const { repo, db } = makeRepo();
    const p = await repo.createProfile(baseProfile, keep);
    const s = await completeRun(repo, p.id);
    await repo.saveAnnotation(s.id, "comentário");
    expect(await repo.countSessions(p.id)).toBe(1);
    const r = await repo.deleteProfile(p.id);
    expect(r.sessoesRemovidas).toBe(1);
    expect(await db.sessions.count()).toBe(0);
    expect(await db.annotations.count()).toBe(0);
    expect(await db.runs.count()).toBe(0);
  });

  it("exclui uma sessão isoladamente", async () => {
    const { repo } = makeRepo();
    const p = await repo.createProfile(baseProfile, keep);
    const s1 = await completeRun(repo, p.id);
    const s2 = await completeRun(repo, p.id);
    await repo.deleteSession(s1.id);
    expect((await repo.listSessions(p.id)).map((s) => s.id)).toEqual([s2.id]);
  });
});

describe("grupos", () => {
  it("rejeita nomes vazios ou iguais após normalização", async () => {
    const { repo } = makeRepo();
    await repo.createGroup("Clínica Sul");
    await expect(repo.createGroup("  clinica   SUL ")).rejects.toThrow(/Já existe/);
    await expect(repo.createGroup("   ")).rejects.toThrow(/Informe/);
    const g = await repo.createGroup("Norte");
    await expect(repo.renameGroup(g.id, "CLÍNICA sul")).rejects.toThrow(/Já existe/);
    expect((await repo.renameGroup(g.id, "Norte 2")).nome).toBe("Norte 2");
  });

  it("remover grupo desvincula membros e preserva perfis", async () => {
    const { repo, db } = makeRepo();
    const g = await repo.createGroup("Equipe A");
    const p1 = await repo.createProfile({ ...baseProfile, grupoId: g.id }, keep);
    const p2 = await repo.createProfile({ ...baseProfile, nome: "Outro" }, keep);
    await repo.moveProfile(p2.id, g.id);
    const r = await repo.deleteGroup(g.id);
    expect(r.desvinculados).toBe(2);
    expect(await db.groups.count()).toBe(0);
    expect((await repo.getProfile(p1.id))!.grupoId).toBeNull();
    expect((await repo.getProfile(p2.id))!.grupoId).toBeNull();
    expect(await db.profiles.count()).toBe(2);
  });
});

describe("execução temporizada", () => {
  it("bloqueia início duplicado (clique duplo)", async () => {
    const { repo, db } = makeRepo();
    const p = await repo.createProfile(baseProfile, keep);
    const results = await Promise.allSettled([
      repo.startRun(p.id, { catalogo: "f", cenario: "padrao" }),
      repo.startRun(p.id, { catalogo: "f", cenario: "padrao" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(ActiveRunError);
    expect(await db.runs.count()).toBe(1);
  });

  it("não finaliza antes do vencimento e calcula pelo instante final", async () => {
    const { repo } = makeRepo();
    const p = await repo.createProfile(baseProfile, keep);
    const now = new Date("2026-12-05T12:00:00Z");
    const run = await repo.startRun(p.id, { catalogo: "f", cenario: "padrao", now });
    expect(Date.parse(run.vencimento) - Date.parse(run.inicio)).toBe(60_000);
    await expect(repo.finalizeRun(run.id, new Date("2026-12-05T12:00:59.999Z"))).rejects.toThrow(/ainda não terminou/);
    const s = await repo.finalizeRun(run.id, new Date("2026-12-05T12:01:00Z"));
    expect(s.data).toBe(run.vencimento);
  });

  it("finaliza uma única vez com duas abas", async () => {
    const name = freshName();
    const tabA = makeRepo(name);
    const tabB = makeRepo(name);
    const p = await tabA.repo.createProfile(baseProfile, keep);
    const run = await tabA.repo.startRun(p.id, { catalogo: "f", cenario: "padrao" });
    const due = later(run.vencimento);
    const [s1, s2, s3] = await Promise.all([
      tabA.repo.finalizeRun(run.id, due),
      tabB.repo.finalizeRun(run.id, due),
      tabA.repo.finalizeRun(run.id, due),
    ]);
    expect(s1.id).toBe(s2.id);
    expect(s1.id).toBe(s3.id);
    expect(await tabA.db.sessions.count()).toBe(1);
    expect((await tabB.repo.getRun(run.id))!.estado).toBe("concluida");
    expect(await tabB.repo.getActiveRun(p.id)).toBeUndefined();
  });

  it("cancelar não cria resultado e libera novo início", async () => {
    const { repo, db } = makeRepo();
    const p = await repo.createProfile(baseProfile, keep);
    const run = await repo.startRun(p.id, { catalogo: "f", cenario: "padrao" });
    await repo.cancelRun(run.id);
    await expect(repo.finalizeRun(run.id, later(run.vencimento))).rejects.toThrow(/cancelada/);
    expect(await db.sessions.count()).toBe(0);
    expect((await repo.getRun(run.id))!.estado).toBe("cancelada");
    await expect(repo.startRun(p.id, { catalogo: "f", cenario: "padrao" })).resolves.toBeTruthy();
  });

  it("recupera execução após recarga (nova instância do banco)", async () => {
    const name = freshName();
    const first = makeRepo(name);
    const p = await first.repo.createProfile(baseProfile, keep);
    const run = await first.repo.startRun(p.id, { catalogo: "m", cenario: "padrao" });
    first.db.close();
    const second = makeRepo(name);
    const active = await second.repo.getActiveRun(p.id);
    expect(active?.id).toBe(run.id);
    const s = await second.repo.finalizeRun(run.id, later(run.vencimento, 3_600_000));
    expect(s.totalItens).toBe(244);
  });

  it("erro de cota não grava sessão parcial nem indica sucesso", async () => {
    const { repo, db } = makeRepo();
    const p = await repo.createProfile(baseProfile, keep);
    const run = await repo.startRun(p.id, { catalogo: "f", cenario: "padrao" });
    const original = db.sessions.add.bind(db.sessions);
    (db.sessions as unknown as { add: unknown }).add = () => Promise.reject(new DOMException("cota", "QuotaExceededError"));
    await expect(repo.finalizeRun(run.id, later(run.vencimento))).rejects.toBeInstanceOf(StorageQuotaError);
    expect(await db.sessions.count()).toBe(0);
    const failed = await repo.getRun(run.id);
    expect(failed!.estado).toBe("falha");
    expect(failed!.sessaoId).toBeUndefined();
    // Nova tentativa depois de liberar espaço.
    (db.sessions as unknown as { add: unknown }).add = original;
    const s = await repo.finalizeRun(run.id, later(run.vencimento));
    expect(s.totalItens).toBe(252);
    expect(await db.sessions.count()).toBe(1);
  });

  it("gera todos os sistemas aplicáveis em uma única execução", async () => {
    const { repo, db } = makeRepo();
    const p = await repo.createProfile(baseProfile, keep);
    const s = await completeRun(repo, p.id);
    expect(s.sistemas).toHaveLength(35);
    expect(await db.runs.count()).toBe(1);
  });
});

describe("caso crítico: mudança de catálogo entre sessões", () => {
  it("preserva 252 na primeira sessão e compara 262 pares", async () => {
    const { repo } = makeRepo();
    const p = await repo.createProfile({ ...baseProfile, catalogo: "f" }, keep);
    const s1 = await completeRun(repo, p.id, "f");
    expect(s1.totalItens).toBe(252);
    await repo.updateProfile(p.id, { ...baseProfile, catalogo: "m", nome: "Nome Alterado" }, keep);
    const s2 = await completeRun(repo, p.id, "m");
    expect(s2.totalItens).toBe(244);

    const reread = await repo.getSession(s1.id);
    expect(reread!.totalItens).toBe(252);
    expect(reread!.sistemas).toHaveLength(35);
    expect(reread!.perfil.nome).toBe("Ágata Teste");
    expect(reread!.perfil.catalogo).toBe("f");

    const c = compareSessions(s1, s2);
    expect(c.total).toBe(262);
    expect(c.comuns).toBe(234);
    expect(c.soA).toBe(18);
    expect(c.soB).toBe(10);
    const inv = compareSessions(s2, s1);
    expect(inv.soA).toBe(10);
    expect(inv.soB).toBe(18);
    const common = c.rows.find((r) => r.presenca === "ambos" && r.diferenca !== 0)!;
    const invRow = inv.rows.find((r) => r.itemId === common.itemId)!;
    expect(invRow.diferenca).toBe(-common.diferenca!);
  });
});

describe("backup", () => {
  it("restaura com prévia em base vazia preservando sessões", async () => {
    const src = makeRepo();
    const g = await src.repo.createGroup("Grupo B");
    const img = { kind: "set", blob: new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }), miniatura: new Blob([new Uint8Array([4])], { type: "image/jpeg" }), tipo: "image/jpeg", largura: 10, altura: 10 } as const;
    const p = await src.repo.createProfile({ ...baseProfile, grupoId: g.id, avatar: null }, img);
    const s = await completeRun(src.repo, p.id);
    await src.repo.saveAnnotation(s.id, "Comentário de teste");
    const file = JSON.parse(JSON.stringify(await src.repo.exportBackup()));

    const dst = makeRepo();
    const preview = await dst.repo.previewBackup(file);
    expect(preview.ok).toBe(true);
    expect(preview.contagens).toEqual({ grupos: 1, perfis: 1, imagens: 1, sessoes: 1, anotacoes: 1 });
    const r = await dst.repo.importBackup(file);
    expect(r.ok).toBe(true);
    expect(await dst.repo.getSession(s.id)).toEqual(s);
    expect((await dst.repo.getAnnotation(s.id))!.comentarios).toBe("Comentário de teste");
    const restoredImg = await dst.repo.getImage(p.imagemId!);
    expect(new Uint8Array(await restoredImg!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));

    // Reimportar gera conflitos e não sobrescreve.
    const again = await dst.repo.importBackup(file);
    expect(again.ok).toBe(false);
    expect(again.conflitos.length).toBeGreaterThan(0);
    expect(await dst.db.profiles.count()).toBe(1);
  });

  it("rejeita arquivos inválidos, vínculos quebrados e duplicidades", async () => {
    const { repo } = makeRepo();
    expect((await repo.previewBackup({ foo: 1 })).erros[0]).toMatch(/não é um backup/);
    expect((await repo.previewBackup(null)).ok).toBe(false);
    const src = makeRepo();
    const p = await src.repo.createProfile(baseProfile, keep);
    await completeRun(src.repo, p.id);
    const file = JSON.parse(JSON.stringify(await src.repo.exportBackup()));

    const broken = structuredClone(file);
    broken.dados.sessoes[0].perfilId = "inexistente";
    expect((await repo.previewBackup(broken)).erros.join(" ")).toMatch(/perfil inexistente/);

    const tampered = structuredClone(file);
    tampered.dados.sessoes[0].sistemas[0].itens[0].valor = 99;
    tampered.dados.sessoes[0].sistemas[0].itens[0].classe = "dentro";
    tampered.dados.sessoes[0].sistemas[0].itens[0].direcao = "dentro";
    tampered.dados.sessoes[0].sistemas[0].itens[0].distancia = 0;
    expect((await repo.previewBackup(tampered)).erros.join(" ")).toMatch(/classificação inconsistente/);

    const dup = structuredClone(file);
    dup.dados.perfis.push(dup.dados.perfis[0]);
    expect((await repo.previewBackup(dup)).erros.join(" ")).toMatch(/Duplicidade/);

    const newer = structuredClone(file);
    newer.versao = 99;
    expect((await repo.previewBackup(newer)).erros.join(" ")).toMatch(/não suportada/);
  });

  it("falha durante a importação não altera a base existente", async () => {
    const src = makeRepo();
    const p = await src.repo.createProfile(baseProfile, keep);
    await completeRun(src.repo, p.id);
    const file = JSON.parse(JSON.stringify(await src.repo.exportBackup()));

    const dst = makeRepo();
    const existing = await dst.repo.createProfile({ ...baseProfile, nome: "Existente" }, keep);
    (dst.db.sessions as unknown as { bulkAdd: unknown }).bulkAdd = () => Promise.reject(new Error("falha simulada"));
    await expect(dst.repo.importBackup(file)).rejects.toThrow(/falha simulada/);
    expect((await dst.db.profiles.toArray()).map((x) => x.id)).toEqual([existing.id]);
    expect(await dst.db.sessions.count()).toBe(0);
  });

  it("analyzeBackup é pura e detecta grupo com nome existente", () => {
    const res = analyzeBackup(
      {
        formato: "estudio-simulacoes-backup",
        versao: 1,
        dbVersao: 2,
        catalogVersion: "x",
        exportadoEm: new Date().toISOString(),
        aviso: "",
        dados: { grupos: [{ id: "g1", nome: "Sul", chave: "sul", criadoEm: new Date().toISOString() }], perfis: [], imagens: [], sessoes: [], anotacoes: [] },
      },
      { grupos: new Set(), chavesGrupo: new Set(["sul"]), perfis: new Set(), imagens: new Set(), sessoes: new Set(), runIds: new Set(), anotacoes: new Set() },
      2,
    );
    expect(res.ok).toBe(false);
    expect(res.conflitos[0]).toMatch(/Sul/);
  });
});

describe("migrações", () => {
  it("atualiza um banco v1 para a versão atual preservando dados", async () => {
    const name = freshName();
    const v1 = new Dexie(name);
    v1.version(1).stores(SCHEMA_V1);
    await v1.open();
    await v1.table("profiles").add({ id: "p1", nome: "Antigo", idade: 10, catalogo: "f", grupoId: null, imagemId: null, avatar: "a1", codigoA: "ASS-1", codigoB: "SIN-1", criadoEm: "2026-01-01T00:00:00.000Z", atualizadoEm: "2026-01-01T00:00:00.000Z" });
    v1.close();

    const { db, repo } = makeRepo(name);
    await db.open();
    expect(db.verno).toBe(2);
    const p = await repo.getProfile("p1");
    expect(p).toMatchObject({ nome: "Antigo", demo: false, codigoA: "ASS-1" });
    expect((await db.meta.get("catalogVersionAtUpgrade"))!.value).toBe(CATALOG_VERSION);
  });
});

describe("demonstração", () => {
  it("cria e remove dados fictícios sem tocar cadastros existentes", async () => {
    const { repo, db } = makeRepo();
    const mine = await repo.createProfile(baseProfile, keep);
    const r = await repo.seedDemo();
    expect(r.perfis).toBe(4);
    expect(await repo.hasDemo()).toBe(true);
    await expect(repo.seedDemo()).rejects.toThrow(/já estão carregados/);
    await repo.removeDemo();
    expect((await db.profiles.toArray()).map((p) => p.id)).toEqual([mine.id]);
    expect(await db.groups.count()).toBe(0);
    expect(await db.sessions.count()).toBe(0);
  });
});
