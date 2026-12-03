const express = require("express");
const db = require("../db");

const router = express.Router();

// GET /api/profissionais
router.get("/", (req, res) => {
  res.json(db.listarProfissionais());
});

// POST /api/profissionais  { nome, iniciais? }
router.post("/", (req, res) => {
  const { nome, iniciais } = req.body;
  if (!nome) return res.status(400).json({ erro: "Envie o nome do profissional." });
  const profissional = db.criarProfissional({ nome, iniciais });
  res.status(201).json(profissional);
});

module.exports = router;
