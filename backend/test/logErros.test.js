import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { startDeskio } from "./support.js";

async function esperarLog(app, trecho) {
  for (let n = 0; n < 50 && !app.logs().includes(trecho); n++)
    await delay(50);
  assert.ok(app.logs().includes(trecho), `Log sem "${trecho}":\n${app.logs()}`);
}

test("Falhas ficam registradas no log do backend", { timeout: 120000 }, async (t) => {
  const app = await startDeskio();
  t.after(() => app.close());

  await app.request("/portais/inexistente?busca=Nome%20Privado", {
    status: 404,
  });
  await esperarLog(
    app,
    "[falha] GET /api/portais/inexistente -> 404",
  );
  await esperarLog(app, "Portal não encontrado.");
  assert.ok(!app.logs().includes("Nome Privado"), "A query string não vai para o log");

  await app.request("/erros-cliente", {
    method: "POST",
    status: 204,
    body: {
      acao: "Não foi possível abrir o chamado.",
      mensagem: "Sem resposta do servidor (ERR_NETWORK)\nlinha extra",
      codigo: "ERR_NETWORK",
      requisicao: "POST https://api.exemplo/api/portais/jtd/chamados",
      pagina: "/jtd/chamado/novo",
      online: "true",
    },
  });
  await esperarLog(app, "[erro-cliente]");
  await esperarLog(app, 'codigo="ERR_NETWORK"');
  await esperarLog(
    app,
    'mensagem="Sem resposta do servidor (ERR_NETWORK) linha extra"',
  );
});
