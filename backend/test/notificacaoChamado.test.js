import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { startDeskio, seedCompanies } from "./support.js";
import {
  DESTINO_PADRAO_CHAMADOS,
  mensagemNovoChamado,
  notificarNovoChamado,
} from "../src/services/notificacoes.js";

const decodificar = (raw) =>
  raw
    .replace(/=\r?\n/g, "")
    .replace(/(?:=[0-9A-F]{2})+/g, (m) =>
      Buffer.from(m.replace(/=/g, ""), "hex").toString("utf8"),
    );

test(
  "abertura de chamado envia aviso para o e-mail da JTD",
  { timeout: 120000 },
  async (t) => {
    const app = await startDeskio();
    t.after(() => app.close());
    const { setorJtd } = await seedCompanies(app);
    const criado = await app.request("/portais/jtd/chamados", {
      method: "POST",
      status: 201,
      body: {
        setor_id: setorJtd.id,
        solicitante_nome: "Carla Aviso",
        solicitante_whatsapp: "11987654321",
        titulo: "Impressora sem conexão",
        descricao: "A impressora do financeiro parou de imprimir.",
        prioridade: "Alta",
      },
    });
    let aviso;
    for (let n = 0; n < 100 && !aviso; n++) {
      aviso = app.emails.find((e) => e.to.includes(DESTINO_PADRAO_CHAMADOS));
      if (!aviso) await delay(100);
    }
    assert.ok(aviso, "Aviso de novo chamado deve ser enviado");
    assert.deepEqual(aviso.to, ["jtdtransporteltda@gmail.com"]);
    const conteudo = decodificar(aviso.raw);
    for (const trecho of [
      criado.protocolo,
      "Carla Aviso",
      "11987654321",
      "Impressora sem conexão",
      "A impressora do financeiro parou de imprimir.",
      "Prioridade: Alta",
      "http://localhost:3000/admin/chamados/",
    ])
      assert.ok(conteudo.includes(trecho), `E-mail deve conter: ${trecho}`);
  },
);

test("assunto do aviso traz quem abriu e o título do chamado, em uma linha", () => {
  const { subject } = mensagemNovoChamado(
    {
      protocolo: "TK1",
      solicitante: "Carla Aviso",
      titulo: "Impressora\r\nsem conexão",
    },
    {},
  );
  assert.equal(
    subject,
    "Novo chamado de Carla Aviso: Impressora sem conexão (TK1)",
  );
});

test("falha no envio do aviso não interrompe a abertura do chamado", async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const enviado = await notificarNovoChamado(
      { protocolo: "X", empresa: "JTD", titulo: "T", descricao: "D" },
      {
        env: {
          SMTP_HOST: "127.0.0.1",
          SMTP_PORT: "1",
          SMTP_FROM: "deskio@example.test",
        },
      },
    );
    assert.equal(enviado, false);
  } finally {
    console.error = original;
  }
  assert.equal(await notificarNovoChamado({}, { env: {} }), false);
});
