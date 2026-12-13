import nodemailer from "nodemailer";

export function emailConfigurado(env = process.env) {
  return Boolean(
    (env.MAIL_FROM || env.SMTP_FROM) && (env.RESEND_API_KEY || env.SMTP_HOST),
  );
}

export async function enviarEmail(
  message,
  { env = process.env, fetchFn = fetch } = {},
) {
  const from = env.MAIL_FROM || env.SMTP_FROM;
  // HTTPS funciona também em ambientes que bloqueiam as portas SMTP.
  if (env.RESEND_API_KEY) {
    const response = await fetchFn("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      // O motivo (ex.: domínio não verificado) aparece apenas nos logs.
      const motivo = await response
        .json()
        .then((erro) => erro?.message)
        .catch(() => null);
      throw new Error(
        `O provedor recusou o envio do e-mail (HTTP ${response.status}): ${motivo || "sem detalhes"}`,
      );
    }
    return;
  }
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === "true",
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    ...(env.SMTP_USER
      ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } }
      : {}),
  });
  try {
    await transport.sendMail({ ...message, from });
  } finally {
    transport.close();
  }
}
