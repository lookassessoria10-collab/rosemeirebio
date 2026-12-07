import { expect, test } from "@playwright/test";
import { createProfile, openProfile, runSimulation } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-05T13:00:00-03:00") });
});

test("fluxo completo: cadastro, simulação, mudança de catálogo, comparação e PDF", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Nenhum perfil cadastrado" })).toBeVisible();

  // Validação de idade no cadastro.
  await page.getByRole("main").getByRole("button", { name: "Novo perfil" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Novo perfil fictício" });
  await dialog.getByLabel("Nome fictício").fill("   ");
  await dialog.getByLabel("Idade (anos)").fill("131");
  await dialog.getByRole("button", { name: "Criar perfil" }).click();
  await expect(dialog.getByText("Informe o nome.")).toBeVisible();
  await expect(dialog.getByText("A idade deve estar entre 0 e 130.")).toBeVisible();
  await expect(dialog.getByText("Selecione o catálogo Feminino ou Masculino.")).toBeVisible();
  await dialog.getByLabel("Idade (anos)").fill("12.5");
  await dialog.getByLabel("Nome fictício").fill("Ágata Teste");
  await dialog.getByRole("radio", { name: "Feminino" }).check();
  await dialog.getByRole("button", { name: "Criar perfil" }).click();
  await expect(dialog.getByText("A idade deve ser um número inteiro.")).toBeVisible();
  await dialog.getByLabel("Idade (anos)").fill("130");
  await dialog.getByRole("button", { name: "Criar perfil" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Cadastrado · sem sessões")).toBeVisible();

  // Busca sem acento; o termo não vai para a URL.
  await page.getByLabel("Buscar por nome").fill("agata");
  await expect(page.getByRole("link", { name: "Ágata Teste" })).toBeVisible();
  expect(page.url()).not.toContain("agata");
  await page.getByLabel("Buscar por nome").fill("zzz");
  await expect(page.getByRole("heading", { name: "Nenhum perfil corresponde aos filtros" })).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).first().click();

  await openProfile(page, "Ágata Teste");
  await expect(page.getByTestId("contagem-prevista")).toContainText("35 sistemas e 252 itens");

  // Clique duplo não cria duas execuções.
  await page.getByTestId("iniciar-simulacao").dblclick();
  await expect(page.getByTestId("estado-execucao")).toHaveText(/Em andamento/);
  await expect(page.getByTestId("segundos-restantes")).toContainText("s restantes");
  await expect(page.getByRole("button", { name: "Cancelar simulação" })).toHaveCount(1);

  // Recarga durante a execução recupera o estado.
  await page.clock.fastForward(20_000);
  await page.reload();
  await expect(page.getByTestId("estado-execucao")).toHaveText(/Em andamento/);
  await page.clock.fastForward(45_000);
  await expect(page.getByText("Última simulação concluída.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("252 itens · 35 sistemas · catálogo Feminino")).toHaveCount(1);

  // Resultado.
  await page.getByRole("link", { name: "Ver resultado" }).click();
  await expect(page.getByText("252 itens em 35 sistemas")).toBeVisible();
  await expect(page.getByTestId("aviso-simulacao").first()).toContainText("sem finalidade diagnóstica");
  await page.getByRole("tab", { name: "Sistemas" }).click();
  await page.getByRole("button", { name: /^Glicemia/ }).click();
  await expect(page.getByRole("heading", { name: /Glicemia/ })).toContainText("(3 itens)");
  await expect(page.getByText("3 de 3 itens exibidos.")).toBeVisible();
  const firstSessionUrl = page.url();

  // PDF de resumo.
  await page.getByRole("button", { name: "PDF de resumo" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByTestId("baixar-pdf").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^estudio-simulacoes-resumo-\d{4}-\d{2}-\d{2}-[A-Z0-9]{6}\.pdf$/);

  // Muda o catálogo do perfil e gera a segunda sessão.
  await page.getByRole("link", { name: "Ficha do perfil" }).click();
  await page.getByRole("button", { name: "Editar" }).click();
  const edit = page.getByRole("dialog", { name: "Editar perfil fictício" });
  await edit.getByRole("radio", { name: "Masculino" }).check();
  await edit.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByTestId("contagem-prevista")).toContainText("35 sistemas e 244 itens");
  await page.clock.fastForward(5_000);
  await runSimulation(page);
  await expect(page.getByText("244 itens · 35 sistemas · catálogo Masculino")).toBeVisible();
  await expect(page.getByText("252 itens · 35 sistemas · catálogo Feminino")).toBeVisible();

  // A primeira sessão continua com 252.
  await page.goto(firstSessionUrl);
  await expect(page.getByText("252 itens em 35 sistemas")).toBeVisible();

  // Comparação: 262 pares, 234 comuns, 18 só em A, 10 só em B.
  await page.getByRole("tab", { name: "Comparação" }).click();
  await page.getByRole("link", { name: "Abrir comparação" }).click();
  const counts = page.getByTestId("contagens-comparacao");
  await expect(counts).toContainText("Pares na união: 262");
  await expect(counts).toContainText("Nas duas: 234");
  await expect(counts).toContainText("Só em A: 18");
  await expect(counts).toContainText("Só em B: 10");
  await expect(page.getByText("Sem valor").first()).toBeVisible();
  await page.getByRole("button", { name: "Inverter A e B" }).click();
  await expect(counts).toContainText("Só em A: 10");
  await expect(counts).toContainText("Só em B: 18");
  await page.getByLabel("Mostrar").selectOption("so_b");
  await expect(page.getByText("Filtro: Só em B · 18 linhas")).toBeVisible();
  const cmpDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "PDF comparativo" }).click();
  expect((await cmpDownload).suggestedFilename()).toMatch(/^estudio-simulacoes-comparativo-.*\.pdf$/);
});

test("cancelar não cria resultado", async ({ page }) => {
  await page.goto("/");
  await createProfile(page, { nome: "Bruno Cancela", idade: "0", catalogo: "Masculino" });
  await openProfile(page, "Bruno Cancela");
  await page.getByTestId("iniciar-simulacao").click();
  await page.getByRole("button", { name: "Cancelar simulação" }).click();
  await expect(page.getByText("A última simulação foi cancelada. Nenhum resultado foi criado.")).toBeVisible();
  await page.clock.fastForward(120_000);
  await expect(page.getByRole("heading", { name: "Nenhuma sessão concluída" })).toBeVisible();
  await expect(page.getByTestId("estado-execucao")).toHaveText(/Cancelada/);
});

test("duas abas concluem a mesma execução uma única vez", async ({ page, context }) => {
  await page.goto("/");
  await createProfile(page, { nome: "Duas Abas", idade: "40", catalogo: "Feminino" });
  await openProfile(page, "Duas Abas");
  const url = page.url();
  const other = await context.newPage();
  await other.goto(url);
  await page.getByTestId("iniciar-simulacao").click();
  await expect(other.getByTestId("estado-execucao")).toHaveText(/Em andamento/);
  await Promise.all([page.clock.fastForward(61_000), other.clock.fastForward(61_000)]);
  await expect(page.getByText("Última simulação concluída.")).toBeVisible({ timeout: 15_000 });
  await expect(other.getByText("Última simulação concluída.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/252 itens · 35 sistemas/)).toHaveCount(1);
  await expect(other.getByText(/252 itens · 35 sistemas/)).toHaveCount(1);
});

test("cota excedida não exibe sucesso nem sessão parcial e permite nova tentativa", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __failQuota?: boolean };
    w.__failQuota = true;
    for (const method of ["add", "put"] as const) {
      const orig = IDBObjectStore.prototype[method];
      IDBObjectStore.prototype[method] = function (this: IDBObjectStore, ...args: unknown[]) {
        if (w.__failQuota && this.name === "sessions") throw new DOMException("Cota simulada", "QuotaExceededError");
        return (orig as (...a: unknown[]) => IDBRequest).apply(this, args);
      } as typeof orig;
    }
  });
  await page.goto("/");
  await createProfile(page, { nome: "Cota Cheia", idade: "30", catalogo: "Feminino" });
  await openProfile(page, "Cota Cheia");
  await page.getByTestId("iniciar-simulacao").click();
  await page.clock.fastForward(61_000);
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível gravar a sessão" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Exporte um backup/).first()).toBeVisible();
  await expect(page.getByText("Última simulação concluída.")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Nenhuma sessão concluída" })).toBeVisible();
  await page.evaluate(() => ((window as unknown as { __failQuota?: boolean }).__failQuota = false));
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByText("Última simulação concluída.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/252 itens · 35 sistemas/)).toHaveCount(1);
});
