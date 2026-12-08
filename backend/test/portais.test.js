import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { startDeskio, seedCompanies, png } from "./support.js";

test(
  "Portais por empresa, identidade, prints e preservação do histórico",
  { timeout: 120000 },
  async (t) => {
    const app = await startDeskio();
    t.after(() => app.close());
    const { admin, jtd, gmac, setorJtd, setorGmac, a, b, c } =
      await seedCompanies(app);
    let acessoA, acessoB, acessoC, ticketA, ticketB, anexoA, anexoB;
    await t.test(
      "histórico mantém os dados e fica sem empresa até conferência",
      async () => {
        const rows = (
          await app.db.query(
            "SELECT protocolo, empresa_id, solicitante_cpf FROM chamados ORDER BY id",
          )
        ).rows;
        assert.equal(rows.length, 2);
        assert.ok(rows.every((r) => r.empresa_id === null));
        assert.equal(rows[0].solicitante_cpf, "00000000000");
        const pending = await app.request("/admin/historico-pendente", {
          admin,
        });
        assert.equal(pending.total, 2);
        assert.ok(!JSON.stringify(pending).includes("solicitante_cpf"));
      },
    );
    await t.test(
      "links por e-mail identificam colaboradores homônimos separadamente",
      async () => {
        acessoA = await app.access("jtd", a.email_corporativo);
        acessoB = await app.access("gmac", b.email_corporativo);
        acessoC = await app.access("jtd", c.email_corporativo);
        assert.equal(acessoA.colaborador.id, a.id);
        assert.equal(acessoB.colaborador.id, b.id);
        assert.ok(!app.emails.some((e) => e.raw.includes("cpf")));
        const rows = (
          await app.db.query("SELECT token_hash FROM acessos_colaboradores")
        ).rows;
        assert.ok(!rows.some((r) => r.token_hash === acessoA.token));
        await app.request("/portais/jtd/acesso/confirmar", {
          method: "POST",
          body: { token: acessoA.emailToken },
          status: 401,
        });
        await app.request("/portais/gmac/acesso/confirmar", {
          method: "POST",
          body: { token: acessoA.emailToken },
          status: 401,
        });
      },
    );
    async function create(slug, session, setor, title) {
      const body = new FormData();
      for (const [key, value] of Object.entries({
        solicitante_nome: "Nome livre ignorado no acesso identificado",
        solicitante_whatsapp: "11999999999",
        setor_id: setor.id,
        titulo: title,
        descricao: "Computador apresenta erro ao iniciar o sistema.",
        prioridade: "Alta",
      }))
        body.append(key, value);
      body.append(
        "prints",
        new Blob([png], { type: "image/png" }),
        "print.png",
      );
      return app.request(`/portais/${slug}/chamados`, {
        method: "POST",
        body,
        session,
        status: 201,
      });
    }
    await t.test(
      "abre chamado com print em cada portal sem CPF, com empresa automática",
      async () => {
        ticketA = await create(
          "jtd",
          acessoA.token,
          setorJtd,
          "Print da empresa JTD",
        );
        ticketB = await create(
          "gmac",
          acessoB.token,
          setorGmac,
          "Print da empresa GMAC",
        );
        assert.equal(ticketA.prints, 1);
        assert.equal(ticketB.prints, 1);
        const detailA = await app.request(
          `/portais/jtd/chamados/${ticketA.protocolo}`,
          { session: acessoA.token },
        );
        const detailB = await app.request(
          `/portais/gmac/chamados/${ticketB.protocolo}`,
          { session: acessoB.token },
        );
        anexoA = detailA.anexos[0];
        anexoB = detailB.anexos[0];
        const rows = (
          await app.db.query(
            "SELECT empresa_id,colaborador_id,solicitante_cpf FROM chamados WHERE protocolo = $1",
            [ticketA.protocolo],
          )
        ).rows;
        assert.equal(rows[0].empresa_id, jtd.id);
        assert.equal(rows[0].colaborador_id, a.id);
        assert.equal(rows[0].solicitante_cpf, null);
        assert.deepEqual(
          await app.request(`/portais/jtd/anexos/${anexoA.id}`, {
            session: acessoA.token,
            raw: true,
          }),
          png,
        );
      },
    );
    await t.test(
      "bloqueia consultas e anexos de outra empresa ou outro colaborador",
      async () => {
        await app.request(`/portais/gmac/chamados/${ticketA.protocolo}`, {
          session: acessoB.token,
          status: 404,
        });
        await app.request(`/portais/jtd/chamados/${ticketB.protocolo}`, {
          session: acessoA.token,
          status: 404,
        });
        await app.request(`/portais/jtd/chamados/${ticketA.protocolo}`, {
          session: acessoC.token,
          status: 404,
        });
        await app.request(`/portais/gmac/anexos/${anexoA.id}`, {
          session: acessoB.token,
          status: 404,
        });
        await app.request(`/portais/jtd/anexos/${anexoB.id}`, {
          session: acessoA.token,
          status: 404,
        });
        await app.request(`/portais/jtd/anexos/${anexoA.id}`, {
          session: acessoC.token,
          status: 404,
        });
        await app.request(`/portais/jtd/anexos/${anexoA.id}`, { status: 401 });
        await app.request("/portais/gmac/meus-chamados", {
          session: acessoA.token,
          status: 401,
        });
        await app.request("/portais/jtd/meus-chamados?cpf=00000000000", {
          status: 401,
        });
        assert.equal(
          (
            await app.request("/portais/jtd/meus-chamados", {
              session: acessoC.token,
            })
          ).total,
          0,
        );
        assert.equal(
          (
            await app.request("/portais/jtd/meus-chamados", {
              session: acessoA.token,
            })
          ).total,
          1,
        );
        assert.deepEqual(
          await app.request(`/admin/anexos/${anexoA.id}`, { admin, raw: true }),
          png,
        );
      },
    );
    await t.test(
      "valida empresa de setor e colaborador no backend e impede falsificação",
      async () => {
        const base = {
          solicitante_nome: "Pessoa de teste",
          solicitante_whatsapp: "11999999999",
          setor_id: setorGmac.id,
          equipamento_solicitado: "Monitor",
          justificativa: "Preciso de um monitor adicional.",
        };
        await app.request("/portais/jtd/solicitacoes-equipamentos", {
          method: "POST",
          body: base,
          status: 400,
        });
        await app.request("/portais/jtd/solicitacoes-equipamentos", {
          method: "POST",
          body: { ...base, setor_id: setorJtd.id, colaborador_id: a.id },
          status: 403,
        });
        await app.request("/portais/jtd/solicitacoes-equipamentos", {
          method: "POST",
          session: acessoA.token,
          body: { ...base, setor_id: setorJtd.id, empresa_id: gmac.id },
          status: 400,
        });
        await app.request("/admin/colaboradores", {
          admin,
          method: "POST",
          body: {
            nome: "Cadastro inválido",
            email_corporativo: "teste@gmac.test",
            empresa_id: gmac.id,
            setor_id: setorJtd.id,
          },
          status: 400,
        });
        await app.request(
          `/admin/chamados?empresa_id=${gmac.id}&colaborador_id=${a.id}`,
          { admin, status: 400 },
        );
        await app.request("/portais/jtd/colaboradores?busca=Ana", {
          status: 401,
        });
        const names = await app.request(
          "/portais/jtd/colaboradores?busca=Ana",
          { session: acessoA.token },
        );
        assert.deepEqual(
          names.map((n) => n.id),
          [a.id],
        );
        assert.ok(!JSON.stringify(names).includes("email"));
      },
    );
    await t.test(
      "admin filtra empresas, colaborador e status num painel único",
      async () => {
        const all = await app.request("/admin/chamados", { admin });
        assert.equal(all.total, 4);
        const j = await app.request(`/admin/chamados?empresa_id=${jtd.id}`, {
          admin,
        });
        assert.equal(j.total, 1);
        assert.equal(j.chamados[0].empresa.nome, "JTD Transportes");
        const g = await app.request(
          `/admin/chamados?empresa_id=${gmac.id}&colaborador_id=${b.id}&status=Aberto`,
          { admin },
        );
        assert.equal(g.total, 1);
        const none = await app.request(
          `/admin/chamados?empresa_id=${gmac.id}&status=Fechado`,
          { admin },
        );
        assert.equal(none.total, 0);
        await app.request("/admin/chamados?empresa_id=999999", {
          admin,
          status: 400,
        });
      },
    );
    await t.test(
      "solicitações de equipamento também ficam separadas por empresa e dono",
      async () => {
        for (const [slug, session, setor] of [
          ["jtd", acessoA.token, setorJtd],
          ["gmac", acessoB.token, setorGmac],
        ])
          await app.request(`/portais/${slug}/solicitacoes-equipamentos`, {
            method: "POST",
            session,
            status: 201,
            body: {
              solicitante_nome: "Ana",
              solicitante_whatsapp: "11999999999",
              setor_id: setor.id,
              equipamento_solicitado: "Monitor",
              justificativa: "Preciso de um monitor para trabalhar.",
            },
          });
        assert.equal(
          (
            await app.request("/portais/jtd/solicitacoes-equipamentos", {
              session: acessoA.token,
            })
          ).length,
          1,
        );
        assert.equal(
          (
            await app.request("/portais/jtd/solicitacoes-equipamentos", {
              session: acessoC.token,
            })
          ).length,
          0,
        );
        assert.equal(
          (
            await app.request(
              `/admin/solicitacoes-equipamentos?empresa_id=${gmac.id}`,
              { admin },
            )
          ).length,
          1,
        );
        await app.request("/portais/gmac/solicitacoes-equipamentos", {
          session: acessoA.token,
          status: 401,
        });
      },
    );
    await t.test(
      "nome livre não identifica ninguém e não libera Meus Chamados",
      async () => {
        const guest = await app.request("/portais/jtd/chamados", {
          method: "POST",
          status: 201,
          body: {
            solicitante_nome: a.nome,
            solicitante_whatsapp: "11999999999",
            setor_id: setorJtd.id,
            titulo: "Chamado sem identificação",
            descricao: "Descrição do chamado aberto sem acesso identificado.",
          },
        });
        assert.equal(
          (
            await app.request("/portais/jtd/meus-chamados", {
              session: acessoA.token,
            })
          ).total,
          1,
        );
        await app.request(`/portais/jtd/chamados/${guest.protocolo}`, {
          session: acessoA.token,
          status: 404,
        });
        const record = (
          await app.db.query("SELECT id FROM chamados WHERE protocolo=$1", [
            guest.protocolo,
          ])
        ).rows[0];
        await app.request(`/admin/chamados/${record.id}/colaborador`, {
          admin,
          method: "PATCH",
          body: { colaborador_id: b.id },
          status: 400,
        });
        await app.request(`/admin/chamados/${record.id}/colaborador`, {
          admin,
          method: "PATCH",
          body: { colaborador_id: a.id },
        });
        assert.equal(
          (
            await app.request("/portais/jtd/meus-chamados", {
              session: acessoA.token,
            })
          ).total,
          2,
        );
      },
    );
    await t.test(
      "classificação é explícita e não altera registros de outras origens",
      async () => {
        await app.request("/admin/historico-pendente/classificar", {
          admin,
          method: "POST",
          body: {
            tipo: "chamados",
            ids: [1],
            empresa_id: jtd.id,
            setor_id: setorJtd.id,
          },
          status: 400,
        });
        await app.request("/admin/historico-pendente/classificar", {
          admin,
          method: "POST",
          body: {
            tipo: "chamados",
            ids: [1],
            empresa_id: jtd.id,
            setor_id: setorGmac.id,
            confirmado: true,
          },
          status: 400,
        });
        await app.request("/admin/historico-pendente/classificar", {
          admin,
          method: "POST",
          body: {
            tipo: "chamados",
            ids: [1],
            empresa_id: jtd.id,
            setor_id: setorJtd.id,
            confirmado: true,
          },
        });
        const old = (
          await app.db.query(
            "SELECT empresa_id,solicitante_cpf FROM chamados WHERE id=1",
          )
        ).rows[0];
        assert.equal(old.empresa_id, jtd.id);
        assert.equal(old.solicitante_cpf, "00000000000");
        assert.equal(
          (await app.db.query("SELECT empresa_id FROM chamados WHERE id=2"))
            .rows[0].empresa_id,
          null,
        );
        assert.equal(
          (await app.db.query("SELECT COUNT(*) FROM historico_chamados"))
            .rows[0].count > 0,
          true,
        );
        assert.equal(
          (await app.db.query("SELECT COUNT(*) FROM migracoes_deskio")).rows[0]
            .count,
          1,
        );
      },
    );
    await t.test(
      "rejeita arquivos impróprios e conserva o portal antigo como JTD",
      async () => {
        const invalid = new FormData();
        for (const [k, v] of Object.entries({
          solicitante_nome: "Teste",
          solicitante_whatsapp: "11999999999",
          setor_id: setorJtd.id,
          titulo: "Arquivo inválido",
          descricao: "Teste de bloqueio de arquivo inválido.",
        }))
          invalid.append(k, v);
        invalid.append(
          "prints",
          new Blob(["<svg onload='alert(1)'></svg>"], { type: "image/png" }),
          "falso.png",
        );
        const count = (await app.db.query("SELECT COUNT(*) FROM chamados"))
          .rows[0].count;
        await app.request("/portais/jtd/chamados", {
          method: "POST",
          body: invalid,
          status: 400,
        });
        assert.equal(
          (await app.db.query("SELECT COUNT(*) FROM chamados")).rows[0].count,
          count,
        );
        const idsJtd = new Set(
          (
            await app.db.query(
              "SELECT s.id FROM setores s JOIN empresas e ON e.id = s.empresa_id WHERE e.slug = 'jtd'",
            )
          ).rows.map((r) => r.id),
        );
        const setoresLegado = await app.request("/setores");
        assert.ok(setoresLegado.some((s) => s.id === setorJtd.id));
        assert.ok(setoresLegado.every((s) => idsJtd.has(s.id)));
        await app.request("/meus-chamados", {
          session: acessoB.token,
          status: 401,
        });
        await app.request("/portais/inexistente/chamados", { status: 404 });
      },
    );
    await t.test(
      "reiniciar preserva vínculos, prints, histórico e acessos",
      async () => {
        await app.restart();
        assert.equal(
          (
            await app.request("/portais/jtd/meus-chamados", {
              session: acessoA.token,
            })
          ).total,
          2,
        );
        assert.deepEqual(
          await app.request(`/portais/gmac/anexos/${anexoB.id}`, {
            session: acessoB.token,
            raw: true,
          }),
          png,
        );
        assert.equal(
          (await app.db.query("SELECT empresa_id FROM chamados WHERE id=2"))
            .rows[0].empresa_id,
          null,
        );
        const naoCadastrado = () =>
          app.emails.filter((e) => e.to.includes("nao-cadastrado@jtd.test"))
            .length;
        await app.request("/portais/jtd/acesso/solicitar", {
          method: "POST",
          status: 202,
          body: { email: "nao-cadastrado@jtd.test" },
        });
        assert.equal(naoCadastrado(), 0);
      },
    );
    await t.test(
      "links e sessões expiram e a desativação revoga o acesso",
      async () => {
        const hash = createHash("sha256").update(acessoC.token).digest("hex");
        await app.db.query(
          "UPDATE acessos_colaboradores SET expira_em = NOW() - INTERVAL '1 second' WHERE token_hash = $1",
          [hash],
        );
        await app.request("/portais/jtd/meus-chamados", {
          session: acessoC.token,
          status: 401,
        });
        await app.request("/portais/jtd/acesso/solicitar", {
          method: "POST",
          status: 202,
          body: { email: a.email_corporativo },
        });
        const emailToken = app.emails
          .filter((e) => e.to.includes(a.email_corporativo))
          .at(-1)
          .raw.replace(/=\r?\n/g, "")
          .replace(/=3D/g, "=")
          .match(/#token=([a-f0-9]{64})/)[1];
        await app.db.query(
          "UPDATE acessos_colaboradores SET expira_em = NOW() - INTERVAL '1 second' WHERE token_hash = $1",
          [createHash("sha256").update(emailToken).digest("hex")],
        );
        await app.request("/portais/jtd/acesso/confirmar", {
          method: "POST",
          body: { token: emailToken },
          status: 401,
        });
        await app.request(`/admin/colaboradores/${b.id}`, {
          admin,
          method: "PATCH",
          body: { ativo: false },
        });
        await app.request("/portais/gmac/meus-chamados", {
          session: acessoB.token,
          status: 401,
        });
        assert.equal(
          (
            await app.request(`/admin/chamados?empresa_id=${gmac.id}`, {
              admin,
            })
          ).total,
          1,
        );
      },
    );
  },
);
