// app.js — liga as telas do protótipo à API real do Agendou.
// Nada aqui é mockado: toda ação chama o backend em routes/*.js.

const state = {
  servicos: [],
  profissionais: [],
  selectedServicoId: null,
  selectedProfissionalId: null,
  selectedDate: null, // formato YYYY-MM-DD
  selectedHora: null,
  step: 1,
};

const totalSteps = 4;

// ---------- utilidades ----------

function centavosParaReais(c) {
  return (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function isoParaData(offsetDias) {
  // usa a data LOCAL (toISOString usaria UTC e viraria o dia à noite no Brasil)
  const d = new Date();
  d.setDate(d.getDate() + offsetDias);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dia}`;
}

function nomeDoDia(iso) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "").toUpperCase();
}

function diaDoMes(iso) {
  return iso.slice(8, 10);
}

function dataFormatadaLonga(iso) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
}

// Modo demonstração: se não houver servidor (ex.: site no GitHub Pages),
// as telas usam um "mini backend" no próprio navegador (mock-api.js).
let modoDemo = false;

async function detectarModoDemo() {
  try {
    const res = await fetch("api/servicos");
    const tipo = res.headers.get("content-type") || "";
    if (res.ok && tipo.includes("application/json")) return false;
  } catch (e) {}
  return true;
}

async function api(path, options = {}) {
  if (modoDemo) return window.mockApi(path, options);
  const res = await fetch(`api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const dados = await res.json().catch(() => ({}));
  if (!res.ok) {
    const erro = new Error(dados.erro || "Erro na requisição");
    erro.codigo = dados.codigo;
    throw erro;
  }
  return dados;
}

// ---------- carregamento inicial ----------

async function init() {
  const statusEl = document.getElementById("meta-status");
  try {
    modoDemo = await detectarModoDemo();
    const [servicos, profissionais] = await Promise.all([
      api("/servicos"),
      api("/profissionais"),
    ]);
    state.servicos = servicos;
    state.profissionais = profissionais;

    renderServicos();
    renderProfissionais();
    renderDateStrip();

    statusEl.textContent = modoDemo
      ? "MODO DEMONSTRAÇÃO · dados salvos no seu navegador"
      : "CONECTADO À API";
    statusEl.classList.add("ok");

    // pré-carrega as telas do painel também
    loadAgenda();
    loadClientes();
    loadFinanceiro();

    document.getElementById("agenda-date-input").value = state.selectedDate;
    document.getElementById("agenda-date-input").addEventListener("change", (e) => {
      loadAgenda(e.target.value);
    });
  } catch (e) {
    statusEl.textContent = "NÃO FOI POSSÍVEL CONECTAR À API — rode `npm start`";
    statusEl.classList.add("err");
    console.error(e);
  }
}

// ---------- STEP 1: serviços ----------

function renderServicos() {
  const container = document.getElementById("servicos-list");
  container.innerHTML = "";
  state.servicos.forEach((s, i) => {
    const btn = document.createElement("button");
    btn.className = "opt" + (i === 0 ? " sel" : "");
    btn.dataset.id = s.id;
    btn.innerHTML = `
      <div><div class="oname">${s.nome}</div><div class="osub">${s.duracaoMin} min</div></div>
      <div class="oprice">${centavosParaReais(s.precoCentavos).replace(",00", "")}</div>
    `;
    btn.onclick = () => {
      container.querySelectorAll(".opt").forEach((o) => o.classList.remove("sel"));
      btn.classList.add("sel");
      state.selectedServicoId = s.id;
    };
    container.appendChild(btn);
  });
  if (state.servicos[0]) state.selectedServicoId = state.servicos[0].id;
}

// ---------- STEP 2: profissionais ----------

function renderProfissionais() {
  const container = document.getElementById("profissionais-list");
  container.innerHTML = "";
  state.profissionais.forEach((p, i) => {
    const btn = document.createElement("button");
    btn.className = "opt barber-opt" + (i === 0 ? " sel" : "");
    btn.dataset.id = p.id;
    btn.innerHTML = `
      <div class="avatar">${p.iniciais}</div>
      <div><div class="oname">${p.nome}</div><div class="osub">disponível hoje</div></div>
    `;
    btn.onclick = () => {
      container.querySelectorAll(".opt").forEach((o) => o.classList.remove("sel"));
      btn.classList.add("sel");
      state.selectedProfissionalId = p.id;
    };
    container.appendChild(btn);
  });
  if (state.profissionais[0]) state.selectedProfissionalId = state.profissionais[0].id;
}

// ---------- STEP 3: data e horário ----------

function renderDateStrip() {
  const container = document.getElementById("date-strip");
  container.innerHTML = "";
  for (let i = 0; i < 6; i++) {
    const iso = isoParaData(i);
    const chip = document.createElement("div");
    chip.className = "day-chip" + (i === 0 ? " sel" : "");
    chip.innerHTML = `<div class="dname">${nomeDoDia(iso)}</div><div class="dnum">${diaDoMes(iso)}</div>`;
    chip.onclick = () => {
      container.querySelectorAll(".day-chip").forEach((c) => c.classList.remove("sel"));
      chip.classList.add("sel");
      state.selectedDate = iso;
      carregarHorarios();
    };
    container.appendChild(chip);
  }
  state.selectedDate = isoParaData(0);
}

async function carregarHorarios() {
  const container = document.getElementById("time-grid");
  container.innerHTML = `<div class="loading-msg">Buscando horários livres…</div>`;
  state.selectedHora = null;
  try {
    const { horarios } = await api(
      `/agendamentos/horarios-disponiveis?profissionalId=${state.selectedProfissionalId}&data=${state.selectedDate}&servicoId=${state.selectedServicoId}`
    );
    container.innerHTML = "";
    if (horarios.length === 0) {
      container.innerHTML = `<div class="loading-msg">Sem horários livres nesse dia. Escolha outra data.</div>`;
      return;
    }
    horarios.forEach((h, i) => {
      const btn = document.createElement("button");
      btn.className = "time-slot" + (i === 0 ? " sel" : "");
      btn.textContent = h;
      btn.onclick = () => {
        container.querySelectorAll(".time-slot").forEach((t) => t.classList.remove("sel"));
        btn.classList.add("sel");
        state.selectedHora = h;
      };
      container.appendChild(btn);
    });
    state.selectedHora = horarios[0];
  } catch (e) {
    container.innerHTML = `<div class="loading-msg">Erro ao buscar horários: ${e.message}</div>`;
  }
}

// ---------- STEP 4: resumo + confirmação ----------

function preencherResumo() {
  const servico = state.servicos.find((s) => s.id === state.selectedServicoId);
  const profissional = state.profissionais.find((p) => p.id === state.selectedProfissionalId);
  document.getElementById("resumo-servico").textContent = servico ? servico.nome : "—";
  document.getElementById("resumo-profissional").textContent = profissional ? profissional.nome : "—";
  document.getElementById("resumo-data").textContent = `${dataFormatadaLonga(state.selectedDate)} · ${state.selectedHora || "—"}`;
  document.getElementById("resumo-total").textContent = servico ? centavosParaReais(servico.precoCentavos) : "—";
}

async function confirmarAgendamento() {
  const nome = document.getElementById("cliente-nome").value.trim();
  const whatsapp = document.getElementById("cliente-whatsapp").value.trim();
  const erroEl = document.getElementById("erro-agendamento");
  erroEl.style.display = "none";

  if (!nome || !whatsapp) {
    erroEl.textContent = "Preencha nome e WhatsApp para confirmar.";
    erroEl.style.display = "block";
    return false;
  }

  try {
    await api("/agendamentos", {
      method: "POST",
      body: JSON.stringify({
        profissionalId: state.selectedProfissionalId,
        servicoId: state.selectedServicoId,
        data: state.selectedDate,
        horaInicio: state.selectedHora,
        cliente: { nome, whatsapp },
      }),
    });
    // atualiza o painel em segundo plano pra já refletir o novo agendamento
    loadAgenda(state.selectedDate);
    loadClientes();
    loadFinanceiro();
    return true;
  } catch (e) {
    if (e.codigo === "HORARIO_INDISPONIVEL") {
      erroEl.textContent = "Esse horário acabou de ser reservado por outra pessoa. Escolha outro.";
      erroEl.style.display = "block";
      await carregarHorarios();
    } else {
      erroEl.textContent = e.message || "Não foi possível confirmar. Tente novamente.";
      erroEl.style.display = "block";
    }
    return false;
  }
}

// ---------- navegação do fluxo público (stepper) ----------

function updateDots() {
  for (let i = 1; i <= totalSteps; i++) {
    document.getElementById("pd" + i).classList.toggle("done", i <= state.step);
  }
}

async function nextStep() {
  const nextBtn = document.getElementById("pnext");

  if (state.step === totalSteps) {
    nextBtn.disabled = true;
    nextBtn.textContent = "Confirmando…";
    const ok = await confirmarAgendamento();
    nextBtn.disabled = false;
    if (!ok) {
      nextBtn.textContent = "Confirmar agendamento";
      return;
    }
    document.getElementById("pstep-" + state.step).style.display = "none";
    document.getElementById("pfooter").style.display = "none";
    document.getElementById("pstep-done").style.display = "block";
    return;
  }

  document.getElementById("pstep-" + state.step).style.display = "none";
  state.step++;
  document.getElementById("pstep-" + state.step).style.display = "block";
  document.getElementById("pback").style.visibility = "visible";

  if (state.step === 3) carregarHorarios();
  if (state.step === 4) preencherResumo();
  if (state.step === totalSteps) nextBtn.textContent = "Confirmar agendamento";

  updateDots();
}

function prevStep() {
  if (state.step > 1) {
    document.getElementById("pstep-" + state.step).style.display = "none";
    state.step--;
    document.getElementById("pstep-" + state.step).style.display = "block";
    document.getElementById("pnext").textContent = "Continuar";
    if (state.step === 1) document.getElementById("pback").style.visibility = "hidden";
    updateDots();
  }
}

function resetFlow() {
  document.getElementById("pstep-done").style.display = "none";
  document.getElementById("pfooter").style.display = "flex";
  document.getElementById("pstep-" + state.step).style.display = "none";
  state.step = 1;
  document.getElementById("pstep-1").style.display = "block";
  document.getElementById("pback").style.visibility = "hidden";
  document.getElementById("pnext").textContent = "Continuar";
  document.getElementById("cliente-nome").value = "";
  document.getElementById("cliente-whatsapp").value = "";
  updateDots();
}

// ---------- troca de telas (público / painel) ----------

function setView(id, btn) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  document.querySelectorAll(".switcher button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
}

function setPanel(id, btn) {
  document.querySelectorAll(".panel-view").forEach((v) => v.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  document.querySelectorAll(".desk-nav button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
}

// ---------- PAINEL: Agenda ----------

async function loadAgenda(dataAlvo) {
  const data = dataAlvo || state.selectedDate || isoParaData(0);
  document.getElementById("agenda-sub").textContent = dataFormatadaLonga(data);
  const board = document.getElementById("agenda-board");
  board.innerHTML = `<div class="loading-msg">Carregando agenda…</div>`;

  try {
    const [agendamentos, profissionais] = await Promise.all([
      api(`/agendamentos?data=${data}`),
      state.profissionais.length ? Promise.resolve(state.profissionais) : api("/profissionais"),
    ]);

    board.innerHTML = "";
    profissionais.forEach((p) => {
      const col = document.createElement("div");
      col.className = "agenda-col";
      const doProfissional = agendamentos
        .filter((a) => a.profissionalId === p.id)
        .sort((a, b) => (a.horaInicio > b.horaInicio ? 1 : -1));

      col.innerHTML = `<div class="agenda-col-head">${p.nome}</div>`;
      if (doProfissional.length === 0) {
        col.innerHTML += `<div class="appt-empty">Sem agendamentos</div>`;
      } else {
        doProfissional.forEach((a) => {
          col.innerHTML += `
            <div class="appt">
              <b>${a.horaInicio} · ${a.cliente}</b>
              <span>${a.servico}</span>
            </div>`;
        });
      }
      board.appendChild(col);
    });
  } catch (e) {
    board.innerHTML = `<div class="loading-msg">Erro ao carregar agenda: ${e.message}</div>`;
  }
}

// ---------- PAINEL: Clientes ----------

async function loadClientes() {
  const tbody = document.getElementById("clientes-tbody");
  try {
    const clientes = await api("/clientes");
    document.getElementById("clientes-sub").textContent = `${clientes.length} clientes cadastrados`;
    tbody.innerHTML = "";
    clientes.forEach((c) => {
      const iniciais = c.nome.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
      const fiel = c.totalGastoCentavos >= 15000;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><div class="cname"><div class="avatar" style="width:30px;height:30px;font-size:11px;">${iniciais}</div>${c.nome}</div></td>
        <td class="mono">${c.whatsapp}</td>
        <td>${c.ultimoAtendimento ? c.ultimoAtendimento.replace(" ", " · ") : "—"}</td>
        <td class="mono">${centavosParaReais(c.totalGastoCentavos)}</td>
        <td>${fiel ? '<span class="badge">fiel</span>' : ""}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="5" class="loading-msg">Erro ao carregar clientes: ${e.message}</td></tr>`;
  }
}

// ---------- PAINEL: Financeiro ----------

async function loadFinanceiro() {
  try {
    const mesAtual = isoParaData(0).slice(0, 7);
    const resumo = await api(`/financeiro/resumo?mes=${mesAtual}`);

    document.getElementById("fin-mes").textContent = new Date(mesAtual + "-02").toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    document.getElementById("fin-faturamento").textContent = centavosParaReais(resumo.faturamentoCentavos);
    document.getElementById("fin-total").textContent = resumo.totalAgendamentos;
    document.getElementById("fin-ticket").textContent = centavosParaReais(resumo.ticketMedioCentavos);
    document.getElementById("fin-falta").textContent = `${resumo.taxaFalta}%`;

    const chart = document.getElementById("fin-chart");
    chart.innerHTML = "";
    const max = Math.max(...resumo.porSemana.map((s) => s.faturamentoCentavos), 1);
    resumo.porSemana.forEach((s) => {
      const alturaPct = Math.max(4, Math.round((s.faturamentoCentavos / max) * 100));
      const col = document.createElement("div");
      col.className = "bar-col";
      col.innerHTML = `<div class="bar" style="height:${alturaPct}%"></div><div class="bar-label">${s.label}</div>`;
      chart.appendChild(col);
    });
  } catch (e) {
    console.error("Erro ao carregar financeiro:", e);
  }
}

init();
