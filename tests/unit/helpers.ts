import { CATALOG_VERSION } from "@/catalog";
import { createDB } from "@/data/db";
import { LocalRepository } from "@/data/local-repository";

let n = 0;
export function freshName() {
  return `teste-${Date.now()}-${n++}`;
}

export function makeRepo(name = freshName()) {
  const db = createDB(name, CATALOG_VERSION);
  return { db, repo: new LocalRepository(db), name };
}

export const baseProfile = { nome: "Ágata Teste", idade: 35, catalogo: "f" as const, grupoId: null, avatar: "a1" };
export const later = (iso: string, ms = 1) => new Date(Date.parse(iso) + ms);
