import { randomBytes } from "node:crypto";
import { Op, fn, literal, where as sqlWhere } from "sequelize";
import multer from "multer";
import { emailConfigurado, enviarEmail } from "../services/email.js";
import { notificarNovoChamado } from "../services/notificacoes.js";
import sequelize from "../database.js";
import {
  Colaborador,
  AcessoColaborador,
  Setor,
  Chamado,
  HistoricoChamado,
  AnexoChamado,
  SolicitacaoEquipamento,
  UsuarioAdmin,
} from "../models/index.js";
import {
  hashToken,
  httpError,
  dadosSolicitante,
} from "../middleware/portal.js";
import { gerarProtocolo } from "../utils/protocolo.js";

export const receberPrints = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 3,
    fileSize: 5 * 1024 * 1024,
    fields: 16,
    fieldSize: 20000,
    parts: 20,
  },
}).array("prints", 3);

function tipoImagem(buffer) {
  if (
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return "image/png";
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255)
    return "image/jpeg";
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  )
    return "image/webp";
  throw httpError(
    400,
    "Anexe apenas prints PNG, JPEG ou WebP, com até 5 MB cada.",
  );
}
const publicColaborador = (c) => ({
  id: c.id,
  nome: c.nome,
  setor_id: c.setor_id,
  empresa_id: c.empresa_id,
});
const ownWhere = (req) => ({
  empresa_id: req.empresa.id,
  colaborador_id: req.colaborador.id,
});
const text = (value, min, max, label) => {
  const result = String(value || "").trim();
  if (result.length < min || result.length > max)
    throw httpError(400, `${label}: informe entre ${min} e ${max} caracteres.`);
  return result;
};

