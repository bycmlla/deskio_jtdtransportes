import { DataTypes } from "sequelize";
import sequelize from "../database.js";

export const Empresa = sequelize.define(
  "Empresa",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    slug: { type: DataTypes.STRING(60), allowNull: false, unique: true },
    nome: { type: DataTypes.STRING(150), allowNull: false },
    documento: { type: DataTypes.STRING(20), allowNull: true },
    ativo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { timestamps: false, tableName: "empresas" },
);

export const Colaborador = sequelize.define(
  "Colaborador",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    empresa_id: { type: DataTypes.INTEGER, allowNull: false },
    nome: { type: DataTypes.STRING(100), allowNull: false },
    email_corporativo: { type: DataTypes.STRING(254), allowNull: false },
    setor_id: { type: DataTypes.INTEGER, allowNull: false },
    ativo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    timestamps: false,
    tableName: "colaboradores",
    indexes: [{ unique: true, fields: ["empresa_id", "email_corporativo"] }],
  },
);

export const AcessoColaborador = sequelize.define(
  "AcessoColaborador",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    empresa_id: { type: DataTypes.INTEGER, allowNull: false },
    colaborador_id: { type: DataTypes.INTEGER, allowNull: false },
    token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    finalidade: { type: DataTypes.STRING(16), allowNull: false },
    expira_em: { type: DataTypes.DATE, allowNull: false },
    usado_em: { type: DataTypes.DATE, allowNull: true },
  },
  { timestamps: false, tableName: "acessos_colaboradores" },
);

export const AnexoChamado = sequelize.define(
  "AnexoChamado",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    empresa_id: { type: DataTypes.INTEGER, allowNull: false },
    chamado_id: { type: DataTypes.INTEGER, allowNull: false },
    nome: { type: DataTypes.STRING(255), allowNull: false },
    tipo: { type: DataTypes.STRING(30), allowNull: false },
    tamanho: { type: DataTypes.INTEGER, allowNull: false },
    conteudo: { type: DataTypes.BLOB, allowNull: false },
  },
  {
    timestamps: false,
    tableName: "anexos_chamados",
    defaultScope: { attributes: { exclude: ["conteudo"] } },
  },
);

export const MigracaoDeskio = sequelize.define(
  "MigracaoDeskio",
  {
    chave: { type: DataTypes.STRING(80), primaryKey: true },
    confirmado_por: { type: DataTypes.INTEGER, allowNull: true },
    detalhes: { type: DataTypes.JSON, allowNull: false },
    data_execucao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { timestamps: false, tableName: "migracoes_deskio" },
);

export const Setor = sequelize.define(
  "Setor",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    empresa_id: { type: DataTypes.INTEGER, allowNull: true },
    nome: { type: DataTypes.STRING(100), allowNull: false },
    ativo: { type: DataTypes.BOOLEAN, defaultValue: true },
    data_criacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    data_atualizacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { timestamps: false, tableName: "setores" },
);

export const UsuarioAdmin = sequelize.define(
  "usuario_admin",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nome: { type: DataTypes.STRING(100), allowNull: false },
    email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    senha_hash: { type: DataTypes.STRING(255), allowNull: false },
    perfil: {
      type: DataTypes.ENUM("admin", "tecnico"),
      defaultValue: "tecnico",
    },
    ativo: { type: DataTypes.BOOLEAN, defaultValue: true },
    data_criacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { timestamps: false, tableName: "usuarios_admin" },
);

export const Chamado = sequelize.define(
  "Chamado",
  {
    empresa_id: { type: DataTypes.INTEGER, allowNull: true },
    colaborador_id: { type: DataTypes.INTEGER, allowNull: true },
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    protocolo: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
    },
    empresa_nome: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    empresa_documento: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    setor_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    solicitante_nome: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    solicitante_cpf: {
      type: DataTypes.STRING(11),
      allowNull: true,
    },

    solicitante_whatsapp: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    titulo: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    descricao: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    prioridade: {
      type: DataTypes.ENUM("Baixa", "Média", "Alta"),
      allowNull: false,
      defaultValue: "Baixa",
    },
    status: {
      type: DataTypes.ENUM("Aberto", "Em andamento", "Fechado"),
      defaultValue: "Aberto",
    },
    tecnico_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    data_abertura: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    data_inicio_atendimento: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    data_fechamento: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    data_atualizacao: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    timestamps: false,
    tableName: "chamados",
    defaultScope: { attributes: { exclude: ["solicitante_cpf"] } },
    indexes: [{ fields: ["empresa_id", "colaborador_id", "data_abertura"] }],
  },
);

