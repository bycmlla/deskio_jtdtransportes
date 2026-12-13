import { emailConfigurado, enviarEmail } from "./email.js";

export const DESTINO_PADRAO_CHAMADOS = "jtdtransporteltda@gmail.com";

export function destinoNotificacaoChamados(env = process.env) {
  return (env.NOTIFICACAO_CHAMADOS_EMAIL ?? DESTINO_PADRAO_CHAMADOS).trim();
}

const umaLinha = (valor) => String(valor ?? "").replace(/\s+/g, " ").trim();

export function mensagemNovoChamado(
  { id, protocolo, empresa, titulo, descricao, prioridade, solicitante, whatsapp, setor, prints },
  env = process.env,
) {
  const appUrl = (env.PUBLIC_APP_URL || "").replace(/\/$/, "");
  const linhas = [
    "Um novo chamado foi aberto no Deskio.",
    "",
    `Protocolo: ${protocolo}`,
    `Empresa: ${empresa}`,
    `Setor: ${setor || "-"}`,
    `Solicitante: ${solicitante}`,
    `WhatsApp: ${whatsapp}`,
    `Prioridade: ${prioridade}`,
    `Prints anexados: ${prints}`,
    "",
    `Título: ${titulo}`,
    "",
    "Descrição:",
    descricao,
  ];
  if (appUrl)
    linhas.push("", `Ver no painel: ${appUrl}/admin/chamados/${id}`);
  return {
    // O protocolo evita que o Gmail agrupe chamados com o mesmo título.
    subject: umaLinha(
      `Novo chamado de ${solicitante}: ${titulo} (${protocolo})`,
    ),
    text: linhas.join("\n"),
  };
}

// Não lança erro: a abertura do chamado não depende da entrega do aviso.
export async function notificarNovoChamado(dados, { env = process.env } = {}) {
  const to = destinoNotificacaoChamados(env);
  if (!to || !emailConfigurado(env)) return false;
  try {
    await enviarEmail({ to, ...mensagemNovoChamado(dados, env) }, { env });
    return true;
  } catch (error) {
    console.error(
      `Falha ao enviar aviso do chamado ${dados.protocolo}:`,
      error.message,
    );
    return false;
  }
}
