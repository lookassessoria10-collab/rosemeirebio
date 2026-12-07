/**
 * Diagramador mínimo sobre jsPDF: A4, fonte Unicode incorporada (DejaVu Sans),
 * cabeçalho com a identidade visual, rodapé com o aviso obrigatório, paginação "Página X de Y",
 * quebra automática sem cortar linhas e sem títulos isolados.
 */
import type { jsPDF as JsPDF } from "jspdf";
import { DISCLAIMER, DISCLAIMER_SHORT, brand as BRAND } from "@/config/brand";

export interface PdfFonts {
  regular: string; // base64 TTF
  bold: string; // base64 TTF
}

export type RGB = [number, number, number];

/** Paleta da identidade visual: roxo institucional, laranja-avermelhado, vinho e lilás. */
export const C = {
  text: [34, 27, 51] as RGB,
  muted: [98, 90, 116] as RGB,
  primary: [78, 58, 135] as RGB,
  primaryDeep: [47, 33, 96] as RGB,
  wine: [107, 31, 69] as RGB,
  accent: [200, 67, 43] as RGB,
  orange: [224, 102, 47] as RGB,
  mint: [241, 237, 248] as RGB,
  amber: [125, 53, 32] as RGB,
  amberBg: [253, 243, 238] as RGB,
  line: [226, 220, 236] as RGB,
  zebra: [249, 247, 252] as RGB,
  white: [255, 255, 255] as RGB,
};

export const PAGE = { w: 210, h: 297, margin: 16, top: 30, bottom: 270 };

export interface WriterOptions {
  title: string;
  brand: string;
  subject: string;
}

type JsPDFCtor = new (opts: { unit: "mm"; format: "a4"; orientation: "portrait"; compress: boolean }) => JsPDF;

export class PdfWriter {
  readonly doc: JsPDF;
  y = PAGE.top;
  readonly left = PAGE.margin;
  readonly right = PAGE.w - PAGE.margin;
  readonly width = PAGE.w - 2 * PAGE.margin;
  /** Rótulo "continuação" desenhado quando uma tabela atravessa a página. */
  private continuation: (() => void) | null = null;

