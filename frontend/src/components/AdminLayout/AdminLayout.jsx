import { Link, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import "./AdminLayout.css";
import DashboardIcon from "../../assets/icons/dashboard.png";
import ChamadosIcon from "../../assets/icons/chamados.png";
import SetoresIcon from "../../assets/icons/setor.png";

const navItems = [
  { to: "/admin", label: "Dashboard", icon: DashboardIcon },
  { to: "/admin/chamados", label: "Chamados", icon: ChamadosIcon },
  {
    to: "/admin/chamados-por-empresa",
    label: "Chamados por empresa",
    icon: ChamadosIcon,
  },
  { to: "/admin/colaboradores", label: "Colaboradores", icon: SetoresIcon },
  { to: "/admin/empresas", label: "Empresas", icon: SetoresIcon },
  {
    to: "/admin/historico-pendente",
    label: "Histórico pendente",
    icon: ChamadosIcon,
  },
  {
    label: "Almoxarifado",
    icon: SetoresIcon,
    children: [
      { to: "/admin/almoxarifado/estoque", label: "Estoque" },
      {
        to: "/admin/almoxarifado/solicitacoes",
        label: "Solicitações de Equipamentos",
      },
      { to: "/admin/almoxarifado/alocados", label: "Equipamentos Alocados" },
      { to: "/admin/almoxarifado/computadores", label: "Computadores" },
      { to: "/admin/almoxarifado/movimentacoes", label: "Movimentações" },
    ],
  },
  { to: "/admin/setores", label: "Setores", icon: SetoresIcon },
];

export default function AdminLayout({ children }) {
  useEffect(() => {
    document.title = "Deskio - Administração";
  }, []);
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuAberto, setMenuAberto] = useState(false);
  const botaoMenuRef = useRef(null);

  // Fecha o menu do celular a cada navegação, inclusive pelo botão voltar.
  useEffect(() => {
    setMenuAberto(false);
  }, [location.key]);

  useEffect(() => {
    if (!menuAberto) return;

    function handleKeyDown(event) {
      if (event.key !== "Escape") return;
      setMenuAberto(false);
      botaoMenuRef.current?.focus();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuAberto]);

  function handleLogout() {
    logout();
    navigate("/admin/login");
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <div className="admin-brand">
            <div className="admin-brand-logo">D</div>

            <div>
              <div className="admin-brand-title">Deskio</div>
              <div className="admin-brand-subtitle">Painel Admin</div>
            </div>
          </div>

          <button
            ref={botaoMenuRef}
            type="button"
            className="admin-menu-toggle"
            aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuAberto}
            aria-controls="admin-menu"
            onClick={() => setMenuAberto((aberto) => !aberto)}
          >
            <span className="admin-menu-toggle-icon" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>

        <div
          id="admin-menu"
          className={menuAberto ? "admin-menu admin-menu-open" : "admin-menu"}
        >
          <nav className="admin-nav" aria-label="Menu administrativo">
            {navItems.map((item) => {
              if (item.children) {
                const groupActive = item.children.some((child) =>
                  location.pathname.startsWith(child.to),
                );

                return (
                  <div
                    key={item.label}
                    className={
                      groupActive
                        ? "admin-nav-group admin-nav-group-active"
                        : "admin-nav-group"
                    }
                  >
                    <div className="admin-nav-group-label">
                      <img
                        src={item.icon}
                        alt={item.label}
                        className="admin-nav-icon"
                      />
                      <span>{item.label}</span>
                    </div>

                    <div className="admin-nav-submenu">
                      {item.children.map((child) => {
                        const childActive =
                          location.pathname === child.to ||
                          location.pathname.startsWith(`${child.to}/`);

                        return (
                          <Link
                            key={child.to}
                            to={child.to}
                            className={
                              childActive
                                ? "admin-nav-link admin-nav-sub-link active"
                                : "admin-nav-link admin-nav-sub-link"
                            }
                          >
                            <span>{child.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              const active =
                location.pathname === item.to ||
                (item.to !== "/admin" &&
                  location.pathname.startsWith(item.to + "/"));

              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={active ? "admin-nav-link active" : "admin-nav-link"}
                >
                  <img
                    src={item.icon}
                    alt={item.label}
                    className="admin-nav-icon"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="admin-user-box">
            <div className="admin-user-info">
              <p className="admin-user-name">{usuario?.nome}</p>
              <p className="admin-user-role">{usuario?.perfil}</p>
            </div>

            <button
              onClick={handleLogout}
              className="btn btn-ghost btn-sm admin-logout-button"
            >
              Sair
            </button>
          </div>
        </div>
      </aside>

      {menuAberto && (
        <div
          className="admin-menu-backdrop"
          aria-hidden="true"
          onClick={() => setMenuAberto(false)}
        />
      )}

      <main className="admin-main">{children}</main>
    </div>
  );
}
