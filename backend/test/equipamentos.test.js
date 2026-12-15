import { test } from "node:test";
import assert from "node:assert/strict";
import { startDeskio, seedCompanies } from "./support.js";

test("cadastro de computador: novo, usado e sem domínio", async (t) => {
  const app = await startDeskio();
  t.after(() => app.close());
  const { admin } = await seedCompanies(app);
  const criar = (body, status = 201) =>
    app.request("/admin/equipamentos", { admin, method: "POST", body, status });

  const novo = await criar({
    nome: "Notebook novo",
    categoria: "Notebook",
    computador_novo: true,
    data_compra: "2026-12-01",
    estacao: "JTD-TI-01",
  });
  assert.equal(novo.computador_novo, true);
  assert.equal(novo.data_compra, "2026-12-01");
  assert.equal(novo.estacao, "JTD-TI-01");
  assert.equal(novo.sem_dominio, false);

  const semData = await criar({
    nome: "Notebook novo sem data",
    categoria: "Notebook",
    computador_novo: true,
  });
  assert.equal(semData.data_compra, null);

  // Usado não guarda data de compra; sem domínio não guarda estação.
  const usado = await criar({
    nome: "Desktop usado",
    categoria: "Desktop",
    computador_novo: false,
    data_compra: "2020-01-01",
    sem_dominio: true,
    estacao: "JTD-TI-02",
  });
  assert.equal(usado.computador_novo, false);
  assert.equal(usado.data_compra, null);
  assert.equal(usado.sem_dominio, true);
  assert.equal(usado.estacao, null);

  // Os dois campos só valem para computador.
  const monitor = await criar({
    nome: "Monitor",
    categoria: "Monitor",
    computador_novo: false,
    sem_dominio: true,
    data_compra: "2025-05-10",
  });
  assert.equal(monitor.computador_novo, null);
  assert.equal(monitor.sem_dominio, false);
  assert.equal(monitor.data_compra, "2025-05-10");
});

test("colunas novas entram em banco com equipamentos já cadastrados", async (t) => {
  const app = await startDeskio();
  t.after(() => app.close());
  const { admin } = await seedCompanies(app);
  await app.db.exec(`
    ALTER TABLE equipamentos DROP COLUMN computador_novo, DROP COLUMN sem_dominio;
    INSERT INTO equipamentos (nome, categoria, codigo_identificador, data_compra, ip, estacao)
    VALUES ('Notebook antigo', 'Notebook', 'JTD-0001', '2024-03-02', '10.0.0.5', 'JTD-TI-07'),
           ('Monitor antigo', 'Monitor', 'JTD-0002', '2023-08-15', NULL, NULL);
  `);
  await app.restart();

  const equipamentos = await app.request("/admin/equipamentos", { admin });
  const antigo = equipamentos.find((e) => e.nome === "Notebook antigo");
  const monitor = equipamentos.find((e) => e.nome === "Monitor antigo");

  // Computador cadastrado antes do campo passa a usado, sem data de compra.
  assert.equal(antigo.computador_novo, false);
  assert.equal(antigo.data_compra, null);
  assert.equal(antigo.sem_dominio, false);
  assert.equal(antigo.codigo_identificador, "JTD-0001");
  assert.equal(antigo.ip, "10.0.0.5");
  assert.equal(antigo.estacao, "JTD-TI-07");

  // O que não é computador mantém a data.
  assert.equal(monitor.computador_novo, null);
  assert.equal(monitor.data_compra, "2023-08-15");
});

test("editar computador mantém o código identificador", async (t) => {
  const app = await startDeskio();
  t.after(() => app.close());
  const { admin } = await seedCompanies(app);
  const criado = await app.request("/admin/equipamentos", {
    admin,
    method: "POST",
    status: 201,
    body: { nome: "Notebook", categoria: "Notebook", computador_novo: true },
  });
  const [{ codigo_identificador }] = await app.db
    .query(`UPDATE equipamentos SET codigo_identificador = 'JTD-0009' WHERE id = ${criado.id} RETURNING codigo_identificador`)
    .then((r) => r.rows);

  const editado = await app.request(`/admin/equipamentos/${criado.id}`, {
    admin,
    method: "PATCH",
    body: {
      nome: "Notebook editado",
      categoria: "Notebook",
      codigo_identificador,
      computador_novo: false,
      data_compra: "2026-01-01",
    },
  });
  assert.equal(editado.codigo_identificador, "JTD-0009");
  assert.equal(editado.data_compra, null);
});
