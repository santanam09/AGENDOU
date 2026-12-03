# Agendou — API (MVP)

Backend simples em Node.js + Express que sustenta as telas do protótipo:
agendamento público, agenda interna, clientes e financeiro.

Os dados ficam num arquivo JSON local (`data/agendou-data.json`), criado
automaticamente na primeira vez que o servidor roda. Isso é de propósito:
sem instalar banco de dados, sem configuração — só rodar e testar. Quando
o produto crescer (mais de uma barbearia, uso simultâneo de verdade), essa
camada é trocada por um banco de verdade (ex: Postgres/Supabase) sem mexer
nas rotas, porque toda a lógica de dados está isolada em `db.js`.

## Como rodar

Pré-requisito: ter o [Node.js](https://nodejs.org) instalado (versão 18+).

```bash
cd agendou-backend
npm install
npm start
```

O servidor sobe em `http://localhost:3000`. Acesse essa URL no navegador
para ver a lista de endpoints disponíveis.

## Endpoints principais

### Serviços
- `GET  /api/servicos` — lista os serviços (corte, barba, etc.)
- `POST /api/servicos` — cria um serviço `{ nome, duracaoMin, precoCentavos }`

### Profissionais
- `GET  /api/profissionais`
- `POST /api/profissionais` — `{ nome, iniciais? }`

### Clientes
- `GET  /api/clientes` — já vem com total gasto e último atendimento calculados
- `POST /api/clientes` — `{ nome, whatsapp }`

### Agendamentos
- `GET /api/agendamentos?data=2026-07-31&profissionalId=xxx`
- `GET /api/agendamentos/horarios-disponiveis?profissionalId=xxx&data=2026-07-31&servicoId=xxx`
  — devolve os horários livres daquele profissional naquele dia, já
  descontando o tempo de duração do serviço e os horários ocupados.
- `POST /api/agendamentos` — cria um agendamento:
  ```json
  {
    "profissionalId": "...",
    "servicoId": "...",
    "data": "2026-07-31",
    "horaInicio": "10:20",
    "cliente": { "nome": "Rafael Souza", "whatsapp": "12991234567" }
  }
  ```
  Se o horário já tiver sido ocupado por outra pessoa entre a consulta e o
  clique, a API responde `409` em vez de deixar dois clientes na mesma
  cadeira.
- `DELETE /api/agendamentos/:id` — cancela

### Financeiro
- `GET /api/financeiro/resumo?mes=2026-07` — faturamento, ticket médio,
  total de agendamentos e taxa de falta do mês.

## Sobre o WhatsApp

Toda vez que um agendamento é criado, a API chama uma função
`dispararLembreteWhatsapp`, em `routes/agendamentos.js`. Por padrão ela só
imprime no console o que seria enviado — assim o resto do sistema funciona
sem precisar configurar nada.

Quando quiser ativar de verdade:
1. Contrate acesso à API oficial do WhatsApp Business (Meta) ou um
   provedor como Z-API/Twilio.
2. Preencha `WHATSAPP_API_URL` e `WHATSAPP_API_TOKEN` no arquivo `.env`
   (copie de `.env.example`).
3. Descomente e ajuste o bloco de exemplo dentro da função.

## Sobre o PIX

Ainda não incluído neste MVP — o plano é adicionar como um novo endpoint
(`POST /api/agendamentos/:id/pix`) que gera a cobrança via algum PSP
(Mercado Pago, Asaas, Pagar.me) assim que o agendamento é confirmado. Faz
sentido entrar depois que o fluxo de agendamento já estiver validado com
barbearias reais.

## Estrutura do projeto

- `public/index.html` — landing page (página inicial do site)
- `public/app.html` — telas: link de agendamento do cliente + painel da barbearia
- `public/mock-api.js` — "mini backend" no navegador, usado só quando não há servidor
- `server.js`, `db.js`, `routes/` — backend real (Node + Express)

## Dois jeitos de rodar

1. **Completo (com backend):** `npm install` e `npm start`, depois abra `http://localhost:3000`.
2. **Só o site (GitHub Pages):** sem servidor, as telas entram sozinhas em *modo demonstração*
   e guardam os dados no navegador de quem testa. O workflow em `.github/workflows/pages.yml`
   publica a pasta `public/` automaticamente a cada push na branch `main`.

Para ativar o Pages: no repositório, **Settings → Pages → Source: GitHub Actions**.

## Testando rápido pelo terminal

```bash
# ver serviços cadastrados
curl http://localhost:3000/api/servicos

# ver horários livres do Rodrigo Silva pra um serviço num dia
curl "http://localhost:3000/api/agendamentos/horarios-disponiveis?profissionalId=SEU_ID&data=2026-07-31&servicoId=SEU_ID"

# criar um agendamento
curl -X POST http://localhost:3000/api/agendamentos \
  -H "Content-Type: application/json" \
  -d '{"profissionalId":"...","servicoId":"...","data":"2026-07-31","horaInicio":"10:20","cliente":{"nome":"Teste","whatsapp":"12999998888"}}'
```

Os IDs de `profissionalId` e `servicoId` você pega chamando
`GET /api/profissionais` e `GET /api/servicos` primeiro.
