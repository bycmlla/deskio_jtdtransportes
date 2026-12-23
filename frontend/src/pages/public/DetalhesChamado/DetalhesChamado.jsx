import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { usePortal } from "../../../contexts/PortalContext";
import PublicLayout from "../../../components/PublicLayout/PublicLayout";
import Anexos from "../../../components/Anexos";
import Spinner from "../../../components/ui/Spinner";
import StatusBadge from "../../../components/ui/StatusBadge";
import { mensagemErro } from "../../../utils/mensagemErro";
export default function DetalhesChamado() {
  const { protocolo } = useParams(),
    { cliente, colaborador, caminho } = usePortal();
  const [chamado, setChamado] = useState(null),
    [erro, setErro] = useState(""),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!colaborador) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setChamado(null);
    cliente
      .get("/chamados/" + encodeURIComponent(protocolo))
      .then((r) => setChamado(r.data))
      .catch((e) =>
        setErro(mensagemErro(e, "Não foi possível consultar.")),
      )
      .finally(() => setLoading(false));
  }, [cliente, colaborador, protocolo]);
  return (
    <PublicLayout>
      {loading ? (
        <Spinner />
      ) : !colaborador ? (
        <div className="card portal-access">
          <h1>Consulte pelo seu acesso</h1>
          <p>
            Para proteger seus dados, o protocolo sozinho não permite consultar
            o chamado.
          </p>
          <Link to={caminho("/acesso")}>
            Receber acesso no e-mail corporativo
          </Link>
        </div>
      ) : erro ? (
        <div className="alert alert-error" role="alert">
          {erro}
        </div>
      ) : (
        chamado && (
          <article className="card">
            <p>{chamado.protocolo}</p>
            <h1>{chamado.titulo}</h1>
            <StatusBadge status={chamado.status} />
            <p className="portal-note">
              {chamado.solicitante_nome} · {chamado.setor?.nome} ·{" "}
              {new Date(chamado.data_abertura).toLocaleString("pt-BR")}
            </p>
            <p style={{ whiteSpace: "pre-wrap" }}>{chamado.descricao}</p>
            <Anexos anexos={chamado.anexos} cliente={cliente} />
            <Link to={caminho("/chamados")}>Voltar para Chamados da Empresa</Link>
          </article>
        )
      )}
    </PublicLayout>
  );
}
