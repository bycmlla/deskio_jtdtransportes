import { Link, useLocation, useParams } from "react-router-dom";
import { usePortal } from "../../../contexts/PortalContext";
import PublicLayout from "../../../components/PublicLayout/PublicLayout";
export default function Confirmacao() {
  const { protocolo } = useParams(),
    { state } = useLocation(),
    { colaborador, caminho } = usePortal();
  return (
    <PublicLayout>
      <div className="card portal-access">
        <h1>Chamado registrado</h1>
        <p>Guarde seu protocolo:</p>
        <strong style={{ fontSize: 24 }}>{protocolo}</strong>
        {state && (
          <p>
            {state.titulo} · {state.prints || 0} print(s) anexado(s)
          </p>
        )}
        {colaborador ? (
          <Link
            className="btn btn-primary"
            to={caminho("/chamado/" + protocolo)}
          >
            Acompanhar chamado
          </Link>
        ) : (
          <p>
            Acompanhe a situação do atendimento na lista de chamados da empresa.
          </p>
        )}
        <Link to={caminho("/chamados")}>Chamados da Empresa</Link>
        <Link to={caminho()}>Voltar ao início</Link>
      </div>
    </PublicLayout>
  );
}
