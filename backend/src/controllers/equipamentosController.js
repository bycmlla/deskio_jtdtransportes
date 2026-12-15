import { Op } from "sequelize";
import sequelize from "../database.js";
import {
  CategoriaEquipamento,
  Equipamento,
  EquipamentoAlocado,
  HistoricoEquipamento,
  Setor,
  SolicitacaoEquipamento,
  UsuarioAdmin,
} from "../models/index.js";

const STATUS_EQUIPAMENTO = [
  "Disponível",
  "Alocado",
  "Em manutenção",
  "Danificado",
  "Baixado",
];

const STATUS_SOLICITACAO = [
  "Pendente",
  "Aprovada",
  "Recusada",
  "Entregue",
  "Cancelada",
];

const STATUS_DEVOLUCAO = ["Disponível", "Em manutenção", "Danificado"];

const CATEGORIAS_PADRAO = [
  "Mouse",
  "Teclado",
  "Monitor",
  "Notebook",
  "Desktop",
  "Headset",
  "Carregador",
  "Cabos",
];

const CATEGORIAS_COMPUTADOR = ["Notebook", "Desktop"];

function normalizarVazio(valor) {
  const texto = String(valor || "").trim();
  return texto || null;
}

function normalizarDataCompra(valor) {
  const data = normalizarVazio(valor);
  if (!data) return null;

  const match = data.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    const erro = new Error(
      "Data de compra inválida. Use o formato YYYY-MM-DD.",
    );
    erro.statusCode = 400;
    throw erro;
  }

  const [, ano, mes, dia] = match;
  const anoNumero = Number(ano);
  const mesNumero = Number(mes);
  const diaNumero = Number(dia);
  const dataUtc = new Date(Date.UTC(anoNumero, mesNumero - 1, diaNumero));

  const dataValida =
    dataUtc.getUTCFullYear() === anoNumero &&
    dataUtc.getUTCMonth() === mesNumero - 1 &&
    dataUtc.getUTCDate() === diaNumero;

  if (!dataValida) {
    const erro = new Error(
      "Data de compra inválida. Use o formato YYYY-MM-DD.",
    );
    erro.statusCode = 400;
    throw erro;
  }

  return `${ano}-${mes}-${dia}`;
}

function ehCategoriaComputador(categoria) {
  return CATEGORIAS_COMPUTADOR.includes(String(categoria || "").trim());
}

// Os computadores cadastrados antes do campo "Computador novo" eram todos
// usados: ficam marcados como tal e perdem a data de compra preenchida.
export async function marcarComputadoresAntigosComoUsados() {
  await Equipamento.update(
    { computador_novo: false, data_compra: null },
    {
      where: {
        computador_novo: null,
        categoria: { [Op.in]: CATEGORIAS_COMPUTADOR },
      },
    },
  );
}

async function garantirCategoriasPadrao() {
  await Promise.all(
    CATEGORIAS_PADRAO.map((nome) =>
      CategoriaEquipamento.findOrCreate({
        where: { nome },
        defaults: {
          nome,
          ativo: true,
          data_criacao: new Date(),
          data_atualizacao: new Date(),
        },
      }),
    ),
  );
}

async function registrarHistorico({
  equipamento_id,
  solicitacao_id = null,
  alocacao_id = null,
  usuario_id = null,
  tipo_evento,
  descricao,
  dados = null,
  transaction,
}) {
  return HistoricoEquipamento.create(
    {
      equipamento_id,
      solicitacao_id,
      alocacao_id,
      usuario_id,
      tipo_evento,
      descricao,
      dados,
      data_evento: new Date(),
    },
    { transaction },
  );
}

