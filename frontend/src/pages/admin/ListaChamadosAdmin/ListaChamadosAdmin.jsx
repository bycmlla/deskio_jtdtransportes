import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../../services/api";
import AdminLayout from "../../../components/AdminLayout/AdminLayout";
import StatusBadge from "../../../components/ui/StatusBadge";
import Spinner from "../../../components/ui/Spinner";
import "./ListaChamadosAdmin.css";
import { mensagemErro } from "../../../utils/mensagemErro";

export default function ListaChamadosAdmin({ porEmpresa = false }) {
  const [searchParams] = useSearchParams();
  const [chamados, setChamados] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pagina, setPagina] = useState(1);
  const [tecnicos, setTecnicos] = useState([]);
  const [setores, setSetores] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [colaboradores, setColaboradores] = useState([]);
  const [erro, setErro] = useState("");

  const [filtros, setFiltros] = useState({
    empresa_id: searchParams.get("empresa_id") || "",
    colaborador_id: "",
    protocolo: "",
    solicitante: "",
    status: searchParams.get("status") || "",
    tecnico_id: "",
    setor_id: "",
    data: "",
  });

  useEffect(() => {
    api
      .get("/admin/empresas")
      .then((r) => setEmpresas(r.data))
      .catch(() => setErro("Não foi possível carregar as empresas."));
    api
      .get("/admin/tecnicos")
      .then((r) => setTecnicos(r.data))
      .catch(() => {});

    api
      .get("/admin/setores")
      .then((r) => setSetores(r.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = filtros.empresa_id ? { empresa_id: filtros.empresa_id } : {};
    Promise.all([
      api.get("/admin/colaboradores", { params, signal: controller.signal }),
      api.get("/admin/setores", { params, signal: controller.signal }),
    ])
      .then(([c, s]) => {
        setColaboradores(c.data);
        setSetores(s.data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [filtros.empresa_id]);

  useEffect(() => {
    setLoading(true);
    setErro("");
    const controller = new AbortController();

    const params = new URLSearchParams({ page: pagina, limit: 20 });

    Object.entries(filtros).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });

    api
      .get(`/admin/chamados?${params}`, { signal: controller.signal })
      .then((r) => {
        setChamados(r.data.chamados);
        setTotal(r.data.total);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setChamados([]);
          setTotal(0);
          setErro(
            mensagemErro(e, "Não foi possível carregar os chamados."),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filtros, pagina]);

  const fmt = (dt) => (dt ? new Date(dt).toLocaleDateString("pt-BR") : "—");

  const totalPaginas = Math.ceil(total / 20);

  function setFiltro(key, value) {
    setFiltros((filtrosAtuais) => ({
      ...filtrosAtuais,
      [key]: value,
      ...(key === "empresa_id" ? { colaborador_id: "", setor_id: "" } : {}),
    }));

    setPagina(1);
  }

  function limparFiltros() {
    setFiltros({
      empresa_id: "",
      colaborador_id: "",
      protocolo: "",
      solicitante: "",
      status: "",
      tecnico_id: "",
      setor_id: "",
      data: "",
    });

    setPagina(1);
  }

  return (
    <AdminLayout>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {porEmpresa ? "Chamados por empresa" : "Chamados"}
          </h1>

          <p className="page-subtitle">
            {total} resultado{total !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      <div className="card portal-company-filter">
        <label htmlFor="filtro-empresa">Empresa</label>
        <select
          id="filtro-empresa"
          value={filtros.empresa_id}
          onChange={(e) => setFiltro("empresa_id", e.target.value)}
        >
          <option value="">Todas as empresas</option>
          {empresas.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </select>
      </div>
      {erro && (
        <div className="alert alert-error" role="alert">
          {erro}
        </div>
      )}
      <div className="card lista-chamados-filtros-card">
        <div className="lista-chamados-filtros-grid">
          <select
            aria-label="Filtrar por colaborador"
            value={filtros.colaborador_id}
            onChange={(e) => setFiltro("colaborador_id", e.target.value)}
          >
            <option value="">Todos os colaboradores</option>
            {colaboradores.map((c) => (
              <option value={c.id} key={c.id}>
                {c.nome} · ID {c.id}
              </option>
            ))}
          </select>
          <input
            placeholder="Protocolo"
            value={filtros.protocolo}
            onChange={(e) => setFiltro("protocolo", e.target.value)}
          />

          <input
            placeholder="Solicitante"
            value={filtros.solicitante}
            onChange={(e) => setFiltro("solicitante", e.target.value)}
          />

          <select
            value={filtros.status}
            onChange={(e) => setFiltro("status", e.target.value)}
          >
            <option value="">Todos os status</option>
            <option value="Aberto">Aberto</option>
            <option value="Em andamento">Em andamento</option>
            <option value="Fechado">Fechado</option>
          </select>

          <select
            value={filtros.tecnico_id}
            onChange={(e) => setFiltro("tecnico_id", e.target.value)}
          >
            <option value="">Todos os técnicos</option>

            {tecnicos.map((tecnico) => (
              <option key={tecnico.id} value={tecnico.id}>
                {tecnico.nome}
              </option>
            ))}
          </select>

          <select
            value={filtros.setor_id}
            onChange={(e) => setFiltro("setor_id", e.target.value)}
          >
            <option value="">Todos os setores</option>

            {setores.map((setor) => (
              <option key={setor.id} value={setor.id}>
                {setor.nome}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filtros.data}
            onChange={(e) => setFiltro("data", e.target.value)}
            title="Data de abertura"
          />
        </div>

        <div className="lista-chamados-filtros-actions">
          <button className="btn btn-ghost btn-sm" onClick={limparFiltros}>
            Limpar filtros
          </button>
        </div>
      </div>

      <div className="card lista-chamados-table-card">
        {loading ? (
          <Spinner />
        ) : chamados.length === 0 ? (
          <div className="empty-state">
            <h3>Nenhum chamado encontrado</h3>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Protocolo</th>
                  <th>Título</th>
                  <th>Empresa</th>
                  <th>Solicitante</th>
                  <th>Setor</th>
                  <th>Status</th>
                  <th>Técnico</th>
                  <th>Abertura</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {chamados.map((chamado) => (
                  <tr key={chamado.id}>
                    <td>
                      <span className="lista-chamados-protocolo">
                        {chamado.protocolo}
                      </span>
                    </td>

                    <td className="lista-chamados-titulo-cell">
                      <span className="lista-chamados-titulo">
                        {chamado.titulo}
                      </span>
                    </td>

                    <td>
                      {chamado.empresa?.nome || "Pendente de classificação"}
                    </td>
                    <td>
                      {chamado.solicitante_nome}
                      {chamado.colaborador_id && (
                        <small> · ID {chamado.colaborador_id}</small>
                      )}
                    </td>

                    <td className="lista-chamados-muted">
                      {chamado.setor?.nome || "—"}
                    </td>

                    <td>
                      <StatusBadge status={chamado.status} />
                    </td>

                    <td
                      className={
                        chamado.tecnico
                          ? "lista-chamados-tecnico"
                          : "lista-chamados-tecnico lista-chamados-tecnico-vazio"
                      }
                    >
                      {chamado.tecnico?.nome || "Não atribuído"}
                    </td>

                    <td className="lista-chamados-data">
                      {fmt(chamado.data_abertura)}
                    </td>

                    <td>
                      <Link
                        to={`/admin/chamados/${chamado.id}`}
                        className="btn btn-ghost btn-sm"
                      >
                        Abrir
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPaginas > 1 && (
        <div className="lista-chamados-paginacao">
          <button
            className="btn btn-secondary btn-sm"
            disabled={pagina === 1}
            onClick={() => setPagina((paginaAtual) => paginaAtual - 1)}
          >
            ← Anterior
          </button>

          <span className="lista-chamados-paginacao-texto">
            {pagina} / {totalPaginas}
          </span>

          <button
            className="btn btn-secondary btn-sm"
            disabled={pagina === totalPaginas}
            onClick={() => setPagina((paginaAtual) => paginaAtual + 1)}
          >
            Próxima →
          </button>
        </div>
      )}
    </AdminLayout>
  );
}
