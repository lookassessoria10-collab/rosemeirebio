import type { jsPDF as JsPDF } from "jspdf";
import { CATALOG_LABEL } from "@/domain/catalog";
import { CLASS_LABEL } from "@/domain/classify";
import type { CompareRow, Comparison } from "@/domain/compare";
import { fileDate, formatDateTimeSec } from "@/domain/format";
import type { ResultItem, Session } from "@/domain/types";
import { C, PdfWriter, type PdfFonts } from "./writer";

type Ctor = ConstructorParameters<typeof PdfWriter>[0];

export function compareFileName(a: Session, b: Session, prefix: string) {
  return `${prefix}-comparativo-${fileDate(new Date().toISOString())}-${a.codigo}-${b.codigo}.pdf`;
}

const lim = (it: ResultItem | null) => (it ? `${it.min}–${it.max}` : "—");
const val = (it: ResultItem | null) => (it ? String(it.valor) : "Sem valor");
const cls = (it: ResultItem | null) => (it ? CLASS_LABEL[it.classe] : "—");

export function diffLabel(r: CompareRow): string {
  if (r.presenca !== "ambos") return "—";
  if (!r.comparavel) return "Não comparável";
  const d = r.diferenca!;
  return d > 0 ? `+${d}` : String(d);
}

export function buildComparePdf(
  JsPDFClass: Ctor,
  fonts: PdfFonts,
  o: { a: Session; b: Session; comparison: Comparison; rows: CompareRow[]; filtro: string | null; brand: string },
): JsPDF {
  const w = new PdfWriter(JsPDFClass, fonts, {
    title: `Comparativo ${o.a.codigo} × ${o.b.codigo}`,
    brand: o.brand,
    subject: "Comparativo demonstrativo entre sessões simuladas",
  });
  const { a, b, comparison: c } = o;
  w.heading("Comparativo entre sessões simuladas", 1, 30);
  w.disclaimerBox();
  w.paragraph(
    "A diferença B − A é apenas aritmética entre pontos sorteados pelo programa. Ela não indica melhora, piora nem evolução de qualquer condição.",
    { size: 9, color: C.muted },
  );
  w.heading("Sessões", 2, 20);
  w.fields([
    ["Perfil fictício (A)", `${a.perfil.nome} · ${a.perfil.idade} anos`],
    ["Sessão A", `${a.codigo} · ${formatDateTimeSec(a.data)} · ${CATALOG_LABEL[a.catalogo]} · ${a.totalItens} itens`],
    ["Perfil fictício (B)", `${b.perfil.nome} · ${b.perfil.idade} anos`],
    ["Sessão B", `${b.codigo} · ${formatDateTimeSec(b.data)} · ${CATALOG_LABEL[b.catalogo]} · ${b.totalItens} itens`],
  ]);
  w.fields([
    ["Pares na união", String(c.total)],
    ["Presentes nas duas", String(c.comuns)],
    ["Só em A", String(c.soA)],
    ["Só em B", String(c.soB)],
    ["Com valor alterado", String(c.alterados)],
    ["Filtro aplicado", o.filtro ?? "Nenhum (todos os pares)"],
    ["Linhas listadas", String(o.rows.length)],
  ]);

  const bySystem = new Map<string, { nome: string; rows: CompareRow[] }>();
  for (const r of o.rows) {
    const g = bySystem.get(r.sistemaId) ?? { nome: r.sistemaNome, rows: [] };
    g.rows.push(r);
    bySystem.set(r.sistemaId, g);
  }
  if (!o.rows.length) w.paragraph("Nenhum par corresponde ao filtro aplicado.");
  for (const g of bySystem.values()) {
    w.heading(g.nome, 3, 22);
    w.table({
      columns: [
        { title: "Item", width: 2.5, cell: (r: CompareRow) => r.itemNome },
        { title: "Faixa A", width: 1.0, align: "center", cell: (r) => lim(r.a) },
        { title: "A", width: 1.15, align: "right", cell: (r) => val(r.a) },
        { title: "Classe A", width: 1.55, cell: (r) => cls(r.a) },
        { title: "Faixa B", width: 1.0, align: "center", cell: (r) => lim(r.b) },
        { title: "B", width: 1.15, align: "right", cell: (r) => val(r.b) },
        { title: "Classe B", width: 1.55, cell: (r) => cls(r.b) },
        { title: "B − A", width: 1.3, align: "right", cell: diffLabel },
      ],
      rows: g.rows,
      size: 8,
      continuationTitle: g.nome,
    });
  }
  return w.finalize();
}
