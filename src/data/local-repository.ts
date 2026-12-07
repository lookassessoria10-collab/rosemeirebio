import Dexie from "dexie";
import { simulation } from "@/config/brand";
import { CATALOG_VERSION, catalog } from "@/catalog";
import { selectSystems } from "@/domain/catalog";
import { ENGINE, type GenerationStrategy } from "@/domain/engine";
import { groupKey, trimName } from "@/domain/text";
import { newId, randomCode, randomSeed } from "@/domain/rng";
import { groupNameSchema } from "@/domain/profile";
import type { Group, ImageRecord, Preferences, Profile, Run, Session } from "@/domain/types";
import { DB_VERSION, type AppDB } from "./db";
import {
  ActiveRunError,
  ConflictError,
  DomainError,
  NotFoundError,
  StorageQuotaError,
  isQuotaError,
  type ImageChange,
  type ProfileSummary,
  type ProfileWrite,
  type Repository,
  type StartRunOptions,
  type Stats,
} from "./repository";
import {
  BACKUP_FORMAT,
  BACKUP_NOTICE,
  BACKUP_VERSION,
  analyzeBackup,
  base64ToBlob,
  blobToBase64,
  type BackupFile,
  type BackupPreview,
  type ExistingIds,
} from "./backup";

export const DEFAULT_PREFS: Preferences = {
  id: "prefs",
  marca: { nome: "", subtitulo: "" },
  responsavel: { nome: "", espaco: "", contato: "", endereco: "" },
  incluirAvatar: true,
};

const nowIso = (d: Date = new Date()) => d.toISOString();
const code = (prefix: string) => `${prefix}-${randomCode(4)}-${randomCode(4)}`;

function wrapQuota<T>(p: Promise<T>): Promise<T> {
  return p.catch((e) => {
    if (isQuotaError(e)) throw new StorageQuotaError();
    throw e;
  });
}

export interface LocalRepositoryOptions {
  engine?: GenerationStrategy;
  duracaoMs?: number;
}

export class LocalRepository implements Repository {
  private engine: GenerationStrategy;
  private duracaoMs: number;

  constructor(
    readonly db: AppDB,
    opts: LocalRepositoryOptions = {},
  ) {
    this.engine = opts.engine ?? ENGINE;
    this.duracaoMs = opts.duracaoMs ?? simulation.duracaoMs;
  }

  // ——— Perfis ———

  async listProfileSummaries(): Promise<ProfileSummary[]> {
    const [profiles, groups, sessions, runs] = await Promise.all([
      this.db.profiles.toArray(),
      this.db.groups.toArray(),
      this.db.sessions.toArray(),
      this.db.runs.where("estado").anyOf("em_andamento", "falha").toArray(),
    ]);
    const groupName = new Map(groups.map((g) => [g.id, g.nome]));
    const stats = new Map<string, { n: number; last: string | null }>();
    for (const s of sessions) {
      const cur = stats.get(s.perfilId) ?? { n: 0, last: null };
      cur.n++;
      if (!cur.last || s.data > cur.last) cur.last = s.data;
      stats.set(s.perfilId, cur);
    }
    const active = new Map(runs.filter((r) => r.ativaKey).map((r) => [r.perfilId, r]));
    return profiles
      .map((p) => ({
        profile: p,
        grupoNome: p.grupoId ? (groupName.get(p.grupoId) ?? null) : null,
        sessoes: stats.get(p.id)?.n ?? 0,
        ultimaSessao: stats.get(p.id)?.last ?? null,
        execucaoAtiva: active.get(p.id) ?? null,
      }))
      .sort((a, b) =>
        a.profile.atualizadoEm < b.profile.atualizadoEm
          ? 1
          : a.profile.atualizadoEm > b.profile.atualizadoEm
            ? -1
            : a.profile.id < b.profile.id
              ? -1
              : 1,
      );
  }

  getProfile(id: string) {
    return this.db.profiles.get(id);
  }

