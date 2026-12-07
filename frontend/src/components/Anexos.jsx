import { useState } from "react";
export default function Anexos({ anexos = [], cliente }) {
  const [erro, setErro] = useState("");
  async function baixar(anexo) {
    try {
      setErro("");
      const { data } = await cliente.get(`/anexos/${anexo.id}`, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(data),
        a = document.createElement("a");
      a.href = url;
      a.download = anexo.nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setErro("Não foi possível acessar este anexo.");
    }
  }
  return (
    <section className="portal-anexos">
      <h3>Prints anexados</h3>
      {erro && <p role="alert">{erro}</p>}
      {anexos.length ? (
        anexos.map((a) => (
          <button
            className="btn btn-secondary btn-sm"
            key={a.id}
            onClick={() => baixar(a)}
            type="button"
          >
            Baixar {a.nome} ({Math.ceil(a.tamanho / 1024)} KB)
          </button>
        ))
      ) : (
        <p>Nenhum print anexado.</p>
      )}
    </section>
  );
}