  constructor(
    JsPDFClass: JsPDFCtor,
    fonts: PdfFonts,
    readonly opts: WriterOptions,
  ) {
    this.doc = new JsPDFClass({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    const d = this.doc;
    d.addFileToVFS("DejaVuSans.ttf", fonts.regular);
    d.addFont("DejaVuSans.ttf", "DejaVu", "normal");
    d.addFileToVFS("DejaVuSans-Bold.ttf", fonts.bold);
    d.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");
    d.setFont("DejaVu", "normal");
    d.setLanguage("pt-BR" as never);
    d.setProperties({
      title: `${opts.title} — ${DISCLAIMER_SHORT}`,
      subject: `${opts.subject}. ${DISCLAIMER}`,
      creator: opts.brand,
      author: opts.brand,
      keywords: "bioressonância, sessão, relatório, valores gerados pelo programa",
    });
    this.drawHeader();
  }

  // ——— Página ———

  private drawHeader() {
    const d = this.doc;
    // Faixa em degradê roxo → vinho → laranja (aproximado por faixas verticais).
    const steps = 42;
    const stops: RGB[] = [C.primaryDeep, C.primary, [125, 44, 98], C.accent];
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const seg = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
      const lt = t * (stops.length - 1) - seg;
      const a = stops[seg]!;
      const b = stops[seg + 1]!;
      d.setFillColor(...(a.map((v, k) => Math.round(v + (b[k]! - v) * lt)) as RGB));
      d.rect((PAGE.w / steps) * i, 0, PAGE.w / steps + 0.4, 20, "F");
    }
    d.setFillColor(...C.orange);
    d.rect(0, 20, PAGE.w, 1.1, "F");
    this.drawMark(this.left + 4, 10, 4.6);
    this.font(10, true, C.white);
    d.text(this.opts.brand, this.left + 11, 9);
    this.font(7.5, false, C.white);
    d.text(`${BRAND.profissional.nome} · ${BRAND.profissional.registro}`, this.left + 11, 14);
    this.font(8.5, true, C.white);
    d.text(this.opts.title, this.right, 9, { align: "right" });
    this.font(7, false, C.white);
    d.text(DISCLAIMER_SHORT, this.right, 14, { align: "right" });
    this.y = PAGE.top;
  }

  /** Marca facetada simplificada (estrela de 12 pontas). */
  private drawMark(cx: number, cy: number, r: number) {
    const d = this.doc;
    const palette: RGB[] = [[90, 63, 150], [138, 47, 99], [217, 86, 44], [242, 138, 46], [200, 67, 43], [108, 74, 168]];
    const n = 12;
    const step = (Math.PI * 2) / n;
    const p = (rr: number, a: number): [number, number] => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
    d.setFillColor(255, 255, 255);
    d.circle(cx, cy, r + 0.9, "F");
    for (let i = 0; i < n; i++) {
      const a = i * step - Math.PI / 2;
      const [tx, ty] = p(r, a);
      const [lx, ly] = p(r * 0.55, a - step / 2);
      const [rx, ry] = p(r * 0.55, a + step / 2);
      d.setFillColor(...palette[i % palette.length]!);
      d.triangle(tx, ty, lx, ly, rx, ry, "F");
    }
    d.setFillColor(243, 154, 58);
    d.circle(cx, cy, r * 0.5, "F");
  }

  newPage() {
    this.doc.addPage("a4", "portrait");
    this.drawHeader();
    if (this.continuation) this.continuation();
  }

  /** Garante espaço vertical; quebra a página se necessário. */
  ensure(h: number): boolean {
    if (this.y + h > PAGE.bottom) {
      this.newPage();
      return true;
    }
    return false;
  }

  setContinuation(fn: (() => void) | null) {
    this.continuation = fn;
  }

  pageNumber() {
    return this.doc.getNumberOfPages();
  }

  // ——— Texto ———

  font(size: number, bold = false, color: RGB = C.text) {
    this.doc.setFont("DejaVu", bold ? "bold" : "normal");
    this.doc.setFontSize(size);
    this.doc.setTextColor(...color);
  }

  lineHeight(size: number) {
    return size * 0.3528 * 1.4;
  }

  wrap(text: string, width: number): string[] {
    return this.doc.splitTextToSize(text, width) as string[];
  }

  /** Parágrafo com quebra linha a linha (nunca corta uma linha entre páginas). */
  paragraph(text: string, o: { size?: number; bold?: boolean; color?: RGB; indent?: number; gap?: number } = {}) {
    const size = o.size ?? 9.5;
    const indent = o.indent ?? 0;
    this.font(size, o.bold, o.color);
    const lh = this.lineHeight(size);
    for (const raw of text.split(/\r?\n/)) {
      const lines = raw.trim() === "" ? [""] : this.wrap(raw, this.width - indent);
      for (const line of lines) {
        if (this.ensure(lh)) this.font(size, o.bold, o.color);
        this.doc.text(line, this.left + indent, this.y + lh * 0.75);
        this.y += lh;
      }
    }
    this.y += o.gap ?? 1.5;
  }

  /** Título mantido junto com pelo menos `keepWith` mm do conteúdo seguinte. */
  heading(text: string, level: 1 | 2 | 3 = 2, keepWith = 18) {
    const size = level === 1 ? 16 : level === 2 ? 12.5 : 10.5;
    const lh = this.lineHeight(size);
    const lines = (() => {
      this.font(size, true, level === 1 ? C.text : C.primary);
      return this.wrap(text, this.width);
    })();
    const h = lines.length * lh + 2;
    this.ensure(h + keepWith);
    this.y += level === 1 ? 0 : 2;
    this.font(size, true, level === 1 ? C.text : C.primary);
    for (const l of lines) {
      this.doc.text(l, this.left, this.y + lh * 0.75);
      this.y += lh;
    }
    this.y += 1.5;
  }

  disclaimerBox(text = DISCLAIMER) {
    const d = this.doc;
    this.font(8.8, true, C.primary);
    const lines = this.wrap(text, this.width - 10);
    const lh = this.lineHeight(8.8);
    const h = lines.length * lh + 6;
    this.ensure(h + 2);
    d.setFillColor(...C.mint);
    d.roundedRect(this.left, this.y, this.width, h, 3, 3, "F");
    d.setFillColor(...C.accent);
    d.roundedRect(this.left, this.y, 1.6, h, 0.8, 0.8, "F");
    let yy = this.y + 3;
    for (const l of lines) {
      d.text(l, this.left + 5, yy + lh * 0.75);
      yy += lh;
    }
    this.y += h + 4;
  }

  /** Lista de pares rótulo/valor; omite valores vazios (sem linhas em branco). */
  fields(rows: Array<[string, string | null | undefined]>, labelWidth = 48) {
    const size = 9.5;
    const lh = this.lineHeight(size);
    for (const [label, value] of rows) {
      if (value === null || value === undefined || String(value).trim() === "") continue;
      this.font(size, false);
      const lines = this.wrap(String(value), this.width - labelWidth);
      this.ensure(lines.length * lh);
      this.font(size, true, C.muted);
      this.doc.text(label, this.left, this.y + lh * 0.75);
      this.font(size, false);
      lines.forEach((l, i) => this.doc.text(l, this.left + labelWidth, this.y + lh * (0.75 + i)));
      this.y += lines.length * lh + 0.6;
    }
    this.y += 2;
  }

  // ——— Tabela ———

  /**
   * Tabela com cabeçalho repetido a cada página e linhas inteiras (sem corte).
   * `draw` pode desenhar elementos gráficos dentro de uma célula.
   */
  table<T>(o: {
    columns: Array<{ title: string; width: number; align?: "left" | "right" | "center"; cell: (row: T) => string; draw?: (row: T, x: number, y: number, w: number, h: number) => void }>;
    rows: T[];
    size?: number;
    continuationTitle?: string;
    minRowHeight?: number;
  }) {
    const size = o.size ?? 8.5;
    const lh = this.lineHeight(size);
    const pad = 1.6;
    const total = o.columns.reduce((n, c) => n + c.width, 0);
    const scale = this.width / total;
    const cols = o.columns.map((c) => ({ ...c, w: c.width * scale }));
    const d = this.doc;

    const drawHead = () => {
      this.font(size, true, C.primary);
      const heads = cols.map((c) => this.wrap(c.title, c.w - 2 * pad));
      const h = Math.max(...heads.map((l) => l.length)) * lh + 2 * pad;
      d.setFillColor(...C.mint);
      d.rect(this.left, this.y, this.width, h, "F");
      let x = this.left;
      cols.forEach((c, i) => {
        heads[i]!.forEach((line, j) => {
          const tx = c.align === "right" ? x + c.w - pad : c.align === "center" ? x + c.w / 2 : x + pad;
          d.text(line, tx, this.y + pad + lh * (0.75 + j), { align: c.align ?? "left" });
        });
        x += c.w;
      });
      this.y += h;
    };

    const prevCont = this.continuation;
    this.setContinuation(() => {
      if (o.continuationTitle) {
        this.font(9.5, true, C.primary);
        d.text(`${o.continuationTitle} (continuação)`, this.left, this.y + 4);
        this.y += 7;
      }
      drawHead();
    });
    this.ensure(lh * 2 + 4 * pad + 6);
    drawHead();

    o.rows.forEach((row, ri) => {
      this.font(size, false);
      const cells = cols.map((c) => this.wrap(c.cell(row), c.w - 2 * pad));
      const h = Math.max(o.minRowHeight ?? 0, Math.max(...cells.map((l) => l.length)) * lh + 2 * pad);
      if (this.ensure(h)) this.font(size, false);
      if (ri % 2 === 1) {
        d.setFillColor(...C.zebra);
        d.rect(this.left, this.y, this.width, h, "F");
      }
      let x = this.left;
      cols.forEach((c, i) => {
        if (c.draw) c.draw(row, x + pad, this.y + pad, c.w - 2 * pad, h - 2 * pad);
        this.font(size, false);
        cells[i]!.forEach((line, j) => {
          const tx = c.align === "right" ? x + c.w - pad : c.align === "center" ? x + c.w / 2 : x + pad;
          d.text(line, tx, this.y + pad + lh * (0.75 + j), { align: c.align ?? "left" });
        });
        x += c.w;
      });
      d.setDrawColor(...C.line);
      d.setLineWidth(0.15);
      d.line(this.left, this.y + h, this.right, this.y + h);
      this.y += h;
    });
    this.setContinuation(prevCont);
    this.y += 3;
  }

  // ——— Final ———

  /** Rodapé com aviso completo e numeração em todas as páginas. */
  finalize() {
    const d = this.doc;
    const n = d.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      d.setPage(i);
      d.setDrawColor(...C.line);
      d.setLineWidth(0.2);
      d.line(this.left, 276, this.right, 276);
      this.font(7.5, false, C.muted);
      const lines = this.wrap(DISCLAIMER, this.width - 30);
      lines.forEach((l, j) => d.text(l, this.left, 280.5 + j * 3.4));
      this.font(8, true, C.primary);
      d.text(`Página ${i} de ${n}`, this.right, 280.5, { align: "right" });
    }
    return d;
  }
}
