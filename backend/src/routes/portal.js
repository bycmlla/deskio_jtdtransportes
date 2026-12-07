import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  asyncRoute,
  identificarEmpresa,
  identificarColaborador,
  exigirColaborador,
} from "../middleware/portal.js";
import * as portal from "../controllers/portalController.js";

const router = Router({ mergeParams: true });
router.use(identificarEmpresa);
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
const limiteAcesso = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  message: {
    error:
      "Muitas tentativas. Aguarde alguns minutos para solicitar outro acesso.",
  },
});
router.get("/", asyncRoute(portal.metadados));
router.get("/chamados", asyncRoute(portal.chamadosEmpresa));
router.post(
  "/acesso/solicitar",
  limiteAcesso,
  asyncRoute(portal.solicitarAcesso),
);
router.post(
  "/acesso/confirmar",
  limiteAcesso,
  asyncRoute(portal.confirmarAcesso),
);
router.use(identificarColaborador);
router.get("/sessao", asyncRoute(portal.sessao));
router.delete("/sessao", exigirColaborador, asyncRoute(portal.encerrarSessao));
router.get("/setores", asyncRoute(portal.setores));
router.get("/colaboradores", exigirColaborador, asyncRoute(portal.nomes));
router.post(
  "/chamados",
  rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    message: { error: "Aguarde antes de abrir outro chamado." },
  }),
  portal.receberPrints,
  asyncRoute(portal.criarChamado),
);
router.get(
  "/meus-chamados",
  exigirColaborador,
  asyncRoute(portal.meusChamados),
);
router.get(
  "/chamados/:protocolo",
  exigirColaborador,
  asyncRoute(portal.detalhesChamado),
);
router.get("/anexos/:id", exigirColaborador, asyncRoute(portal.baixarAnexo));
router.post(
  "/solicitacoes-equipamentos",
  asyncRoute(portal.solicitarEquipamento),
);
router.get(
  "/solicitacoes-equipamentos",
  exigirColaborador,
  asyncRoute(portal.minhasSolicitacoes),
);
export default router;
