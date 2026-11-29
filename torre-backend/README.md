# Torre Corporativa de IA

Prospecção e marketing B2B com 5 agentes (Radar, Hunter, Spark, Pixel, Closer) rodando no Gemini 2.5 Flash, com busca real de empresas (Serper, com fallback gratuito no OpenStreetMap).

## Como rodar

1. `npm install`
2. Copie `.env.example` para `.env` e cole sua chave gratuita do Gemini (`GEMINI_API_KEY`). A chave do Serper (`SERPER_API_KEY`) é opcional — sem ela, a busca de empresas cai automaticamente para o OpenStreetMap, sem custo.
3. `npm start`
4. Abra `http://localhost:3000`

## Chaves gratuitas

- Gemini: https://aistudio.google.com/apikey
- Serper (opcional): https://serper.dev/api-key

## Estrutura

- `server.js` — Express + rota SSE `/api/executar-torre` que orquestra os 5 agentes em sequência.
- `public/index.html` — a torre (prédio em corte, 2 andares), painel de comando e cards de entrega.
- `public/css/style.css` — visual (piso de madeira, vidro, janelas, robôs animados).
- `public/js/app.js` — monta a torre, consome o SSE, anima as estações e exporta o resultado em `.md`.

## Deploy no Render (Web Service)

Este backend fica numa pasta própria (`torre-backend/`) dentro do mesmo
repositório do site `langatechautomation`, mas é um **serviço separado**
do site estático — o Render precisa saber disso.

1. No painel do Render: **New → Web Service**.
2. Conecte o repositório `langagu05-cloud/langatechautomation`.
3. Em **Root Directory**, informe `torre-backend` (sem isso o Render tenta
   rodar o site estático como se fosse Node).
4. **Build Command:** `npm install`
5. **Start Command:** `npm start`
6. Em **Environment Variables**, adicione:
   - `GEMINI_API_KEY` — sua chave do Gemini (obrigatória)
   - `SERPER_API_KEY` — opcional, sem ela cai no OpenStreetMap
   - `ORIGEM_PERMITIDA` — o domínio do site principal (ex.: `https://langatechautomation.onrender.com`), para travar o CORS só para ele
7. Plano **Free** funciona (o serviço "dorme" após inatividade e demora
   uns 30-50s para acordar na primeira chamada do dia — normal no free tier).
8. Depois do deploy, copie a URL que o Render gerar (algo como
   `https://torre-corporativa-ia.onrender.com`) e cole em
   `URL_API_TORRE`, no topo do `<script>` de `programador.html` (na raiz
   do repositório do site).
