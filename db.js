// db.js
// Camada de dados do Agendou (MVP).
// Guarda tudo em um arquivo JSON local (data/agendou-data.json).
// Simples de entender e rodar. Quando o produto crescer, é só trocar
// essas funções por chamadas a um banco de verdade (Postgres/Supabase),
// sem precisar mexer nas rotas.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_FILE = path.join(__dirname, "data", "agendou-data.json");
const HORARIO_ABERTURA = "09:00";
const HORARIO_FECHAMENTO = "19:00";

function id() {
  return crypto.randomUUID();
}

function dataISO(offsetDias) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDias);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dia}`;
}

function seed() {
  const servicoCorte = id();
  const servicoBarba = id();
  const servicoComboB = id();
  const servicoSobrancelha = id();

  const profRodrigo = id();
  const profJoao = id();
  const profDiego = id();

  const clienteRafael = { id: id(), nome: "Rafael Souza", whatsapp: "12991234567", criadoEm: new Date().toISOString() };
  const clienteDiegoA = { id: id(), nome: "Diego Alves", whatsapp: "12998761122", criadoEm: new Date().toISOString() };
  const clienteMarcos = { id: id(), nome: "Marcos Lima", whatsapp: "12982119090", criadoEm: new Date().toISOString() };
  const clienteCarlos = { id: id(), nome: "Carlos Teixeira", whatsapp: "12999004433", criadoEm: new Date().toISOString() };

  const hoje = dataISO(0);
  const ontem = dataISO(-3);
  const semanaPassada = dataISO(-10);

  return {
    barbearia: {
      nome: "Barbearia Real",
      slug: "barbeariareal",
      whatsapp: "12999990000",
    },
    servicos: [
      { id: servicoComboB, nome: "Corte + Barba", duracaoMin: 50, precoCentavos: 6500 },
      { id: servicoCorte, nome: "Corte social", duracaoMin: 30, precoCentavos: 4000 },
      { id: servicoBarba, nome: "Barba", duracaoMin: 25, precoCentavos: 3000 },
      { id: servicoSobrancelha, nome: "Sobrancelha", duracaoMin: 15, precoCentavos: 2000 },
    ],
    profissionais: [
      { id: profRodrigo, nome: "Rodrigo Silva", iniciais: "RS" },
      { id: profJoao, nome: "João Pedro", iniciais: "JP" },
      { id: profDiego, nome: "Diego Alves", iniciais: "DA" },
    ],
    clientes: [clienteRafael, clienteDiegoA, clienteMarcos, clienteCarlos],
    agendamentos: [
      {
        id: id(), clienteId: clienteRafael.id, profissionalId: profRodrigo, servicoId: servicoComboB,
        data: hoje, horaInicio: "09:00", horaFim: "09:50", status: "confirmado", criadoEm: new Date().toISOString(),
      },
      {
        id: id(), clienteId: clienteDiegoA.id, profissionalId: profJoao, servicoId: servicoCorte,
        data: hoje, horaInicio: "09:40", horaFim: "10:10", status: "confirmado", criadoEm: new Date().toISOString(),
      },
      {
        id: id(), clienteId: clienteMarcos.id, profissionalId: profDiego, servicoId: servicoSobrancelha,
        data: hoje, horaInicio: "09:00", horaFim: "09:15", status: "confirmado", criadoEm: new Date().toISOString(),
      },
      {
        id: id(), clienteId: clienteRafael.id, profissionalId: profRodrigo, servicoId: servicoComboB,
        data: ontem, horaInicio: "14:00", horaFim: "14:50", status: "confirmado", criadoEm: new Date().toISOString(),
      },
      {
        id: id(), clienteId: clienteCarlos.id, profissionalId: profJoao, servicoId: servicoBarba,
        data: semanaPassada, horaInicio: "11:00", horaFim: "11:25", status: "confirmado", criadoEm: new Date().toISOString(),
      },
    ],
  };
}

function load() {
  if (!fs.existsSync(DATA_FILE)) {
    const initial = seed();
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
}

function save(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ---------- helpers de horário ----------

function minutosDoDia(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function hhmmDeMinutos(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(mins % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function intervalosSeSobrepoem(inicioA, fimA, inicioB, fimB) {
  return inicioA < fimB && inicioB < fimA;
}

// ---------- SERVIÇOS ----------

function listarServicos() {
  return load().servicos;
}

function criarServico({ nome, duracaoMin, precoCentavos }) {
  const data = load();
  const servico = { id: id(), nome, duracaoMin, precoCentavos };
  data.servicos.push(servico);
  save(data);
  return servico;
}

// ---------- PROFISSIONAIS ----------

function listarProfissionais() {
  return load().profissionais;
}

function criarProfissional({ nome, iniciais }) {
  const data = load();
  const profissional = { id: id(), nome, iniciais: iniciais || nome.slice(0, 2).toUpperCase() };
  data.profissionais.push(profissional);
  save(data);
  return profissional;
}

// ---------- CLIENTES ----------

function listarClientes() {
  const data = load();
  return data.clientes.map((c) => ({
    ...c,
    totalGastoCentavos: totalGastoCliente(data, c.id),
    ultimoAtendimento: ultimoAtendimentoCliente(data, c.id),
  }));
}

function totalGastoCliente(data, clienteId) {
  return data.agendamentos
    .filter((a) => a.clienteId === clienteId && a.status !== "cancelado")
    .reduce((soma, a) => {
      const servico = data.servicos.find((s) => s.id === a.servicoId);
      return soma + (servico ? servico.precoCentavos : 0);
    }, 0);
}

function ultimoAtendimentoCliente(data, clienteId) {
  const doCliente = data.agendamentos
    .filter((a) => a.clienteId === clienteId && a.status !== "cancelado")
    .sort((a, b) => (a.data + a.horaInicio < b.data + b.horaInicio ? 1 : -1));
  return doCliente[0] ? `${doCliente[0].data} ${doCliente[0].horaInicio}` : null;
}

function encontrarOuCriarCliente({ nome, whatsapp }) {
  const data = load();
  let cliente = data.clientes.find((c) => c.whatsapp === whatsapp);
  if (!cliente) {
    cliente = { id: id(), nome, whatsapp, criadoEm: new Date().toISOString() };
    data.clientes.push(cliente);
    save(data);
  }
  return cliente;
}

// ---------- AGENDAMENTOS ----------

function listarAgendamentos({ data: dataFiltro, profissionalId } = {}) {
  const data = load();
  return data.agendamentos
    .filter((a) => a.status !== "cancelado")
    .filter((a) => (dataFiltro ? a.data === dataFiltro : true))
    .filter((a) => (profissionalId ? a.profissionalId === profissionalId : true))
    .map((a) => enriquecerAgendamento(data, a))
    .sort((a, b) => (a.data + a.horaInicio > b.data + b.horaInicio ? 1 : -1));
}

function enriquecerAgendamento(data, agendamento) {
  const servico = data.servicos.find((s) => s.id === agendamento.servicoId);
  const profissional = data.profissionais.find((p) => p.id === agendamento.profissionalId);
  const cliente = data.clientes.find((c) => c.id === agendamento.clienteId);
  return {
    ...agendamento,
    servico: servico ? servico.nome : null,
    precoCentavos: servico ? servico.precoCentavos : 0,
    profissional: profissional ? profissional.nome : null,
    cliente: cliente ? cliente.nome : null,
    clienteWhatsapp: cliente ? cliente.whatsapp : null,
  };
}

// Gera todos os horários possíveis (de 20 em 20 min) dentro do expediente
// e remove os que colidem com agendamentos existentes do profissional.
function horariosDisponiveis({ profissionalId, data: dataAlvo, servicoId }) {
  const data = load();
  const servico = data.servicos.find((s) => s.id === servicoId);
  if (!servico) throw new Error("Serviço não encontrado");

  const inicioExpediente = minutosDoDia(HORARIO_ABERTURA);
  const fimExpediente = minutosDoDia(HORARIO_FECHAMENTO);
  const passo = 20; // grade de horários em minutos
  const duracao = servico.duracaoMin;

  const ocupados = data.agendamentos.filter(
    (a) => a.profissionalId === profissionalId && a.data === dataAlvo && a.status !== "cancelado"
  );

  const disponiveis = [];
  for (let inicio = inicioExpediente; inicio + duracao <= fimExpediente; inicio += passo) {
    const fim = inicio + duracao;
    const conflita = ocupados.some((o) =>
      intervalosSeSobrepoem(inicio, fim, minutosDoDia(o.horaInicio), minutosDoDia(o.horaFim))
    );
    if (!conflita) disponiveis.push(hhmmDeMinutos(inicio));
  }
  return disponiveis;
}

function criarAgendamento({ profissionalId, servicoId, data: dataAgendamento, horaInicio, cliente }) {
  const data = load();

  const servico = data.servicos.find((s) => s.id === servicoId);
  if (!servico) throw new Error("Serviço não encontrado");
  const profissional = data.profissionais.find((p) => p.id === profissionalId);
  if (!profissional) throw new Error("Profissional não encontrado");

  const inicioMin = minutosDoDia(horaInicio);
  const fimMin = inicioMin + servico.duracaoMin;
  const horaFim = hhmmDeMinutos(fimMin);

  // trava de segurança: impede overbooking mesmo se duas pessoas
  // tentarem marcar o mesmo horário ao mesmo tempo
  const conflito = data.agendamentos.some(
    (a) =>
      a.profissionalId === profissionalId &&
      a.data === dataAgendamento &&
      a.status !== "cancelado" &&
      intervalosSeSobrepoem(inicioMin, fimMin, minutosDoDia(a.horaInicio), minutosDoDia(a.horaFim))
  );
  if (conflito) {
    const erro = new Error("Esse horário acabou de ser reservado por outra pessoa.");
    erro.codigo = "HORARIO_INDISPONIVEL";
    throw erro;
  }

  let clienteRegistrado = data.clientes.find((c) => c.whatsapp === cliente.whatsapp);
  if (!clienteRegistrado) {
    clienteRegistrado = { id: id(), nome: cliente.nome, whatsapp: cliente.whatsapp, criadoEm: new Date().toISOString() };
    data.clientes.push(clienteRegistrado);
  }

  const agendamento = {
    id: id(),
    clienteId: clienteRegistrado.id,
    profissionalId,
    servicoId,
    data: dataAgendamento,
    horaInicio,
    horaFim,
    status: "confirmado",
    criadoEm: new Date().toISOString(),
  };
  data.agendamentos.push(agendamento);
  save(data);

  // Ponto de integração: aqui é onde entraria o disparo do lembrete
  // via WhatsApp (ver routes/agendamentos.js -> dispararLembreteWhatsapp).

  return enriquecerAgendamento(data, agendamento);
}

function cancelarAgendamento(agendamentoId) {
  const data = load();
  const agendamento = data.agendamentos.find((a) => a.id === agendamentoId);
  if (!agendamento) return null;
  agendamento.status = "cancelado";
  save(data);
  return agendamento;
}

// ---------- FINANCEIRO ----------

function resumoFinanceiro({ mes }) {
  // mes no formato "2026-07"
  const data = load();
  const doMes = data.agendamentos.filter(
    (a) => a.data.startsWith(mes) && a.status !== "cancelado"
  );

  const faturamentoCentavos = doMes.reduce((soma, a) => {
    const servico = data.servicos.find((s) => s.id === a.servicoId);
    return soma + (servico ? servico.precoCentavos : 0);
  }, 0);

  const totalAgendamentos = doMes.length;
  const ticketMedioCentavos = totalAgendamentos > 0 ? Math.round(faturamentoCentavos / totalAgendamentos) : 0;

  const cancelados = data.agendamentos.filter(
    (a) => a.data.startsWith(mes) && a.status === "cancelado"
  ).length;
  const totalDoMesComCancelados = totalAgendamentos + cancelados;
  const taxaFalta = totalDoMesComCancelados > 0 ? cancelados / totalDoMesComCancelados : 0;

  // Divide o mês em 4 blocos (dias 1-7, 8-14, 15-21, 22-31) pro gráfico semanal.
  const porSemana = [0, 0, 0, 0];
  doMes.forEach((a) => {
    const servico = data.servicos.find((s) => s.id === a.servicoId);
    const dia = Number(a.data.slice(8, 10));
    const semanaIdx = Math.min(3, Math.floor((dia - 1) / 7));
    porSemana[semanaIdx] += servico ? servico.precoCentavos : 0;
  });

  return {
    mes,
    faturamentoCentavos,
    totalAgendamentos,
    ticketMedioCentavos,
    taxaFalta: Number((taxaFalta * 100).toFixed(1)),
    porSemana: porSemana.map((centavos, i) => ({ label: `SEM ${i + 1}`, faturamentoCentavos: centavos })),
  };
}

module.exports = {
  listarServicos,
  criarServico,
  listarProfissionais,
  criarProfissional,
  listarClientes,
  encontrarOuCriarCliente,
  listarAgendamentos,
  horariosDisponiveis,
  criarAgendamento,
  cancelarAgendamento,
  resumoFinanceiro,
};