  private async assertGroup(grupoId: string | null) {
    if (grupoId && !(await this.db.groups.get(grupoId))) throw new NotFoundError("Grupo");
  }

  private newImage(change: Extract<ImageChange, { kind: "set" }>): ImageRecord {
    return {
      id: newId(),
      blob: change.blob,
      miniatura: change.miniatura,
      tipo: change.tipo,
      largura: change.largura,
      altura: change.altura,
      criadoEm: nowIso(),
    };
  }

  /** Remove imagens que não são mais referenciadas por perfis nem sessões. */
  private async collectImage(imageId: string | null) {
    if (!imageId) return;
    const usedByProfile = await this.db.profiles.filter((p) => p.imagemId === imageId).count();
    const usedBySession = await this.db.sessions.filter((s) => s.imagemId === imageId).count();
    if (usedByProfile === 0 && usedBySession === 0) await this.db.images.delete(imageId);
  }

  async createProfile(data: ProfileWrite, image: ImageChange): Promise<Profile> {
    const ts = nowIso();
    return wrapQuota(
      this.db.transaction("rw", [this.db.profiles, this.db.groups, this.db.images], async () => {
        await this.assertGroup(data.grupoId);
        let imagemId: string | null = null;
        if (image.kind === "set") {
          const img = this.newImage(image);
          await this.db.images.add(img);
          imagemId = img.id;
        }
        const profile: Profile = {
          id: newId(),
          nome: trimName(data.nome),
          idade: data.idade,
          catalogo: data.catalogo,
          grupoId: data.grupoId,
          imagemId,
          avatar: imagemId ? null : data.avatar,
          codigoA: code("ASS"),
          codigoB: code("SIN"),
          criadoEm: ts,
          atualizadoEm: ts,
          demo: false,
        };
        await this.db.profiles.add(profile);
        return profile;
      }),
    );
  }

  async updateProfile(id: string, data: ProfileWrite, image: ImageChange): Promise<Profile> {
    return wrapQuota(
      this.db.transaction("rw", [this.db.profiles, this.db.groups, this.db.images, this.db.sessions], async () => {
        const cur = await this.db.profiles.get(id);
        if (!cur) throw new NotFoundError("Perfil");
        await this.assertGroup(data.grupoId);
        let imagemId = cur.imagemId;
        const old = cur.imagemId;
        if (image.kind === "set") {
          const img = this.newImage(image);
          await this.db.images.add(img);
          imagemId = img.id;
        } else if (image.kind === "remove") {
          imagemId = null;
        }
        // Códigos demonstrativos e ID permanecem estáveis após edição.
        const next: Profile = {
          ...cur,
          nome: trimName(data.nome),
          idade: data.idade,
          catalogo: data.catalogo,
          grupoId: data.grupoId,
          imagemId,
          avatar: imagemId ? null : data.avatar,
          atualizadoEm: nowIso(),
        };
        await this.db.profiles.put(next);
        if (old && old !== imagemId) await this.collectImage(old);
        return next;
      }),
    );
  }

  countSessions(perfilId: string) {
    return this.db.sessions.where("perfilId").equals(perfilId).count();
  }

  async deleteProfile(id: string) {
    const db = this.db;
    return db.transaction(
      "rw",
      [db.profiles, db.sessions, db.runs, db.annotations, db.exports, db.images],
      async () => {
        const p = await db.profiles.get(id);
        if (!p) throw new NotFoundError("Perfil");
        const sessions = await db.sessions.where("perfilId").equals(id).toArray();
        const sessionIds = sessions.map((s) => s.id);
        const imageIds = new Set<string>([p.imagemId, ...sessions.map((s) => s.imagemId)].filter((x): x is string => !!x));
        await db.annotations.bulkDelete(sessionIds);
        await db.exports.where("sessaoId").anyOf(sessionIds).delete();
        await db.sessions.bulkDelete(sessionIds);
        await db.runs.where("perfilId").equals(id).delete();
        await db.profiles.delete(id);
        for (const img of imageIds) await this.collectImage(img);
        return { sessoesRemovidas: sessions.length };
      },
    );
  }

