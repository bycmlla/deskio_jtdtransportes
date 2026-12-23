import { reportarErro } from "./reportarErro";

// Monta a mensagem de erro exibida na tela, sempre com a causa:
// o texto do backend, o código HTTP ou o tipo de falha de rede.
export function mensagemErro(erro, acao) {
  console.error(acao, erro);
  const resposta = erro?.response;
  // O backend já registra no log os erros que ele mesmo respondeu.
  if (resposta?.data?.error) return resposta.data.error;
  let mensagem;
  if (resposta)
    mensagem = `${acao} O servidor respondeu com erro ${resposta.status}${resposta.statusText ? ` (${resposta.statusText})` : ""}.`;
  else if (erro?.code === "ECONNABORTED" || erro?.code === "ETIMEDOUT")
    mensagem = `${acao} O servidor demorou demais para responder (${erro.code}).`;
  else if (erro?.request)
    mensagem = `${acao} Sem resposta do servidor (${erro.code || "falha de rede"}): verifique a conexão com a internet. Se anexou arquivos, selecione-os de novo, pois podem ter sido movidos ou alterados.`;
  else mensagem = `${acao} ${erro?.message || "Erro desconhecido."}`;
  reportarErro(erro, acao, mensagem);
  return mensagem;
}
