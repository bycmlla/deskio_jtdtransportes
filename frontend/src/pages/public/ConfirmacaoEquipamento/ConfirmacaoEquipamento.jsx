import { Link, useParams } from "react-router-dom";
import { usePortal } from "../../../contexts/PortalContext";
import PublicLayout from "../../../components/PublicLayout/PublicLayout";
export default function ConfirmacaoEquipamento() {
  const { protocolo } = useParams(),
    { caminho } = usePortal();
  return (
    <PublicLayout>
      <div className="card portal-access">
        <h1>Solicitação registrada</h1>
        <p>Guarde seu protocolo:</p>
        <strong>{protocolo}</strong>
        <Link to={caminho("/chamados")}>Chamados da Empresa</Link>
        <Link to={caminho()}>Voltar ao início</Link>
      </div>
    </PublicLayout>
  );
}
