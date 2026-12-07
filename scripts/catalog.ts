/**
 * Ferramenta do catálogo versionado.
 *
 *   npm run catalog:build  -> importa data/catalogo-bruto.json UMA única vez,
 *                             atribuindo IDs opacos e estáveis, e grava
 *                             src/catalog/catalogo.v1.json. Recusa sobrescrever.
 *   npm run catalog:check  -> confere equivalência entre o inventário bruto,
 *                             o catálogo versionado e as contagens exigidas.
 *
 * Os IDs nunca são derivados da posição nem do nome. Depois de atribuídos,
 * vivem apenas no arquivo versionado; correções editoriais alteram `nome`,
 * nunca `id` nem `nomeOriginal`.
 */
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { validateCatalog, rawCatalogSchema, type VersionedCatalog } from "../src/domain/catalog";

const root = resolve(__dirname, "..");
const rawPath = resolve(root, "data/catalogo-bruto.json");
const outPath = resolve(root, "src/catalog/catalogo.v1.json");
const rootCatalogPath = resolve(root, "catalogo.json");

const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";
function opaqueId(prefix: string, len: number): string {
  const bytes = randomBytes(len);
  let s = "";
  for (let i = 0; i < len; i++) s += ALPHABET[bytes[i]! % ALPHABET.length];
  return `${prefix}_${s}`;
}

/** Correções editoriais aplicadas na importação inicial (nome exibido). */
const EDITORIAL: Record<string, string> = {
  "polipeptídeo pancreático (PP)": "Polipeptídeo pancreático (PP)",
  "Os anticorpos anti- tireoglobulina": "Anticorpos antitireoglobulina",
  "fibra química": "Índice de alergia a fibra química",
  "Alergia a acessorios de metal": "Alergia a acessórios de metal",
  "Índice de dilatação dos vasos sanguÍneos da pele": "Índice de dilatação dos vasos sanguíneos da pele",
  "Coeficiente de quistos nos ovarios": "Coeficiente de cistos nos ovários",
  "Capacidade de reação fisica": "Capacidade de reação física",
  Gonadotrofinaa: "Gonadotrofina",
  PH: "pH",
  "Nitrogênio uréico": "Nitrogênio ureico",
  "Número de espermatozóides": "Número de espermatozoides",
};

function sha256(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

function build() {
  if (existsSync(outPath) && !process.argv.includes("--force-new-ids")) {
    console.error(
      "O catálogo versionado já existe. A importação é feita uma única vez para preservar os IDs.\n" +
        "Para correções editoriais, edite o campo `nome` em src/catalog/catalogo.v1.json.",
    );
    process.exit(1);
  }
  const rawText = readFileSync(rawPath, "utf8");
  const raw = rawCatalogSchema.parse(JSON.parse(rawText));
  const used = new Set<string>();
  const fresh = (p: string, n: number) => {
    let id = opaqueId(p, n);
    while (used.has(id)) id = opaqueId(p, n);
    used.add(id);
    return id;
  };
  const catalog: VersionedCatalog = {
    schema: 1,
    version: "2026.12.1",
    importedAt: new Date().toISOString(),
    sourceSha256: sha256(rawText),
    systems: raw.map((s) => ({
      id: fresh("sis", 8),
      nome: s.sistema,
      nomeOriginal: s.sistema,
      perfis: [...s.perfis].sort() as ("f" | "m")[],
      itens: s.itens.map((nome) => ({
        id: fresh("itm", 10),
        nomeOriginal: nome,
        nome: EDITORIAL[nome] ?? nome,
      })),
    })),
  };
  validateCatalog(catalog);
  writeFileSync(outPath, JSON.stringify(catalog, null, 2) + "\n", "utf8");
  console.log(`Catálogo gravado em ${outPath}`);
}

function check() {
  const rawText = readFileSync(rawPath, "utf8");
  const raw = rawCatalogSchema.parse(JSON.parse(rawText));
  if (existsSync(rootCatalogPath)) {
    const rootText = readFileSync(rootCatalogPath, "utf8");
    const a = JSON.stringify(JSON.parse(rootText));
    const b = JSON.stringify(raw);
    if (a !== b) throw new Error("catalogo.json da raiz difere do inventário bruto em data/.");
  }
  const catalog = JSON.parse(readFileSync(outPath, "utf8")) as VersionedCatalog;
  const stats = validateCatalog(catalog);
  if (catalog.sourceSha256 !== sha256(rawText)) {
    throw new Error("Hash do inventário bruto não confere com o catálogo versionado.");
  }
  if (catalog.systems.length !== raw.length) throw new Error("Número de sistemas difere do bruto.");
  raw.forEach((s, i) => {
    const v = catalog.systems[i]!;
    if (v.nomeOriginal !== s.sistema) throw new Error(`Sistema divergente: ${s.sistema}`);
    if (v.itens.length !== s.itens.length) throw new Error(`Itens divergentes em ${s.sistema}`);
    s.itens.forEach((n, j) => {
      if (v.itens[j]!.nomeOriginal !== n) throw new Error(`Item divergente: ${s.sistema} / ${n}`);
    });
  });
  console.log("Catálogo equivalente ao inventário bruto.", stats);
}

const cmd = process.argv[2];
if (cmd === "build") build();
else if (cmd === "check") check();
else {
  console.error("Uso: tsx scripts/catalog.ts <build|check>");
  process.exit(1);
}
