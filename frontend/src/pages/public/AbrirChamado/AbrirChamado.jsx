import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PublicLayout from "../../../components/PublicLayout/PublicLayout";
import SolicitanteFields, {
  ErroCampo,
  validarSolicitante,
} from "../../../components/SolicitanteFields";
import { usePortal } from "../../../contexts/PortalContext";
import "./AbrirChamado.css";
import { mensagemErro } from "../../../utils/mensagemErro";

const ORDEM_CAMPOS = [
  "solicitante_nome",
  "solicitante_whatsapp",
  "setor_id",
  "titulo",
  "descricao",
];
const MIN_TITULO = 5,
  MIN_DESCRICAO = 10;
const tamanho = (v) => String(v || "").trim().length;

function validar(dados, colaborador) {
  const erros = validarSolicitante(dados, colaborador);
  const titulo = tamanho(dados.titulo),
    descricao = tamanho(dados.descricao);
  if (titulo < MIN_TITULO)
    erros.titulo = titulo
      ? `O título precisa ter pelo menos ${MIN_TITULO} caracteres (você escreveu ${titulo}).`
      : "Informe um título para o chamado.";
  if (descricao < MIN_DESCRICAO)
    erros.descricao = descricao
      ? `A descrição precisa ter pelo menos ${MIN_DESCRICAO} caracteres (você escreveu ${descricao}).`
      : "Descreva o problema.";
  return erros;
}

