"use client";

/**
 * Carrega jsPDF e a fonte Unicode sob demanda (nada disso entra no pacote inicial).
 * Os PDFs são gerados no navegador; nenhuma imagem ou dado é enviado a serviços externos.
 */
import { brand } from "@/config/brand";
import { getRepository } from "@/data/client";
import type { Comparison, CompareRow } from "@/domain/compare";
import type { Preferences, Session } from "@/domain/types";
import { avatarDef, hexToRgb, initials } from "@/components/avatar";
import type { PdfAvatar } from "@/pdf/session-report";
import type { PdfFonts } from "@/pdf/writer";

let fontsPromise: Promise<PdfFonts> | null = null;

async function fetchBase64(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Não foi possível carregar a fonte do PDF.");
  const bytes = new Uint8Array(await res.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function loadFonts(): Promise<PdfFonts> {
  fontsPromise ??= Promise.all([fetchBase64("/fonts/DejaVuSans.ttf"), fetchBase64("/fonts/DejaVuSans-Bold.ttf")])
    .then(([regular, bold]) => ({ regular, bold }))
    .catch((e) => {
      fontsPromise = null;
      throw e;
    });
  return fontsPromise;
}

async function sessionAvatar(s: Session): Promise<PdfAvatar> {
  if (s.imagemId) {
    const img = await getRepository().getImage(s.imagemId);
    if (img) {
      const { blobToDataUrl } = await import("@/media/image");
      return { kind: "image", dataUrl: await blobToDataUrl(img.blob), largura: img.largura, altura: img.altura };
    }
  }
  return { kind: "synthetic", color: hexToRgb(avatarDef(s.perfil.avatar).fg), initials: initials(s.perfil.nome) };
}

export interface SessionPdfRequest {
  session: Session;
  kind: "resumo" | "completo";
  includeAvatar: boolean;
  responsavel: Preferences["responsavel"];
  comentarios: string;
  brandName: string;
}

export async function makeSessionPdf(req: SessionPdfRequest): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, fonts, mod] = await Promise.all([import("jspdf"), loadFonts(), import("@/pdf/session-report")]);
  const doc = mod.buildSessionPdf(jsPDF, fonts, req.session, {
    kind: req.kind,
    brand: req.brandName,
    filePrefix: brand.prefixoArquivo,
    responsavel: req.responsavel,
    comentarios: req.comentarios,
    avatar: req.includeAvatar ? await sessionAvatar(req.session) : null,
  });
  return { blob: doc.output("blob"), fileName: mod.sessionFileName(req.session, req.kind, brand.prefixoArquivo) };
}

export async function makeComparePdf(o: { a: Session; b: Session; comparison: Comparison; rows: CompareRow[]; filtro: string | null; brandName: string }) {
  const [{ jsPDF }, fonts, mod] = await Promise.all([import("jspdf"), loadFonts(), import("@/pdf/compare-report")]);
  const doc = mod.buildComparePdf(jsPDF, fonts, { ...o, brand: o.brandName });
  return { blob: doc.output("blob"), fileName: mod.compareFileName(o.a, o.b, brand.prefixoArquivo) };
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