export const HistoricoChamado = sequelize.define(
  "historico_chamado",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    chamado_id: { type: DataTypes.INTEGER, allowNull: false },
    usuario_id: { type: DataTypes.INTEGER, allowNull: true },
    tipo_evento: { type: DataTypes.STRING(50), allowNull: false },
    descricao: { type: DataTypes.TEXT, allowNull: false },
    prioridade: {
      type: DataTypes.ENUM("Baixa", "Média", "Alta"),
      allowNull: true,
    },
    data_evento: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { timestamps: false, tableName: "historico_chamados" },
);

export const ObservacaoInterna = sequelize.define(
  "observacao_interna",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    chamado_id: { type: DataTypes.INTEGER, allowNull: false },
    usuario_id: { type: DataTypes.INTEGER, allowNull: false },
    observacao: { type: DataTypes.TEXT, allowNull: false },
    data_criacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { timestamps: false, tableName: "observacoes_internas" },
);

export const Equipamento = sequelize.define(
  "Equipamento",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nome: { type: DataTypes.STRING(150), allowNull: false },
    categoria: { type: DataTypes.STRING(100), allowNull: false },
    codigo_identificador: {
      type: DataTypes.STRING(120),
      allowNull: true,
      unique: true,
    },
    numero_serie: { type: DataTypes.STRING(100), allowNull: true },
    patrimonio: { type: DataTypes.STRING(100), allowNull: true },
    // Nulo nos registros anteriores a este campo e no que não é computador
    computador_novo: { type: DataTypes.BOOLEAN, allowNull: true },
    data_compra: { type: DataTypes.DATEONLY, allowNull: true },
    quantidade: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    setor_id: { type: DataTypes.INTEGER, allowNull: true },
    usuario: { type: DataTypes.STRING(120), allowNull: true },
    ip: { type: DataTypes.STRING(45), allowNull: true },
    estacao: { type: DataTypes.STRING(120), allowNull: true },
    sem_dominio: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    processador: { type: DataTypes.STRING(150), allowNull: true },
    geracao: { type: DataTypes.STRING(80), allowNull: true },
    ssd: { type: DataTypes.STRING(80), allowNull: true },
    ram: { type: DataTypes.STRING(80), allowNull: true },
    status: {
      type: DataTypes.ENUM(
        "Disponível",
        "Alocado",
        "Em manutenção",
        "Danificado",
        "Baixado",
      ),
      allowNull: false,
      defaultValue: "Disponível",
    },
    observacoes: { type: DataTypes.TEXT, allowNull: true },
    data_criacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    data_atualizacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { timestamps: false, tableName: "equipamentos" },
);

export const CategoriaEquipamento = sequelize.define(
  "CategoriaEquipamento",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nome: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    ativo: { type: DataTypes.BOOLEAN, defaultValue: true },
    data_criacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    data_atualizacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { timestamps: false, tableName: "categorias_equipamentos" },
);

export const SolicitacaoEquipamento = sequelize.define(
  "SolicitacaoEquipamento",
  {
    empresa_id: { type: DataTypes.INTEGER, allowNull: true },
    colaborador_id: { type: DataTypes.INTEGER, allowNull: true },
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    protocolo: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
    },
    solicitante_nome: { type: DataTypes.STRING(100), allowNull: false },
    solicitante_cpf: { type: DataTypes.STRING(11), allowNull: true },
    solicitante_whatsapp: { type: DataTypes.STRING(20), allowNull: false },
    setor_id: { type: DataTypes.INTEGER, allowNull: false },
    equipamento_solicitado: { type: DataTypes.STRING(150), allowNull: false },
    justificativa: { type: DataTypes.TEXT, allowNull: false },
    observacoes: { type: DataTypes.TEXT, allowNull: true },
    observacoes_admin: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.ENUM(
        "Pendente",
        "Aprovada",
        "Recusada",
        "Entregue",
        "Cancelada",
      ),
      allowNull: false,
      defaultValue: "Pendente",
    },
    equipamento_id: { type: DataTypes.INTEGER, allowNull: true },
    data_solicitacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    data_aprovacao: { type: DataTypes.DATE, allowNull: true },
    data_entrega: { type: DataTypes.DATE, allowNull: true },
    data_atualizacao: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  {
    timestamps: false,
    tableName: "solicitacoes_equipamentos",
    defaultScope: { attributes: { exclude: ["solicitante_cpf"] } },
  },
);

