import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import {
  startDeskio,
  seedCompanies,
  freePort,
} from "../../backend/test/support.js";

const frontendDir = fileURLToPath(new URL("../", import.meta.url));
const artifacts = fileURLToPath(
  new URL("../../backend/test-artifacts/", import.meta.url),
);
await mkdir(artifacts, { recursive: true });
const frontendPort = await freePort(),
  origin = `http://127.0.0.1:${frontendPort}`;
const app = await startDeskio({ legacy: false, publicUrl: origin });
const seeded = await seedCompanies(app);
for (const c of [seeded.a, seeded.b])
  await app.request("/admin/colaboradores/" + c.id, {
    admin: seeded.admin,
    method: "PATCH",
    body: { nome: "José da Conceição" },
  });
const vite = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "--host",
    "127.0.0.1",
    "--port",
    String(frontendPort),
    "--strictPort",
  ],
  {
    cwd: frontendDir,
    windowsHide: true,
    env: { ...process.env, VITE_API_URL: app.base },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let browser;
try {
  for (let n = 0; n < 100; n++) {
    try {
      if ((await fetch(origin)).ok) break;
    } catch {}
    await delay(100);
  }
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
    headless: true,
  });
  const errors = [];
  const tickets = {};
  for (const [slug, title, email] of [
    ["jtd", "JTD Transportes", "ana@jtd.test"],
    ["gmac", "GMAC", "ana@gmac.test"],
  ]) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(origin + "/" + slug);
    await page
      .getByRole("heading", { name: "Deskio - " + title, exact: true })
      .waitFor();
    assert.equal(await page.title(), "Deskio - " + title);
    await page
      .getByRole("link", { name: "Chamados da Empresa", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Chamados da Empresa", exact: true })
      .waitFor();
    assert.equal(
      await page.getByLabel("E-mail corporativo", { exact: true }).count(),
      0,
    );
    await page.goto(origin + "/" + slug + "/acesso");
    await page.getByLabel("E-mail corporativo", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Enviar link de acesso" }).click();
    await page.getByRole("status").waitFor();
    const raw = app.emails
      .at(-1)
      .raw.replace(/=\r?\n/g, "")
      .replace(/=3D/g, "=");
    const token = raw.match(/#token=([a-f0-9]{64})/)[1];
    await page.goto(`${origin}/${slug}/acesso#token=${token}`);
    await page
      .getByRole("button", { name: "Confirmar acesso", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Chamados da Empresa", exact: true })
      .waitFor();
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Novo Chamado", exact: true })
      .click();
    await page.getByLabel("Nome completo", { exact: false }).waitFor();
    assert.equal(
      await page.getByLabel("Nome completo", { exact: false }).inputValue(),
      "José da Conceição",
    );
    assert.equal(await page.getByText("CPF", { exact: true }).count(), 0);
    await page.getByLabel("WhatsApp", { exact: false }).fill("11999999999");
    await page
      .getByLabel("Título", { exact: false })
      .fill("Chamado UI " + slug.toUpperCase());
    await page
      .getByLabel("Descreva o problema", { exact: false })
      .fill("Print anexado pelo teste do portal da empresa " + title + ".");
    const print = await page.screenshot();
    await page.getByLabel("Anexar evidências", { exact: true }).setInputFiles({
      name: "print-" + slug + ".png",
      mimeType: "image/png",
      buffer: print,
    });
    await page.getByAltText("Prévia de print-" + slug + ".png").waitFor();
    await page.screenshot({
      path: artifacts + slug + "-formulario.png",
      fullPage: true,
    });
    const posted = page.waitForResponse(
      (r) => r.url().endsWith("/chamados") && r.request().method() === "POST",
    );
    await page
      .getByRole("button", { name: "Abrir Chamado", exact: true })
      .click();
    const result = await posted;
    assert.equal(result.status(), 201);
    tickets[slug] = await result.json();
    await page.getByRole("heading", { name: "Chamado registrado" }).waitFor();
    await page
      .getByRole("link", { name: "Acompanhar chamado", exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: "Chamado UI " + slug.toUpperCase(),
        exact: true,
      })
      .waitFor();
    await page.getByRole("button", { name: /Baixar print-/ }).waitFor();
    await page.screenshot({
      path: artifacts + slug + "-chamado.png",
      fullPage: true,
    });
    if (slug === "gmac") {
      await page.goto(origin + "/gmac/chamado/" + tickets.jtd.protocolo);
      await page.getByRole("alert").waitFor();
      assert.ok(
        (await page.getByRole("alert").innerText()).includes("não encontrado"),
      );
    }
    await context.close();
    console.log(
      "PASS: UI " + title + ", e-mail, formulário sem CPF, print e consulta",
    );
  }
  const sharedContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const sharedPage = await sharedContext.newPage();
  sharedPage.on("pageerror", (e) => errors.push(e.message));
  for (const [slug, otherSlug] of [
    ["jtd", "gmac"],
    ["gmac", "jtd"],
  ]) {
    await sharedPage.goto(origin + "/" + slug + "/chamados");
    await sharedPage
      .getByRole("heading", { name: "Chamados da Empresa", exact: true })
      .waitFor();
    const table = sharedPage.getByRole("table");
    await table
      .getByText("Chamado UI " + slug.toUpperCase(), { exact: true })
      .waitFor();
    assert.equal(
      await table
        .getByText("Chamado UI " + otherSlug.toUpperCase(), { exact: true })
        .count(),
      0,
    );
    assert.equal(
      await sharedPage
        .getByLabel("E-mail corporativo", { exact: true })
        .count(),
      0,
    );
    assert.equal(await table.getByRole("link").count(), 0);
    assert.deepEqual(await table.getByRole("columnheader").allTextContents(), [
      "Solicitante",
      "Título do chamado",
      "Situação",
      "Abertura",
      "Última atualização",
    ]);
    assert.equal(await table.locator("time").count(), 2);
    const search = sharedPage.getByLabel("Buscar pelo nome do solicitante", {
      exact: true,
    });
    const searched = sharedPage.waitForResponse(
      (r) =>
        r.url().includes("/chamados?") &&
        new URL(r.url()).searchParams.get("solicitante") === "jOsE",
    );
    await search.fill("jOsE");
    const found = await searched;
    assert.equal(found.status(), 200);
    assert.equal((await found.json()).total, 1);
    await table.getByText("José da Conceição", { exact: true }).waitFor();
    const partial = sharedPage.waitForResponse(
      (r) =>
        r.url().includes("/chamados?") &&
        new URL(r.url()).searchParams.get("solicitante") === "CONCEI",
    );
    await search.fill("CONCEI");
    assert.equal((await (await partial).json()).total, 1);
    await table
      .getByText("Chamado UI " + slug.toUpperCase(), { exact: true })
      .waitFor();
    await sharedPage.screenshot({
      path: artifacts + slug + "-chamados-empresa.png",
      fullPage: true,
    });
  }
  const ticketId = (
    await app.db.query("SELECT id FROM chamados WHERE protocolo=$1", [
      tickets.gmac.protocolo,
    ])
  ).rows[0].id;
  await app.request(`/admin/chamados/${ticketId}/status`, {
    admin: seeded.admin,
    method: "PATCH",
    body: { status: "Fechado" },
  });
  await sharedPage.goto(origin + "/gmac/chamados");
  await sharedPage
    .getByRole("heading", { name: "Nenhum chamado encontrado" })
    .waitFor();
  await sharedPage
    .getByLabel("Situação", { exact: true })
    .selectOption("resolvidos");
  await sharedPage
    .getByRole("cell", { name: "Chamado UI GMAC", exact: true })
    .waitFor();
  await sharedPage
    .getByRole("cell", { name: "Resolvido", exact: true })
    .waitFor();
  await sharedPage
    .getByLabel("Buscar pelo nome do solicitante")
    .fill("Nome inexistente");
  await sharedPage
    .getByRole("heading", { name: "Nenhum chamado encontrado" })
    .waitFor();
  await sharedContext.close();
  console.log(
    "PASS: lista compartilhada sem login, nomes parciais sem acentos, situações, datas e isolamento por empresa",
  );
  const adminContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await adminContext.addInitScript(
    ({ token }) => {
      localStorage.setItem("helpdesk_token", token);
      localStorage.setItem(
        "helpdesk_usuario",
        JSON.stringify({ id: 1, nome: "Administrador", perfil: "admin" }),
      );
    },
    { token: seeded.admin },
  );
  const adminPage = await adminContext.newPage();
  adminPage.on("pageerror", (e) => errors.push(e.message));
  await adminPage.goto(origin + "/admin/chamados-por-empresa");
  await adminPage
    .getByRole("heading", { name: "Chamados por empresa", exact: true })
    .waitFor();
  await adminPage.getByText("Chamado UI JTD", { exact: true }).waitFor();
  await adminPage.getByText("Chamado UI GMAC", { exact: true }).waitFor();
  await adminPage
    .getByLabel("Empresa", { exact: true })
    .selectOption(String(seeded.jtd.id));
  await adminPage
    .getByText("Chamado UI GMAC", { exact: true })
    .waitFor({ state: "detached" });
  await adminPage.getByText("Chamado UI JTD", { exact: true }).waitFor();
  assert.equal(
    await adminPage.getByText("Chamado UI JTD", { exact: true }).count(),
    1,
  );
  await adminPage
    .getByLabel("Empresa", { exact: true })
    .selectOption(String(seeded.gmac.id));
  await adminPage.getByText("Chamado UI GMAC", { exact: true }).waitFor();
  await adminPage
    .getByText("Chamado UI JTD", { exact: true })
    .waitFor({ state: "detached" });
  await adminPage
    .getByLabel("Filtrar por colaborador")
    .selectOption(String(seeded.b.id));
  await adminPage.getByText("Chamado UI GMAC", { exact: true }).waitFor();
  await adminPage.screenshot({
    path: artifacts + "admin-filtro-gmac.png",
    fullPage: true,
  });
  console.log("PASS: UI admin, visão geral e filtros JTD/GMAC/colaborador");
  await adminPage.setViewportSize({ width: 390, height: 844 });
  const menu = adminPage.getByRole("navigation", {
    name: "Menu administrativo",
  });
  const abrirMenu = adminPage.getByRole("button", { name: "Abrir menu" });
  await abrirMenu.waitFor();
  assert.equal(await menu.isVisible(), false, "Menu começa fechado no celular");
  await adminPage.screenshot({ path: artifacts + "admin-celular.png" });
  await abrirMenu.click();
  await menu.waitFor();
  await adminPage.screenshot({ path: artifacts + "admin-celular-menu.png" });
  await adminPage.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  await abrirMenu.click();
  await adminPage.locator(".admin-menu-backdrop").click({
    position: { x: 195, y: 830 },
  });
  await menu.waitFor({ state: "hidden" });
  await abrirMenu.click();
  await menu.getByText("Chamados", { exact: true }).click();
  await adminPage.waitForURL("**/admin/chamados");
  await menu.waitFor({ state: "hidden" });
  await abrirMenu.click();
  await adminPage.getByRole("button", { name: "Sair" }).scrollIntoViewIfNeeded();
  await menu.getByRole("link", { name: "Computadores", exact: true }).click();
  await adminPage.waitForURL("**/admin/almoxarifado/computadores");
  await menu.waitFor({ state: "hidden" });
  await adminPage.setViewportSize({ width: 1440, height: 1000 });
  await menu.waitFor();
  assert.equal(
    await adminPage.getByRole("button", { name: "Abrir menu" }).isVisible(),
    false,
    "Botão do menu só aparece no celular",
  );
  await adminPage.screenshot({ path: artifacts + "admin-desktop.png" });
  console.log("PASS: UI admin no celular, menu hambúrguer");
  for (const [nome, categoria, codigo_identificador] of [
    ["Monitor Dell 24", "Monitor", ""],
    ["Notebook Dell Inspiron 15", "Notebook", "JTD-TI-0001"],
  ])
    await app.request("/admin/equipamentos", {
      admin: seeded.admin,
      method: "POST",
      body: {
        nome,
        categoria,
        codigo_identificador,
        data_compra: "2026-01-15",
        quantidade: 1,
        status: "Disponível",
      },
      status: 201,
    });
  for (const [tela, width, height, alturaLinha] of [
    ["desktop", 1440, 1000, 50],
    ["notebook", 1366, 768, 50],
    ["celular", 390, 844, 95],
    ["celular-pequeno", 340, 740, 95],
  ]) {
    await adminPage.setViewportSize({ width, height });
    await adminPage.goto(origin + "/admin/almoxarifado/estoque");
    const acoes = adminPage.getByRole("button", {
      name: "Ações de Notebook Dell Inspiron 15",
    });
    const linha = adminPage.locator("tr", { hasText: "Notebook Dell" });
    const monitor = adminPage.locator("tr", { hasText: "Monitor Dell" });
    const categoria = adminPage.getByLabel("Filtrar por categoria");
    await monitor.waitFor();
    await linha.waitFor();
    await categoria.selectOption("Notebook");
    await monitor.waitFor({ state: "detached" });
    await linha.waitFor();
    await adminPage.screenshot({
      path: artifacts + `estoque-categoria-${tela}.png`,
    });
    await categoria.selectOption("");
    await monitor.waitFor();
    await adminPage.screenshot({
      path: artifacts + `estoque-lista-${tela}.png`,
    });
    await acoes.scrollIntoViewIfNeeded();
    assert.ok(
      (await linha.boundingBox()).height <= alturaLinha,
      "Linha compacta",
    );
    const botao = await acoes.boundingBox();
    assert.ok(botao.x + botao.width <= width, "Ações visíveis sem rolar");
    assert.equal(
      await adminPage
        .locator(".estoque-table-card .table-wrap")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
      true,
      `Lista do estoque sem rolagem lateral: ${tela}`,
    );
    await acoes.click();
    const submenu = adminPage.getByRole("menu");
    await submenu.waitFor();
    assert.deepEqual(await submenu.getByRole("menuitem").allTextContents(), [
      "Ver computador",
      "Editar",
      "Histórico",
      "Baixar",
      "Remover",
    ]);
    const caixa = await submenu.boundingBox();
    assert.ok(
      caixa.x >= 0 &&
        caixa.y >= 0 &&
        caixa.x + caixa.width <= width &&
        caixa.y + caixa.height <= height,
      "Submenu cabe na tela",
    );
    await adminPage.screenshot({ path: artifacts + `estoque-${tela}.png` });
    await adminPage.keyboard.press("Escape");
    await submenu.waitFor({ state: "detached" });
    await acoes.click();
    await adminPage.mouse.click(5, 5);
    await submenu.waitFor({ state: "detached" });
    await acoes.click();
    await submenu.getByRole("menuitem", { name: "Histórico" }).click();
    await submenu.waitFor({ state: "detached" });
    await adminPage.getByText(/cadastrado no estoque/).waitFor();
    await acoes.click();
    await submenu.getByRole("menuitem", { name: "Editar" }).click();
    await adminPage
      .getByRole("heading", { name: "Editar Equipamento" })
      .waitFor();
    await acoes.click();
    await submenu.getByRole("menuitem", { name: "Ver computador" }).click();
    await adminPage.waitForURL("**/computadores?equipamento=*");
  }
  console.log("PASS: UI admin, submenu de ações do estoque");
  await adminPage.setViewportSize({ width: 1440, height: 1000 });
  await adminPage.goto(origin + "/admin/almoxarifado/estoque");
  const formulario = adminPage.locator(".estoque-form-card");
  const campo = (rotulo) => formulario.getByLabel(rotulo, { exact: true });
  const buscarEquipamento = async (nome) =>
    (
      await app.request(
        "/admin/equipamentos?busca=" + encodeURIComponent(nome),
        { admin: seeded.admin },
      )
    )[0];
  const preencher = async (nome) => {
    await formulario.getByPlaceholder("Ex: Monitor Dell 24").fill(nome);
    await formulario.locator("select").first().selectOption("Notebook");
    assert.equal(await campo("Código identificador").count(), 0);
    assert.equal(await campo("IP").count(), 0);
    assert.equal(await campo("Computador novo").isChecked(), true);
    assert.equal(await campo("Sem domínio").isChecked(), false);
    await campo("Data de compra").waitFor();
  };
  const cadastrar = async (nome) => {
    await formulario.getByRole("button", { name: "Cadastrar" }).click();
    await adminPage.getByRole("button", { name: "Ações de " + nome }).waitFor();
    return buscarEquipamento(nome);
  };
  await preencher("Notebook novo UI");
  await campo("Data de compra").fill("2026-12-01");
  await campo("Estação").fill("JTD-TI-09");
  await adminPage.screenshot({
    path: artifacts + "estoque-cadastro-novo.png",
    fullPage: true,
  });
  const novo = await cadastrar("Notebook novo UI");
  assert.equal(novo.computador_novo, true);
  assert.equal(novo.data_compra, "2026-12-01");
  assert.equal(novo.estacao, "JTD-TI-09");
  assert.equal(novo.sem_dominio, false);
  await preencher("Notebook usado UI");
  await campo("Computador novo").uncheck();
  assert.equal(await campo("Data de compra").count(), 0);
  await campo("Sem domínio").check();
  assert.equal(await campo("Estação").isDisabled(), true);
  await adminPage.screenshot({
    path: artifacts + "estoque-cadastro-usado.png",
    fullPage: true,
  });
  const usado = await cadastrar("Notebook usado UI");
  assert.equal(usado.computador_novo, false);
  assert.equal(usado.data_compra, null);
  assert.equal(usado.estacao, null);
  assert.equal(usado.sem_dominio, true);
  // Novo sem data: a data é pedida, mas não impede o cadastro
  await preencher("Notebook sem data UI");
  const semData = await cadastrar("Notebook sem data UI");
  assert.equal(semData.computador_novo, true);
  assert.equal(semData.data_compra, null);
  // Editar um registro antigo mantém código e data já gravados
  await adminPage
    .getByRole("button", { name: "Ações de Notebook Dell Inspiron 15" })
    .click();
  await adminPage.getByRole("menuitem", { name: "Editar" }).click();
  assert.equal(await campo("Código identificador").inputValue(), "JTD-TI-0001");
  assert.equal(await campo("Computador novo").isChecked(), true);
  await campo("IP").fill("192.168.0.10");
  await formulario.getByRole("button", { name: "Salvar Alterações" }).click();
  await adminPage.getByText("Equipamento atualizado com sucesso.").waitFor();
  const antigo = await buscarEquipamento("Notebook Dell Inspiron 15");
  assert.equal(antigo.codigo_identificador, "JTD-TI-0001");
  assert.equal(antigo.data_compra, "2026-01-15");
  assert.equal(antigo.ip, "192.168.0.10");
  await adminPage.goto(origin + "/admin/almoxarifado/computadores");
  await adminPage
    .getByRole("cell", { name: "Sem domínio", exact: true })
    .waitFor();
  console.log("PASS: UI admin, cadastro de computador novo, usado e sem domínio");
  await adminContext.close();
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    deviceScaleFactor: 1,
  });
  const page = await mobile.newPage();
  await page.goto(origin + "/gmac/abrir-chamado");
  await page.getByLabel("Nome completo", { exact: false }).waitFor();
  assert.equal(
    await page
      .getByLabel("Nome completo", { exact: false })
      .getAttribute("list"),
    null,
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
    true,
    "Formulário deve caber no celular",
  );
  await page.screenshot({
    path: artifacts + "gmac-celular.png",
    fullPage: true,
  });
  await page.goto(origin + "/gmac/chamados");
  await page
    .getByRole("heading", { name: "Chamados da Empresa", exact: true })
    .waitFor();
  await page.getByLabel("Situação", { exact: true }).selectOption("resolvidos");
  await page
    .getByRole("cell", { name: "Chamado UI GMAC", exact: true })
    .waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
    true,
  );
  await page.screenshot({
    path: artifacts + "chamados-empresa-celular.png",
    fullPage: true,
  });
  await page.goto(origin + "/abrir-chamado");
  await page.waitForURL("**/jtd/abrir-chamado");
  await page.getByText("Deskio - JTD Transportes", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  await mobile.close();
  console.log("PASS: celular, nome livre sem login e link antigo da JTD");
} finally {
  if (browser) await browser.close();
  if (vite.exitCode === null && vite.signalCode === null) {
    const ended = once(vite, "exit");
    vite.kill();
    await ended;
  }
  await app.close();
}
