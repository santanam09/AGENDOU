const express = require("express");
const db = require("../db");

const router = express.Router();

// GET /api/servicos
router.get("/", (req, res) => {
  res.json(db.listarServicos());
});

// POST /api/servicos  { nome, duracaoMin, precoCentavos }
router.post("/", (req, res) => {
  const { nome, duracaoMin, precoCentavos } = req.body;
  if (!nome || !duracaoMin || precoCentavos == null) {
    return res.status(400).json({ erro: "Envie nome, duracaoMin e precoCentavos." });
  }
  const servico = db.criarServico({ nome, duracaoMin, precoCentavos });
  res.status(201).json(servico);
});

module.exports = router;
