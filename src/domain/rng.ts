/** Gerador pseudoaleatório reproduzível (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash FNV-1a de 32 bits. */
export function fnv1a(text: string, basis = 0x811c9dc5): number {
  let h = basis >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Inteiro uniforme em [min, max], inclusivo. */
export function randInt(rand: () => number, min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}

/** Semente aleatória de 32 bits a partir de fonte criptográfica. Independente de dados pessoais. */
export function randomSeed(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0]! >>> 0;
}

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** Código curto aleatório (sem caracteres ambíguos). */
export function randomCode(length: number): string {
  const buf = new Uint8Array(length);
  globalThis.crypto.getRandomValues(buf);
  let s = "";
  for (let i = 0; i < length; i++) s += ALPHABET[buf[i]! % ALPHABET.length];
  return s;
}

export function newId(): string {
  return globalThis.crypto.randomUUID();
}
