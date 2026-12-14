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
    VALUES ('Notebook antigo', 'Notebook', 'JTD-0001', '2024-03-02', '10.0.0.5', 'JTD-TI-07');
  `);
  await app.restart();

  const [antigo] = await app.request("/admin/equipamentos", { admin });
  assert.equal(antigo.computador_novo, null);
  assert.equal(antigo.sem_dominio, false);
  assert.equal(antigo.codigo_identificador, "JTD-0001");
  assert.equal(antigo.data_compra, "2024-03-02");
  assert.equal(antigo.ip, "10.0.0.5");
  assert.equal(antigo.estacao, "JTD-TI-07");
});
