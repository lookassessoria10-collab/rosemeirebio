import { expect, test } from "@playwright/test";
import { createProfile, openProfile } from "./helpers";

test("grupos: criar, renomear, rejeitar duplicado, mover e remover preservando perfis", async ({ page }) => {
  await page.goto("/");
  await createProfile(page, { nome: "Celina Grupo", idade: "22", catalogo: "Feminino" });
  await page.getByRole("button", { name: "Novo grupo" }).click();
  let dlg = page.getByRole("dialog", { name: "Novo grupo" });
  await dlg.getByLabel("Nome do grupo").fill("Clínica Sul");
  await dlg.getByRole("button", { name: "Criar grupo" }).click();
  await expect(dlg).toBeHidden();
  await page.getByRole("button", { name: "Novo grupo" }).click();
  dlg = page.getByRole("dialog", { name: "Novo grupo" });
  await dlg.getByLabel("Nome do grupo").fill("  clinica   SUL ");
  await dlg.getByRole("button", { name: "Criar grupo" }).click();
  await expect(dlg.getByText(/Já existe um grupo/)).toBeVisible();
  await dlg.getByRole("button", { name: "Cancelar" }).click();

  await page.getByRole("button", { name: /^Todos/ }).click();
  await openProfile(page, "Celina Grupo");
  await page.getByLabel("Mover para grupo").selectOption({ label: "Clínica Sul" });
  await expect(page.getByText("Grupo: Clínica Sul").or(page.locator("dd", { hasText: "Clínica Sul" }))).toBeVisible();
  await page.getByRole("button", { name: "Voltar" }).click();

  await page.getByRole("button", { name: /^Clínica Sul/ }).click();
  await expect(page.getByRole("link", { name: "Celina Grupo" })).toBeVisible();
  await page.getByRole("button", { name: "Renomear" }).click();
  dlg = page.getByRole("dialog", { name: "Renomear grupo" });
  await dlg.getByLabel("Nome do grupo").fill("Clínica Norte");
  await dlg.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("button", { name: /^Clínica Norte/ })).toBeVisible();

  await page.getByRole("button", { name: "Remover grupo" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("ficarão sem grupo");
  await confirm.getByRole("button", { name: "Remover grupo" }).click();
  await expect(page.getByRole("button", { name: /^Clínica Norte/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Sem grupo/ }).click();
  await expect(page.getByRole("link", { name: "Celina Grupo" })).toBeVisible();
});

test("arquivo inválido como foto é recusado antes de salvar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Novo perfil" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Novo perfil fictício" });
  await dialog.getByRole("radio", { name: "Foto" }).click();
  await dialog.locator("#perfil-foto").setInputFiles({ name: "falsa.png", mimeType: "image/png", buffer: Buffer.from("isto não é uma imagem") });
  await expect(dialog.getByRole("alert")).toContainText("não é uma imagem JPG, PNG ou WebP");
  await dialog.getByLabel("Nome fictício").fill("Sem Foto");
  await dialog.getByLabel("Idade (anos)").fill("10");
  await dialog.getByRole("radio", { name: "Feminino" }).check();
  await dialog.getByRole("button", { name: "Criar perfil" }).click();
  await expect(dialog.getByText("Envie uma foto ou escolha um avatar sintético.")).toBeVisible();
});

test("foto PNG válida é processada e exibida", async ({ page }) => {
  // PNG 1x1 válido.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Novo perfil" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Novo perfil fictício" });
  await dialog.getByLabel("Nome fictício").fill("Com Foto");
  await dialog.getByLabel("Idade (anos)").fill("10");
  await dialog.getByRole("radio", { name: "Masculino" }).check();
  await dialog.getByRole("radio", { name: "Foto" }).click();
  await dialog.locator("#perfil-foto").setInputFiles({ name: "ponto.png", mimeType: "image/png", buffer: png });
  await expect(dialog.getByAltText("Prévia da foto processada")).toBeVisible();
  await dialog.getByRole("button", { name: "Criar perfil" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByAltText("Imagem do perfil fictício Com Foto")).toBeVisible();
});

test("backup: exportar e restaurar com prévia rejeita conflitos", async ({ page }) => {
  await page.goto("/");
  await createProfile(page, { nome: "Davi Backup", idade: "50", catalogo: "Masculino" });
  await page.goto("/configuracoes");
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar backup" }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toMatch(/^estudio-simulacoes-backup-.*\.json$/);
  const path = await file.path();
  await page.locator("#arquivo-backup").setInputFiles(path);
  const preview = page.getByTestId("previa-backup");
  await expect(preview).toContainText("1 perfis");
  await expect(preview).toContainText("Conflitos com dados existentes");
  await expect(preview.getByRole("button", { name: "Importar agora" })).toBeDisabled();

  await page.locator("#arquivo-backup").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"foo":1}') });
  await expect(page.getByTestId("previa-backup")).toContainText("não é um backup");
});

test("responsivo: 390, 768 e 1440 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Abrir menu" })).toBeVisible();
  await expect(page.getByRole("complementary")).toBeHidden();
  await page.getByRole("button", { name: "Abrir menu" }).click();
  const menu = page.getByRole("dialog");
  await expect(menu.getByRole("link", { name: "Configurações" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "Abrir menu" })).toBeFocused();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.getByRole("button", { name: "Abrir menu" })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole("complementary")).toBeVisible();
  await expect(page.getByRole("button", { name: "Abrir menu" })).toBeHidden();
});

test("voltar restaura filtros e rolagem sem nomes na URL", async ({ page }) => {
  await page.goto("/");
  for (const n of ["Ana Um", "Ana Dois", "Beto Três"]) await createProfile(page, { nome: n, idade: "20", catalogo: n.startsWith("Beto") ? "Masculino" : "Feminino" });
  await page.getByLabel("Buscar por nome").fill("ana");
  await page.getByLabel("Catálogo").selectOption("f");
  await expect(page.getByText(/Mostrando 2 de 3 perfis/)).toBeVisible();
  await openProfile(page, "Ana Dois");
  expect(page.url()).not.toMatch(/ana/i);
  await page.goBack();
  await expect(page.getByLabel("Buscar por nome")).toHaveValue("ana");
  await expect(page.getByLabel("Catálogo")).toHaveValue("f");
  await expect(page.getByText(/Mostrando 2 de 3 perfis/)).toBeVisible();
});
