/** Remove acentos, ignora caixa e normaliza espaços. */
export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ")
    .trim();
}

/** Chave de busca: sem acentos, sem caixa e sem espaços. */
export function searchKey(value: string): string {
  return foldText(value).replace(/\s+/g, "");
}

/** Verdadeiro quando `query` (trecho) aparece em `text`, ignorando caixa, espaços e acentos. */
export function matchesSearch(text: string, query: string): boolean {
  const q = searchKey(query);
  if (!q) return true;
  return searchKey(text).includes(q);
}

/** Chave única de grupo. */
export function groupKey(nome: string): string {
  return foldText(nome);
}

export function trimName(nome: string): string {
  return nome.replace(/\s+/g, " ").trim();
}
