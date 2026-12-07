/** Identifica o tipo real pelo conteúdo (assinatura de bytes), não pela extensão. */
export type ImageMime = "image/jpeg" | "image/png" | "image/webp";

export function sniffImage(bytes: Uint8Array): ImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b)
  )
    return "image/png";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  )
    return "image/webp";
  return null;
}

/** Limite de arquivo de entrada aceito antes do processamento. */
export const IMAGE_MAX_INPUT_BYTES = 25 * 1024 * 1024;
/** Acima deste tamanho a imagem é obrigatoriamente reduzida. */
export const IMAGE_REDUCE_BYTES = 5 * 1024 * 1024;
export const IMAGE_MAX_DIMENSION = 1600;
export const IMAGE_REDUCED_DIMENSION = 1200;
export const THUMB_DIMENSION = 320;

/** Dimensões finais respeitando o limite e preservando a proporção. */
export function fitWithin(w: number, h: number, max: number) {
  if (w <= max && h <= max) return { w, h };
  const s = max / Math.max(w, h);
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
}
