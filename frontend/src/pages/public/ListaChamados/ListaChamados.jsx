import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { usePortal } from "../../../contexts/PortalContext";
import PublicLayout from "../../../components/PublicLayout/PublicLayout";
import Spinner from "../../../components/ui/Spinner";
import "./ListaChamados.css";
import { mensagemErro } from "../../../utils/mensagemErro";

const formatoData = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});
const dataHora = (value) => (value ? formatoData.format(new Date(value)) : "—");
const situacao = (status) => (status === "Fechado" ? "Resolvido" : status);

export default function ListaChamados() {
  const { empresa, cliente, caminho } = usePortal();
  const [filtros, setFiltros] = useState({
    nome: "",
    status: "abertos",
    pagina: 1,
  });
  const [chamados, setChamados] = useState([]),
    [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true),
    [erro, setErro] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setErro("");
    const timer = setTimeout(() => {
      cliente
        .get("/chamados", {
          params: {
            solicitante: filtros.nome,
            status: filtros.status,
            page: filtros.pagina,
          },
          signal: controller.signal,
        })
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            setChamados(data.chamados);
            setTotal(data.total);
          }
        })
        .catch((e) => {
          if (!controller.signal.aborted) {
            setChamados([]);
            setTotal(0);
            setErro(
              mensagemErro(e, "Não foi possível consultar os chamados."),
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [cliente, filtros]);
  return (
    <PublicLayout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Chamados da Empresa</h1>
          <p className="page-subtitle">
            {empresa.nome} · Acompanhe a situação dos atendimentos
          </p>
        </div>
        <Link className="btn btn-primary" to={caminho("/abrir-chamado")}>
          Novo Chamado
        </Link>
      </div>
      <div className="card chamados-empresa-filtros">
        <div className="form-group">
          <label htmlFor="buscar-solicitante">
            Buscar pelo nome do solicitante
          </label>
          <input
            id="buscar-solicitante"
            type="search"
            autoComplete="off"
            placeholder="Digite parte do nome"
            value={filtros.nome}
            maxLength={100}
            onChange={(e) =>
              setFiltros((f) => ({ ...f, nome: e.target.value, pagina: 1 }))
            }
          />
        </div>
        <div className="form-group">
          <label htmlFor="situacao-chamados">Situação</label>
          <select
            id="situacao-chamados"
            value={filtros.status}
            onChange={(e) =>
              setFiltros((f) => ({ ...f, status: e.target.value, pagina: 1 }))
            }
          >
            <option value="abertos">Em aberto</option>
            <option value="Aberto">Abertos, aguardando atendimento</option>
            <option value="Em andamento">Em andamento</option>
            <option value="resolvidos">Resolvidos</option>
            <option value="todos">Todas as situações</option>
          </select>
        </div>
      </div>
      {erro && (
        <div className="alert alert-error" role="alert">
          {erro}
        </div>
      )}
      <p className="portal-note" role="status" aria-live="polite">
        {loading ? "Buscando chamados..." : total + " chamado(s) encontrado(s)"}
      </p>
      <section
        className="card lista-chamados-table-card"
        aria-busy={loading}
        aria-label="Lista de chamados da empresa"
      >
        {loading ? (
          <Spinner />
        ) : (
          <div className="table-wrap">
            <table className="chamados-empresa-tabela">
              <thead>
                <tr>
                  <th>Solicitante</th>
                  <th>Título do chamado</th>
                  <th>Situação</th>
                  <th>Abertura</th>
                  <th>Última atualização</th>
                </tr>
              </thead>
              <tbody>
                {chamados.map((c) => (
                  <tr key={c.protocolo}>
                    <td>{c.solicitante_nome}</td>
                    <td>{c.titulo}</td>
                    <td>
                      <span
                        className={
                          "badge " +
                          ({
                            Aberto: "badge-aberto",
                            "Em andamento": "badge-andamento",
                            Fechado: "badge-fechado",
                          }[c.status] || "")
                        }
                      >
                        {situacao(c.status)}
                      </span>
                    </td>
                    <td>
                      <time dateTime={c.data_abertura}>
                        {dataHora(c.data_abertura)}
                      </time>
                    </td>
                    <td>
                      <time dateTime={c.data_atualizacao || c.data_abertura}>
                        {dataHora(c.data_atualizacao || c.data_abertura)}
                      </time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!erro && !chamados.length && (
              <div className="empty-state">
                <h2>Nenhum chamado encontrado</h2>
                <p>
                  Altere o nome ou a situação para consultar outros chamados
                  desta empresa.
                </p>
              </div>
            )}
          </div>
        )}
      </section>
      <nav
        className="lista-chamados-paginacao"
        aria-label="Paginação dos chamados"
      >
        <button
          className="btn btn-secondary btn-sm"
          disabled={loading || filtros.pagina === 1}
          onClick={() => setFiltros((f) => ({ ...f, pagina: f.pagina - 1 }))}
        >
          Anterior
        </button>
        <span className="lista-chamados-paginacao-texto">
          Página {filtros.pagina} de {Math.max(1, Math.ceil(total / 20))}
        </span>
        <button
          className="btn btn-secondary btn-sm"
          disabled={loading || filtros.pagina * 20 >= total}
          onClick={() => setFiltros((f) => ({ ...f, pagina: f.pagina + 1 }))}
        >
          Próxima
        </button>
      </nav>
    </PublicLayout>
  );
}
