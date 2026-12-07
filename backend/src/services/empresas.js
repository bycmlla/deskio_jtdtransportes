import {
  Empresa,
  Chamado,
  Setor,
  SolicitacaoEquipamento,
  EquipamentoAlocado,
} from "../models/index.js";
import sequelize from "../database.js";

export async function permitirRegistrosSemCpf() {
  for (const [table, column] of [
    ["chamados", "solicitante_cpf"],
    ["solicitacoes_equipamentos", "solicitante_cpf"],
    ["equipamentos_alocados", "colaborador_cpf"],
  ]) {
    // Mantém os valores históricos e altera apenas a obrigatoriedade da coluna.
    await sequelize.query(
      `ALTER TABLE "${table}" ALTER COLUMN "${column}" DROP NOT NULL`,
    );
  }
  // A empresa passa a ser determinada pelo portal; empresas novas não exigem CNPJ.
  await sequelize.query(
    'ALTER TABLE "chamados" ALTER COLUMN "empresa_documento" DROP NOT NULL',
  );
}

export async function prepararEmpresas() {
  for (const empresa of [
    { slug: "jtd", nome: "JTD Transportes", documento: "18.805.360/0001-26" },
    { slug: "gmac", nome: "GMAC" },
  ])
    await Empresa.findOrCreate({
      where: { slug: empresa.slug },
      defaults: empresa,
    });
  await prepararSetoresIniciais();
}

const SETORES_INICIAIS = {
  jtd: [
    "SAC Nestlé",
    "SAC Mondial",
    "Recursos Humanos",
    "GR",
    "Expedição",
    "Financeiro",
    "Gerência",
    "Depósito",
    "Supervisão de Frotas e Agregados",
    "Tomba",
    "Programação",
    "Monitoramento de Entregas",
    "Fiscal",
    "Manutenção",
    "Departamento Pessoal",
    "São Paulo",
    "Manaus",
  ],
};

// Cria os setores padrão só quando a empresa ainda não tem nenhum, para não
// recriar setores que o administrador renomeou ou excluiu depois.
async function prepararSetoresIniciais() {
  for (const [slug, nomes] of Object.entries(SETORES_INICIAIS)) {
    const empresa = await Empresa.findOne({ where: { slug } });
    if (!empresa || (await Setor.count({ where: { empresa_id: empresa.id } })))
      continue;
    await Setor.bulkCreate(
      nomes.map((nome) => ({ empresa_id: empresa.id, nome, ativo: true })),
    );
    console.log(`Setores iniciais criados para ${empresa.nome}`);
  }
}

export async function pendenciasHistorico() {
  const counts = {};
  for (const model of [
    Chamado,
    SolicitacaoEquipamento,
    Setor,
    EquipamentoAlocado,
  ]) {
    counts[model.tableName] = await model.count({
      where: { empresa_id: null },
    });
  }
  return counts;
}
