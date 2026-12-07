import { createHash } from "node:crypto";
import { Op } from "sequelize";
import {
  Empresa,
  AcessoColaborador,
  Colaborador,
  Setor,
} from "../models/index.js";

export const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");
export const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export const identificarEmpresa = asyncRoute(async (req, res, next) => {
  req.empresa = await Empresa.findOne({
    where: { slug: req.params.empresaSlug || "jtd", ativo: true },
  });
  if (!req.empresa) throw httpError(404, "Portal não encontrado.");
  const company = req.body?.empresa_id ?? req.query.empresa_id;
  if (company !== undefined && Number(company) !== req.empresa.id)
    throw httpError(400, "Empresa diferente do portal.");
  next();
});

export const identificarColaborador = asyncRoute(async (req, res, next) => {
  const token = req.get("X-Portal-Session");
  if (token) {
    const acesso = await AcessoColaborador.findOne({
      where: {
        token_hash: hashToken(token),
        empresa_id: req.empresa.id,
        finalidade: "sessao",
        expira_em: { [Op.gt]: new Date() },
      },
    });
    if (!acesso)
      throw httpError(
        401,
        "Acesso expirado ou inválido para esta empresa. Solicite um novo link.",
      );
    req.colaborador = await Colaborador.findOne({
      where: {
        id: acesso.colaborador_id,
        empresa_id: req.empresa.id,
        ativo: true,
      },
    });
    if (!req.colaborador)
      throw httpError(
        401,
        "Colaborador indisponível. Solicite um novo acesso.",
      );
  }
  next();
});
export function exigirColaborador(req, res, next) {
  if (!req.colaborador)
    return res
      .status(401)
      .json({ error: "Acesse pelo link enviado ao seu e-mail corporativo." });
  next();
}

export async function dadosSolicitante(req) {
  if (
    req.body.empresa_id !== undefined &&
    Number(req.body.empresa_id) !== req.empresa.id
  )
    throw httpError(400, "Empresa diferente do portal.");
  const { solicitante_nome, solicitante_whatsapp, colaborador_id, setor_id } =
    req.body;
  if (
    colaborador_id &&
    (!req.colaborador || Number(colaborador_id) !== req.colaborador.id)
  )
    throw httpError(
      403,
      "Use o acesso do próprio colaborador para vincular seu cadastro.",
    );
  const nome = req.colaborador?.nome || String(solicitante_nome || "").trim();
  const whatsapp = String(solicitante_whatsapp || "").replace(/[\s\-()]/g, "");
  if (nome.length < 2 || nome.length > 100)
    throw httpError(400, "Informe seu nome completo.");
  if (!/^\+?[1-9]\d{7,14}$/.test(whatsapp))
    throw httpError(400, "WhatsApp inválido.");
  const setorId = req.colaborador?.setor_id || setor_id;
  const setor = await Setor.findOne({
    where: {
      id: Number(setorId) || 0,
      empresa_id: req.empresa.id,
      ativo: true,
    },
  });
  if (!setor || (req.colaborador && setor_id && Number(setor_id) !== setor.id))
    throw httpError(400, "Setor inválido para esta empresa.");
  return {
    empresa_id: req.empresa.id,
    colaborador_id: req.colaborador?.id || null,
    solicitante_nome: nome,
    solicitante_whatsapp: whatsapp,
    setor_id: setor.id,
  };
}
