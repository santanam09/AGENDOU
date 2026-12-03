// mock-api.js — "mini backend" que roda dentro do navegador.
// Só é usado quando NÃO existe servidor (ex.: site publicado no GitHub Pages).
// Espelha as regras do backend real (db.js): horários livres, trava de
// conflito, total gasto por cliente e resumo financeiro. Os dados ficam
// no localStorage do navegador de quem está testando.

(function () {
  const KEY = "agendou-demo-v1";
  const ABERTURA = 9 * 60;
  const FECHAMENTO = 19 * 60;
  const PASSO = 20;

  const uid = () =>
    crypto.randomUUID ? crypto.randomUUID() : "id" + Math.random().toString(36).slice(2) + Date.now();

  function isoLocal(offsetDias) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDias);
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${dia}`;
  }

  const minutos = (hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  };
  const hhmm = (min) =>
    `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  const sobrepoe = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;

  function seed() {
    const sCombo = uid(), sCorte = uid(), sBarba = uid(), sSobr = uid();
    const pRod = uid(), pJoao = uid(), pDiego = uid();
    const agora = new Date().toISOString();
    const rafael = { id: uid(), nome: "Rafael Souza", whatsapp: "12991234567", criadoEm: agora };
    const diego = { id: uid(), nome: "Diego Alves", whatsapp: "12998761122", criadoEm: agora };
    const marcos = { id: uid(), nome: "Marcos Lima", whatsapp: "12982119090", criadoEm: agora };
    const carlos = { id: uid(), nome: "Carlos Teixeira", whatsapp: "12999004433", criadoEm: agora };
    const ag = (cliente, prof, serv, data, ini, fim) => ({
      id: uid(), clienteId: cliente.id, profissionalId: prof, servicoId: serv,
      data, horaInicio: ini, horaFim: fim, status: "confirmado", criadoEm: agora,
    });
    return {
      servicos: [
        { id: sCombo, nome: "Corte + Barba", duracaoMin: 50, precoCentavos: 6500 },
        { id: sCorte, nome: "Corte social", duracaoMin: 30, precoCentavos: 4000 },
        { id: sBarba, nome: "Barba", duracaoMin: 25, precoCentavos: 3000 },
        { id: sSobr, nome: "Sobrancelha", duracaoMin: 15, precoCentavos: 2000 },
      ],
      profissionais: [
        { id: pRod, nome: "Rodrigo Silva", iniciais: "RS" },
        { id: pJoao, nome: "João Pedro", iniciais: "JP" },
        { id: pDiego, nome: "Diego Alves", iniciais: "DA" },
      ],
      clientes: [rafael, diego, marcos, carlos],
      agendamentos: [
        ag(rafael, pRod, sCombo, isoLocal(0), "09:00", "09:50"),
        ag(diego, pJoao, sCorte, isoLocal(0), "09:40", "10:10"),
        ag(marcos, pDiego, sSobr, isoLocal(0), "09:00", "09:15"),
        ag(rafael, pRod, sCombo, isoLocal(-3), "14:00", "14:50"),
        ag(carlos, pJoao, sBarba, isoLocal(-10), "11:00", "11:25"),
      ],
    };
  }

  function carregar() {
    try {
      const bruto = localStorage.getItem(KEY);
      if (bruto) return JSON.parse(bruto);
    } catch (e) {}
    const inicial = seed();
    salvar(inicial);
    return inicial;
  }

  function salvar(dados) {
    try {
      localStorage.setItem(KEY, JSON.stringify(dados));
    } catch (e) {}
  }

  function enriquecer(d, a) {
    const s = d.servicos.find((x) => x.id === a.servicoId);
    const p = d.profissionais.find((x) => x.id === a.profissionalId);
    const c = d.clientes.find((x) => x.id === a.clienteId);
    return {
      ...a,
      servico: s ? s.nome : null,
      precoCentavos: s ? s.precoCentavos : 0,
      profissional: p ? p.nome : null,
      cliente: c ? c.nome : null,
      clienteWhatsapp: c ? c.whatsapp : null,
    };
  }

  const preco = (d, a) => (d.servicos.find((s) => s.id === a.servicoId) || {}).precoCentavos || 0;

  function erro(msg, codigo) {
    const e = new Error(msg);
    if (codigo) e.codigo = codigo;
    return e;
  }

  function horariosDisponiveis(d, { profissionalId, data, servicoId }) {
    const servico = d.servicos.find((s) => s.id === servicoId);
    if (!servico) throw erro("Serviço não encontrado");
    const ocupados = d.agendamentos.filter(
      (a) => a.profissionalId === profissionalId && a.data === data && a.status !== "cancelado"
    );
    const livres = [];
    for (let ini = ABERTURA; ini + servico.duracaoMin <= FECHAMENTO; ini += PASSO) {
      const fim = ini + servico.duracaoMin;
      const conflita = ocupados.some((o) => sobrepoe(ini, fim, minutos(o.horaInicio), minutos(o.horaFim)));
      if (!conflita) livres.push(hhmm(ini));
    }
    return livres;
  }

  function resumo(d, mes) {
    const doMes = d.agendamentos.filter((a) => a.data.startsWith(mes) && a.status !== "cancelado");
    const fat = doMes.reduce((t, a) => t + preco(d, a), 0);
    const cancelados = d.agendamentos.filter((a) => a.data.startsWith(mes) && a.status === "cancelado").length;
    const total = doMes.length;
    const porSemana = [0, 0, 0, 0];
    doMes.forEach((a) => {
      const dia = Number(a.data.slice(8, 10));
      porSemana[Math.min(3, Math.floor((dia - 1) / 7))] += preco(d, a);
    });
    return {
      mes,
      faturamentoCentavos: fat,
      totalAgendamentos: total,
      ticketMedioCentavos: total ? Math.round(fat / total) : 0,
      taxaFalta: total + cancelados ? Number(((cancelados / (total + cancelados)) * 100).toFixed(1)) : 0,
      porSemana: porSemana.map((c, i) => ({ label: `SEM ${i + 1}`, faturamentoCentavos: c })),
    };
  }

  // Mesma interface do api() do app.js: mockApi("/rota?query", { method, body })
  window.mockApi = async function (path, options = {}) {
    const url = new URL(path, "http://demo.local");
    const rota = url.pathname;
    const q = Object.fromEntries(url.searchParams.entries());
    const metodo = (options.method || "GET").toUpperCase();
    const d = carregar();

    if (rota === "/servicos" && metodo === "GET") return d.servicos;
    if (rota === "/profissionais" && metodo === "GET") return d.profissionais;

    if (rota === "/clientes" && metodo === "GET") {
      return d.clientes.map((c) => {
        const deles = d.agendamentos
          .filter((a) => a.clienteId === c.id && a.status !== "cancelado")
          .sort((a, b) => (a.data + a.horaInicio < b.data + b.horaInicio ? 1 : -1));
        return {
          ...c,
          totalGastoCentavos: deles.reduce((t, a) => t + preco(d, a), 0),
          ultimoAtendimento: deles[0] ? `${deles[0].data} ${deles[0].horaInicio}` : null,
        };
      });
    }

    if (rota === "/agendamentos/horarios-disponiveis" && metodo === "GET") {
      return { data: q.data, horarios: horariosDisponiveis(d, q) };
    }

    if (rota === "/agendamentos" && metodo === "GET") {
      return d.agendamentos
        .filter((a) => a.status !== "cancelado")
        .filter((a) => (q.data ? a.data === q.data : true))
        .filter((a) => (q.profissionalId ? a.profissionalId === q.profissionalId : true))
        .map((a) => enriquecer(d, a))
        .sort((a, b) => (a.data + a.horaInicio > b.data + b.horaInicio ? 1 : -1));
    }

    if (rota === "/agendamentos" && metodo === "POST") {
      const b = JSON.parse(options.body || "{}");
      const servico = d.servicos.find((s) => s.id === b.servicoId);
      if (!servico) throw erro("Serviço não encontrado");
      if (!d.profissionais.find((p) => p.id === b.profissionalId)) throw erro("Profissional não encontrado");
      if (!b.cliente || !b.cliente.nome || !b.cliente.whatsapp) throw erro("Envie nome e WhatsApp.");

      const ini = minutos(b.horaInicio);
      const fim = ini + servico.duracaoMin;
      const conflito = d.agendamentos.some(
        (a) =>
          a.profissionalId === b.profissionalId && a.data === b.data && a.status !== "cancelado" &&
          sobrepoe(ini, fim, minutos(a.horaInicio), minutos(a.horaFim))
      );
      if (conflito) throw erro("Esse horário acabou de ser reservado por outra pessoa.", "HORARIO_INDISPONIVEL");

      let cliente = d.clientes.find((c) => c.whatsapp === b.cliente.whatsapp);
      if (!cliente) {
        cliente = { id: uid(), nome: b.cliente.nome, whatsapp: b.cliente.whatsapp, criadoEm: new Date().toISOString() };
        d.clientes.push(cliente);
      }
      const novo = {
        id: uid(), clienteId: cliente.id, profissionalId: b.profissionalId, servicoId: b.servicoId,
        data: b.data, horaInicio: b.horaInicio, horaFim: hhmm(fim), status: "confirmado",
        criadoEm: new Date().toISOString(),
      };
      d.agendamentos.push(novo);
      salvar(d);
      return enriquecer(d, novo);
    }

    if (rota === "/financeiro/resumo" && metodo === "GET") {
      return resumo(d, q.mes || isoLocal(0).slice(0, 7));
    }

    throw erro("Rota não disponível no modo demonstração.");
  };
})();
