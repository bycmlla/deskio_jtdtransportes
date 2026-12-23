import api from "../services/api";

// Erros que não chegaram ao backend são enviados para o log dele. Se o envio
// também falhar (sem internet, por exemplo), ficam guardados no navegador e
// são reenviados na próxima vez que o Deskio abrir ou a conexão voltar.
const CHAVE = "deskio_erros_pendentes";
const MAXIMO = 20;
let enviando = false;

const endereco = () =>
  `${String(api.defaults.baseURL).replace(/\/$/, "")}/erros-cliente`;

function ler() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) || [];
  } catch {
    return [];
  }
}
function salvar(lista) {
  try {
    if (lista.length) localStorage.setItem(CHAVE, JSON.stringify(lista));
    else localStorage.removeItem(CHAVE);
  } catch {
    // Armazenamento indisponível: o erro continua visível na tela.
  }
}

export async function enviarErrosPendentes() {
  if (enviando) return;
  enviando = true;
  try {
    const pendentes = ler();
    while (pendentes.length) {
      const resposta = await fetch(endereco(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendentes[0]),
        keepalive: true,
      });
      // 429: limite de envios; tenta de novo mais tarde.
      if (!resposta.ok && resposta.status !== 400) break;
      pendentes.shift();
      salvar(pendentes);
    }
  } catch {
    // Continua sem conexão: os erros ficam guardados para a próxima tentativa.
  } finally {
    enviando = false;
  }
}

export function reportarErro(erro, acao, mensagem) {
  const config = erro?.config || {};
  const item = {
    quando: new Date().toISOString(),
    acao,
    mensagem,
    detalhe: erro?.message,
    codigo: erro?.code,
    status: erro?.response?.status,
    requisicao: config.url
      ? `${String(config.method || "get").toUpperCase()} ${String(config.baseURL || "").replace(/\/$/, "")}/${String(config.url).replace(/^\//, "").split("?")[0]}`
      : undefined,
    pagina: window.location.pathname,
    online: String(navigator.onLine),
    navegador: navigator.userAgent,
  };
  salvar([...ler(), item].slice(-MAXIMO));
  enviarErrosPendentes();
}

window.addEventListener("online", enviarErrosPendentes);
