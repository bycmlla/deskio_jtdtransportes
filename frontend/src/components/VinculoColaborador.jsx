import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { mensagemErro } from "../utils/mensagemErro";
export default function VinculoColaborador({ chamado, onSaved }) {
  const { usuario } = useAuth(),
    [lista, setLista] = useState([]),
    [id, setId] = useState(""),
    [erro, setErro] = useState(""),
    [confirmado, setConfirmado] = useState(false),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    if (chamado.empresa_id && !chamado.colaborador_id)
      api
        .get("/admin/colaboradores", {
          params: { empresa_id: chamado.empresa_id },
        })
        .then((r) => setLista(r.data.filter((c) => c.ativo)))
        .catch(() => {});
  }, [chamado.empresa_id, chamado.colaborador_id]);
  if (chamado.colaborador_id)
    return (
      <p className="portal-note">
        Colaborador identificado:{" "}
        {chamado.colaborador?.nome || chamado.solicitante_nome} · ID{" "}
        {chamado.colaborador_id}
      </p>
    );
  if (!chamado.empresa_id)
    return (
      <p className="portal-note">
        Classifique a empresa no histórico pendente antes de vincular o
        colaborador.
      </p>
    );
  if (usuario?.perfil !== "admin") return null;
  async function salvar(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.patch(`/admin/chamados/${chamado.id}/colaborador`, {
        colaborador_id: Number(id),
      });
      await onSaved();
    } catch (e) {
      setErro(mensagemErro(e, "Não foi possível vincular."));
    } finally {
      setLoading(false);
    }
  }
  return (
    <form onSubmit={salvar} className="portal-anexos">
      <h3>Vincular ao cadastro do colaborador</h3>
      <p>
        Confira o solicitante antes de liberar o acesso individual aos detalhes
        deste chamado.
      </p>
      <select
        aria-label="Colaborador para vincular"
        value={id}
        onChange={(e) => setId(e.target.value)}
        required
      >
        <option value="">Selecione o colaborador da empresa</option>
        {lista.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome} · ID {c.id}
          </option>
        ))}
      </select>
      <label>
        <input
          type="checkbox"
          checked={confirmado}
          onChange={(e) => setConfirmado(e.target.checked)}
          required
        />{" "}
        Conferi a identidade do solicitante.
      </label>
      <button className="btn btn-secondary" disabled={loading || !confirmado}>
        Vincular colaborador
      </button>
      {erro && <p role="alert">{erro}</p>}
    </form>
  );
}