export async function metadados(req, res) {
  res.json({
    id: req.empresa.id,
    slug: req.empresa.slug,
    nome: req.empresa.nome,
  });
}
const ordemAlfabetica = new Intl.Collator("pt-BR", { sensitivity: "base" });
export async function setores(req, res) {
  const lista = await Setor.findAll({
    where: { empresa_id: req.empresa.id, ativo: true },
    attributes: ["id", "nome"],
  });
  // Ordena em JS: a collation do banco varia entre ambientes (ex.: Alpine).
  res.json(lista.sort((a, b) => ordemAlfabetica.compare(a.nome, b.nome)));
}
export async function sessao(req, res) {
  res.json({
    colaborador: req.colaborador ? publicColaborador(req.colaborador) : null,
  });
}
export async function nomes(req, res) {
  const busca = String(req.query.busca || "").trim();
  if (busca.length < 2) return res.json([]);
  res.json(
    await Colaborador.findAll({
      where: {
        empresa_id: req.empresa.id,
        ativo: true,
        nome: { [Op.iLike]: `%${busca.slice(0, 100)}%` },
      },
      attributes: ["id", "nome", "setor_id"],
      order: [
        ["nome", "ASC"],
        ["id", "ASC"],
      ],
      limit: 20,
    }),
  );
}
export async function solicitarAcesso(req, res) {
  if (!emailConfigurado() || !process.env.PUBLIC_APP_URL)
    throw httpError(
      503,
      "O envio de acesso por e-mail ainda não foi configurado pelo administrador.",
    );
  const email = String(req.body.email || "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw httpError(400, "Informe seu e-mail corporativo.");
  const colaborador = await Colaborador.findOne({
    where: {
      empresa_id: req.empresa.id,
      email_corporativo: email,
      ativo: true,
    },
  });
  if (colaborador) {
    const token = randomBytes(32).toString("hex");
    const registro = await AcessoColaborador.create({
      empresa_id: req.empresa.id,
      colaborador_id: colaborador.id,
      token_hash: hashToken(token),
      finalidade: "email",
      expira_em: new Date(Date.now() + 15 * 60 * 1000),
    });
    const appUrl = process.env.PUBLIC_APP_URL.replace(/\/$/, "");
    const link = `${appUrl}/${req.empresa.slug}/acesso#token=${token}`;
    try {
      await enviarEmail({
        to: colaborador.email_corporativo,
        subject: `Seu acesso ao Deskio - ${req.empresa.nome}`,
        text: `Olá, ${colaborador.nome}.\n\nConfirme seu acesso ao Deskio - ${req.empresa.nome}:\n${link}\n\nO link pode ser usado uma vez, por 15 minutos. Se você não solicitou este acesso, ignore esta mensagem.`,
      });
    } catch {
      await registro.destroy();
      throw httpError(
        503,
        "Não foi possível enviar o e-mail agora. Tente novamente mais tarde.",
      );
    }
  }
  res.status(202).json({
    message:
      "Se o e-mail estiver cadastrado nesta empresa, você receberá um link de acesso. Verifique também o spam.",
  });
}
export async function confirmarAcesso(req, res) {
  const token = String(req.body.token || "");
  if (!/^[a-f0-9]{64}$/.test(token))
    throw httpError(401, "Link inválido ou expirado.");
  const sessionToken = randomBytes(32).toString("hex");
  const result = await sequelize.transaction(async (transaction) => {
    const acesso = await AcessoColaborador.findOne({
      where: {
        empresa_id: req.empresa.id,
        token_hash: hashToken(token),
        finalidade: "email",
        usado_em: null,
        expira_em: { [Op.gt]: new Date() },
      },
      transaction,
    });
    if (!acesso) throw httpError(401, "Link inválido ou expirado.");
    const colaborador = await Colaborador.findOne({
      where: {
        id: acesso.colaborador_id,
        empresa_id: req.empresa.id,
        ativo: true,
      },
      transaction,
    });
    if (!colaborador) throw httpError(401, "Colaborador indisponível.");
    const [consumidos] = await AcessoColaborador.update(
      { usado_em: new Date() },
      { where: { id: acesso.id, usado_em: null }, transaction },
    );
    if (consumidos !== 1) throw httpError(401, "Link já utilizado.");
    await AcessoColaborador.create(
      {
        empresa_id: req.empresa.id,
        colaborador_id: colaborador.id,
        token_hash: hashToken(sessionToken),
        finalidade: "sessao",
        expira_em: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
      { transaction },
    );
    return publicColaborador(colaborador);
  });
  res
    .set("Cache-Control", "no-store")
    .json({ token: sessionToken, colaborador: result });
}
export async function encerrarSessao(req, res) {
  await AcessoColaborador.destroy({
    where: {
      empresa_id: req.empresa.id,
      token_hash: hashToken(req.get("X-Portal-Session") || ""),
      finalidade: "sessao",
    },
  });
  res.sendStatus(204);
}
export async function criarChamado(req, res) {
  const solicitante = await dadosSolicitante(req);
  const titulo = text(req.body.titulo, 5, 200, "Título");
  const descricao = text(req.body.descricao, 10, 20000, "Descrição");
  const prioridade = req.body.prioridade || "Baixa";
  if (!["Baixa", "Média", "Alta"].includes(prioridade))
    throw httpError(400, "Prioridade inválida.");
  const prints = (req.files || []).map((file) => ({
    nome: file.originalname.replace(/[\r\n\\/]/g, "_").slice(0, 255),
    tipo: tipoImagem(file.buffer),
    tamanho: file.size,
    conteudo: file.buffer,
  }));
  const protocolo = await gerarProtocolo();
  const chamado = await sequelize.transaction(async (transaction) => {
    const registro = await Chamado.create(
      {
        ...solicitante,
        empresa_nome: req.empresa.nome,
        empresa_documento: req.empresa.documento,
        titulo,
        descricao,
        prioridade,
        protocolo,
      },
      { transaction },
    );
    await HistoricoChamado.create(
      {
        chamado_id: registro.id,
        tipo_evento: "criacao",
        descricao: "Chamado criado no portal da empresa",
        prioridade,
      },
      { transaction },
    );
    for (const print of prints)
      await AnexoChamado.create(
        { ...print, empresa_id: req.empresa.id, chamado_id: registro.id },
        { transaction },
      );
    return registro;
  });
  // Enviado em segundo plano para não atrasar a resposta ao solicitante.
  Setor.findByPk(chamado.setor_id, { attributes: ["nome"] })
    .catch(() => null)
    .then((setor) =>
      notificarNovoChamado({
        id: chamado.id,
        protocolo,
        empresa: req.empresa.nome,
        titulo,
        descricao,
        prioridade,
        solicitante: chamado.solicitante_nome,
        whatsapp: chamado.solicitante_whatsapp,
        setor: setor?.nome,
        prints: prints.length,
      }),
    );
  // Nenhum token de leitura é concedido só por saber nome, telefone ou protocolo.
  res.status(201).json({
    protocolo,
    titulo,
    prioridade,
    status: chamado.status,
    empresa: req.empresa.nome,
    prints: prints.length,
    solicitante_nome: chamado.solicitante_nome,
  });
}
export async function chamadosEmpresa(req, res) {
  const page = Number(req.query.page || 1);
  const nome = String(req.query.solicitante || "").trim();
  const status = req.query.status || "abertos";
  const situacoes = {
    abertos: ["Aberto", "Em andamento"],
    resolvidos: ["Fechado"],
    Aberto: ["Aberto"],
    "Em andamento": ["Em andamento"],
    Fechado: ["Fechado"],
    todos: null,
  };
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 1000000 ||
    nome.length > 100
  )
    throw httpError(
      400,
      "Informe uma página válida e um nome de até 100 caracteres.",
    );
  if (!Object.hasOwn(situacoes, status))
    throw httpError(400, "Situação inválida.");
  // O escopo vem exclusivamente da empresa resolvida pela rota do portal.
  const where = { empresa_id: req.empresa.id };
  if (situacoes[status]) where.status = { [Op.in]: situacoes[status] };
  if (nome) {
    const busca = nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    const marcas = Array.from({ length: 0x70 }, (_, i) =>
      String.fromCharCode(0x300 + i),
    ).join("");
    const nomeSemAcentos = fn(
      "lower",
      fn(
        "translate",
        literal('normalize("solicitante_nome", NFD)'),
        marcas,
        "",
      ),
    );
    // strpos procura texto literal, inclusive nomes contendo % ou _, sem SQL dinâmico.
    where[Op.and] = sqlWhere(fn("strpos", nomeSemAcentos, busca), {
      [Op.gt]: 0,
    });
  }
  const result = await Chamado.findAndCountAll({
    where,
    attributes: [
      "protocolo",
      "solicitante_nome",
      "titulo",
      "status",
      "data_abertura",
      "data_atualizacao",
    ],
    order: [
      ["data_abertura", "DESC"],
      ["id", "DESC"],
    ],
    limit: 20,
    offset: (page - 1) * 20,
  });
  res.json({ chamados: result.rows, total: result.count, pagina: page });
}

export async function meusChamados(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1),
    limit = 20;
  const where = ownWhere(req);
  if (req.query.status) {
    if (!["Aberto", "Em andamento", "Fechado"].includes(req.query.status))
      throw httpError(400, "Status inválido.");
    where.status = req.query.status;
  }
  const result = await Chamado.findAndCountAll({
    where,
    attributes: [
      "protocolo",
      "titulo",
      "status",
      "prioridade",
      "data_abertura",
    ],
    order: [["data_abertura", "DESC"]],
    limit,
    offset: (page - 1) * limit,
  });
  res.json({ chamados: result.rows, total: result.count, pagina: page });
}
export async function detalhesChamado(req, res) {
  const chamado = await Chamado.findOne({
    where: { ...ownWhere(req), protocolo: req.params.protocolo },
    attributes: [
      "id",
      "protocolo",
      "titulo",
      "descricao",
      "status",
      "prioridade",
      "solicitante_nome",
      "data_abertura",
      "data_fechamento",
    ],
    include: [
      { model: Setor, as: "setor", attributes: ["nome"] },
      { model: UsuarioAdmin, as: "tecnico", attributes: ["nome"] },
      {
        model: AnexoChamado,
        as: "anexos",
        attributes: ["id", "nome", "tipo", "tamanho"],
      },
    ],
  });
  if (!chamado) throw httpError(404, "Chamado não encontrado.");
  res.json(chamado);
}
export async function baixarAnexo(req, res) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      req.params.id,
    )
  )
    throw httpError(404, "Anexo não encontrado.");
  const where = req.empresa
    ? { id: req.params.id, empresa_id: req.empresa.id }
    : { id: req.params.id };
  const anexo = await AnexoChamado.unscoped().findOne({
    where,
    include: [
      {
        model: Chamado,
        as: "chamado",
        ...(req.empresa ? { where: ownWhere(req), required: true } : {}),
      },
    ],
  });
  if (!anexo || (req.empresa && anexo.empresa_id !== anexo.chamado.empresa_id))
    throw httpError(404, "Anexo não encontrado.");
  res
    .set({
      "Content-Type": anexo.tipo,
      "Content-Length": String(anexo.tamanho),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(anexo.nome)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    })
    .send(anexo.conteudo);
}
export async function solicitarEquipamento(req, res) {
  const solicitante = await dadosSolicitante(req);
  const registro = await SolicitacaoEquipamento.create({
    ...solicitante,
    protocolo: `EQ${randomBytes(8).toString("hex").toUpperCase()}`,
    equipamento_solicitado: text(
      req.body.equipamento_solicitado,
      2,
      150,
      "Equipamento",
    ),
    justificativa: text(req.body.justificativa, 10, 20000, "Justificativa"),
    observacoes: String(req.body.observacoes || "").slice(0, 20000) || null,
  });
  res.status(201).json({
    protocolo: registro.protocolo,
    status: registro.status,
    equipamento_solicitado: registro.equipamento_solicitado,
  });
}
export async function minhasSolicitacoes(req, res) {
  const rows = await SolicitacaoEquipamento.findAll({
    where: ownWhere(req),
    attributes: [
      "protocolo",
      "equipamento_solicitado",
      "status",
      "data_solicitacao",
    ],
    order: [["data_solicitacao", "DESC"]],
    limit: 100,
  });
  res.json(rows);
}
