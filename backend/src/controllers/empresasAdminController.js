import { randomUUID } from "node:crypto";
import { Op } from "sequelize";
import sequelize from "../database.js";
import {
  Empresa,
  Colaborador,
  AcessoColaborador,
  Setor,
  Chamado,
  HistoricoChamado,
  SolicitacaoEquipamento,
  EquipamentoAlocado,
  MigracaoDeskio,
} from "../models/index.js";
import { httpError } from "../middleware/portal.js";
import { pendenciasHistorico } from "../services/empresas.js";

export async function empresaValida(id, transaction) {
  const empresa = await Empresa.findOne({
    where: { id: Number(id) || 0, ativo: true },
    transaction,
  });
  if (!empresa) throw httpError(400, "Empresa inválida.");
  return empresa;
}
export async function validarFiltro(req, res, next) {
  if (req.query.empresa_id) await empresaValida(req.query.empresa_id);
  if (req.query.colaborador_id) {
    const colaborador = await Colaborador.findByPk(req.query.colaborador_id);
    if (
      !colaborador ||
      (req.query.empresa_id &&
        colaborador.empresa_id !== Number(req.query.empresa_id))
    )
      throw httpError(400, "Colaborador não pertence à empresa selecionada.");
  }
  next();
}
export async function listarEmpresas(req, res) {
  res.json(await Empresa.findAll({ order: [["id", "ASC"]] }));
}
export async function criarEmpresa(req, res) {
  const nome = String(req.body.nome || "").trim(),
    slug = String(req.body.slug || "")
      .trim()
      .toLowerCase();
  if (
    nome.length < 2 ||
    nome.length > 150 ||
    !/^[a-z][a-z0-9-]{1,59}$/.test(slug) ||
    [
      "admin",
      "api",
      "acesso",
      "chamados",
      "abrir-chamado",
      "solicitar-equipamento",
      "equipamento",
      "chamado",
    ].includes(slug)
  )
    throw httpError(400, "Informe um nome e um endereço válido para o portal.");
  res.status(201).json(await Empresa.create({ nome, slug }));
}
export async function listarColaboradores(req, res) {
  const where = {};
  if (req.query.empresa_id) where.empresa_id = Number(req.query.empresa_id);
  if (req.query.busca)
    where.nome = { [Op.iLike]: `%${String(req.query.busca).slice(0, 100)}%` };
  res.json(
    await Colaborador.findAll({
      where,
      include: [
        { model: Empresa, as: "empresa", attributes: ["id", "nome"] },
        { model: Setor, as: "setor", attributes: ["id", "nome"] },
      ],
      order: [
        ["nome", "ASC"],
        ["id", "ASC"],
      ],
      limit: 1000,
    }),
  );
}
export async function salvarColaborador(req, res) {
  const atual = req.params.id
    ? await Colaborador.findByPk(req.params.id)
    : null;
  if (req.params.id && !atual)
    throw httpError(404, "Colaborador não encontrado.");
  const empresa = await empresaValida(req.body.empresa_id || atual?.empresa_id);
  if (atual && atual.empresa_id !== empresa.id)
    throw httpError(
      400,
      "Um colaborador não pode ser transferido entre empresas. Cadastre outro ID.",
    );
  const nome = String(req.body.nome ?? atual?.nome ?? "").trim();
  const email = String(
    req.body.email_corporativo ?? atual?.email_corporativo ?? "",
  )
    .trim()
    .toLowerCase();
  const setor = await Setor.findOne({
    where: {
      id: Number(req.body.setor_id || atual?.setor_id) || 0,
      empresa_id: empresa.id,
      ativo: true,
    },
  });
  if (
    !setor ||
    nome.length < 2 ||
    nome.length > 100 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    throw httpError(
      400,
      "Informe nome, e-mail corporativo e setor válido da empresa.",
    );
  const values = {
    empresa_id: empresa.id,
    nome,
    email_corporativo: email,
    setor_id: setor.id,
    ativo:
      req.body.ativo === undefined
        ? (atual?.ativo ?? true)
        : req.body.ativo === true,
  };
  const registro = await sequelize.transaction(async (transaction) => {
    if (!atual) return Colaborador.create(values, { transaction });
    if (atual.email_corporativo !== email || !values.ativo)
      await AcessoColaborador.destroy({
        where: { colaborador_id: atual.id, empresa_id: empresa.id },
        transaction,
      });
    return atual.update(values, { transaction });
  });
  res.status(atual ? 200 : 201).json(registro);
}
const legacyModels = {
  chamados: Chamado,
  solicitacoes_equipamentos: SolicitacaoEquipamento,
  setores: Setor,
  equipamentos_alocados: EquipamentoAlocado,
};
export async function listarHistoricoPendente(req, res) {
  const tipo = req.query.tipo || "chamados",
    model = legacyModels[tipo];
  if (!model) throw httpError(400, "Tipo inválido.");
  const result = await model.findAndCountAll({
    where: { empresa_id: null },
    order: [["id", "ASC"]],
    limit: 100,
    offset: Math.max(0, (Number(req.query.page) || 1) - 1) * 100,
  });
  res.json({
    tipo,
    registros: result.rows,
    total: result.count,
    pendencias: await pendenciasHistorico(),
  });
}
export async function classificarHistorico(req, res) {
  const { tipo, ids, empresa_id, setor_id, confirmado } = req.body;
  const model = legacyModels[tipo];
  if (
    !model ||
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.length > 100 ||
    !ids.every((id) => Number.isInteger(id) && id > 0) ||
    new Set(ids).size !== ids.length ||
    confirmado !== true
  )
    throw httpError(
      400,
      "Selecione os registros e confirme sua origem antes de classificar.",
    );
  const resultado = await sequelize.transaction(async (transaction) => {
    const empresa = await empresaValida(empresa_id, transaction);
    const registros = await model.findAll({
      where: { id: ids, empresa_id: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (registros.length !== ids.length)
      throw httpError(
        409,
        "Um registro já foi classificado ou não foi encontrado. Atualize a lista.",
      );
    const updates = { empresa_id: empresa.id };
    if (tipo !== "setores") {
      if (setor_id) {
        const setor = await Setor.findOne({
          where: { id: setor_id, empresa_id: empresa.id },
          transaction,
        });
        if (!setor)
          throw httpError(400, "O setor deve pertencer à empresa de destino.");
        updates.setor_id = setor.id;
      } else {
        for (const registro of registros) {
          const setor = await Setor.findOne({
            where: { id: registro.setor_id, empresa_id: empresa.id },
            transaction,
          });
          if (!setor)
            throw httpError(
              400,
              "Selecione um setor da empresa ou classifique o setor antigo primeiro.",
            );
        }
      }
    }
    await model.update(updates, {
      where: { id: ids, empresa_id: null },
      transaction,
    });
    await MigracaoDeskio.create(
      {
        chave: `classificacao-${randomUUID()}`,
        confirmado_por: req.usuario.id,
        detalhes: {
          tipo,
          ids,
          empresa_id: empresa.id,
          setor_id: setor_id || null,
        },
      },
      { transaction },
    );
    return { classificados: ids.length, empresa: empresa.nome };
  });
  res.json(resultado);
}
export async function vincularColaboradorChamado(req, res) {
  const result = await sequelize.transaction(async (transaction) => {
    const chamado = await Chamado.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!chamado) throw httpError(404, "Chamado não encontrado.");
    const colaborador = await Colaborador.findOne({
      where: {
        id: Number(req.body.colaborador_id) || 0,
        empresa_id: chamado.empresa_id,
        ativo: true,
      },
      transaction,
    });
    if (!chamado.empresa_id || !colaborador)
      throw httpError(
        400,
        "Classifique a empresa e selecione um colaborador dela.",
      );
    if (chamado.colaborador_id && chamado.colaborador_id !== colaborador.id)
      throw httpError(409, "O chamado já está vinculado a outro colaborador.");
    await chamado.update({ colaborador_id: colaborador.id }, { transaction });
    await HistoricoChamado.create(
      {
        chamado_id: chamado.id,
        usuario_id: req.usuario.id,
        tipo_evento: "colaborador_vinculado",
        descricao: `Histórico vinculado ao colaborador ID ${colaborador.id} após conferência administrativa.`,
      },
      { transaction },
    );
    return chamado;
  });
  res.json(result);
}
