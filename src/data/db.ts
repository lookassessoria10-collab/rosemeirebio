import Dexie, { type EntityTable } from "dexie";
import type {
  Annotation,
  ExportRecord,
  Group,
  ImageRecord,
  Preferences,
  Profile,
  Run,
  Session,
} from "@/domain/types";

export const DB_NAME = "estudio-simulacoes";

export interface MetaRecord {
  key: string;
  value: unknown;
}

export type AppDB = Dexie & {
  profiles: EntityTable<Profile, "id">;
  groups: EntityTable<Group, "id">;
  images: EntityTable<ImageRecord, "id">;
  runs: EntityTable<Run, "id">;
  sessions: EntityTable<Session, "id">;
  annotations: EntityTable<Annotation, "sessaoId">;
  exports: EntityTable<ExportRecord, "id">;
  prefs: EntityTable<Preferences, "id">;
  meta: EntityTable<MetaRecord, "key">;
};

/**
 * Migrações versionadas. Nunca edite uma versão publicada: acrescente outra.
 *
 * v1 — perfis, grupos, imagens, execuções, sessões, anotações e preferências.
 * v2 — registro de exportações, tabela meta e índice composto [perfilId+data];
 *      preenche `demo: false` em perfis antigos e registra a versão do catálogo.
 */
export const SCHEMA_V1 = {
  profiles: "id, grupoId, atualizadoEm",
  groups: "id, &chave, criadoEm",
  images: "id",
  runs: "id, perfilId, &ativaKey, estado",
  sessions: "id, &runId, perfilId, data",
  annotations: "sessaoId",
  prefs: "id",
};

export const SCHEMA_V2 = {
  ...SCHEMA_V1,
  sessions: "id, &runId, perfilId, data, [perfilId+data]",
  exports: "id, sessaoId, criadoEm",
  meta: "key",
};

export const DB_VERSION = 2;

export function applySchema(db: Dexie, catalogVersion: string) {
  db.version(1).stores(SCHEMA_V1);
  db.version(2)
    .stores(SCHEMA_V2)
    .upgrade(async (tx) => {
      await tx
        .table("profiles")
        .toCollection()
        .modify((p: Profile) => {
          if (p.demo === undefined) p.demo = false;
        });
      await tx.table("meta").put({ key: "catalogVersionAtUpgrade", value: catalogVersion });
    });
}

export function createDB(name: string, catalogVersion: string): AppDB {
  const db = new Dexie(name) as AppDB;
  applySchema(db, catalogVersion);
  return db;
}
