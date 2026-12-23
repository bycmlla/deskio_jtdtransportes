import { createContext, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import api from "../services/api";
import Spinner from "../components/ui/Spinner";
import { mensagemErro } from "../utils/mensagemErro";

const PortalContext = createContext(null);
export function PortalProvider({ slug, children }) {
  const key = `deskio_portal_${slug}`;
  const [empresa, setEmpresa] = useState(null),
    [colaborador, setColaborador] = useState(null);
  const [loading, setLoading] = useState(true),
    [erro, setErro] = useState("");
  const cliente = useMemo(() => {
    const client = axios.create({
      baseURL: `${api.defaults.baseURL.replace(/\/$/, "")}/portais/${encodeURIComponent(slug)}`,
    });
    client.interceptors.request.use((config) => {
      const token = sessionStorage.getItem(key);
      if (token) config.headers["X-Portal-Session"] = token;
      return config;
    });
    client.interceptors.response.use(
      (r) => r,
      (error) => {
        if (error.response?.status === 401 && sessionStorage.getItem(key)) {
          sessionStorage.removeItem(key);
          setColaborador(null);
        }
        return Promise.reject(error);
      },
    );
    return client;
  }, [slug, key]);
  useEffect(() => {
    let active = true;
    cliente
      .get("/")
      .then(async ({ data }) => {
        if (!active) return;
        setEmpresa(data);
        document.title = `Deskio - ${data.nome}`;
        if (sessionStorage.getItem(key)) {
          try {
            const r = await cliente.get("/sessao");
            if (active) setColaborador(r.data.colaborador);
          } catch {
            /* acesso novo pode ser solicitado */
          }
        }
      })
      .catch((e) => {
        if (active)
          setErro(
            mensagemErro(e, "Não foi possível carregar o portal."),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cliente, key]);
  async function entrar(token) {
    const { data } = await cliente.post("/acesso/confirmar", { token });
    sessionStorage.setItem(key, data.token);
    setColaborador(data.colaborador);
  }
  async function sair() {
    try {
      await cliente.delete("/sessao");
    } finally {
      sessionStorage.removeItem(key);
      setColaborador(null);
    }
  }
  if (loading) return <Spinner />;
  if (erro)
    return (
      <main className="public-main">
        <div className="alert alert-error">{erro}</div>
        <a href={window.location.href}>Tentar novamente</a>
      </main>
    );
  return (
    <PortalContext.Provider
      value={{
        empresa,
        colaborador,
        cliente,
        entrar,
        sair,
        caminho: (path = "") => `/${slug}${path}`,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}
export const usePortal = () => useContext(PortalContext);
