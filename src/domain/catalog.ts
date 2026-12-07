import { z } from "zod";
import type { CatalogKey, CatalogSystemSnapshot } from "./types";

export const rawCatalogSchema = z.array(
  z.object({
    sistema: z.string().min(1),
    perfis: z.array(z.enum(["f", "m"])).min(1),
    itens: z.array(z.string().min(1)).min(1),
  }),
);
export type RawCatalog = z.infer<typeof rawCatalogSchema>;

export const versionedCatalogSchema = z.object({
  schema: z.literal(1),
  version: z.string().min(1),
  importedAt: z.string(),
  sourceSha256: z.string().length(64),
  systems: z
    .array(
      z.object({
        id: z.string().regex(/^sis_[0-9a-z]{8}$/),
        nome: z.string().min(1),
        nomeOriginal: z.string().min(1),
        perfis: z.array(z.enum(["f", "m"])).min(1),
        itens: z
          .array(
            z.object({
              id: z.string().regex(/^itm_[0-9a-z]{10}$/),
              nome: z.string().min(1),
              nomeOriginal: z.string().min(1),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});
export type VersionedCatalog = z.infer<typeof versionedCatalogSchema>;

export interface CatalogStats {
  sistemas: number;
  pares: number;
  comuns: { sistemas: number; itens: number };
  f: { sistemas: number; itens: number };
  m: { sistemas: number; itens: number };
}

export function catalogStats(catalog: VersionedCatalog): CatalogStats {
  const count = (pred: (p: CatalogKey[]) => boolean) => {
    const systems = catalog.systems.filter((s) => pred(s.perfis as CatalogKey[]));
    return { sistemas: systems.length, itens: systems.reduce((n, s) => n + s.itens.length, 0) };
  };
  return {
    sistemas: catalog.systems.length,
    pares: catalog.systems.reduce((n, s) => n + s.itens.length, 0),
    comuns: count((p) => p.includes("f") && p.includes("m")),
    f: count((p) => p.includes("f")),
    m: count((p) => p.includes("m")),
  };
}

/** Valida estrutura, unicidade de IDs e as contagens exigidas pela especificação. */
export function validateCatalog(input: unknown): CatalogStats {
  const catalog = versionedCatalogSchema.parse(input);
  const ids = new Set<string>();
  for (const s of catalog.systems) {
    if (ids.has(s.id)) throw new Error(`ID de sistema duplicado: ${s.id}`);
    ids.add(s.id);
    const names = new Set<string>();
    for (const it of s.itens) {
      if (ids.has(it.id)) throw new Error(`ID de item duplicado: ${it.id}`);
      ids.add(it.id);
      if (names.has(it.nomeOriginal)) throw new Error(`Item repetido no sistema ${s.nome}: ${it.nomeOriginal}`);
      names.add(it.nomeOriginal);
    }
  }
  const stats = catalogStats(catalog);
  const expect = (label: string, got: number, want: number) => {
    if (got !== want) throw new Error(`Contagem inválida (${label}): ${got}, esperado ${want}`);
  };
  expect("sistemas", stats.sistemas, 38);
  expect("pares", stats.pares, 262);
  expect("sistemas comuns", stats.comuns.sistemas, 32);
  expect("itens comuns", stats.comuns.itens, 234);
  expect("sistemas f", stats.f.sistemas, 35);
  expect("itens f", stats.f.itens, 252);
  expect("sistemas m", stats.m.sistemas, 35);
  expect("itens m", stats.m.itens, 244);
  return stats;
}

/** Snapshot dos sistemas aplicáveis à seleção de catálogo, na ordem do arquivo. */
export function selectSystems(catalog: VersionedCatalog, key: CatalogKey): CatalogSystemSnapshot[] {
  return catalog.systems
    .filter((s) => (s.perfis as CatalogKey[]).includes(key))
    .map((s) => ({ id: s.id, nome: s.nome, itens: s.itens.map((i) => ({ id: i.id, nome: i.nome })) }));
}

export function countSelection(catalog: VersionedCatalog, key: CatalogKey) {
  const systems = selectSystems(catalog, key);
  return { sistemas: systems.length, itens: systems.reduce((n, s) => n + s.itens.length, 0) };
}

export const CATALOG_LABEL: Record<CatalogKey, string> = { f: "Feminino", m: "Masculino" };
