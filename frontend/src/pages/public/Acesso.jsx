import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePortal } from "../../contexts/PortalContext";
import PublicLayout from "../../components/PublicLayout/PublicLayout";
import { mensagemErro } from "../../utils/mensagemErro";
export default function Acesso() {
  const { entrar, caminho, cliente } = usePortal(),
    navigate = useNavigate();
  const [token, setToken] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get("token") || "",
  );
  useEffect(() => {
    function receberLink() {
      const value = new URLSearchParams(window.location.hash.slice(1)).get(
        "token",
      );
      if (!value) return;
      setToken(value);
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }
    receberLink();
    window.addEventListener("hashchange", receberLink);
    return () => window.removeEventListener("hashchange", receberLink);
  }, []);
  const [erro, setErro] = useState(""),
    [loading, setLoading] = useState(false),
    [email, setEmail] = useState(""),
    [mensagem, setMensagem] = useState("");
  async function solicitar(e) {
    e.preventDefault();
    setErro("");
    setMensagem("");
    setLoading(true);
    try {
      const { data } = await cliente.post("/acesso/solicitar", { email });
      setMensagem(data.message);
    } catch (e) {
      setErro(
        mensagemErro(e, "Não foi possível solicitar o acesso."),
      );
    } finally {
      setLoading(false);
    }
  }
  async function confirmar() {
    setLoading(true);
    try {
      await entrar(token);
      navigate(caminho("/chamados"), { replace: true });
    } catch (e) {
      setErro(
        mensagemErro(e, "Não foi possível confirmar seu acesso."),
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <PublicLayout>
      <div className="card portal-access">
        <h1>{token ? "Confirmar meu acesso" : "Acesso individual"}</h1>
        <p>
          Use o e-mail corporativo cadastrado para acessar detalhes dos seus
          próprios chamados.
        </p>
        {erro && (
          <p className="alert alert-error" role="alert">
            {erro}
          </p>
        )}
        {token ? (
          <button
            onClick={confirmar}
            disabled={loading}
            className="btn btn-primary"
          >
            {loading ? "Confirmando..." : "Confirmar acesso"}
          </button>
        ) : (
          <form onSubmit={solicitar}>
            <div className="form-group">
              <label htmlFor="email-acesso">E-mail corporativo</label>
              <input
                id="email-acesso"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            {mensagem && (
              <p className="alert alert-success" role="status">
                {mensagem}
              </p>
            )}
            <button className="btn btn-primary" disabled={loading}>
              {loading ? "Enviando..." : "Enviar link de acesso"}
            </button>
          </form>
        )}
      </div>
    </PublicLayout>
  );
}
