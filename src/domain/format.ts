/** Apresentação local pt-BR de datas armazenadas em UTC. */
const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const dateTimeSecFmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));
export const formatDateTimeSec = (iso: string) => dateTimeSecFmt.format(new Date(iso));

/** Chave de minuto local para detectar sessões no mesmo minuto. */
export function minuteKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}-${d.getMinutes()}`;
}

/** Retorna os IDs cujas datas colidem no mesmo minuto com outra. */
export function sameMinuteIds<T extends { id: string; data: string }>(items: T[]): Set<string> {
  const counts = new Map<string, number>();
  for (const it of items) counts.set(minuteKey(it.data), (counts.get(minuteKey(it.data)) ?? 0) + 1);
  return new Set(items.filter((it) => (counts.get(minuteKey(it.data)) ?? 0) > 1).map((it) => it.id));
}

/** Data no formato AAAA-MM-DD (local) para nomes de arquivo. */
export function fileDate(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
