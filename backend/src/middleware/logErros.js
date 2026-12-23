// Registra no log toda requisição que falha, inclusive as que não passam pelo
// tratador de erros (limite de envios, rota inexistente, conexão interrompida).
// A query string fica de fora porque pode conter nomes buscados.
export function registrarFalhas(req, res, next) {
  const inicio = Date.now();
  const rota = () => `${req.method} ${req.baseUrl}${req.path}`;
  res.on("finish", () => {
    if (res.statusCode < 400) return;
    const detalhe = res.locals.erro ? ` | ${res.locals.erro}` : "";
    console.error(
      `[falha] ${rota()} -> ${res.statusCode} (${Date.now() - inicio} ms) ip=${req.ip}${detalhe}`,
    );
  });
  res.on("close", () => {
    if (res.writableFinished) return;
    console.error(
      `[falha] ${rota()} -> conexão encerrada antes da resposta (${Date.now() - inicio} ms) ip=${req.ip}`,
    );
  });
  next();
}

const umaLinha = (valor, max = 300) =>
  String(valor ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

// Erros que aconteceram no navegador sem chegar ao backend (rede, proxy,
// arquivo ilegível). O front envia depois, assim que conseguir.
export function receberErroCliente(req, res) {
  const b = req.body || {};
  const campos = {
    quando: umaLinha(b.quando, 40),
    acao: umaLinha(b.acao),
    mensagem: umaLinha(b.mensagem, 500),
    detalhe: umaLinha(b.detalhe),
    codigo: umaLinha(b.codigo, 60),
    status: umaLinha(b.status, 10),
    requisicao: umaLinha(b.requisicao),
    pagina: umaLinha(b.pagina),
    online: umaLinha(b.online, 5),
    navegador: umaLinha(b.navegador),
  };
  const linha = Object.entries(campos)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
    .join(" ");
  console.error(`[erro-cliente] ip=${req.ip} ${linha}`);
  res.status(204).end();
}
