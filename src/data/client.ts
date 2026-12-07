"use client";

import { CATALOG_VERSION } from "@/catalog";
import { DB_NAME, createDB, type AppDB } from "./db";
import { LocalRepository } from "./local-repository";

let db: AppDB | null = null;
let repo: LocalRepository | null = null;

/** Repositório local do navegador. Nunca chamar durante a renderização no servidor. */
export function getRepository(): LocalRepository {
  if (typeof window === "undefined") throw new Error("O repositório local só existe no navegador.");
  if (!repo) {
    db = createDB(DB_NAME, CATALOG_VERSION);
    repo = new LocalRepository(db);
  }
  return repo;
}

export async function openDatabase(): Promise<void> {
  const r = getRepository();
  if (!r.db.isOpen()) await r.db.open();
}