export default function AbrirChamado() {
  const { empresa, cliente, caminho, colaborador } = usePortal(),
    navigate = useNavigate();
  const [dados, setDados] = useState({
    solicitante_nome: "",
    solicitante_whatsapp: "",
    setor_id: "",
    titulo: "",
    descricao: "",
    prioridade: "Baixa",
  });
  const [prints, setPrints] = useState([]),
    [previews, setPreviews] = useState([]),
    [erro, setErro] = useState(""),
    [loading, setLoading] = useState(false),
    [tentouEnviar, setTentouEnviar] = useState(false);
  // Depois da primeira tentativa, as mensagens somem conforme o campo é corrigido.
  const erros = tentouEnviar ? validar(dados, colaborador) : {};
  const qtdErros = Object.keys(erros).length;
  useEffect(() => {
    const urls = prints.map((file) => ({
      nome: file.name,
      url: URL.createObjectURL(file),
    }));
    setPreviews(urls);
    return () => urls.forEach((p) => URL.revokeObjectURL(p.url));
  }, [prints]);
  function adicionar(files) {
    const novos = Array.from(files);
    if (
      prints.length + novos.length > 3 ||
      novos.some(
        (f) =>
          f.size > 5 * 1024 * 1024 ||
          !["image/png", "image/jpeg", "image/webp"].includes(f.type),
      )
    ) {
      setErro("Anexe até 3 prints PNG, JPEG ou WebP de até 5 MB cada.");
      return;
    }
    setErro("");
    setPrints((p) => [...p, ...novos]);
  }
  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setTentouEnviar(true);
    const invalidos = validar(dados, colaborador);
    const primeiro = ORDEM_CAMPOS.find((campo) => invalidos[campo]);
    if (primeiro) {
      const campo = document.getElementById(primeiro);
      campo?.scrollIntoView({ behavior: "smooth", block: "center" });
      campo?.focus({ preventScroll: true });
      return;
    }
    setLoading(true);
    try {
      const payload = new FormData();
      Object.entries(dados).forEach(([k, v]) => {
        if (v !== undefined) payload.append(k, v);
      });
      prints.forEach((file) => payload.append("prints", file));
      const { data } = await cliente.post("/chamados", payload);
      navigate(caminho("/chamado/confirmacao/" + data.protocolo), {
        state: data,
      });
    } catch (e) {
      setErro(mensagemErro(e, "Não foi possível abrir o chamado."));
    } finally {
      setLoading(false);
    }
  }
  const atualizar = (e) =>
    setDados((d) => ({ ...d, [e.target.name]: e.target.value }));
  return (
    <PublicLayout>
      <div className="abrir-chamado-container portal-form">
        <div className="abrir-chamado-header">
          <h1 className="abrir-chamado-title">Abrir Chamado</h1>
          <p className="abrir-chamado-subtitle">
            Suporte de TI · {empresa.nome}
          </p>
        </div>
        <form
          noValidate
          onSubmit={enviar}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              adicionar(e.clipboardData.files);
            }
          }}
        >
          <SolicitanteFields dados={dados} setDados={setDados} erros={erros} />
          <section className="card abrir-chamado-card">
            <h2 className="abrir-chamado-section-title">
              Detalhes do problema
            </h2>
            <div className="form-group">
              <label htmlFor="titulo">Título *</label>
              <input
                id="titulo"
                name="titulo"
                value={dados.titulo}
                onChange={atualizar}
                minLength={5}
                maxLength={200}
                required
                aria-invalid={Boolean(erros.titulo)}
                aria-describedby={erros.titulo ? "titulo-erro" : undefined}
              />
              <ErroCampo id="titulo" erro={erros.titulo} />
            </div>
            <div className="form-group">
              <label htmlFor="descricao">Descreva o problema *</label>
              <div
                id="descricao-orientacao"
                className="abrir-chamado-orientacao"
              >
                <ul>
                  <li>
                    O que você estava tentando fazer e onde o problema
                    aconteceu?
                  </li>
                  <li>Qual resultado você esperava?</li>
                  <li>
                    O que aconteceu de fato? Se apareceu uma mensagem de erro,
                    informe o que ela dizia.
                  </li>
                </ul>
              </div>
              <textarea
                id="descricao"
                name="descricao"
                value={dados.descricao}
                onChange={atualizar}
                aria-describedby={
                  "descricao-orientacao descricao-contador" +
                  (erros.descricao ? " descricao-erro" : "")
                }
                aria-invalid={Boolean(erros.descricao)}
                placeholder="Ex.: Tentei entrar no e-mail da empresa pelo computador. Esperava abrir minha caixa de entrada, mas apareceu a mensagem ‘Não foi possível conectar ao servidor’."
                minLength={10}
                maxLength={20000}
                rows={5}
                required
              />
              <ErroCampo id="descricao" erro={erros.descricao} />
              <small
                id="descricao-contador"
                className={
                  "abrir-chamado-ajuda" +
                  (tamanho(dados.descricao) < MIN_DESCRICAO
                    ? " abrir-chamado-contador-pendente"
                    : "")
                }
              >
                {tamanho(dados.descricao)} caracteres (mínimo {MIN_DESCRICAO})
              </small>
            </div>
            <div className="form-group">
              <label htmlFor="prioridade">Prioridade *</label>
              <select
                id="prioridade"
                name="prioridade"
                value={dados.prioridade}
                onChange={atualizar}
              >
                {["Baixa", "Média", "Alta"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="prints">Anexar evidências</label>
              <p
                id="prints-orientacao"
                className="abrir-chamado-orientacao abrir-chamado-orientacao-anexo"
              >
                Se o problema aparecer na tela, anexe um print que mostre o que
                aconteceu. Se houver uma mensagem de erro, inclua a mensagem
                inteira no print.
              </p>
              <input
                id="prints"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                aria-describedby="prints-orientacao prints-ajuda"
                onChange={(e) => {
                  adicionar(e.target.files);
                  e.target.value = "";
                }}
              />
              <small id="prints-ajuda" className="abrir-chamado-ajuda">
                Você pode enviar até 3 imagens de 5 MB cada ou colar um print
                com Ctrl+V.
              </small>
            </div>
            <div className="portal-preview">
              {previews.map((p, i) => (
                <figure key={p.url}>
                  <img src={p.url} alt={"Prévia de " + p.nome} />
                  <figcaption>{p.nome}</figcaption>
                  <button
                    className="btn btn-ghost btn-sm"
                    type="button"
                    onClick={() =>
                      setPrints((all) => all.filter((_, n) => n !== i))
                    }
                  >
                    Remover print
                  </button>
                </figure>
              ))}
            </div>
          </section>
          {qtdErros > 0 && (
            <div className="alert alert-error" role="alert">
              {qtdErros === 1
                ? "O chamado não foi aberto: corrija o campo destacado acima."
                : `O chamado não foi aberto: corrija os ${qtdErros} campos destacados acima.`}
            </div>
          )}
          {erro && (
            <div className="alert alert-error" role="alert">
              {erro}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary abrir-chamado-submit"
          >
            {loading ? "Enviando..." : "Abrir Chamado"}
          </button>
        </form>
      </div>
    </PublicLayout>
  );
}
