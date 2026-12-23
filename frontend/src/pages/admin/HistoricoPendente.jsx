import { useEffect, useState } from "react";
import api from "../../services/api";
import AdminLayout from "../../components/AdminLayout/AdminLayout";
import { useAuth } from "../../contexts/AuthContext";
import { mensagemErro } from "../../utils/mensagemErro";
export default function HistoricoPendente() {
  const { usuario } = useAuth();
  const [tipo, setTipo] = useState("chamados"),
    [dados, setDados] = useState({ registros: [], total: 0 }),
    [empresas, setEmpresas] = useState([]),
    [empresa, setEmpresa] = useState(""),
    [setores, setSetores] = useState([]),
    [setor, setSetor] = useState(""),
    [ids, setIds] = useState([]),
    [confirmado, setConfirmado] = useState(false),
    [erro, setErro] = useState(""),
    [mensagem, setMensagem] = useState(""),
    [loading, setLoading] = useState(false),
    [pagina, setPagina] = useState(1);
  const carregar = () =>
    api
      .get("/admin/historico-pendente", { params: { tipo, page: pagina } })
      .then((r) => {
        setDados(r.data);
        setIds([]);
        setConfirmado(false);
      });
  useEffect(() => {
    api
      .get("/admin/empresas")
      .then((r) => setEmpresas(r.data))
      .catch(() => {});
  }, []);
  useEffect(() => {
    carregar().catch(() => setErro("Não foi possível carregar o histórico."));
  }, [tipo, pagina]);
  useEffect(() => {
    setSetor("");
    if (!empresa) {
      setSetores([]);
      return;
    }
    api
      .get("/admin/setores", { params: { empresa_id: empresa } })
      .then((r) => setSetores(r.data))
      .catch(() => {});
  }, [empresa]);
  async function classificar(e) {
    e.preventDefault();
    setLoading(true);
    setErro("");
    setMensagem("");
    try {
      const { data } = await api.post("/admin/historico-pendente/classificar", {
        tipo,
        ids,
        empresa_id: Number(empresa),
        setor_id: setor ? Number(setor) : undefined,
        confirmado,
      });
      setMensagem(
        `${data.classificados} registro(s) classificados para ${data.empresa}.`,
      );
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e, "Não foi possível classificar."));
    } finally {
      setLoading(false);
    }
  }
  return (
    <AdminLayout>
      <div className="page-header">
        <h1 className="page-title">Histórico pendente de classificação</h1>
      </div>
      <p className="portal-note">
        A origem dos registros antigos não foi confirmada. Eles continuam
        disponíveis no admin e ficam fora dos portais até a conferência. A
        classificação preserva os registros e gera uma anotação de auditoria.
      </p>
      {erro && (
        <p className="alert alert-error" role="alert">
          {erro}
        </p>
      )}
      {mensagem && (
        <p role="status" className="alert alert-success">
          {mensagem}
        </p>
      )}
      <div className="portal-toolbar">
        <label htmlFor="historico-tipo">Registros</label>
        <select
          id="historico-tipo"
          value={tipo}
          onChange={(e) => {
            setTipo(e.target.value);
            setPagina(1);
          }}
        >
          <option value="chamados">Chamados</option>
          <option value="solicitacoes_equipamentos">
            Solicitações de equipamento
          </option>
          <option value="setores">Setores</option>
          <option value="equipamentos_alocados">Alocações</option>
        </select>
        <span>{dados.total} pendentes</span>
      </div>
      <div className="card table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Selecionar</th>
              <th>ID</th>
              <th>Registro</th>
              <th>Solicitante / empresa original</th>
              <th>Setor original</th>
            </tr>
          </thead>
          <tbody>
            {dados.registros.map((r) => (
              <tr key={r.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Selecionar registro ${r.id}`}
                    checked={ids.includes(r.id)}
                    onChange={(e) =>
                      setIds((all) =>
                        e.target.checked
                          ? [...all, r.id]
                          : all.filter((id) => id !== r.id),
                      )
                    }
                  />
                </td>
                <td>{r.id}</td>
                <td>
                  {r.protocolo || r.nome || r.id}
                  <small>{r.titulo || r.equipamento_solicitado}</small>
                </td>
                <td>
                  {r.solicitante_nome || r.colaborador_nome || "—"}
                  <small>{r.empresa_nome || "Origem a conferir"}</small>
                </td>
                <td>{r.setor_id || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!dados.registros.length && (
          <p className="portal-empty">
            Nenhum registro pendente nesta categoria.
          </p>
        )}
      </div>
      <div className="portal-toolbar">
        <button
          className="btn btn-secondary btn-sm"
          disabled={pagina === 1}
          onClick={() => setPagina((p) => p - 1)}
        >
          Anterior
        </button>
        <span>Página {pagina}</span>
        <button
          className="btn btn-secondary btn-sm"
          disabled={pagina * 100 >= dados.total}
          onClick={() => setPagina((p) => p + 1)}
        >
          Próxima
        </button>
      </div>
      {usuario?.perfil === "admin" && (
        <form onSubmit={classificar} className="card portal-admin-form">
          <div className="form-group">
            <label htmlFor="historico-empresa">Empresa de destino</label>
            <select
              id="historico-empresa"
              value={empresa}
              onChange={(e) => setEmpresa(e.target.value)}
              required
            >
              <option value="">Selecione</option>
              {empresas.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </div>
          {tipo !== "setores" && (
            <div className="form-group">
              <label htmlFor="historico-setor">Setor de destino</label>
              <select
                id="historico-setor"
                value={setor}
                onChange={(e) => setSetor(e.target.value)}
              >
                <option value="">Manter setor, se pertencer à empresa</option>
                {setores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </div>
          )}
          <label className="full-row">
            <input
              type="checkbox"
              checked={confirmado}
              onChange={(e) => setConfirmado(e.target.checked)}
              required
            />{" "}
            Conferi a origem dos {ids.length} registros selecionados e confirmo
            a empresa de destino.
          </label>
          <button
            className="btn btn-primary"
            disabled={!ids.length || !confirmado || loading}
          >
            {loading ? "Classificando..." : "Classificar selecionados"}
          </button>
        </form>
      )}
    </AdminLayout>
  );
}
