import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import "./MenuAcoes.css";

const MARGEM = 8;
const DISTANCIA = 4;

// Botão "⋮" que abre as ações de um registro em um menu flutuante.
// O menu é renderizado no body para não ser cortado pela rolagem da tabela.
// acoes: [{ label, to | onClick, disabled, perigo }]
export default function MenuAcoes({ rotulo, acoes }) {
  const [aberto, setAberto] = useState(false);
  const botaoRef = useRef(null);
  const menuRef = useRef(null);

  function itensAtivos() {
    return [
      ...menuRef.current.querySelectorAll('[role="menuitem"]:not(:disabled)'),
    ];
  }

  function fechar() {
    setAberto(false);
    botaoRef.current?.focus({ preventScroll: true });
  }

  // Abre acima do botão; se não couber, abre abaixo.
  useLayoutEffect(() => {
    if (!aberto) return;

    const botao = botaoRef.current.getBoundingClientRect();
    const menu = menuRef.current;
    const acima = botao.top - menu.offsetHeight - DISTANCIA;
    const limite = window.innerHeight - menu.offsetHeight - MARGEM;
    const topo =
      acima >= MARGEM ? acima : Math.min(botao.bottom + DISTANCIA, limite);

    menu.style.top = `${Math.max(MARGEM, topo)}px`;
    menu.style.left = `${Math.max(MARGEM, botao.right - menu.offsetWidth)}px`;
    itensAtivos()[0]?.focus({ preventScroll: true });
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;

    const fecharSemFoco = () => setAberto(false);

    function handlePointerDown(event) {
      if (
        !menuRef.current?.contains(event.target) &&
        !botaoRef.current?.contains(event.target)
      ) {
        fecharSemFoco();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("scroll", fecharSemFoco, true);
    window.addEventListener("resize", fecharSemFoco);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("scroll", fecharSemFoco, true);
      window.removeEventListener("resize", fecharSemFoco);
    };
  }, [aberto]);

  function handleKeyDown(event) {
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      fechar();
      return;
    }

    const itens = itensAtivos();
    const atual = itens.indexOf(document.activeElement);
    const destino = {
      ArrowDown: (atual + 1) % itens.length,
      ArrowUp: (atual - 1 + itens.length) % itens.length,
      Home: 0,
      End: itens.length - 1,
    }[event.key];

    if (destino === undefined) return;
    event.preventDefault();
    itens[destino]?.focus();
  }

  return (
    <>
      <button
        ref={botaoRef}
        type="button"
        className="menu-acoes-botao"
        aria-label={rotulo}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => setAberto((valor) => !valor)}
      >
        <span aria-hidden="true">⋮</span>
      </button>

      {aberto &&
        createPortal(
          <div
            ref={menuRef}
            className="menu-acoes"
            role="menu"
            aria-label={rotulo}
            onKeyDown={handleKeyDown}
          >
            {acoes.map((acao) => {
              const className = acao.perigo
                ? "menu-acoes-item menu-acoes-item-perigo"
                : "menu-acoes-item";

              return acao.to ? (
                <Link
                  key={acao.label}
                  to={acao.to}
                  role="menuitem"
                  className={className}
                >
                  {acao.label}
                </Link>
              ) : (
                <button
                  key={acao.label}
                  type="button"
                  role="menuitem"
                  className={className}
                  disabled={acao.disabled}
                  onClick={() => {
                    fechar();
                    acao.onClick();
                  }}
                >
                  {acao.label}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
