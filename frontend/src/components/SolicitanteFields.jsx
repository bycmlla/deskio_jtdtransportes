import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { usePortal } from "../contexts/PortalContext";

export default function SolicitanteFields({ dados, setDados }) {
  const { colaborador, cliente, caminho } = usePortal();
  const [setores, setSetores] = useState([]),
    [nomes, setNomes] = useState([]),
    [erro, setErro] = useState("");
  useEffect(() => {
    cliente
      .get("/setores")
      .then((r) => setSetores(r.data))
      .catch(() => setErro("Não foi possível carregar os setores."));
    if (colaborador)
      setDados((d) => ({
        ...d,
        solicitante_nome: colaborador.nome,
        setor_id: String(colaborador.setor_id),
        colaborador_id: colaborador.id,
      }));
    else setDados((d) => ({ ...d, colaborador_id: undefined }));
  }, [cliente, colaborador, setDados]);
  useEffect(() => {
    if (!colaborador || dados.solicitante_nome.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        cliente
          .get("/colaboradores", {
            params: { busca: dados.solicitante_nome },
            signal: controller.signal,
          })
          .then((r) => setNomes(r.data))
          .catch(() => {}),
      250,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [dados.solicitante_nome, colaborador, cliente]);
  const update = (e) =>
    setDados((d) => ({ ...d, [e.target.name]: e.target.value }));
  return (
    <section className="card abrir-chamado-card">
      <h2 className="abrir-chamado-section-title">Dados do solicitante</h2>
      {!colaborador && (
        <p className="portal-note">
          Acompanhe a situação do atendimento em{" "}
          <Link to={caminho("/chamados")}>Chamados da Empresa</Link>.
        </p>
      )}
      {colaborador && (
        <p className="portal-note">
          Acesso identificado. O chamado será vinculado ao seu cadastro.
        </p>
      )}
      {erro && <p className="alert alert-error">{erro}</p>}
      <div className="abrir-chamado-form-grid">
        <div className="form-group abrir-chamado-full-row">
          <label htmlFor="solicitante_nome">Nome completo *</label>
          <input
            id="solicitante_nome"
            name="solicitante_nome"
            value={dados.solicitante_nome}
            onChange={update}
            minLength={2}
            maxLength={100}
            required
            autoComplete="name"
            list={colaborador ? "nomes-empresa" : undefined}
          />
          {colaborador && (
            <datalist id="nomes-empresa">
              {nomes.map((n) => (
                <option key={n.id} value={n.nome}>{`ID ${n.id}`}</option>
              ))}
            </datalist>
          )}
          {colaborador && dados.solicitante_nome !== colaborador.nome && (
            <small>
              Seu acesso pertence a {colaborador.nome}. O cadastro identificado
              será usado no chamado.
            </small>
          )}
        </div>
        <div className="form-group">
          <label htmlFor="solicitante_whatsapp">WhatsApp *</label>
          <input
            id="solicitante_whatsapp"
            name="solicitante_whatsapp"
            type="tel"
            autoComplete="tel"
            value={dados.solicitante_whatsapp}
            onChange={update}
            minLength={10}
            maxLength={20}
            required
            placeholder="(11) 99999-9999"
          />
        </div>
        <div className="form-group">
          <label htmlFor="setor_id">Setor *</label>
          <select
            id="setor_id"
            name="setor_id"
            value={dados.setor_id}
            onChange={update}
            required
            disabled={Boolean(colaborador)}
          >
            <option value="">Selecione o setor</option>
            {setores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
