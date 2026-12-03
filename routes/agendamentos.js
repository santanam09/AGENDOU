const express = require("express");
const db = require("../db");

const router = express.Router();

// GET /api/agendamentos?data=2026-07-31&profissionalId=xxx
router.get("/", (req, res) => {
  const { data, profissionalId } = req.query;
  res.json(db.listarAgendamentos({ data, profissionalId }));
});

// GET /api/agendamentos/horarios-disponiveis?profissionalId=&data=&servicoId=
router.get("/horarios-disponiveis", (req, res) => {
  const { profissionalId, data, servicoId } = req.query;
  if (!profissionalId || !data || !servicoId) {
    return res.status(400).json({ erro: "Envie profissionalId, data e servicoId." });
  }
  try {
    const horarios = db.horariosDisponiveis({ profissionalId, data, servicoId });
    res.json({ data, horarios });
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

// POST /api/agendamentos
// body: { profissionalId, servicoId, data, horaInicio, cliente: { nome, whatsapp } }
router.post("/", async (req, res) => {
  const { profissionalId, servicoId, data, horaInicio, cliente } = req.body;

  if (!profissionalId || !servicoId || !data || !horaInicio || !cliente?.nome || !cliente?.whatsapp) {
    return res.status(400).json({
      erro: "Envie profissionalId, servicoId, data, horaInicio e cliente { nome, whatsapp }.",
    });
  }

  try {
    const agendamento = db.criarAgendamento({ profissionalId, servicoId, data, horaInicio, cliente });
    await dispararLembreteWhatsapp(agendamento); // stub, ver função abaixo
    res.status(201).json(agendamento);
  } catch (e) {
    const status = e.codigo === "HORARIO_INDISPONIVEL" ? 409 : 400;
    res.status(status).json({ erro: e.message, codigo: e.codigo });
  }
});

// DELETE /api/agendamentos/:id
router.delete("/:id", (req, res) => {
  const cancelado = db.cancelarAgendamento(req.params.id);
  if (!cancelado) return res.status(404).json({ erro: "Agendamento não encontrado." });
  res.json(cancelado);
});

// ------------------------------------------------------------------
// Integração com WhatsApp (lembrete de confirmação).
// Isso aqui é um STUB proposital: ele só loga no console.
// Para ativar de verdade, troque o corpo da função por uma chamada
// à API oficial do WhatsApp Business (Meta) ou a um provedor como
// Z-API / Twilio, usando as variáveis de ambiente abaixo.
//
//   WHATSAPP_API_URL=...
//   WHATSAPP_API_TOKEN=...
//
// Sem essas variáveis configuradas, a função apenas simula o envio,
// então o resto do sistema funciona normalmente mesmo sem WhatsApp
// configurado ainda.
// ------------------------------------------------------------------
async function dispararLembreteWhatsapp(agendamento) {
  const configurado = process.env.WHATSAPP_API_URL && process.env.WHATSAPP_API_TOKEN;

  if (!configurado) {
    console.log(
      `[whatsapp:simulado] Enviaria lembrete para ${agendamento.clienteWhatsapp}: ` +
        `"Seu horário de ${agendamento.servico} está confirmado para ${agendamento.data} às ${agendamento.horaInicio}."`
    );
    return;
  }

  // Exemplo de chamada real (ajuste conforme o provedor escolhido):
  //
  // await fetch(process.env.WHATSAPP_API_URL, {
  //   method: "POST",
  //   headers: {
  //     "Content-Type": "application/json",
  //     Authorization: `Bearer ${process.env.WHATSAPP_API_TOKEN}`,
  //   },
  //   body: JSON.stringify({
  //     to: agendamento.clienteWhatsapp,
  //     message: `Seu horário de ${agendamento.servico} está confirmado para ${agendamento.data} às ${agendamento.horaInicio}.`,
  //   }),
  // });
}

module.exports = router;
