import { expect, type Page } from "@playwright/test";

export async function createProfile(page: Page, o: { nome: string; idade: string; catalogo: "Feminino" | "Masculino" }) {
  await page.getByRole("main").getByRole("button", { name: "Novo perfil" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Novo perfil fictício" });
  await dialog.getByLabel("Nome fictício").fill(o.nome);
  await dialog.getByLabel("Idade (anos)").fill(o.idade);
  await dialog.getByRole("radio", { name: o.catalogo }).check();
  await dialog.getByRole("button", { name: "Criar perfil" }).click();
  await expect(dialog).toBeHidden();
}

export async function openProfile(page: Page, nome: string) {
  await page.getByRole("link", { name: nome }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: nome })).toBeVisible();
}

/** Inicia e conclui uma simulação avançando o relógio controlado (a duração de produção é mantida). */
export async function runSimulation(page: Page) {
  await page.getByTestId("iniciar-simulacao").click();
  await expect(page.getByTestId("estado-execucao")).toHaveText(/Em andamento/);
  await page.clock.fastForward(61_000);
  await expect(page.getByText("Última simulação concluída.")).toBeVisible({ timeout: 15_000 });
}
