import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { usePortal } from "../../contexts/PortalContext";
import "./PublicLayout.css";
export default function PublicLayout({ children }) {
  const navigate = useNavigate(),
    { empresa, colaborador, caminho, sair } = usePortal();
  const [protocolo, setProtocolo] = useState("");
  function buscar(e) {
    e.preventDefault();
    if (protocolo.trim())
      navigate(
        caminho(
          "/chamado/" + encodeURIComponent(protocolo.trim().toUpperCase()),
        ),
      );
  }
  return (
    <div className="public-layout">
      <header className="public-header">
        <Link to={caminho()} className="public-brand">
          <div className="public-brand-logo">D</div>
          <span className="public-brand-title">Deskio - {empresa.nome}</span>
        </Link>
        <div className="public-header-actions">
          <form onSubmit={buscar} className="public-search-form">
            <input
              aria-label="Buscar protocolo"
              value={protocolo}
              onChange={(e) => setProtocolo(e.target.value)}
              placeholder="Buscar protocolo..."
              className="public-search-input"
            />
            <button className="btn btn-secondary btn-sm">Buscar</button>
          </form>
          <Link to={caminho("/chamados")} className="btn btn-ghost btn-sm">
            Chamados da Empresa
          </Link>
          <Link
            to={caminho("/solicitar-equipamento")}
            className="btn btn-secondary btn-sm"
          >
            Solicitar Equipamento
          </Link>
          <Link
            to={caminho("/abrir-chamado")}
            className="btn btn-primary btn-sm"
          >
            Novo Chamado
          </Link>
          {colaborador && (
            <button className="btn btn-ghost btn-sm" onClick={sair}>
              Sair do meu acesso
            </button>
          )}
        </div>
      </header>
      <main className="public-main">{children}</main>
      <footer className="public-footer">
        Deskio - {empresa.nome} - Sistema de Suporte
      </footer>
    </div>
  );
}