  async moveProfile(id: string, grupoId: string | null) {
    await this.db.transaction("rw", [this.db.profiles, this.db.groups], async () => {
      const p = await this.db.profiles.get(id);
      if (!p) throw new NotFoundError("Perfil");
      await this.assertGroup(grupoId);
      await this.db.profiles.update(id, { grupoId, atualizadoEm: nowIso() });
    });
  }

  // ——— Grupos ———

  async listGroups(): Promise<Group[]> {
    const gs = await this.db.groups.toArray();
    return gs.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || (a.id < b.id ? -1 : 1));
  }

  private parseGroupName(nome: string) {
    const r = groupNameSchema().safeParse(nome);
    if (!r.success) throw new DomainError(r.error.issues[0]?.message ?? "Nome inválido.", "invalid");
    return r.data;
  }

  async createGroup(nome: string): Promise<Group> {
    const clean = this.parseGroupName(nome);
    const chave = groupKey(clean);
    return this.db.transaction("rw", this.db.groups, async () => {
      if (await this.db.groups.where("chave").equals(chave).first()) {
        throw new ConflictError(`Já existe um grupo chamado “${clean}”.`);
      }
      const g: Group = { id: newId(), nome: clean, chave, criadoEm: nowIso(), demo: false };
      await this.db.groups.add(g);
      return g;
    });
  }

  async renameGroup(id: string, nome: string): Promise<Group> {
    const clean = this.parseGroupName(nome);
    const chave = groupKey(clean);
    return this.db.transaction("rw", this.db.groups, async () => {
      const g = await this.db.groups.get(id);
      if (!g) throw new NotFoundError("Grupo");
      const other = await this.db.groups.where("chave").equals(chave).first();
      if (other && other.id !== id) throw new ConflictError(`Já existe um grupo chamado “${clean}”.`);
      const next = { ...g, nome: clean, chave };
      await this.db.groups.put(next);
      return next;
    });
  }

  /** Remove o grupo e desvincula seus membros na mesma transação. Perfis são preservados. */
  async deleteGroup(id: string) {
    return this.db.transaction("rw", [this.db.groups, this.db.profiles], async () => {
      const g = await this.db.groups.get(id);
      if (!g) throw new NotFoundError("Grupo");
      const n = await this.db.profiles.where("grupoId").equals(id).modify({ grupoId: null });
      await this.db.groups.delete(id);
      return { desvinculados: n };
    });
  }

  getImage(id: string) {
    return this.db.images.get(id);
  }

  // ——— Execuções ———

  async getActiveRun(perfilId: string) {
    return this.db.runs.where("ativaKey").equals(perfilId).first();
  }

  getRun(id: string) {
    return this.db.runs.get(id);
  }

  /** Execução mais recente do perfil (qualquer estado). */
  async getLatestRun(perfilId: string) {
    const runs = await this.db.runs.where("perfilId").equals(perfilId).toArray();
    return runs.sort((a, b) => (a.inicio < b.inicio ? 1 : a.inicio > b.inicio ? -1 : a.id < b.id ? -1 : 1))[0];
  }

  async startRun(perfilId: string, opts: StartRunOptions): Promise<Run> {
    const now = opts.now ?? new Date();
    const db = this.db;
    try {
      return await db.transaction("rw", [db.runs, db.profiles, db.groups], async () => {
        const p = await db.profiles.get(perfilId);
        if (!p) throw new NotFoundError("Perfil");
        if (await db.runs.where("ativaKey").equals(perfilId).first()) throw new ActiveRunError();
        const grupo = p.grupoId ? await db.groups.get(p.grupoId) : undefined;
        const run: Run = {
          id: newId(),
          perfilId,
          inicio: nowIso(now),
          vencimento: nowIso(new Date(now.getTime() + this.duracaoMs)),
          estado: "em_andamento",
          semente: randomSeed(),
          ativaKey: perfilId,
          atualizadoEm: nowIso(now),
          config: {
            catalogo: opts.catalogo,
            catalogVersion: CATALOG_VERSION,
            engineId: this.engine.id,
            engineVersion: this.engine.version,
            cenario: opts.cenario,
            duracaoMs: this.duracaoMs,
            faixa: { ...simulation.faixa },
            escala: { ...simulation.escala },
            perfil: {
              nome: p.nome,
              idade: p.idade,
              catalogo: p.catalogo,
              grupoNome: grupo?.nome ?? null,
              avatar: p.avatar,
              imagemId: p.imagemId,
              codigoA: p.codigoA,
              codigoB: p.codigoB,
            },
            sistemas: selectSystems(catalog, opts.catalogo),
          },
        };
        // O índice único `ativaKey` também impede duas execuções ativas entre abas.
        await db.runs.add(run);
        return run;
      });
    } catch (e) {
      if (e instanceof Dexie.ConstraintError || (e as { name?: string })?.name === "ConstraintError") {
        throw new ActiveRunError();
      }
      if (isQuotaError(e)) throw new StorageQuotaError();
      throw e;
    }
  }

  async cancelRun(runId: string) {
    await this.db.transaction("rw", this.db.runs, async () => {
      const r = await this.db.runs.get(runId);
      if (!r) throw new NotFoundError("Execução");
      if (r.estado !== "em_andamento" && r.estado !== "falha") return;
      const next: Run = { ...r, estado: "cancelada", atualizadoEm: nowIso() };
      delete next.ativaKey;
      await this.db.runs.put(next);
    });
  }

  /**
   * Conclui a execução uma única vez, em transação. Idempotente entre abas:
   * se a sessão já existir, devolve-a. Em erro de cota nada é gravado.
   */
  async finalizeRun(runId: string, now: Date = new Date()): Promise<Session> {
    const db = this.db;
    try {
      return await db.transaction("rw", [db.runs, db.sessions], async () => {
        const existing = await db.sessions.where("runId").equals(runId).first();
        if (existing) return existing;
        const run = await db.runs.get(runId);
        if (!run) throw new NotFoundError("Execução");
        if (run.estado === "cancelada") throw new DomainError("A execução foi cancelada.", "cancelled");
        if (run.estado !== "em_andamento" && run.estado !== "falha") {
          throw new DomainError("A execução não está em andamento.", "invalid_state");
        }
        if (now.getTime() < Date.parse(run.vencimento)) {
          throw new DomainError("A simulação ainda não terminou.", "not_due");
        }
        const sistemas = this.engine.generate({
          semente: run.semente,
          cenario: run.config.cenario,
          faixa: run.config.faixa,
          escala: run.config.escala,
          sistemas: run.config.sistemas,
        });
        const session: Session = {
          id: newId(),
          runId: run.id,
          perfilId: run.perfilId,
          codigo: randomCode(6),
          inicio: run.inicio,
          data: run.vencimento,
          perfil: run.config.perfil,
          catalogo: run.config.catalogo,
          catalogVersion: run.config.catalogVersion,
          engineId: run.config.engineId,
          engineVersion: run.config.engineVersion,
          cenario: run.config.cenario,
          semente: run.semente,
          imagemId: run.config.perfil.imagemId,
          totalItens: sistemas.reduce((n, s) => n + s.itens.length, 0),
          sistemas,
        };
        await db.sessions.add(session);
        const done: Run = { ...run, estado: "concluida", sessaoId: session.id, atualizadoEm: nowIso(now) };
        delete done.ativaKey;
        delete done.erro;
        await db.runs.put(done);
        return session;
      });
    } catch (e) {
      if (isQuotaError(e)) {
        // Marca falha sem sessão parcial (a transação acima foi abortada por inteiro).
        await db.runs.update(runId, { estado: "falha", erro: "quota", atualizadoEm: nowIso() }).catch(() => undefined);
        throw new StorageQuotaError();
      }
      if ((e as { name?: string })?.name === "ConstraintError") {
        const s = await db.sessions.where("runId").equals(runId).first();
        if (s) return s;
      }
      throw e;
    }
  }

  // ——— Sessões ———

  async listSessions(perfilId: string) {
    const list = await this.db.sessions.where("perfilId").equals(perfilId).toArray();
    return list.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : a.id < b.id ? -1 : 1));
  }

  getSession(id: string) {
    return this.db.sessions.get(id);
  }

  async deleteSession(id: string) {
    const db = this.db;
    await db.transaction("rw", [db.sessions, db.annotations, db.exports, db.images, db.profiles], async () => {
      const s = await db.sessions.get(id);
      if (!s) throw new NotFoundError("Sessão");
      await db.annotations.delete(id);
      await db.exports.where("sessaoId").equals(id).delete();
      await db.sessions.delete(id);
      await this.collectImage(s.imagemId);
    });
  }

  getAnnotation(sessaoId: string) {
    return this.db.annotations.get(sessaoId);
  }

  async saveAnnotation(sessaoId: string, comentarios: string) {
    await wrapQuota(
      this.db.transaction("rw", [this.db.annotations, this.db.sessions], async () => {
        if (!(await this.db.sessions.get(sessaoId))) throw new NotFoundError("Sessão");
        if (!comentarios.trim()) await this.db.annotations.delete(sessaoId);
        else await this.db.annotations.put({ sessaoId, comentarios, atualizadoEm: nowIso() });
      }),
    );
  }

  async recordExport(sessaoId: string | null, tipo: "resumo" | "completo" | "comparativo", incluiuAvatar: boolean) {
    await this.db.exports.add({ id: newId(), sessaoId, tipo, criadoEm: nowIso(), incluiuAvatar }).catch(() => undefined);
  }

  // ——— Preferências ———

  async getPrefs(): Promise<Preferences> {
    const p = await this.db.prefs.get("prefs");
    return {
      ...DEFAULT_PREFS,
      ...p,
      marca: { ...DEFAULT_PREFS.marca, ...p?.marca },
      responsavel: { ...DEFAULT_PREFS.responsavel, ...p?.responsavel },
    };
  }

  async savePrefs(p: Preferences) {
    await wrapQuota(this.db.prefs.put({ ...p, id: "prefs" }));
  }

  async stats(): Promise<Stats> {
    const [profiles, sessions, grupos] = await Promise.all([
      this.db.profiles.toArray(),
      this.db.sessions.orderBy("data").reverse().limit(1).toArray(),
      this.db.groups.count(),
    ]);
    return {
      perfis: profiles.length,
      sessoes: await this.db.sessions.count(),
      ultimaSessao: sessions[0]?.data ?? null,
      codigosA: new Set(profiles.map((p) => p.codigoA)).size,
      codigosB: new Set(profiles.map((p) => p.codigoB)).size,
      grupos,
    };
  }

  // ——— Backup ———

  async exportBackup(): Promise<BackupFile> {
    const db = this.db;
    const [grupos, perfis, imagens, sessoes, anotacoes] = await db.transaction(
      "r",
      [db.groups, db.profiles, db.images, db.sessions, db.annotations],
      () => Promise.all([db.groups.toArray(), db.profiles.toArray(), db.images.toArray(), db.sessions.toArray(), db.annotations.toArray()]),
    );
    const imgs = [];
    for (const i of imagens) {
      imgs.push({
        id: i.id,
        tipo: i.tipo as "image/jpeg" | "image/png" | "image/webp",
        largura: i.largura,
        altura: i.altura,
        criadoEm: i.criadoEm,
        dados: await blobToBase64(i.blob),
        miniatura: await blobToBase64(i.miniatura),
      });
    }
    return {
      formato: BACKUP_FORMAT,
      versao: BACKUP_VERSION,
      dbVersao: DB_VERSION,
      catalogVersion: CATALOG_VERSION,
      exportadoEm: nowIso(),
      aviso: BACKUP_NOTICE,
      dados: { grupos, perfis, imagens: imgs, sessoes, anotacoes },
    };
  }

  private async existingIds(): Promise<ExistingIds> {
    const db = this.db;
    const [grupos, perfis, imagens, sessoes, anotacoes] = await Promise.all([
      db.groups.toArray(),
      db.profiles.toCollection().primaryKeys(),
      db.images.toCollection().primaryKeys(),
      db.sessions.toArray(),
      db.annotations.toCollection().primaryKeys(),
    ]);
    return {
      grupos: new Set(grupos.map((g) => g.id)),
      chavesGrupo: new Set(grupos.map((g) => g.chave)),
      perfis: new Set(perfis as string[]),
      imagens: new Set(imagens as string[]),
      sessoes: new Set(sessoes.map((s) => s.id)),
      runIds: new Set(sessoes.map((s) => s.runId)),
      anotacoes: new Set(anotacoes as string[]),
    };
  }

  async previewBackup(file: unknown): Promise<BackupPreview> {
    const r = analyzeBackup(file, await this.existingIds(), DB_VERSION);
    delete r.data;
    return r;
  }

  /** Importa atomicamente. Conflitos ou falhas não alteram a base existente. */
  async importBackup(file: unknown): Promise<BackupPreview> {
    const first = analyzeBackup(file, await this.existingIds(), DB_VERSION);
    if (!first.ok || !first.data) {
      delete first.data;
      return first;
    }
    const d = first.data.dados;
    let images: ImageRecord[];
    try {
      images = d.imagens.map((i) => ({
        id: i.id,
        tipo: i.tipo,
        largura: i.largura,
        altura: i.altura,
        criadoEm: i.criadoEm,
        blob: base64ToBlob(i.dados, i.tipo),
        miniatura: base64ToBlob(i.miniatura, "image/jpeg"),
      }));
    } catch {
      return { ...first, data: undefined, ok: false, erros: ["Imagem corrompida no arquivo de backup."] } as BackupPreview;
    }
    const db = this.db;
    await wrapQuota(
      db.transaction("rw", [db.groups, db.profiles, db.images, db.sessions, db.annotations], async () => {
        // Revalida dentro da transação para evitar corrida com outra aba.
        const again = analyzeBackup(file, await this.existingIds(), DB_VERSION);
        if (!again.ok) throw new ConflictError("A base mudou durante a importação. Nada foi alterado.");
        await db.groups.bulkAdd(d.grupos);
        await db.images.bulkAdd(images);
        await db.profiles.bulkAdd(d.perfis);
        await db.sessions.bulkAdd(d.sessoes);
        await db.annotations.bulkAdd(d.anotacoes);
      }),
    );
    delete first.data;
    return first;
  }

  // ——— Demonstração ———

  async hasDemo() {
    return (await this.db.profiles.filter((p) => !!p.demo).count()) > 0;
  }

  async seedDemo() {
    const { buildDemoData } = await import("./demo");
    const data = buildDemoData(this.engine);
    const db = this.db;
    await wrapQuota(
      db.transaction("rw", [db.groups, db.profiles, db.sessions], async () => {
        if (await db.profiles.filter((p) => !!p.demo).count()) {
          throw new ConflictError("Os dados de demonstração já estão carregados.");
        }
        if (await db.groups.where("chave").equals(data.group.chave).first()) {
          throw new ConflictError(`Já existe um grupo chamado “${data.group.nome}”. Renomeie-o antes de carregar a demonstração.`);
        }
        await db.groups.add(data.group);
        await db.profiles.bulkAdd(data.profiles);
        await db.sessions.bulkAdd(data.sessions);
      }),
    );
    return { perfis: data.profiles.length, sessoes: data.sessions.length };
  }

  async removeDemo() {
    const db = this.db;
    return db.transaction("rw", [db.groups, db.profiles, db.sessions, db.runs, db.annotations, db.exports, db.images], async () => {
      const ids = (await db.profiles.filter((p) => !!p.demo).toArray()).map((p) => p.id);
      for (const id of ids) await this.deleteProfile(id);
      await db.groups.filter((g) => !!g.demo).delete();
      return { perfis: ids.length };
    });
  }
}
