import { Link } from "react-router-dom";
import PublicLayout from "../../../components/PublicLayout/PublicLayout";
import { usePortal } from "../../../contexts/PortalContext";
import "./Inicio.css";
export default function Inicio() {
  const { empresa, caminho } = usePortal();
  return (
    <PublicLayout>
      <div className="inicio-container">
        <div className="inicio-header">
          <h1 className="inicio-title">Deskio - {empresa.nome}</h1>
          <p className="inicio-subtitle">Escolha o tipo de atendimento</p>
        </div>
        <div className="inicio-options">
          {[
            [
              "/abrir-chamado",
              "CH",
              "Abrir Chamado",
              "Suporte de TI e envio de prints",
            ],
            [
              "/solicitar-equipamento",
              "EQ",
              "Solicitar Equipamento",
              "Mouse, teclado, monitor, notebook e acessórios",
            ],
            [
              "/chamados",
              "ME",
              "Chamados da Empresa",
              "Consulte a situação dos chamados desta empresa",
            ],
          ].map(([path, icon, title, subtitle]) => (
            <Link to={caminho(path)} className="inicio-option-card" key={path}>
              <span className="inicio-option-icon">{icon}</span>
              <span className="inicio-option-content">
                <strong>{title}</strong>
                <small>{subtitle}</small>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}
