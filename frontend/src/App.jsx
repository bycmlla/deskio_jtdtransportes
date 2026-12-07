import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
  useLocation,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";

import { PortalProvider } from "./contexts/PortalContext";
import Acesso from "./pages/public/Acesso";
import Colaboradores from "./pages/admin/Colaboradores";
import Empresas from "./pages/admin/Empresas";
import HistoricoPendente from "./pages/admin/HistoricoPendente";
import "./styles/portais.css";
import Inicio from "./pages/public/Inicio/Inicio";
import AbrirChamado from "./pages/public/AbrirChamado/AbrirChamado";
import Confirmacao from "./pages/public/Confirmacao/Confirmacao";
import ConfirmacaoEquipamento from "./pages/public/ConfirmacaoEquipamento/ConfirmacaoEquipamento";
import DetalhesChamado from "./pages/public/DetalhesChamado/DetalhesChamado";
import ListaChamados from "./pages/public/ListaChamados/ListaChamados";
import SolicitarEquipamento from "./pages/public/SolicitarEquipamento/SolicitarEquipamento";

import Login from "./pages/admin/Login/Login";
import Dashboard from "./pages/admin/Dashboard/Dashboard";
import ListaChamadosAdmin from "./pages/admin/ListaChamadosAdmin/ListaChamadosAdmin";
import DetalhesChamadoAdmin from "./pages/admin/DetalhesChamadoAdmin/DetalhesChamadoAdmin";
import Setores from "./pages/admin/Setores/Setores";
import EstoqueEquipamentos from "./pages/admin/EstoqueEquipamentos/EstoqueEquipamentos";
import SolicitacoesEquipamentos from "./pages/admin/SolicitacoesEquipamentos/SolicitacoesEquipamentos";
import EquipamentosAlocados from "./pages/admin/EquipamentosAlocados/EquipamentosAlocados";
import Computadores from "./pages/admin/Computadores/Computadores";
import MovimentacoesEquipamentos from "./pages/admin/MovimentacoesEquipamentos/MovimentacoesEquipamentos";

function PrivateRoute({ children }) {
  const { usuario } = useAuth();
  return usuario ? children : <Navigate to="/admin/login" replace />;
}

function PublicOnlyRoute({ children }) {
  const { usuario } = useAuth();
  return !usuario ? children : <Navigate to="/admin" replace />;
}

function PortalPages() {
  const { empresaSlug } = useParams();
  return (
    <PortalProvider key={empresaSlug} slug={empresaSlug}>
      <Routes>
        <Route index element={<Inicio />} />
        <Route path="abrir-chamado" element={<AbrirChamado />} />
        <Route
          path="chamado/confirmacao/:protocolo"
          element={<Confirmacao />}
        />
        <Route
          path="equipamento/confirmacao/:protocolo"
          element={<ConfirmacaoEquipamento />}
        />
        <Route path="chamado/:protocolo" element={<DetalhesChamado />} />
        <Route path="chamados" element={<ListaChamados />} />
        <Route
          path="solicitar-equipamento"
          element={<SolicitarEquipamento />}
        />
        <Route path="acesso" element={<Acesso />} />
        <Route path="*" element={<Navigate to={"/" + empresaSlug} replace />} />
      </Routes>
    </PortalProvider>
  );
}
function LegacyPortalRedirect() {
  const location = useLocation();
  return (
    <Navigate
      to={
        "/jtd" +
        (location.pathname === "/" ? "" : location.pathname) +
        location.search +
        location.hash
      }
      state={location.state}
      replace
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/" element={<LegacyPortalRedirect />} />
          <Route path="/abrir-chamado" element={<LegacyPortalRedirect />} />
          <Route
            path="/chamado/confirmacao/:protocolo"
            element={<LegacyPortalRedirect />}
          />
          <Route
            path="/equipamento/confirmacao/:protocolo"
            element={<LegacyPortalRedirect />}
          />
          <Route
            path="/chamado/:protocolo"
            element={<LegacyPortalRedirect />}
          />
          <Route path="/chamados" element={<LegacyPortalRedirect />} />
          <Route
            path="/solicitar-equipamento"
            element={<LegacyPortalRedirect />}
          />
          <Route path="/:empresaSlug/*" element={<PortalPages />} />

          <Route
            path="/admin/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <PrivateRoute>
                <Dashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/chamados"
            element={
              <PrivateRoute>
                <ListaChamadosAdmin />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/chamados/:id"
            element={
              <PrivateRoute>
                <DetalhesChamadoAdmin />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/equipamentos"
            element={
              <PrivateRoute>
                <EstoqueEquipamentos />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/solicitacoes-equipamentos"
            element={
              <PrivateRoute>
                <SolicitacoesEquipamentos />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/equipamentos-alocados"
            element={
              <PrivateRoute>
                <EquipamentosAlocados />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/computadores"
            element={
              <PrivateRoute>
                <Computadores />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/movimentacoes-equipamentos"
            element={
              <PrivateRoute>
                <MovimentacoesEquipamentos />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/almoxarifado"
            element={<Navigate to="/admin/almoxarifado/estoque" replace />}
          />
          <Route
            path="/admin/almoxarifado/estoque"
            element={
              <PrivateRoute>
                <EstoqueEquipamentos />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/almoxarifado/solicitacoes"
            element={
              <PrivateRoute>
                <SolicitacoesEquipamentos />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/almoxarifado/alocados"
            element={
              <PrivateRoute>
                <EquipamentosAlocados />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/almoxarifado/computadores"
            element={
              <PrivateRoute>
                <Computadores />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/almoxarifado/movimentacoes"
            element={
              <PrivateRoute>
                <MovimentacoesEquipamentos />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/chamados-por-empresa"
            element={
              <PrivateRoute>
                <ListaChamadosAdmin porEmpresa />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/colaboradores"
            element={
              <PrivateRoute>
                <Colaboradores />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/empresas"
            element={
              <PrivateRoute>
                <Empresas />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/historico-pendente"
            element={
              <PrivateRoute>
                <HistoricoPendente />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/setores"
            element={
              <PrivateRoute>
                <Setores />
              </PrivateRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
