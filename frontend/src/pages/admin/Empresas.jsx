import { useEffect, useState } from "react";
import AdminLayout from "../../components/AdminLayout/AdminLayout";
import api from "../../services/api";
import { useAuth } from "../../contexts/AuthContext";
import { mensagemErro } from "../../utils/mensagemErro";
export default function Empresas() {
  const [lista, setLista] = useState([]),
    [nome, setNome] = useState(""),
    [slug, setSlug] = useState(""),
    [erro, setErro] = useState(""),
    [loading, setLoading] = useState(false);
  const { usuario } = useAuth();
  const carregar = () =>
    api.get("/admin/empresas").then((r) => setLista(r.data));
  useEffect(() => {
    carregar().catch(() => setErro("Não foi possível carregar as empresas."));
  }, []);
  async function salvar(e) {
    e.preventDefault();
    setLoading(true);
    setErro("");
    try {
      await api.post("/admin/empresas", { nome, slug });
      setNome("");
      setSlug("");
      await carregar();
    } catch (e) {
      setErro(
        mensagemErro(e, "Não foi possível cadastrar a empresa."),
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <AdminLayout>
      <div className="page-header">
        <h1 className="page-title">Empresas e portais</h1>
      </div>
      {erro && (
        <p className="alert alert-error" role="alert">
          {erro}
        </p>
      )}
      {usuario?.perfil === "admin" && (
        <form onSubmit={salvar} className="card portal-admin-form">
          <div className="form-group">
            <label htmlFor="empresa-nome">Nome da empresa</label>
            <input
              id="empresa-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              minLength={2}
            />
          </div>
          <div className="form-group">
            <label htmlFor="empresa-slug">Endereço do portal</label>
            <input
              id="empresa-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="exemplo-empresa"
              pattern="[a-z][a-z0-9-]{1,59}"
              required
            />
          </div>
          <button className="btn btn-primary" disabled={loading}>
            Cadastrar empresa
          </button>
        </form>
      )}
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Empresa</th>
              <th>Link do portal</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((e) => (
              <tr key={e.id}>
                <td>{e.nome}</td>
                <td>
                  <a href={import.meta.env.BASE_URL + e.slug}>
                    {window.location.origin + import.meta.env.BASE_URL + e.slug}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}
