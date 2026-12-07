import assert from "node:assert/strict";
import { test } from "node:test";
import { startDeskio, seedCompanies } from "./support.js";

test(
  "Admin informa datas retroativas de abertura e atendimento",
  { timeout: 120000 },
  async (t) => {
    const app = await startDeskio();
    t.after(() => app.close());
    const { admin, setorJtd } = await seedCompanies(app);
    const criado = await app.request("/portais/jtd/chamados", {
      method: "POST",
      status: 201,
      body: {
        setor_id: setorJtd.id,
        solicitante_nome: "Ana Retroativa",
        solicitante_whatsapp: "11987654321",
        titulo: "Chamado lançado depois",
        descricao: "Chamado atendido antes de existir o sistema.",
      },
    });
    const { id } = (
      await app.db.query("SELECT id FROM chamados WHERE protocolo = $1", [
        criado.protocolo,
      ])
    ).rows[0];
    const status = (body, code = 200) =>
      app.request(`/admin/chamados/${id}/status`, {
        method: "PATCH",
        admin,
        body,
        status: code,
      });
    const datas = async () =>
      (
        await app.db.query(
          "SELECT status, data_abertura, data_inicio_atendimento, data_fechamento FROM chamados WHERE id = $1",
          [id],
        )
      ).rows[0];

    const abertura = "2026-10-01T12:00:00.000Z";
    const atendido = "2026-10-02T15:30:00.000Z";

    await t.test("rejeita datas inválidas, futuras e fora de ordem", async () => {
      await status({ status: "Fechado", data_abertura: "ontem" }, 400);
      const futuro = new Date(Date.now() + 86400000).toISOString();
      await status({ status: "Fechado", data_atendimento: futuro }, 400);
      await status(
        { status: "Fechado", data_abertura: atendido, data_atendimento: abertura },
        400,
      );
      assert.equal((await datas()).status, "Aberto");
    });

    await t.test("fecha com as datas informadas e registra no histórico", async () => {
      await status({
        status: "Fechado",
        data_abertura: abertura,
        data_atendimento: atendido,
      });
      const d = await datas();
      assert.equal(d.status, "Fechado");
      assert.equal(d.data_abertura.toISOString(), abertura);
      assert.equal(d.data_fechamento.toISOString(), atendido);
      assert.equal(d.data_inicio_atendimento.toISOString(), atendido);
      const { historico } = await app.request(`/admin/chamados/${id}`, {
        admin,
      });
      assert.ok(
        historico.some((h) =>
          /data de abertura informada: 01\/10\/2026 às 09:00/.test(h.descricao),
        ),
      );
    });

    await t.test("ajustar só a abertura não altera o fechamento", async () => {
      const novaAbertura = "2026-09-30T11:00:00.000Z";
      await status({ status: "Fechado", data_abertura: novaAbertura });
      const d = await datas();
      assert.equal(d.data_abertura.toISOString(), novaAbertura);
      assert.equal(d.data_fechamento.toISOString(), atendido);
      await status({ status: "Fechado" }, 400);
    });
  },
);
