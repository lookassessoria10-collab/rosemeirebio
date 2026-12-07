import { z } from "zod";
import { trimName } from "./text";

export const NAME_MAX = 120;
export const AGE_MIN = 0;
export const AGE_MAX = 130;

/** Idade: inteiro de 0 a 130. Aceita string de formulário, rejeita decimais. */
export const ageSchema = z.preprocess(
  (v) => {
    if (typeof v === "string") {
      const t = v.trim();
      if (t === "") return undefined;
      if (!/^-?\d+(?:[.,]\d+)?$/.test(t)) return Number.NaN;
      return Number(t.replace(",", "."));
    }
    return v;
  },
  z
    .number({ error: "Informe a idade." })
    .refine((n) => Number.isFinite(n), "Informe a idade com números.")
    .refine((n) => Number.isInteger(n), "A idade deve ser um número inteiro.")
    .refine((n) => n >= AGE_MIN && n <= AGE_MAX, `A idade deve estar entre ${AGE_MIN} e ${AGE_MAX}.`),
);

export const nameSchema = z
  .string({ error: "Informe o nome." })
  .transform(trimName)
  .refine((s) => s.length >= 1, "Informe o nome.")
  .refine((s) => s.length <= NAME_MAX, `O nome deve ter no máximo ${NAME_MAX} caracteres.`);

export const profileInputSchema = z
  .object({
    nome: nameSchema,
    idade: ageSchema,
    catalogo: z.enum(["f", "m"], { error: "Selecione o catálogo Feminino ou Masculino." }),
    grupoId: z.string().min(1).nullable(),
    avatar: z.string().min(1).nullable(),
    temImagem: z.boolean(),
  })
  .refine((p) => p.temImagem || !!p.avatar, {
    message: "Escolha um avatar sintético ou envie uma foto.",
    path: ["avatar"],
  });

export type ProfileInput = z.output<typeof profileInputSchema>;

export function parseProfileInput(input: unknown) {
  return profileInputSchema.safeParse(input);
}

export function groupNameSchema() {
  return z
    .string()
    .transform(trimName)
    .refine((s) => s.length >= 1, "Informe o nome do grupo.")
    .refine((s) => s.length <= 60, "O nome do grupo deve ter no máximo 60 caracteres.");
}
