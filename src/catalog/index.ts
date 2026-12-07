import raw from "./catalogo.v1.json";
import { versionedCatalogSchema, type VersionedCatalog } from "@/domain/catalog";

/** Catálogo versionado ativo. Validado na carga. */
export const catalog: VersionedCatalog = versionedCatalogSchema.parse(raw);
export const CATALOG_VERSION = catalog.version;
