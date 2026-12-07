"use client";

import { brand } from "@/config/brand";
import { getRepository } from "@/data/client";
import { useLive } from "./use-live";

/** Nome e subtítulo efetivos: preferências salvas sobrescrevem o arquivo de marca. */
export function useBrand() {
  const prefs = useLive(() => getRepository().getPrefs(), []);
  const nome = prefs.data?.marca.nome.trim() || brand.nome;
  const subtitulo = prefs.data?.marca.subtitulo.trim() || brand.subtitulo;
  return { nome, subtitulo, prefs: prefs.data };
}
