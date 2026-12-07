/**
 * Formato de backup local versionado (JSON com imagens em base64).
 * A validação é pura: recebe os IDs existentes e devolve erros e conflitos.
 */
import { z } from "zod";
import { classify } from "@/domain/classify";
import { groupKey } from "@/domain/text";

export const BACKUP_FORMAT = "estudio-simulacoes-backup";
export const BACKUP_VERSION = 1;
/** Limite de tamanho aceito para o arquivo de backup. */
export const BACKUP_MAX_BYTES = 150 * 1024 * 1024;
export const BACKUP_NOTICE =
  "Este arquivo contém dados da demonstração (perfis fictícios, imagens, sessões e comentários). Guarde-o com cuidado: quem tiver o arquivo pode restaurá-lo.";

const iso = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "data inválida");
const catalogKey = z.enum(["f", "m"]);

const profileSnapshot = z.object({
  nome: z.string().min(1).max(120),
  idade: z.number().int().min(0).max(130),
  catalogo: catalogKey,
  grupoNome: z.string().nullable(),
  avatar: z.string().nullable(),
  imagemId: z.string().nullable(),
  codigoA: z.string().min(1),
  codigoB: z.string().min(1),
});

const resultItem = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  min: z.number(),
  max: z.number(),
  escalaMin: z.number(),
  escalaMax: z.number(),
  valor: z.number().int(),
  direcao: z.enum(["abaixo", "dentro", "acima"]),
  distancia: z.number().min(0),
  classe: z.enum(["dentro", "leve", "moderada", "acentuada"]),
});

export const backupSchema = z.object({
  formato: z.literal(BACKUP_FORMAT),
  versao: z.number().int(),
  dbVersao: z.number().int().min(1),
  catalogVersion: z.string(),
  exportadoEm: iso,
  aviso: z.string(),
  dados: z.object({
    grupos: z.array(
      z.object({ id: z.string().min(1), nome: z.string().min(1).max(60), chave: z.string().min(1), criadoEm: iso, demo: z.boolean().optional() }),
    ),
    perfis: z.array(
      z.object({
        id: z.string().min(1),
        nome: z.string().min(1).max(120),
        idade: z.number().int().min(0).max(130),
        catalogo: catalogKey,
        grupoId: z.string().nullable(),
        imagemId: z.string().nullable(),
        avatar: z.string().nullable(),
        codigoA: z.string().min(1),
        codigoB: z.string().min(1),
        criadoEm: iso,
        atualizadoEm: iso,
        demo: z.boolean().optional(),
      }),
    ),
    imagens: z.array(
      z.object({
        id: z.string().min(1),
        tipo: z.enum(["image/jpeg", "image/png", "image/webp"]),
        largura: z.number().int().positive(),
        altura: z.number().int().positive(),
        criadoEm: iso,
        dados: z.string().min(1),
        miniatura: z.string().min(1),
      }),
    ),
    sessoes: z.array(
      z.object({
        id: z.string().min(1),
        runId: z.string().min(1),
        perfilId: z.string().min(1),
        codigo: z.string().min(1),
        inicio: iso,
        data: iso,
        perfil: profileSnapshot,
        catalogo: catalogKey,
        catalogVersion: z.string().min(1),
        engineId: z.string().min(1),
        engineVersion: z.string().min(1),
        cenario: z.enum(["padrao", "dentro", "extremos", "misto"]),
        semente: z.number().int().min(0),
        imagemId: z.string().nullable(),
        totalItens: z.number().int().min(0),
        sistemas: z.array(z.object({ id: z.string().min(1), nome: z.string().min(1), itens: z.array(resultItem) })),
        demo: z.boolean().optional(),
      }),
    ),
    anotacoes: z.array(z.object({ sessaoId: z.string().min(1), comentarios: z.string(), atualizadoEm: iso })),
  }),
});

export type BackupFile = z.infer<typeof backupSchema>;

export interface BackupCounts {
  grupos: number;
  perfis: number;
  imagens: number;
  sessoes: number;
  anotacoes: number;
}

export interface BackupPreview {
  ok: boolean;
  erros: string[];
  conflitos: string[];
  contagens: BackupCounts;
  exportadoEm: string | null;
  versao: number | null;
}

export interface ExistingIds {
  grupos: Set<string>;
  chavesGrupo: Set<string>;
  perfis: Set<string>;
  imagens: Set<string>;
  sessoes: Set<string>;
  runIds: Set<string>;
  anotacoes: Set<string>;
}

const emptyCounts: BackupCounts = { grupos: 0, perfis: 0, imagens: 0, sessoes: 0, anotacoes: 0 };

