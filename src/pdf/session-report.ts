import type { jsPDF as JsPDF } from "jspdf";
import { brand as BRAND } from "@/config/brand";
import { summarizeSession } from "@/domain/aggregate";
import { CATALOG_LABEL } from "@/domain/catalog";
import { CLASS_LABEL, DIRECTION_LABEL } from "@/domain/classify";
import { SCENARIOS } from "@/domain/engine";
import { fileDate, formatDateTimeSec } from "@/domain/format";
import type { ResultItem, Responsavel, Session } from "@/domain/types";
import { drawBar, ZONE_COLORS } from "./bar";
import { C, PdfWriter, type PdfFonts } from "./writer";

export type PdfAvatar =
  | { kind: "image"; dataUrl: string; largura: number; altura: number }
  | { kind: "synthetic"; color: [number, number, number]; initials: string }
  | null;

export interface SessionReportOptions {
  kind: "resumo" | "completo";
  brand: string;
  filePrefix: string;
  responsavel?: Partial<Responsavel>;
  comentarios?: string;
  avatar?: PdfAvatar;
}

type Ctor = ConstructorParameters<typeof PdfWriter>[0];

export function sessionFileName(s: Session, kind: "resumo" | "completo", prefix: string) {
  return `${prefix}-${kind}-${fileDate(s.data)}-${s.codigo}.pdf`;
}

function legend(w: PdfWriter) {
  const d = w.doc;
  const items: Array<[keyof typeof ZONE_COLORS, string]> = [
    ["dentro", "Centro: dentro da faixa"],
    ["leve", "Desvio leve (1–8 pontos)"],
    ["moderada", "Desvio moderado (9–20)"],
    ["acentuada", "Desvio acentuado (21+)"],
  ];
  w.ensure(14);
  w.font(8, false, C.muted);
  let x = w.left;
  for (const [k, label] of items) {
    d.setFillColor(...ZONE_COLORS[k]);
    d.setDrawColor(40, 40, 40);
    d.setLineWidth(0.15);
    d.rect(x, w.y + 0.5, 5, 3, "FD");
    d.text(label, x + 6.5, w.y + 3.1);
    x += 6.5 + d.getTextWidth(label) + 5;
  }
  w.y += 6;
  w.paragraph(
    "Barra simétrica: à esquerda valores abaixo, à direita valores acima da faixa de referência. O marcador preto indica os pontos gerados pelo programa na sessão. Classes e cores são convenções do sistema, sem significado clínico.",
    { size: 7.8, color: C.muted },
  );
}

function itemRows(items: ResultItem[]) {
  return items;
}

