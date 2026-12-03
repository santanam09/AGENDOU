const express = require("express");
const cors = require("cors");
const path = require("path");

const servicosRoutes = require("./routes/servicos");
const profissionaisRoutes = require("./routes/profissionais");
const clientesRoutes = require("./routes/clientes");
const agendamentosRoutes = require("./routes/agendamentos");
const financeiroRoutes = require("./routes/financeiro");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// log simples de cada requisição, ajuda a ver o que está acontecendo
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

// Serve o front-end (protótipo integrado) direto da pasta /public.
// Acessando http://localhost:3000 você já cai nas telas funcionando.
app.use(express.static(path.join(__dirname, "public")));

app.get("/api", (req, res) => {
  res.json({
    servico: "Agendou API",
    status: "no ar",
    endpoints: [
      "GET  /api/servicos",
      "POST /api/servicos",
      "GET  /api/profissionais",
      "POST /api/profissionais",
      "GET  /api/clientes",
      "POST /api/clientes",
      "GET  /api/agendamentos",
      "GET  /api/agendamentos/horarios-disponiveis",
      "POST /api/agendamentos",
      "DELETE /api/agendamentos/:id",
      "GET  /api/financeiro/resumo",
    ],
  });
});

app.use("/api/servicos", servicosRoutes);
app.use("/api/profissionais", profissionaisRoutes);
app.use("/api/clientes", clientesRoutes);
app.use("/api/agendamentos", agendamentosRoutes);
app.use("/api/financeiro", financeiroRoutes);

// tratamento de erro genérico, pra nunca derrubar o servidor por engano
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ erro: "Erro interno no servidor." });
});

app.listen(PORT, () => {
  console.log(`Agendou API rodando em http://localhost:${PORT}`);
});
