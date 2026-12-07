"use client";

import {
  IMAGE_MAX_DIMENSION,
  IMAGE_MAX_INPUT_BYTES,
  IMAGE_REDUCE_BYTES,
  IMAGE_REDUCED_DIMENSION,
  THUMB_DIMENSION,
  fitWithin,
  sniffImage,
} from "./sniff";

export interface ProcessedImage {
  blob: Blob;
  miniatura: Blob;
  tipo: "image/jpeg";
  largura: number;
  altura: number;
}

export class ImageError extends Error {}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new ImageError("Não foi possível recodificar a imagem."))), "image/jpeg", quality),
  );
}

function draw(bitmap: ImageBitmap, w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageError("Seu navegador não permite processar imagens.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvas;
}

/**
 * Valida o conteúdo, corrige a orientação (EXIF), limita dimensões, reduz arquivos
 * acima de 5 MB e remove metadados por recodificação em JPEG. Tudo ocorre no navegador;
 * nenhuma imagem é enviada a servidores.
 */
export async function processImage(file: File): Promise<ProcessedImage> {
  if (file.size > IMAGE_MAX_INPUT_BYTES) throw new ImageError("A imagem excede 25 MB. Escolha um arquivo menor.");
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!sniffImage(head)) throw new ImageError("O arquivo não é uma imagem JPG, PNG ou WebP válida.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new ImageError("Não foi possível decodificar a imagem. O arquivo pode estar corrompido.");
  }
  try {
    if (!bitmap.width || !bitmap.height) throw new ImageError("A imagem não tem dimensões válidas.");
    const limit = file.size > IMAGE_REDUCE_BYTES ? IMAGE_REDUCED_DIMENSION : IMAGE_MAX_DIMENSION;
    const main = fitWithin(bitmap.width, bitmap.height, limit);
    let blob = await toBlob(draw(bitmap, main.w, main.h), 0.86);
    if (blob.size > IMAGE_REDUCE_BYTES) blob = await toBlob(draw(bitmap, Math.round(main.w / 2), Math.round(main.h / 2)), 0.8);
    const t = fitWithin(bitmap.width, bitmap.height, THUMB_DIMENSION);
    const miniatura = await toBlob(draw(bitmap, t.w, t.h), 0.82);
    return { blob, miniatura, tipo: "image/jpeg", largura: main.w, altura: main.h };
  } finally {
    bitmap.close();
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
