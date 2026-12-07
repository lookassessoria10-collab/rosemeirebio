import type { BackupFile, BackupPreview } from "./backup";
import type {
  Annotation,
  CatalogKey,
  Group,
  ImageRecord,
  Preferences,
  Profile,
  Run,
  ScenarioKey,
  Session,
} from "@/domain/types";

export class DomainError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
export class ActiveRunError extends DomainError {
  constructor() {
    super("Já existe uma simulação em andamento para este perfil.", "active_run");
  }
}
export class NotFoundError extends DomainError {
  constructor(what: string) {
    super(`${what} não encontrado(a).`, "not_found");
  }
}
export class ConflictError extends DomainError {
  constructor(message: string) {
    super(message, "conflict");
  }
}
export class StorageQuotaError extends DomainError {
  constructor() {
    super(
      "O armazenamento do navegador está cheio. Nenhuma sessão foi gravada. Exporte um backup em Configurações, libere espaço e tente novamente.",
      "quota",
    );
  }
}

export function isQuotaError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { name?: string; inner?: unknown; message?: string };
  if (err.name === "QuotaExceededError") return true;
  if (err.inner && isQuotaError(err.inner)) return true;
  return /quota/i.test(err.message ?? "");
}

export interface ProfileSummary {
  profile: Profile;
  grupoNome: string | null;
  sessoes: number;
  ultimaSessao: string | null;
  execucaoAtiva: Run | null;
}

export interface Stats {
  perfis: number;
  sessoes: number;
  ultimaSessao: string | null;
  codigosA: number;
  codigosB: number;
  grupos: number;
}

export interface ProfileWrite {
  nome: string;
  idade: number;
  catalogo: CatalogKey;
  grupoId: string | null;
  avatar: string | null;
}

export type ImageChange =
  | { kind: "keep" }
  | { kind: "remove" }
  | { kind: "set"; blob: Blob; miniatura: Blob; tipo: string; largura: number; altura: number };

export interface StartRunOptions {
  catalogo: CatalogKey;
  cenario: ScenarioKey;
  now?: Date;
}

/** Interface de repositório. O adaptador local usa IndexedDB (Dexie). */
export interface Repository {
  // Perfis
  listProfileSummaries(): Promise<ProfileSummary[]>;
  getProfile(id: string): Promise<Profile | undefined>;
  createProfile(data: ProfileWrite, image: ImageChange): Promise<Profile>;
  updateProfile(id: string, data: ProfileWrite, image: ImageChange): Promise<Profile>;
  countSessions(perfilId: string): Promise<number>;
  deleteProfile(id: string): Promise<{ sessoesRemovidas: number }>;
  moveProfile(id: string, grupoId: string | null): Promise<void>;
  // Grupos
  listGroups(): Promise<Group[]>;
  createGroup(nome: string): Promise<Group>;
  renameGroup(id: string, nome: string): Promise<Group>;
  deleteGroup(id: string): Promise<{ desvinculados: number }>;
  // Imagens
  getImage(id: string): Promise<ImageRecord | undefined>;
  // Execuções
  getActiveRun(perfilId: string): Promise<Run | undefined>;
  getRun(id: string): Promise<Run | undefined>;
  getLatestRun(perfilId: string): Promise<Run | undefined>;
  startRun(perfilId: string, opts: StartRunOptions): Promise<Run>;
  cancelRun(runId: string): Promise<void>;
  finalizeRun(runId: string, now?: Date): Promise<Session>;
  // Sessões
  listSessions(perfilId: string): Promise<Session[]>;
  getSession(id: string): Promise<Session | undefined>;
  deleteSession(id: string): Promise<void>;
  getAnnotation(sessaoId: string): Promise<Annotation | undefined>;
  saveAnnotation(sessaoId: string, comentarios: string): Promise<void>;
  recordExport(sessaoId: string | null, tipo: "resumo" | "completo" | "comparativo", incluiuAvatar: boolean): Promise<void>;
  // Preferências e estatísticas
  getPrefs(): Promise<Preferences>;
  savePrefs(p: Preferences): Promise<void>;
  stats(): Promise<Stats>;
  // Backup e demonstração
  exportBackup(): Promise<BackupFile>;
  previewBackup(file: unknown): Promise<BackupPreview>;
  importBackup(file: unknown): Promise<BackupPreview>;
  seedDemo(): Promise<{ perfis: number; sessoes: number }>;
  removeDemo(): Promise<{ perfis: number }>;
  hasDemo(): Promise<boolean>;
}