function montarPayloadEquipamento(body) {
  const codigoIdentificador = normalizarVazio(
    body.codigo_identificador || body.numero_serie || body.patrimonio,
  );
  const quantidade = codigoIdentificador ? 1 : Number(body.quantidade || 1);
  const categoria = String(body.categoria || "").trim();
  const computador = ehCategoriaComputador(categoria);
  const computadorNovo =
    computador && typeof body.computador_novo === "boolean"
      ? body.computador_novo
      : null;
  const semDominio = computador && body.sem_dominio === true;

  return {
    nome: String(body.nome || "").trim(),
    categoria,
    codigo_identificador: codigoIdentificador,
    numero_serie: null,
    patrimonio: null,
    computador_novo: computadorNovo,
    data_compra:
      computadorNovo === false ? null : normalizarDataCompra(body.data_compra),
    quantidade: Number.isFinite(quantidade) && quantidade > 0 ? quantidade : 1,
    status: body.status || "Disponível",
    setor_id: computador ? normalizarVazio(body.setor_id) : null,
    usuario: computador ? normalizarVazio(body.usuario) : null,
    ip: computador ? normalizarVazio(body.ip) : null,
    estacao: computador && !semDominio ? normalizarVazio(body.estacao) : null,
    sem_dominio: semDominio,
    processador: computador ? normalizarVazio(body.processador) : null,
    geracao: computador ? normalizarVazio(body.geracao) : null,
    ssd: computador ? normalizarVazio(body.ssd) : null,
    ram: computador ? normalizarVazio(body.ram) : null,
    observacoes: normalizarVazio(body.observacoes),
    data_atualizacao: new Date(),
  };
}

