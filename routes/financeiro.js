const express = require("express");
const db = require("../db");

const router = express.Router();

// GET /api/financeiro/resumo?mes=2026-07
router.get("/resumo", (req, res) => {
  const hoje = new Date();
  const mes = req.query.mes || `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
  res.json(db.resumoFinanceiro({ mes }));
});

module.exports = router;
