import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePortal } from "../../../contexts/PortalContext";
import PublicLayout from "../../../components/PublicLayout/PublicLayout";
import SolicitanteFields from "../../../components/SolicitanteFields";
import { mensagemErro } from "../../../utils/mensagemErro";
export default function SolicitarEquipamento() {
  const { empresa, cliente, caminho } = usePortal(),
    navigate = useNavigate();
  const [dados, setDados] = useState({
      solicitante_nome: "",
      solicitante_whatsapp: "",
      setor_id: "",
      equipamento_solicitado: "",
      justificativa: "",
      observacoes: "",
    }),
    [erro, setErro] = useState(""),
    [loading, setLoading] = useState(false);
  const atualizar = (e) =>
    setDados((d) => ({ ...d, [e.target.name]: e.target.value }));
  async function enviar(e) {
    e.preventDefault();
    setLoading(true);
    setErro("");
    try {
      const { data } = await cliente.post("/solicitacoes-equipamentos", dados);
      navigate(caminho("/equipamento/confirmacao/" + data.protocolo), {
        state: data,
      });
    } catch (e) {
      setErro(
        mensagemErro(e, "Não foi possível enviar a solicitação."),
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <PublicLayout>
      <div className="portal-form">
        <div className="page-header">
          <div>
            <h1 className="page-title">Solicitar Equipamento</h1>
            <p>{empresa.nome}</p>
          </div>
        </div>
        {erro && (
          <div className="alert alert-error" role="alert">
            {erro}
          </div>
        )}
        <form onSubmit={enviar}>
          <SolicitanteFields dados={dados} setDados={setDados} />
          <section className="card">
            <div className="form-group">
              <label htmlFor="equipamento_solicitado">
                Equipamento solicitado *
              </label>
              <input
                id="equipamento_solicitado"
                name="equipamento_solicitado"
                value={dados.equipamento_solicitado}
                onChange={atualizar}
                minLength={2}
                maxLength={150}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="justificativa">Justificativa *</label>
              <textarea
                id="justificativa"
                name="justificativa"
                rows={4}
                value={dados.justificativa}
                onChange={atualizar}
                minLength={10}
                maxLength={20000}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="observacoes">Observações</label>
              <textarea
                id="observacoes"
                name="observacoes"
                value={dados.observacoes}
                onChange={atualizar}
                maxLength={20000}
              />
            </div>
          </section>
          <button className="btn btn-primary" disabled={loading}>
            {loading ? "Enviando..." : "Enviar solicitação"}
          </button>
        </form>
      </div>
    </PublicLayout>
  );
}
