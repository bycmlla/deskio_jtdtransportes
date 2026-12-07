import assert from "node:assert/strict";
import { test } from "node:test";
import { startDeskio, seedCompanies, png } from "./support.js";

test(
  "Consulta compartilhada resumida e isolada por empresa",
  { timeout: 120000 },
  async (t) => {
    const app = await startDeskio();
    t.after(() => app.close());
    const { admin, jtd, gmac, setorJtd, setorGmac, a } =
      await seedCompanies(app);
    const form = new FormData();
    for (const [key, value] of Object.entries({
      solicitante_nome: "José da Conceição",
      solicitante_whatsapp: "11987654321",
      setor_id: setorJtd.id,
      titulo: "Computador JTD sem acesso",
      descricao: "DESCRICAO_PRIVADA_NAO_LISTAR",
      solicitante_cpf: "CPF_IGNORADO",
    }))
      form.append(key, value);
    form.append(
      "prints",
      new Blob([png], { type: "image/png" }),
      "privado.png",
    );
    const jose = await app.request("/portais/jtd/chamados", {
      method: "POST",
      body: form,
      status: 201,
    });
    const criar = (slug, setor, nome, titulo) =>
      app.request(`/portais/${slug}/chamados`, {
        method: "POST",
        status: 201,
        body: {
          setor_id: setor.id,
          solicitante_nome: nome,
          solicitante_whatsapp: "11987654321",
          titulo,
          descricao: "Outra descrição privada do atendimento.",
        },
      });
    const maria = await criar(
      "jtd",
      setorJtd,
      "Maria Lúcia",
      "Monitor JTD em atendimento",
    );
    const joao = await criar(
      "jtd",
      setorJtd,
      "Joa\u0303o André",
      "Chamado JTD resolvido",
    );
    const other = await criar(
      "gmac",
      setorGmac,
      "José da Conceição",
      "Chamado exclusivo GMAC",
    );
    await app.db.query(
      "UPDATE chamados SET data_abertura=$1, data_atualizacao=$2 WHERE protocolo=$3",
      ["2026-12-01T12:00:00Z", "2026-12-01T13:15:00Z", jose.protocolo],
    );
    await app.db.query(
      "UPDATE chamados SET status='Em andamento', data_abertura=$1, data_atualizacao=$2 WHERE protocolo=$3",
      ["2026-12-02T12:00:00Z", "2026-12-02T14:30:00Z", maria.protocolo],
    );
    await app.db.query(
      "UPDATE chamados SET status='Fechado', data_abertura=$1, data_atualizacao=$2 WHERE protocolo=$3",
      ["2026-12-03T12:00:00Z", "2026-12-04T15:45:00Z", joao.protocolo],
    );
    const ticketId = (
      await app.db.query("SELECT id FROM chamados WHERE protocolo=$1", [
        jose.protocolo,
      ])
    ).rows[0].id;
    await app.db.query(
      "INSERT INTO observacoes_internas(chamado_id,usuario_id,observacao) VALUES($1,1,$2)",
      [ticketId, "COMENTARIO_INTERNO_NAO_LISTAR"],
    );

    await t.test(
      "sem login lista todos os abertos e em andamento, somente da empresa",
      async () => {
        const j = await app.request("/portais/jtd/chamados");
        assert.equal(j.total, 2);
        assert.deepEqual(
          j.chamados.map((c) => c.protocolo),
          [maria.protocolo, jose.protocolo],
        );
        const g = await app.request("/portais/gmac/chamados");
        assert.equal(g.total, 1);
        assert.equal(g.chamados[0].protocolo, other.protocolo);
        assert.equal((await app.request("/chamados")).total, 2);
        assert.equal(
          (
            await app.db.query(
              "SELECT solicitante_cpf FROM chamados WHERE protocolo=$1",
              [jose.protocolo],
            )
          ).rows[0].solicitante_cpf,
          null,
        );
      },
    );
    await t.test(
      "busca parcial ignora caixa e acentos compostos ou decompostos",
      async () => {
        for (const nome of [
          "jose",
          "JOSÉ",
          "concei",
          "CONCEIÇÃO",
          "  José  ",
        ]) {
          const result = await app.request(
            `/portais/jtd/chamados?solicitante=${encodeURIComponent(nome)}`,
          );
          assert.equal(result.total, 1, nome);
          assert.equal(result.chamados[0].protocolo, jose.protocolo);
        }
        const decomposed = await app.request(
          "/portais/jtd/chamados?status=resolvidos&solicitante=JOAO",
        );
        assert.equal(decomposed.total, 1);
        assert.equal(decomposed.chamados[0].protocolo, joao.protocolo);
        assert.equal(
          (await app.request("/portais/jtd/chamados?solicitante=lucia")).total,
          1,
        );
        assert.equal(
          (await app.request("/portais/jtd/chamados?solicitante=inexistente"))
            .total,
          0,
        );
      },
    );
    await t.test(
      "filtro consulta resolvidos, todas as situações e datas de atualização",
      async () => {
        const resolved = await app.request(
          "/portais/jtd/chamados?status=resolvidos",
        );
        assert.equal(resolved.total, 1);
        assert.equal(resolved.chamados[0].status, "Fechado");
        assert.equal(
          new Date(resolved.chamados[0].data_atualizacao).toISOString(),
          "2026-12-04T15:45:00.000Z",
        );
        const all = await app.request("/portais/jtd/chamados?status=todos");
        assert.deepEqual(
          all.chamados.map((c) => c.protocolo),
          [joao.protocolo, maria.protocolo, jose.protocolo],
        );
        assert.equal(
          (await app.request("/portais/jtd/chamados?status=Aberto")).total,
          1,
        );
        assert.equal(
          (await app.request("/portais/jtd/chamados?status=Em%20andamento"))
            .total,
          1,
        );
      },
    );
    await t.test(
      "não retorna dados pessoais de contato, descrições, comentários ou prints",
      async () => {
        const data = await app.request(
          "/portais/jtd/chamados?status=todos&include=anexos,observacoes&cpf=00000000000",
        );
        for (const row of data.chamados)
          assert.deepEqual(
            Object.keys(row).sort(),
            [
              "protocolo",
              "solicitante_nome",
              "titulo",
              "status",
              "data_abertura",
              "data_atualizacao",
            ].sort(),
          );
        const json = JSON.stringify(data);
        for (const secret of [
          "11987654321",
          "DESCRICAO_PRIVADA",
          "COMENTARIO_INTERNO",
          "anexos",
          "privado.png",
          "cpf",
          "colaborador_id",
        ])
          assert.ok(!json.includes(secret), secret);
        await app.request(`/portais/jtd/chamados/${jose.protocolo}`, {
          status: 401,
        });
        const complete = await app.request(`/admin/chamados/${ticketId}`, {
          admin,
        });
        assert.equal(complete.chamado.solicitante_whatsapp, "11987654321");
        assert.equal(
          complete.chamado.descricao,
          "DESCRICAO_PRIVADA_NAO_LISTAR",
        );
        assert.equal(complete.chamado.anexos.length, 1);
        assert.equal(
          complete.observacoes[0].observacao,
          "COMENTARIO_INTERNO_NAO_LISTAR",
        );
        await app.request(
          `/portais/jtd/anexos/${complete.chamado.anexos[0].id}`,
          { status: 401 },
        );
      },
    );
    await t.test(
      "nome não altera escopo da empresa nem concede acesso a detalhes",
      async () => {
        const session = await app.access("jtd", a.email_corporativo);
        const g = await app.request("/portais/gmac/chamados?solicitante=jose", {
          session: session.token,
        });
        assert.equal(g.total, 1);
        assert.equal(g.chamados[0].protocolo, other.protocolo);
        await app.request(`/portais/jtd/chamados?empresa_id=${gmac.id}`, {
          status: 400,
        });
        await app.request(`/portais/gmac/chamados?empresa_id=${jtd.id}`, {
          status: 400,
        });
        assert.equal(
          (await app.request("/portais/jtd/chamados?solicitante=%25")).total,
          0,
        );
        assert.equal(
          (
            await app.request(
              "/portais/jtd/chamados?solicitante=" +
                encodeURIComponent("' OR 1=1 --"),
            )
          ).total,
          0,
        );
        await app.request("/portais/jtd/chamados?status=invalido", {
          status: 400,
        });
        await app.request("/portais/jtd/chamados?page=0", { status: 400 });
      },
    );
    await t.test(
      "paginação mantém a busca no banco e desempata pela criação mais recente",
      async () => {
        for (let i = 0; i < 21; i++)
          await app.db.query(
            "INSERT INTO chamados(protocolo,empresa_id,empresa_nome,setor_id,solicitante_nome,solicitante_whatsapp,titulo,descricao,status,data_abertura,data_atualizacao) VALUES($1,$2,'JTD Transportes',$3,'Pessoa da Paginação','11987654321','Teste de paginação','Descrição privada de paginação.','Fechado','2026-12-04T12:00:00Z','2026-12-04T12:30:00Z')",
            [`PAG-${i}`, jtd.id, setorJtd.id],
          );
        const first = await app.request(
          "/portais/jtd/chamados?status=resolvidos&solicitante=PAGINACAO",
        );
        const second = await app.request(
          "/portais/jtd/chamados?status=resolvidos&solicitante=PAGINACAO&page=2",
        );
        assert.equal(first.total, 21);
        assert.equal(first.chamados.length, 20);
        assert.equal(first.chamados[0].protocolo, "PAG-20");
        assert.equal(second.chamados.length, 1);
        assert.equal(second.chamados[0].protocolo, "PAG-0");
        assert.equal(
          (
            await app.request(
              "/portais/gmac/chamados?status=todos&solicitante=paginacao",
            )
          ).total,
          0,
        );
      },
    );
  },
);
