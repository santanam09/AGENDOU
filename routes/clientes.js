const express = require("express");
const db = require("../db");

const router = express.Router();

// GET /api/clientes  -> lista com total gasto e último atendimento calculados
router.get("/", (req, res) => {
  res.json(db.listarClientes());
});

// POST /api/clientes  { nome, whatsapp }
router.post("/", (req, res) => {
  const { nome, whatsapp } = req.body;
  if (!nome || !whatsapp) return res.status(400).json({ erro: "Envie nome e whatsapp." });
  const cliente = db.encontrarOuCriarCliente({ nome, whatsapp });
  res.status(201).json(cliente);
});

module.exports = router;