export async function listarCategoriasEquipamentos(req, res) {
  try {
    await garantirCategoriasPadrao();

    const categorias = await CategoriaEquipamento.findAll({
      where: { ativo: true },
      order: [["nome", "ASC"]],
    });

    return res.json(categorias);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function criarCategoriaEquipamento(req, res) {
  try {
    const nome = String(req.body?.nome || "").trim();
    if (!nome) {
      return res.status(400).json({ error: "Nome da categoria é obrigatório" });
    }

    const [categoria, criada] = await CategoriaEquipamento.findOrCreate({
      where: { nome },
      defaults: {
        nome,
        ativo: true,
        data_criacao: new Date(),
        data_atualizacao: new Date(),
      },
    });

    if (!criada && !categoria.ativo) {
      await categoria.update({ ativo: true, data_atualizacao: new Date() });
    }

    return res.status(criada ? 201 : 200).json(categoria);
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError") {
      return res.status(400).json({ error: "Categoria já cadastrada" });
    }

    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function listarEquipamentos(req, res) {
  try {
    const { id, status, categoria, busca } = req.query;
    const where = {};

    if (id) where.id = id;
    if (status) where.status = status;
    if (categoria) where.categoria = categoria;
    if (busca) {
      where[Op.or] = [
        { nome: { [Op.iLike]: `%${busca}%` } },
        { categoria: { [Op.iLike]: `%${busca}%` } },
        { codigo_identificador: { [Op.iLike]: `%${busca}%` } },
        { numero_serie: { [Op.iLike]: `%${busca}%` } },
        { patrimonio: { [Op.iLike]: `%${busca}%` } },
        { usuario: { [Op.iLike]: `%${busca}%` } },
        { ip: { [Op.iLike]: `%${busca}%` } },
        { estacao: { [Op.iLike]: `%${busca}%` } },
      ];
    }

    const equipamentos = await Equipamento.findAll({
      where,
      include: [{ model: Setor, as: "setor", attributes: ["id", "nome"] }],
      order: [
        ["status", "ASC"],
        ["nome", "ASC"],
      ],
    });

    return res.json(equipamentos);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function listarComputadores(req, res) {
  try {
    const { id, busca, status } = req.query;
    const where = {
      categoria: { [Op.in]: CATEGORIAS_COMPUTADOR },
    };

    if (id) where.id = id;
    if (status) where.status = status;
    if (busca) {
      where[Op.or] = [
        { nome: { [Op.iLike]: `%${busca}%` } },
        { codigo_identificador: { [Op.iLike]: `%${busca}%` } },
        { usuario: { [Op.iLike]: `%${busca}%` } },
        { ip: { [Op.iLike]: `%${busca}%` } },
        { estacao: { [Op.iLike]: `%${busca}%` } },
        { processador: { [Op.iLike]: `%${busca}%` } },
      ];
    }

    const computadores = await Equipamento.findAll({
      where,
      include: [{ model: Setor, as: "setor", attributes: ["id", "nome"] }],
      order: [
        ["categoria", "ASC"],
        ["nome", "ASC"],
      ],
    });

    return res.json(computadores);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function criarEquipamento(req, res) {
  const transaction = await sequelize.transaction();

  try {
    const payload = montarPayloadEquipamento(req.body);

    if (!payload.nome || !payload.categoria) {
      await transaction.rollback();
      return res
        .status(400)
        .json({ error: "Nome e categoria são obrigatórios" });
    }

    if (!STATUS_EQUIPAMENTO.includes(payload.status)) {
      await transaction.rollback();
      return res.status(400).json({ error: "Status inválido" });
    }

    await CategoriaEquipamento.findOrCreate({
      where: { nome: payload.categoria },
      defaults: {
        nome: payload.categoria,
        ativo: true,
        data_criacao: new Date(),
        data_atualizacao: new Date(),
      },
      transaction,
    });

    const equipamento = await Equipamento.create(
      {
        ...payload,
        data_criacao: new Date(),
      },
      { transaction },
    );

    await registrarHistorico({
      equipamento_id: equipamento.id,
      usuario_id: req.usuario.id,
      tipo_evento: "cadastro",
      descricao: `Equipamento "${equipamento.nome}" cadastrado no estoque`,
      dados: equipamento.toJSON(),
      transaction,
    });

    await transaction.commit();
    return res.status(201).json(equipamento);
  } catch (err) {
    await transaction.rollback();

    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }

    if (err.name === "SequelizeUniqueConstraintError") {
      return res
        .status(400)
        .json({ error: "Código identificador já cadastrado" });
    }

    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function editarEquipamento(req, res) {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const equipamento = await Equipamento.findByPk(id, { transaction });
    if (!equipamento) {
      await transaction.rollback();
      return res.status(404).json({ error: "Equipamento não encontrado" });
    }

    const anterior = equipamento.toJSON();
    const payload = montarPayloadEquipamento(req.body);

    if (!payload.nome || !payload.categoria) {
      await transaction.rollback();
      return res
        .status(400)
        .json({ error: "Nome e categoria são obrigatórios" });
    }

    if (!STATUS_EQUIPAMENTO.includes(payload.status)) {
      await transaction.rollback();
      return res.status(400).json({ error: "Status inválido" });
    }

    await CategoriaEquipamento.findOrCreate({
      where: { nome: payload.categoria },
      defaults: {
        nome: payload.categoria,
        ativo: true,
        data_criacao: new Date(),
        data_atualizacao: new Date(),
      },
      transaction,
    });

    await equipamento.update(payload, { transaction });

    let tipoEvento = "alteracao";
    let descricao = `Equipamento "${equipamento.nome}" atualizado`;

    if (anterior.status !== equipamento.status) {
      descricao = `Status alterado de "${anterior.status}" para "${equipamento.status}"`;

      if (equipamento.status === "Baixado") tipoEvento = "baixa";
      else if (equipamento.status === "Em manutenção")
        tipoEvento = "envio_manutencao";
      else if (
        anterior.status === "Em manutenção" &&
        equipamento.status === "Disponível"
      ) {
        tipoEvento = "retorno_manutencao";
      }
    }

    await registrarHistorico({
      equipamento_id: equipamento.id,
      usuario_id: req.usuario.id,
      tipo_evento: tipoEvento,
      descricao,
      dados: { anterior, atual: equipamento.toJSON() },
      transaction,
    });

    await transaction.commit();
    return res.json(equipamento);
  } catch (err) {
    await transaction.rollback();

    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }

    if (err.name === "SequelizeUniqueConstraintError") {
      return res
        .status(400)
        .json({ error: "Código identificador já cadastrado" });
    }

    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function baixarEquipamento(req, res) {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { observacoes } = req.body || {};
    const equipamento = await Equipamento.findByPk(id, { transaction });

    if (!equipamento) {
      await transaction.rollback();
      return res.status(404).json({ error: "Equipamento não encontrado" });
    }

    if (equipamento.status === "Alocado") {
      await transaction.rollback();
      return res.status(400).json({
        error: "Equipamento alocado precisa ser devolvido antes da baixa",
      });
    }

    await equipamento.update(
      {
        status: "Baixado",
        observacoes: normalizarVazio(observacoes) || equipamento.observacoes,
        data_atualizacao: new Date(),
      },
      { transaction },
    );

    await registrarHistorico({
      equipamento_id: equipamento.id,
      usuario_id: req.usuario.id,
      tipo_evento: "baixa",
      descricao: `Equipamento "${equipamento.nome}" baixado do estoque`,
      dados: { observacoes: normalizarVazio(observacoes) },
      transaction,
    });

    await transaction.commit();
    return res.json(equipamento);
  } catch (err) {
    await transaction.rollback();
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function removerEquipamento(req, res) {
  return baixarEquipamento(req, res);
}

export async function historicoEquipamento(req, res) {
  try {
    const { id } = req.params;
    const historico = await HistoricoEquipamento.findAll({
      where: { equipamento_id: id },
      include: [
        { model: UsuarioAdmin, as: "usuario", attributes: ["nome"] },
        {
          model: SolicitacaoEquipamento,
          as: "solicitacao",
          attributes: ["protocolo"],
        },
      ],
      order: [["data_evento", "DESC"]],
    });

    return res.json(historico);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function listarMovimentacoesEquipamentos(req, res) {
  try {
    const { equipamento_id, tipo_evento } = req.query;
    const where = {};

    if (equipamento_id) where.equipamento_id = equipamento_id;
    if (tipo_evento) where.tipo_evento = tipo_evento;

    const historico = await HistoricoEquipamento.findAll({
      where,
      include: [
        { model: Equipamento, as: "equipamento" },
        { model: UsuarioAdmin, as: "usuario", attributes: ["nome"] },
        {
          model: SolicitacaoEquipamento,
          as: "solicitacao",
          attributes: ["protocolo"],
        },
      ],
      order: [["data_evento", "DESC"]],
      limit: 200,
    });

    return res.json(historico);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function listarSolicitacoesEquipamentos(req, res) {
  try {
    const { status, busca } = req.query;
    const where = {};
    if (req.query.empresa_id) where.empresa_id = Number(req.query.empresa_id);

    if (status) where.status = status;
    if (busca) {
      const or = [
        { protocolo: { [Op.iLike]: `%${busca}%` } },
        { solicitante_nome: { [Op.iLike]: `%${busca}%` } },
        { equipamento_solicitado: { [Op.iLike]: `%${busca}%` } },
      ];
      where[Op.or] = or;
    }

    const solicitacoes = await SolicitacaoEquipamento.findAll({
      where,
      include: [
        { model: Setor, as: "setor", attributes: ["nome"] },
        { model: Equipamento, as: "equipamento" },
      ],
      order: [["data_solicitacao", "DESC"]],
    });

    return res.json(solicitacoes);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function alterarStatusSolicitacaoEquipamento(req, res) {
  try {
    const { id } = req.params;
    const { status, observacoes_admin } = req.body;

    if (!STATUS_SOLICITACAO.includes(status) || status === "Entregue") {
      return res.status(400).json({ error: "Status inválido para esta ação" });
    }

    const solicitacao = await SolicitacaoEquipamento.findByPk(id);
    if (!solicitacao) {
      return res.status(404).json({ error: "Solicitação não encontrada" });
    }

    const updates = {
      status,
      observacoes_admin:
        normalizarVazio(observacoes_admin) || solicitacao.observacoes_admin,
      data_atualizacao: new Date(),
    };

    if (status === "Aprovada" && !solicitacao.data_aprovacao) {
      updates.data_aprovacao = new Date();
    }

    await solicitacao.update(updates);
    return res.json(solicitacao);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function entregarSolicitacaoEquipamento(req, res) {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { equipamento_id, observacoes } = req.body;

    const solicitacao = await SolicitacaoEquipamento.findByPk(id, {
      transaction,
    });
    if (!solicitacao) {
      await transaction.rollback();
      return res.status(404).json({ error: "Solicitação não encontrada" });
    }

    if (["Recusada", "Cancelada", "Entregue"].includes(solicitacao.status)) {
      await transaction.rollback();
      return res.status(400).json({ error: "Solicitação não permite entrega" });
    }

    const equipamento = await Equipamento.findOne({
      where: { id: equipamento_id, status: "Disponível" },
      transaction,
    });

    if (!equipamento) {
      await transaction.rollback();
      return res
        .status(400)
        .json({ error: "Equipamento indisponível para entrega" });
    }

    const alocacao = await EquipamentoAlocado.create(
      {
        equipamento_id: equipamento.id,
        solicitacao_id: solicitacao.id,
        empresa_id: solicitacao.empresa_id,
        colaborador_id: solicitacao.colaborador_id,
        colaborador_nome: solicitacao.solicitante_nome,
        colaborador_whatsapp: solicitacao.solicitante_whatsapp,
        setor_id: solicitacao.setor_id,
        data_entrega: new Date(),
        status: "Alocado",
        observacoes: normalizarVazio(observacoes),
      },
      { transaction },
    );

    await equipamento.update(
      { status: "Alocado", data_atualizacao: new Date() },
      { transaction },
    );

    await solicitacao.update(
      {
        status: "Entregue",
        equipamento_id: equipamento.id,
        data_aprovacao: solicitacao.data_aprovacao || new Date(),
        data_entrega: new Date(),
        observacoes_admin:
          normalizarVazio(observacoes) || solicitacao.observacoes_admin,
        data_atualizacao: new Date(),
      },
      { transaction },
    );

    await registrarHistorico({
      equipamento_id: equipamento.id,
      solicitacao_id: solicitacao.id,
      alocacao_id: alocacao.id,
      usuario_id: req.usuario.id,
      tipo_evento: "entrega",
      descricao: `Equipamento entregue para ${solicitacao.solicitante_nome}`,
      dados: {
        colaborador_nome: solicitacao.solicitante_nome,
        observacoes: normalizarVazio(observacoes),
      },
      transaction,
    });

    await transaction.commit();
    return res.status(201).json({ solicitacao, equipamento, alocacao });
  } catch (err) {
    await transaction.rollback();
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function listarEquipamentosAlocados(req, res) {
  try {
    const { status = "Alocado", busca } = req.query;
    const where = {};

    if (status) where.status = status;
    if (busca) {
      const or = [{ colaborador_nome: { [Op.iLike]: `%${busca}%` } }];
      where[Op.or] = or;
    }

    const alocados = await EquipamentoAlocado.findAll({
      where,
      include: [
        { model: Equipamento, as: "equipamento" },
        { model: Setor, as: "setor", attributes: ["nome"] },
        {
          model: SolicitacaoEquipamento,
          as: "solicitacao",
          attributes: ["protocolo"],
        },
      ],
      order: [["data_entrega", "DESC"]],
    });

    return res.json(alocados);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}

export async function registrarDevolucaoEquipamento(req, res) {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { destino_status, observacoes } = req.body;

    if (!STATUS_DEVOLUCAO.includes(destino_status)) {
      await transaction.rollback();
      return res.status(400).json({ error: "Status de devolução inválido" });
    }

    const alocacao = await EquipamentoAlocado.findByPk(id, {
      include: [{ model: Equipamento, as: "equipamento" }],
      transaction,
    });

    if (!alocacao) {
      await transaction.rollback();
      return res.status(404).json({ error: "Alocação não encontrada" });
    }

    if (alocacao.status !== "Alocado") {
      await transaction.rollback();
      return res.status(400).json({ error: "Equipamento já devolvido" });
    }

    await alocacao.update(
      {
        status: "Devolvido",
        data_devolucao: new Date(),
        observacoes: normalizarVazio(observacoes) || alocacao.observacoes,
      },
      { transaction },
    );

    await alocacao.equipamento.update(
      {
        status: destino_status,
        data_atualizacao: new Date(),
      },
      { transaction },
    );

    let tipoEvento = "devolucao";
    if (destino_status === "Em manutenção") tipoEvento = "envio_manutencao";
    if (destino_status === "Danificado") tipoEvento = "marcado_danificado";

    await registrarHistorico({
      equipamento_id: alocacao.equipamento_id,
      solicitacao_id: alocacao.solicitacao_id,
      alocacao_id: alocacao.id,
      usuario_id: req.usuario.id,
      tipo_evento: tipoEvento,
      descricao: `Equipamento devolvido por ${alocacao.colaborador_nome} e marcado como ${destino_status}`,
      dados: {
        colaborador_nome: alocacao.colaborador_nome,
        destino_status,
        observacoes: normalizarVazio(observacoes),
      },
      transaction,
    });

    await transaction.commit();
    return res.json({ alocacao, equipamento: alocacao.equipamento });
  } catch (err) {
    await transaction.rollback();
    console.error(err);
    return res.status(500).json({ error: "Erro interno" });
  }
}
