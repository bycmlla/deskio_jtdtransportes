import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { SMTPServer } from "smtp-server";

export const backendDir = fileURLToPath(new URL("../", import.meta.url));
export async function freePort() {
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  return port;
}
export const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6X8AAAAASUVORK5CYII=",
  "base64",
);
export async function startDeskio({
  legacy = true,
  publicUrl = "http://localhost:3000",
} = {}) {
  const db = await PGlite.create(),
    dbPort = await freePort(),
    port = await freePort(),
    smtpPort = await freePort();
  if (legacy)
    await db.exec(`
    CREATE TABLE setores (id SERIAL PRIMARY KEY, nome VARCHAR(100) NOT NULL, ativo BOOLEAN DEFAULT TRUE, data_criacao TIMESTAMPTZ DEFAULT NOW(), data_atualizacao TIMESTAMPTZ DEFAULT NOW());
    INSERT INTO setores (nome) VALUES ('Setor antigo de origem desconhecida');
    CREATE TABLE chamados (id SERIAL PRIMARY KEY, protocolo VARCHAR(20) UNIQUE NOT NULL, empresa_nome VARCHAR(150) NOT NULL, empresa_documento VARCHAR(20) NOT NULL, setor_id INTEGER NOT NULL, solicitante_nome VARCHAR(100) NOT NULL, solicitante_cpf VARCHAR(11) NOT NULL, solicitante_whatsapp VARCHAR(20) NOT NULL, titulo VARCHAR(200) NOT NULL, descricao TEXT NOT NULL);
    INSERT INTO chamados (protocolo, empresa_nome, empresa_documento, setor_id, solicitante_nome, solicitante_cpf, solicitante_whatsapp, titulo, descricao) VALUES ('LEGADO-JTD','JTD Transportes LTDA','18.805.360/0001-26',1,'Pessoa antiga','00000000000','11999999999','Chamado legado JTD','Histórico a ser preservado'),('LEGADO-OUTRA','Outra empresa','00000000000000',1,'Pessoa antiga','11111111111','11999999999','Chamado de origem incerta','Histórico de outra empresa a preservar');
    CREATE TABLE solicitacoes_equipamentos (id SERIAL PRIMARY KEY, protocolo VARCHAR(20) NOT NULL UNIQUE, solicitante_nome VARCHAR(100) NOT NULL, solicitante_cpf VARCHAR(11) NOT NULL, solicitante_whatsapp VARCHAR(20) NOT NULL, setor_id INTEGER NOT NULL, equipamento_solicitado VARCHAR(150) NOT NULL, justificativa TEXT NOT NULL);
    INSERT INTO solicitacoes_equipamentos (protocolo,solicitante_nome,solicitante_cpf,solicitante_whatsapp,setor_id,equipamento_solicitado,justificativa) VALUES ('EQ-LEGADO','Pessoa antiga','00000000000','11999999999',1,'Monitor','Solicitação antiga preservada');
  `);
  const socket = new PGLiteSocketServer({
    db,
    host: "127.0.0.1",
    port: dbPort,
    maxConnections: 12,
  });
  await socket.start();
  const emails = [];
  const smtp = new SMTPServer({
    authOptional: true,
    disabledCommands: ["AUTH", "STARTTLS"],
    onData(stream, session, callback) {
      let raw = "";
      stream.on("data", (d) => {
        raw += d;
      });
      stream.on("end", () => {
        emails.push({ to: session.envelope.rcptTo.map((r) => r.address), raw });
        callback();
      });
    },
  });
  await new Promise((resolve) => smtp.listen(smtpPort, "127.0.0.1", resolve));
  let child,
    logs = "";
  function launch() {
    child = spawn(process.execPath, ["src/server.js"], {
      cwd: backendDir,
      windowsHide: true,
      env: {
        ...process.env,
        NODE_ENV: "test",
        DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres`,
        DB_SSL: "false",
        PORT: String(port),
        JWT_SECRET: "deskio-isolated-test-secret",
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: String(smtpPort),
        SMTP_SECURE: "false",
        SMTP_USER: "",
        RESEND_API_KEY: "",
        MAIL_FROM: "",
        SMTP_PASS: "",
        SMTP_FROM: "deskio@example.test",
        PUBLIC_APP_URL: publicUrl,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.on("data", (d) => {
      logs += d;
    });
    child.stderr.on("data", (d) => {
      logs += d;
    });
  }
  async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
      const done = once(child, "exit");
      child.kill();
      await done;
    }
  }
  const base = `http://127.0.0.1:${port}/api`;
  async function ready() {
    for (let n = 0; n < 200; n++) {
      if (child.exitCode !== null || logs.includes("Erro ao conectar no banco"))
        throw Error(logs);
      try {
        if (
          (await fetch(base + "/health", { signal: AbortSignal.timeout(500) }))
            .ok
        )
          return;
      } catch {}
      await delay(100);
    }
    throw Error("Backend não iniciou: " + logs);
  }
  let requestId = 0;
  async function request(
    path,
    {
      method = "GET",
      body,
      admin,
      session,
      status = 200,
      headers = {},
      raw = false,
    } = {},
  ) {
    const multipart = body instanceof FormData;
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(multipart ? {} : { "Content-Type": "application/json" }),
        ...(admin ? { Authorization: `Bearer ${admin}` } : {}),
        ...(session ? { "X-Portal-Session": session } : {}),
        "X-Forwarded-For": `10.2.${Math.floor(requestId / 250)}.${(++requestId % 250) + 1}`,
        ...headers,
      },
      body: body ? (multipart ? body : JSON.stringify(body)) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    const data = raw
      ? Buffer.from(await response.arrayBuffer())
      : response.status === 204
        ? null
        : await response.json();
    assert.equal(
      response.status,
      status,
      `${method} ${path}: ${raw ? response.status : JSON.stringify(data)}\n${logs}`,
    );
    return data;
  }
  async function close() {
    await stop();
    await socket.stop();
    await new Promise((resolve) => smtp.close(resolve));
    await db.close();
  }
  launch();
  try {
    await ready();
  } catch (e) {
    await close();
    throw e;
  }
  async function restart() {
    await stop();
    logs = "";
    launch();
    await ready();
  }
  async function access(slug, email) {
    // Filtra pelo destinatário: avisos de chamados chegam em segundo plano.
    const recebidos = () => emails.filter((e) => e.to.includes(email));
    const before = recebidos().length;
    await request(`/portais/${slug}/acesso/solicitar`, {
      method: "POST",
      body: { email },
      status: 202,
    });
    assert.equal(recebidos().length, before + 1);
    const source = recebidos()
      .at(-1)
      .raw.replace(/=\r?\n/g, "")
      .replace(/=3D/g, "=");
    const token = source.match(/#token=([a-f0-9]{64})/)?.[1];
    assert.ok(token, "E-mail deve conter link de acesso");
    const result = await request(`/portais/${slug}/acesso/confirmar`, {
      method: "POST",
      body: { token },
    });
    return { ...result, emailToken: token };
  }
  return {
    db,
    base,
    port,
    request,
    close,
    restart,
    emails,
    access,
    logs: () => logs,
  };
}
export async function seedCompanies(app) {
  const admin = (
    await app.request("/admin/login", {
      method: "POST",
      body: { email: "admin@helpdesk.com", senha: "admin123" },
    })
  ).token;
  const companies = await app.request("/admin/empresas", { admin });
  const jtd = companies.find((e) => e.slug === "jtd"),
    gmac = companies.find((e) => e.slug === "gmac");
  const setorJtd = await app.request("/admin/setores", {
    admin,
    method: "POST",
    status: 201,
    body: { empresa_id: jtd.id, nome: "Operações JTD" },
  });
  const setorGmac = await app.request("/admin/setores", {
    admin,
    method: "POST",
    status: 201,
    body: { empresa_id: gmac.id, nome: "Operações GMAC" },
  });
  const a = await app.request("/admin/colaboradores", {
    admin,
    method: "POST",
    status: 201,
    body: {
      nome: "Ana Colaboradora",
      email_corporativo: "ana@jtd.test",
      empresa_id: jtd.id,
      setor_id: setorJtd.id,
    },
  });
  const b = await app.request("/admin/colaboradores", {
    admin,
    method: "POST",
    status: 201,
    body: {
      nome: "Ana Colaboradora",
      email_corporativo: "ana@gmac.test",
      empresa_id: gmac.id,
      setor_id: setorGmac.id,
    },
  });
  const c = await app.request("/admin/colaboradores", {
    admin,
    method: "POST",
    status: 201,
    body: {
      nome: "Bruno Colaborador",
      email_corporativo: "bruno@jtd.test",
      empresa_id: jtd.id,
      setor_id: setorJtd.id,
    },
  });
  return { admin, jtd, gmac, setorJtd, setorGmac, a, b, c };
}
