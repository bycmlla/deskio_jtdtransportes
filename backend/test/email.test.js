import assert from "node:assert/strict";
import { test } from "node:test";
import { emailConfigurado, enviarEmail } from "../src/services/email.js";

test("envio por HTTPS usa o remetente cadastrado e não depende de SMTP", async () => {
  const env = {
    RESEND_API_KEY: "test-key",
    MAIL_FROM: "Deskio <deskio@example.test>",
  };
  assert.equal(emailConfigurado(env), true);
  let request;
  await enviarEmail(
    { to: "pessoa@example.test", subject: "Acesso", text: "Link individual" },
    {
      env,
      fetchFn: async (url, config) => {
        request = { url, config };
        return { ok: true };
      },
    },
  );
  assert.equal(request.url, "https://api.resend.com/emails");
  assert.equal(request.config.headers.Authorization, "Bearer test-key");
  assert.deepEqual(JSON.parse(request.config.body), {
    from: env.MAIL_FROM,
    to: ["pessoa@example.test"],
    subject: "Acesso",
    text: "Link individual",
  });
});

test("falha do provedor não é confundida com entrega e configuração ausente é detectada", async () => {
  assert.equal(emailConfigurado({}), false);
  await assert.rejects(
    enviarEmail(
      { to: "pessoa@example.test", subject: "Acesso", text: "Link" },
      {
        env: { RESEND_API_KEY: "test-key", MAIL_FROM: "deskio@example.test" },
        fetchFn: async () =>
          Response.json({ message: "Domain not verified" }, { status: 403 }),
      },
    ),
    /recusou.*403.*Domain not verified/,
  );
  await assert.rejects(
    enviarEmail(
      { to: "pessoa@example.test", subject: "Acesso", text: "Link" },
      {
        env: { RESEND_API_KEY: "test-key", MAIL_FROM: "deskio@example.test" },
        fetchFn: async () => new Response("indisponível", { status: 502 }),
      },
    ),
    /recusou.*502.*sem detalhes/,
  );
});
