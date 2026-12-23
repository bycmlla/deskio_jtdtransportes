import { useEffect, useState } from "react";
import api from "../../services/api";
import AdminLayout from "../../components/AdminLayout/AdminLayout";
import { useAuth } from "../../contexts/AuthContext";
import { mensagemErro } from "../../utils/mensagemErro";
const vazio = { nome: "", email_corporativo: "", empresa_id: "", setor_id: "" };
export default function Colaboradores() {
  const { usuario } = useAuth();
  const [empresas, setEmpresas] = useState([]),
    [setores, setSetores] = useState([]),
    [lista, setLista] = useState([]),
    [filtro, setFiltro] = useState("");
  const [dados, setDados] = useState(vazio),
    [editando, setEditando] = useState(null),
    [erro, setErro] = useState(""),
    [loading, setLoading] = useState(false);
  async function carregar() {
    const r = await api.get("/admin/colaboradores", {
      params: filtro ? { empresa_id: filtro } : {},
    });
    setLista(r.data);
  }
  useEffect(() => {
    api
      .get("/admin/empresas")
      .then((r) => setEmpresas(r.data))
      .catch(() => setErro("Não foi possível carregar as empresas."));
  }, []);
  useEffect(() => {
    carregar().catch(() =>
      setErro("Não foi possível carregar os colaboradores."),
    );
  }, [filtro]);
  useEffect(() => {
    if (!dados.empresa_id) {
      setSetores([]);
      return;
    }
    const c = new AbortController();
    api
      .get("/admin/setores", {
        params: { empresa_id: dados.empresa_id },
        signal: c.signal,
      })
      .then((r) => setSetores(r.data.filter((s) => s.ativo)))
      .catch(() => {});
    return () => c.abort();
  }, [dados.empresa_id]);
  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setLoading(true);
    try {
      if (editando) await api.patch(`/admin/colaboradores/${editando}`, dados);
      else await api.post("/admin/colaboradores", dados);
      setDados(vazio);
      setEditando(null);
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e, "Não foi possível salvar."));
    } finally {
      setLoading(false);
    }
  }
  async function status(c) {
    try {
      await api.patch(`/admin/colaboradores/${c.id}`, { ativo: !c.ativo });
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e, "Não foi possível atualizar."));
    }
  }
  const update = (e) =>
    setDados((d) => ({
      ...d,
      [e.target.name]: e.target.value,
      ...(e.target.name === "empresa_id" ? { setor_id: "" } : {}),
    }));
  return (
    <AdminLayout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Colaboradores</h1>
          <p className="page-subtitle">
            Cadastro por empresa, com ID interno e acesso pelo e-mail
            corporativo.
          </p>
        </div>
      </div>
      {erro && (
        <div role="alert" className="alert alert-error">
          {erro}
        </div>
      )}
      {usuario?.perfil === "admin" && (
        <form className="card portal-admin-form" onSubmit={salvar}>
          <h2 className="full-row">
            {editando
              ? `Editar colaborador ID ${editando}`
              : "Novo colaborador"}
          </h2>
          <div className="form-group">
            <label htmlFor="colab-empresa">Empresa *</label>
            <select
              id="colab-empresa"
              name="empresa_id"
              value={dados.empresa_id}
              onChange={update}
              required
              disabled={Boolean(editando)}
            >
              <option value="">Selecione</option>
              {empresas.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="colab-nome">Nome completo *</label>
            <input
              id="colab-nome"
              name="nome"
              value={dados.nome}
              onChange={update}
              required
              minLength={2}
              maxLength={100}
            />
          </div>
          <div className="form-group">
            <label htmlFor="colab-email">E-mail corporativo *</label>
            <input
              id="colab-email"
              name="email_corporativo"
              type="email"
              value={dados.email_corporativo}
              onChange={update}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="colab-setor">Setor *</label>
            <select
              id="colab-setor"
              name="setor_id"
              value={dados.setor_id}
              onChange={update}
              required
            >
              <option value="">Selecione</option>
              {setores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>
          </div>
          <button disabled={loading} className="btn btn-primary">
            {loading ? "Salvando..." : "Salvar colaborador"}
          </button>
          {editando && (
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => {
                setDados(vazio);
                setEditando(null);
              }}
            >
              Cancelar edição
            </button>
          )}
        </form>
      )}
      <div className="portal-toolbar">
        <label htmlFor="colab-filtro">Empresa</label>
        <select
          id="colab-filtro"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
        >
          <option value="">Todas as empresas</option>
          {empresas.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="card table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>ID interno</th>
              <th>Nome</th>
              <th>Empresa</th>
              <th>Setor</th>
              <th>E-mail corporativo</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((c) => (
              <tr key={c.id}>
                <td>{c.id}</td>
                <td>{c.nome}</td>
                <td>{c.empresa?.nome}</td>
                <td>{c.setor?.nome}</td>
                <td>{c.email_corporativo}</td>
                <td>{c.ativo ? "Ativo" : "Inativo"}</td>
                <td>
                  {usuario?.perfil === "admin" && (
                    <>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setEditando(c.id);
                          setDados({
                            nome: c.nome,
                            email_corporativo: c.email_corporativo,
                            empresa_id: String(c.empresa_id),
                            setor_id: String(c.setor_id),
                          });
                        }}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => status(c)}
                      >
                        {c.ativo ? "Desativar" : "Ativar"}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!lista.length && (
          <p className="portal-empty">
            Nenhum colaborador cadastrado. Cadastre os nomes e e-mails reais da
            empresa.
          </p>
        )}
      </div>
    </AdminLayout>
  );
}
