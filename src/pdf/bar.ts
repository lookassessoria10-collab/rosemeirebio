import type { jsPDF as JsPDF } from "jspdf";
import type { RGB } from "./writer";
import { zones } from "@/domain/zones";

/**
 * Cores das zonas escolhidas com luminâncias distintas para leitura em escala de cinza:
 * centro verde claro, leve azul médio, moderado amarelo-escuro, acentuado vermelho escuro.
 */
export const ZONE_COLORS: Record<"dentro" | "leve" | "moderada" | "acentuada", RGB> = {
  dentro: [167, 222, 189],
  leve: [120, 166, 230],
  moderada: [214, 160, 20],
  acentuada: [150, 30, 30],
};

export interface BarItem {
  valor: number;
  min: number;
  max: number;
  escalaMin: number;
  escalaMax: number;
}

/** Desenha a barra horizontal com marcador. O marcador é limitado ao desenho; o valor textual não. */
export function drawBar(doc: JsPDF, x: number, y: number, w: number, h: number, it: BarItem) {
  const span = it.escalaMax - it.escalaMin;
  const px = (v: number) => x + ((v - it.escalaMin) / span) * w;
  for (const z of zones(it)) {
    doc.setFillColor(...ZONE_COLORS[z.key]);
    doc.rect(px(z.from), y, px(z.to) - px(z.from), h, "F");
  }
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.25);
  for (const z of zones(it)) doc.line(px(z.from), y, px(z.from), y + h);
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.2);
  doc.rect(x, y, w, h, "S");
  const clamped = Math.min(it.escalaMax, Math.max(it.escalaMin, it.valor));
  const mx = px(clamped);
  doc.setFillColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.6);
  doc.line(mx, y - 0.6, mx, y + h + 0.6);
  doc.triangle(mx - 1.1, y - 1.6, mx + 1.1, y - 1.6, mx, y - 0.3, "F");
}