export const EquipamentoAlocado = sequelize.define(
  "EquipamentoAlocado",
  {
    empresa_id: { type: DataTypes.INTEGER, allowNull: true },
    colaborador_id: { type: DataTypes.INTEGER, allowNull: true },
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    equipamento_id: { type: DataTypes.INTEGER, allowNull: false },
    solicitacao_id: { type: DataTypes.INTEGER, allowNull: true },
    colaborador_nome: { type: DataTypes.STRING(100), allowNull: false },
    colaborador_cpf: { type: DataTypes.STRING(11), allowNull: true },
    colaborador_whatsapp: { type: DataTypes.STRING(20), allowNull: true },
    setor_id: { type: DataTypes.INTEGER, allowNull: false },
    data_entrega: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    data_devolucao: { type: DataTypes.DATE, allowNull: true },
    status: {
      type: DataTypes.ENUM("Alocado", "Devolvido"),
      allowNull: false,
      defaultValue: "Alocado",
    },
    observacoes: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    timestamps: false,
    tableName: "equipamentos_alocados",
    defaultScope: { attributes: { exclude: ["colaborador_cpf"] } },
  },
);

export const HistoricoEquipamento = sequelize.define(
  "HistoricoEquipamento",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    equipamento_id: { type: DataTypes.INTEGER, allowNull: false },
    solicitacao_id: { type: DataTypes.INTEGER, allowNull: true },
    alocacao_id: { type: DataTypes.INTEGER, allowNull: true },
    usuario_id: { type: DataTypes.INTEGER, allowNull: true },
    tipo_evento: { type: DataTypes.STRING(60), allowNull: false },
    descricao: { type: DataTypes.TEXT, allowNull: false },
    dados: { type: DataTypes.JSON, allowNull: true },
    data_evento: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { timestamps: false, tableName: "historico_equipamentos" },
);

Chamado.belongsTo(Setor, { foreignKey: "setor_id", as: "setor" });
for (const model of [
  Setor,
  Colaborador,
  Chamado,
  SolicitacaoEquipamento,
  EquipamentoAlocado,
  AnexoChamado,
  AcessoColaborador,
]) {
  model.belongsTo(Empresa, { foreignKey: "empresa_id", as: "empresa" });
}
Colaborador.belongsTo(Setor, { foreignKey: "setor_id", as: "setor" });
for (const model of [
  Chamado,
  SolicitacaoEquipamento,
  EquipamentoAlocado,
  AcessoColaborador,
]) {
  model.belongsTo(Colaborador, {
    foreignKey: "colaborador_id",
    as: "colaborador",
  });
}
AnexoChamado.belongsTo(Chamado, { foreignKey: "chamado_id", as: "chamado" });
Chamado.hasMany(AnexoChamado, { foreignKey: "chamado_id", as: "anexos" });
Chamado.belongsTo(UsuarioAdmin, { foreignKey: "tecnico_id", as: "tecnico" });
HistoricoChamado.belongsTo(UsuarioAdmin, {
  foreignKey: "usuario_id",
  as: "usuario",
});
ObservacaoInterna.belongsTo(UsuarioAdmin, {
  foreignKey: "usuario_id",
  as: "usuario",
});
SolicitacaoEquipamento.belongsTo(Setor, {
  foreignKey: "setor_id",
  as: "setor",
});
Equipamento.belongsTo(Setor, { foreignKey: "setor_id", as: "setor" });
SolicitacaoEquipamento.belongsTo(Equipamento, {
  foreignKey: "equipamento_id",
  as: "equipamento",
});
EquipamentoAlocado.belongsTo(Equipamento, {
  foreignKey: "equipamento_id",
  as: "equipamento",
});
EquipamentoAlocado.belongsTo(SolicitacaoEquipamento, {
  foreignKey: "solicitacao_id",
  as: "solicitacao",
});
EquipamentoAlocado.belongsTo(Setor, { foreignKey: "setor_id", as: "setor" });
HistoricoEquipamento.belongsTo(Equipamento, {
  foreignKey: "equipamento_id",
  as: "equipamento",
});
HistoricoEquipamento.belongsTo(SolicitacaoEquipamento, {
  foreignKey: "solicitacao_id",
  as: "solicitacao",
});
HistoricoEquipamento.belongsTo(EquipamentoAlocado, {
  foreignKey: "alocacao_id",
  as: "alocacao",
});
HistoricoEquipamento.belongsTo(UsuarioAdmin, {
  foreignKey: "usuario_id",
  as: "usuario",
});

export default {
  Setor,
  UsuarioAdmin,
  Chamado,
  HistoricoChamado,
  ObservacaoInterna,
  Equipamento,
  CategoriaEquipamento,
  SolicitacaoEquipamento,
  EquipamentoAlocado,
  HistoricoEquipamento,
};