export function analyzeBackup(input: unknown, existing: ExistingIds, maxDbVersion: number): BackupPreview & { data?: BackupFile } {
  const parsed = backupSchema.safeParse(input);
  if (!parsed.success) {
    const head = (input as { formato?: unknown } | null)?.formato;
    const erros =
      head !== BACKUP_FORMAT
        ? ["O arquivo não é um backup do Estúdio de Simulações."]
        : parsed.error.issues.slice(0, 8).map((i) => `Campo inválido em ${i.path.join(".") || "raiz"}: ${i.message}`);
    return { ok: false, erros, conflitos: [], contagens: emptyCounts, exportadoEm: null, versao: null };
  }
  const f = parsed.data;
  const d = f.dados;
  const erros: string[] = [];
  const conflitos: string[] = [];
  const contagens: BackupCounts = {
    grupos: d.grupos.length,
    perfis: d.perfis.length,
    imagens: d.imagens.length,
    sessoes: d.sessoes.length,
    anotacoes: d.anotacoes.length,
  };

  if (f.versao !== BACKUP_VERSION) erros.push(`Versão de backup não suportada: ${f.versao}.`);
  if (f.dbVersao > maxDbVersion) erros.push(`O backup foi criado por uma versão mais nova do banco (${f.dbVersao}).`);

  const dup = (label: string, values: string[]) => {
    const seen = new Set<string>();
    for (const v of values) {
      if (seen.has(v)) erros.push(`Duplicidade no arquivo (${label}): ${v}`);
      seen.add(v);
    }
  };
  dup("grupo", d.grupos.map((g) => g.id));
  dup("nome de grupo", d.grupos.map((g) => groupKey(g.nome)));
  dup("perfil", d.perfis.map((p) => p.id));
  dup("imagem", d.imagens.map((i) => i.id));
  dup("sessão", d.sessoes.map((s) => s.id));
  dup("execução de sessão", d.sessoes.map((s) => s.runId));
  dup("anotação", d.anotacoes.map((a) => a.sessaoId));

  for (const g of d.grupos) {
    if (g.chave !== groupKey(g.nome)) erros.push(`Chave de grupo inconsistente: ${g.nome}`);
  }

  const grupos = new Set([...existing.grupos, ...d.grupos.map((g) => g.id)]);
  const perfis = new Set([...existing.perfis, ...d.perfis.map((p) => p.id)]);
  const imagens = new Set([...existing.imagens, ...d.imagens.map((i) => i.id)]);
  const sessoes = new Set([...existing.sessoes, ...d.sessoes.map((s) => s.id)]);

  for (const p of d.perfis) {
    if (p.grupoId && !grupos.has(p.grupoId)) erros.push(`Perfil ${p.id} aponta para grupo inexistente.`);
    if (p.imagemId && !imagens.has(p.imagemId)) erros.push(`Perfil ${p.id} aponta para imagem inexistente.`);
  }
  for (const s of d.sessoes) {
    if (!perfis.has(s.perfilId)) erros.push(`Sessão ${s.codigo} aponta para perfil inexistente.`);
    if (s.imagemId && !imagens.has(s.imagemId)) erros.push(`Sessão ${s.codigo} aponta para imagem inexistente.`);
    const total = s.sistemas.reduce((n, x) => n + x.itens.length, 0);
    if (total !== s.totalItens) erros.push(`Sessão ${s.codigo}: total de itens inconsistente.`);
    for (const sys of s.sistemas) {
      for (const it of sys.itens) {
        let c;
        try {
          c = classify(it.valor, { min: it.min, max: it.max });
        } catch {
          erros.push(`Sessão ${s.codigo}: intervalo inválido em ${it.nome}.`);
          continue;
        }
        if (c.classe !== it.classe || c.direcao !== it.direcao || c.distancia !== it.distancia) {
          erros.push(`Sessão ${s.codigo}: classificação inconsistente em ${it.nome}.`);
        }
      }
    }
  }
  for (const a of d.anotacoes) {
    if (!sessoes.has(a.sessaoId)) erros.push(`Anotação aponta para sessão inexistente.`);
  }

  for (const g of d.grupos) {
    if (existing.grupos.has(g.id)) conflitos.push(`Grupo já existe: ${g.nome}`);
    else if (existing.chavesGrupo.has(g.chave)) conflitos.push(`Já existe um grupo com o nome “${g.nome}”.`);
  }
  for (const p of d.perfis) if (existing.perfis.has(p.id)) conflitos.push(`Perfil já existe: ${p.nome}`);
  for (const i of d.imagens) if (existing.imagens.has(i.id)) conflitos.push(`Imagem já existe: ${i.id}`);
  for (const s of d.sessoes) {
    if (existing.sessoes.has(s.id) || existing.runIds.has(s.runId)) conflitos.push(`Sessão já existe: ${s.codigo}`);
  }
  for (const a of d.anotacoes) if (existing.anotacoes.has(a.sessaoId)) conflitos.push(`Anotação já existe para a sessão ${a.sessaoId}`);

  const uniqueErros = [...new Set(erros)];
  return {
    ok: uniqueErros.length === 0 && conflitos.length === 0,
    erros: uniqueErros.slice(0, 50),
    conflitos: conflitos.slice(0, 50),
    contagens,
    exportadoEm: f.exportadoEm,
    versao: f.versao,
    data: f,
  };
}

// ——— Codificação de blobs ———

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBlob(b64: string, type: string): Blob {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}