export function buildSessionPdf(JsPDFClass: Ctor, fonts: PdfFonts, session: Session, o: SessionReportOptions): JsPDF {
  const titleKind = o.kind === "resumo" ? "Resumo" : "Relatório completo";
  const w = new PdfWriter(JsPDFClass, fonts, {
    title: `${titleKind} da sessão ${session.codigo}`,
    brand: o.brand,
    subject: "Relatório de sessão",
  });
  const d = w.doc;
  const sum = summarizeSession(session.sistemas);
  const p = session.perfil;

  // ——— Identificação ———
  w.heading(`${titleKind} da sessão`, 1, 30);
  w.disclaimerBox();

  const avatarSize = 24;
  const startY = w.y;
  if (o.avatar) {
    if (o.avatar.kind === "image") {
      const ratio = o.avatar.largura / o.avatar.altura;
      const iw = ratio >= 1 ? avatarSize : avatarSize * ratio;
      const ih = ratio >= 1 ? avatarSize / ratio : avatarSize;
      d.addImage(o.avatar.dataUrl, "JPEG", w.right - avatarSize + (avatarSize - iw) / 2, startY + (avatarSize - ih) / 2, iw, ih);
    } else {
      d.setFillColor(...o.avatar.color);
      d.circle(w.right - avatarSize / 2, startY + avatarSize / 2, avatarSize / 2, "F");
      w.font(13, true, C.white);
      d.text(o.avatar.initials, w.right - avatarSize / 2, startY + avatarSize / 2 + 1.6, { align: "center" });
    }
  }
  w.heading("Identificação do paciente", 2, 20);
  w.fields([
    ["Paciente", p.nome],
    ["Idade", `${p.idade} ${p.idade === 1 ? "ano" : "anos"}`],
    ["Catálogo da sessão", CATALOG_LABEL[session.catalogo]],
    ["Grupo", p.grupoNome],
    ["Código da sessão", session.codigo],
    ["Início", formatDateTimeSec(session.inicio)],
    ["Conclusão", formatDateTimeSec(session.data)],
    ["Cenário", SCENARIOS[session.cenario].label],
    ["Catálogo e motor", `catálogo ${session.catalogVersion} · motor ${session.engineId} ${session.engineVersion}`],
    ["Códigos do cadastro", `${p.codigoA} · ${p.codigoB}`],
  ]);
  if (o.avatar) w.y = Math.max(w.y, startY + avatarSize + 3);

  const r = o.responsavel ?? {};
  {
    w.heading("Profissional responsável", 2, 12);
    w.fields([
      ["Responsável", r.nome?.trim() || `${BRAND.profissional.nome} · ${BRAND.profissional.registro}`],
      ["Espaço", r.espaco],
      ["Contato", r.contato],
      ["Endereço", r.endereco],
    ]);
  }

  // ——— Resumo ———
  w.heading("Resumo", 2, 40);
  w.table({
    columns: [
      { title: "Sistemas", width: 1, align: "center", cell: () => String(sum.totalSistemas) },
      { title: "Itens", width: 1, align: "center", cell: () => String(sum.total) },
      { title: "Dentro da faixa", width: 1.3, align: "center", cell: () => `${sum.dentro} (${sum.pctDentro}%)` },
      { title: "Fora da faixa", width: 1.3, align: "center", cell: () => `${sum.fora} (${sum.pctFora}%)` },
      { title: "Abaixo", width: 1, align: "center", cell: () => String(sum.abaixo) },
      { title: "Acima", width: 1, align: "center", cell: () => String(sum.acima) },
    ],
    rows: [0],
    size: 9,
  });
  w.table({
    columns: (["dentro", "leve", "moderada", "acentuada"] as const).map((k) => ({
      title: CLASS_LABEL[k],
      width: 1,
      align: "center" as const,
      cell: () => String(sum.porClasse[k]),
    })),
    rows: [0],
    size: 9,
  });
  for (const f of sum.frases) w.paragraph(`• ${f}`, { size: 9.5, gap: 0.6 });
  w.y += 2;

  if (sum.topSistemasFora.length) {
    w.heading("Sistemas com mais itens fora da faixa", 3, 20);
    w.table({
      columns: [
        { title: "Sistema", width: 4, cell: (s) => s.nome },
        { title: "Fora", width: 1, align: "right", cell: (s) => `${s.fora} de ${s.total}` },
        { title: "% do sistema", width: 1.2, align: "right", cell: (s) => `${s.pctFora}%` },
      ],
      rows: sum.topSistemasFora,
    });
  }
  w.heading("Sistemas totalmente dentro da faixa", 3, 10);
  w.paragraph(sum.sistemasTotalmenteDentro.length ? sum.sistemasTotalmenteDentro.map((s) => s.nome).join("; ") + "." : "Nenhum sistema ficou com todos os itens dentro da faixa.", { size: 9.5 });

  if (sum.maioresDistancias.length) {
    w.heading("Cinco maiores distâncias", 3, 20);
    w.table({
      columns: [
        { title: "Sistema", width: 2.4, cell: (h) => h.sistemaNome },
        { title: "Item", width: 3, cell: (h) => h.nome },
        { title: "Pontos", width: 0.9, align: "right", cell: (h) => String(h.valor) },
        { title: "Direção", width: 1, cell: (h) => DIRECTION_LABEL[h.direcao] },
        { title: "Distância", width: 1, align: "right", cell: (h) => String(h.distancia) },
      ],
      rows: sum.maioresDistancias,
    });
  }

  w.heading("Resumo por sistema", 2, 24);
  w.table({
    columns: [
      { title: "Sistema", width: 3.4, cell: (s) => s.nome },
      { title: "Itens", width: 0.8, align: "right", cell: (s) => String(s.total) },
      { title: "Abaixo", width: 0.9, align: "right", cell: (s) => String(s.abaixo) },
      { title: "Acima", width: 0.9, align: "right", cell: (s) => String(s.acima) },
      { title: "% fora", width: 0.9, align: "right", cell: (s) => `${s.pctFora}%` },
      { title: "Maior distância", width: 1.2, align: "right", cell: (s) => String(s.maiorDistancia) },
    ],
    rows: sum.sistemas,
    continuationTitle: "Resumo por sistema",
  });

  if (o.comentarios && o.comentarios.trim()) {
    w.heading("Comentários", 2, 12);
    w.paragraph(o.comentarios.trim(), { size: 9.5 });
  }

  // ——— Completo: índice e seções por sistema ———
  if (o.kind === "completo") {
    w.newPage();
    const indexPage = w.pageNumber();
    w.heading("Índice por sistema", 2, 10);
    const indexStartY = w.y;
    const lh = 5.6;
    const perPage = Math.floor((270 - indexStartY) / lh);
    const indexPages = Math.ceil(session.sistemas.length / perPage);
    for (let i = 1; i < indexPages; i++) w.newPage();

    const starts: number[] = [];
    session.sistemas.forEach((sys, idx) => {
      if (idx === 0) w.newPage();
      w.heading(`${sys.nome} — ${sys.itens.length} ${sys.itens.length === 1 ? "item" : "itens"}`, 2, 34);
      starts.push(w.pageNumber());
      d.outline.add(null, sys.nome, { pageNumber: w.pageNumber() });
      const ss = sum.sistemas[idx]!;
      w.paragraph(
        `Dentro: ${ss.dentro} · Abaixo: ${ss.abaixo} · Acima: ${ss.acima} · ${ss.pctFora}% fora · maior distância: ${ss.maiorDistancia}`,
        { size: 8.5, color: C.muted, gap: 1 },
      );
      if (idx === 0) legend(w);
      w.table({
        columns: [
          { title: "Item", width: 3.0, cell: (it: ResultItem) => it.nome },
          { title: "Pontos", width: 0.85, align: "right", cell: (it) => String(it.valor) },
          { title: "Faixa de referência", width: 1.25, align: "center", cell: (it) => `${it.min}–${it.max}` },
          { title: "Direção", width: 0.9, cell: (it) => DIRECTION_LABEL[it.direcao] },
          { title: "Distância", width: 1.15, align: "right", cell: (it) => String(it.distancia) },
          { title: "Classe", width: 1.45, cell: (it) => CLASS_LABEL[it.classe] },
          {
            title: "Gráfico (0–100)",
            width: 1.6,
            cell: () => "",
            draw: (it, x, y, bw, bh) => drawBar(d, x, y + Math.max(0, bh / 2 - 1.6), bw, 3.2, it),
          },
        ],
        rows: itemRows(sys.itens),
        size: 8.2,
        minRowHeight: 7.5,
        continuationTitle: sys.nome,
      });
    });

    // Preenche o índice nas páginas reservadas, com links internos.
    let page = indexPage;
    let y = indexStartY;
    d.setPage(page);
    session.sistemas.forEach((sys, i) => {
      if (y + lh > 270) {
        page++;
        d.setPage(page);
        y = 30;
      }
      w.font(9.5, false);
      const label = `${sys.nome} (${sys.itens.length})`;
      d.text(label, w.left, y + 4);
      w.font(9.5, true, C.primary);
      d.text(String(starts[i]), w.right, y + 4, { align: "right" });
      d.setDrawColor(...C.line);
      d.setLineWidth(0.1);
      d.line(w.left, y + lh - 0.3, w.right, y + lh - 0.3);
      d.link(w.left, y, w.width, lh, { pageNumber: starts[i]! });
      y += lh;
    });
    d.setPage(d.getNumberOfPages());
  }

  return w.finalize();
}
