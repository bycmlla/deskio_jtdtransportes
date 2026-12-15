import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import sequelize from "./database.js";
import "./models/index.js";
import publicRoutes from "./routes/public.js";
import adminRoutes from "./routes/admin.js";
import bcrypt from "bcryptjs";
import { UsuarioAdmin } from "./models/index.js";
import portalRoutes from "./routes/portal.js";
import {
  prepararEmpresas,
  permitirRegistrosSemCpf,
} from "./services/empresas.js";
import { marcarComputadoresAntigosComoUsados } from "./controllers/equipamentosController.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
app.set("trust proxy", 1);

app.use(cors());
app.use(express.json());

app.use("/api/admin", adminRoutes);
app.use("/api/portais/:empresaSlug", portalRoutes);

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api", publicRoutes);
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status =
    err.status ||
    (err.code === "LIMIT_FILE_SIZE"
      ? 413
      : err.name === "MulterError"
        ? 400
        : err.name === "SequelizeUniqueConstraintError"
          ? 409
          : err.name === "SequelizeForeignKeyConstraintError"
            ? 400
            : 500);
  const message = err.status
    ? err.message
    : err.name === "MulterError"
      ? "Anexe até 3 prints PNG, JPEG ou WebP de até 5 MB cada."
      : status === 409
        ? "Já existe um cadastro com esses dados nesta empresa."
        : status === 400
          ? "Cadastro relacionado inválido."
          : "Não foi possível concluir a operação.";
  if (status === 500)
    console.error(
      "Falha na operação:",
      err.name,
      err.parent?.code || "",
      err.parent?.column || "",
    );
  res.status(status).json({ error: message });
});

async function seedAdmin() {
  try {
    const exists = await UsuarioAdmin.findOne({
      where: { email: "admin@helpdesk.com" },
    });
    if (!exists) {
      const hash = await bcrypt.hash("admin123", 10);
      await UsuarioAdmin.create({
        nome: "Administrador",
        email: "admin@helpdesk.com",
        senha_hash: hash,
        perfil: "admin",
        ativo: true,
        data_criacao: new Date(),
      });
      console.log("Admin padrão criado: admin@helpdesk.com / admin123");
    }
  } catch (err) {
    console.error("Erro ao criar admin padrão:", err.message);
  }
}

sequelize
  .sync({ alter: { drop: false } })
  .then(async () => {
    await permitirRegistrosSemCpf();
    await prepararEmpresas();
    await marcarComputadoresAntigosComoUsados();
    console.log("Banco de dados sincronizado");
    await seedAdmin();
    app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
  })
  .catch((err) => console.error("Erro ao conectar no banco:", err));
