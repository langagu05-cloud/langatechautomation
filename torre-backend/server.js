require('dotenv').config();

const express = require('express');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const PORT = process.env.PORT || 3000;

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const SERPER_API_KEY = process.env.SERPER_API_KEY || '';

const MODELO_PRINCIPAL = 'gemini-2.5-flash';
const MODELO_FALLBACK = 'gemini-2.5-flash-lite';

const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

// Libera chamadas vindas de outro domínio (ex: a "Área do Programador" embutida
// em outro site seu). Em produção, troque '*' pelo domínio exato do seu site.
const ORIGEM_PERMITIDA = process.env.ORIGEM_PERMITIDA || '*';
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', ORIGEM_PERMITIDA);
  res.header('Access-Control-Allow-Methods', 'GET');
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------------
// IA: chama o Gemini com fallback automático de modelo em caso de limite de taxa
// ---------------------------------------------------------------------------
async function perguntarGemini(prompt) {
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY não configurada. Copie .env.example para .env e cole sua chave gratuita do Google AI Studio.'
    );
  }

  try {
    const resposta = await ai.models.generateContent({
      model: MODELO_PRINCIPAL,
      contents: prompt
    });
    return (resposta.text || '').trim();
  } catch (erro) {
    const status = erro?.status ?? erro?.code;
    const mensagem = String(erro?.message || erro);
    const pareceLimiteDeTaxa =
      status === 429 || /429|quota|rate.?limit/i.test(mensagem);

    if (!pareceLimiteDeTaxa) throw erro;

    console.warn(`[torre] ${MODELO_PRINCIPAL} atingiu o limite, tentando ${MODELO_FALLBACK}...`);
    const resposta = await ai.models.generateContent({
      model: MODELO_FALLBACK,
      contents: prompt
    });
    return (resposta.text || '').trim();
  }
}

// ---------------------------------------------------------------------------
// Busca real de empresas: Serper (se houver chave) com fallback no OpenStreetMap
// ---------------------------------------------------------------------------
async function buscarEmpresasReais(nicho, cidade) {
  if (SERPER_API_KEY) {
    try {
      const resultado = await buscarViaSerper(nicho, cidade);
      if (resultado.length > 0) return resultado;
    } catch (erro) {
      console.warn('[torre] Serper falhou, caindo para OpenStreetMap:', erro.message);
    }
  }
  return buscarViaOpenStreetMap(nicho, cidade);
}

async function buscarViaSerper(nicho, cidade) {
  const resp = await fetch('https://google.serper.dev/places', {
    method: 'POST',
    headers: {
      'X-API-KEY': SERPER_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      q: `${nicho} em ${cidade}`,
      gl: 'br',
      hl: 'pt-br',
      num: 10
    })
  });

  if (!resp.ok) throw new Error(`Serper respondeu ${resp.status}`);
  const dados = await resp.json();
  const lugares = Array.isArray(dados.places) ? dados.places : [];

  return lugares.slice(0, 8).map((p) => ({
    nome: p.title || 'Empresa sem nome',
    endereco: p.address || '',
    telefone: p.phoneNumber || '',
    site: p.website || '',
    categoria: p.category || p.type || '',
    fonte: 'Google Places (Serper)'
  }));
}

async function buscarViaOpenStreetMap(nicho, cidade) {
  const url =
    'https://nominatim.openstreetmap.org/search?' +
    new URLSearchParams({
      q: `${nicho} em ${cidade}`,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '8',
      countrycodes: 'br'
    });

  const resp = await fetch(url, {
    headers: {
      // Exigido pela política de uso do Nominatim: identificar a aplicação.
      'User-Agent': 'torre-corporativa-ia/1.0 (uso pessoal, sem fins de scraping em massa)'
    }
  });

  if (!resp.ok) throw new Error(`Nominatim respondeu ${resp.status}`);
  const dados = await resp.json();

  return (Array.isArray(dados) ? dados : []).slice(0, 8).map((lugar) => ({
    nome: (lugar.name || lugar.display_name || 'Local sem nome').split(',')[0],
    endereco: lugar.display_name || '',
    telefone: '',
    site: '',
    categoria: lugar.type || lugar.class || '',
    fonte: 'OpenStreetMap'
  }));
}

// ---------------------------------------------------------------------------
// Rota SSE: orquestra os 5 agentes em sequência e transmite o progresso
// ---------------------------------------------------------------------------
app.get('/api/executar-torre', async (req, res) => {
  const servico = String(req.query.servico || '').trim();
  const nicho = String(req.query.nicho || '').trim();
  const cidade = String(req.query.cidade || '').trim();

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const enviar = (evento) => {
    res.write(`data: ${JSON.stringify(evento)}\n\n`);
  };

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15000);
  req.on('close', () => clearInterval(heartbeat));

  try {
    if (!servico || !nicho || !cidade) {
      enviar({ tipo: 'erro', mensagem: 'Preencha os três campos antes de ativar a torre.' });
      return res.end();
    }

    // ---- ANDAR SUPERIOR ---------------------------------------------------
    enviar({
      agente: 'radar',
      andar: 'superior',
      status: 'ativo',
      balao: `Analisando dores técnicas de "${nicho}"...`
    });
    const resultadoRadar = await perguntarGemini(`
Você é o Robô Radar, especialista em pesquisa de mercado B2B industrial no Brasil.

A empresa do usuário oferece: "${servico}".
O nicho/tipo de cliente-alvo é: "${nicho}".
Região de atuação: "${cidade}".

Produza uma análise objetiva em markdown com:
1. As 3 maiores dores operacionais/técnicas desse tipo de empresa hoje.
2. Normas, exigências ou gatilhos de compra relevantes para esse nicho (cite normas técnicas quando fizer sentido, ex: NR-12).
3. O que costuma fazer o decisor (gerente ou diretor) fechar negócio.

Seja direto, sem enrolação, em no máximo 200 palavras.`.trim());
    enviar({ agente: 'radar', andar: 'superior', status: 'concluido', resultado: resultadoRadar });

    // ---- Hunter -------------------------------------------------------
    enviar({
      agente: 'hunter',
      andar: 'superior',
      status: 'ativo',
      balao: `Varrendo empresas reais em ${cidade}...`
    });
    const empresas = await buscarEmpresasReais(nicho, cidade);
    const resultadoHunter = await perguntarGemini(`
Você é o Robô Hunter, especialista em qualificação de leads B2B.

Lista de empresas reais encontrada na região "${cidade}" para o nicho "${nicho}":
${JSON.stringify(empresas, null, 2)}

Para cada empresa da lista (na mesma ordem), escreva em markdown:
- Nome da empresa
- Por que ela é (ou não) um bom lead para quem oferece "${servico}"
- Cargo provável do decisor a abordar (ex: Gerente de Manutenção, Diretor Industrial, Comprador)

Se a lista estiver vazia, diga isso claramente e sugira 3 tipos de empresa para procurar manualmente na região. Use bullet points, seja direto.`.trim());
    enviar({
      agente: 'hunter',
      andar: 'superior',
      status: 'concluido',
      resultado: resultadoHunter,
      empresas
    });

    // ---- ANDAR INFERIOR ----------------------------------------------
    enviar({
      agente: 'spark',
      andar: 'inferior',
      status: 'ativo',
      balao: 'Criando roteiro de marketing técnico...'
    });
    const resultadoSpark = await perguntarGemini(`
Você é o Robô Spark, especialista em marketing de conteúdo B2B técnico.

Serviço oferecido: "${servico}". Nicho: "${nicho}".
Dores identificadas pelo Radar:
${resultadoRadar}

Crie em markdown:
1. Uma ideia de post/vídeo técnico de autoridade para LinkedIn/Instagram (título + roteiro resumido de 4 a 5 linhas) que ataque a principal dor.
2. Uma headline curta e direta para um anúncio pago sobre o mesmo tema.`.trim());
    enviar({ agente: 'spark', andar: 'inferior', status: 'concluido', resultado: resultadoSpark });

    // ---- Pixel ----------------------------------------------------------
    enviar({
      agente: 'pixel',
      andar: 'inferior',
      status: 'ativo',
      balao: 'Montando a identidade visual do post...'
    });
    const resultadoPixel = await perguntarGemini(`
Você é o Robô Pixel, diretor de design e identidade visual.

Com base neste roteiro de marketing:
${resultadoSpark}

Produza em markdown um briefing visual pronto para um designer (ou para gerar a arte com uma IA de imagem):
1. Paleta de 4 cores em HEX, com o papel de cada uma (fundo, destaque, texto, acento).
2. Estrutura sugerida do post (ex: carrossel de 4 slides ou banner único), com o conteúdo de cada parte.
3. Um prompt pronto, em uma única frase, para gerar essa arte em uma ferramenta de imagem por IA.`.trim());
    enviar({ agente: 'pixel', andar: 'inferior', status: 'concluido', resultado: resultadoPixel });

    // ---- Closer ----------------------------------------------------
    enviar({
      agente: 'closer',
      andar: 'inferior',
      status: 'ativo',
      balao: 'Escrevendo as mensagens de prospecção...'
    });
    const resultadoCloser = await perguntarGemini(`
Você é o Robô Closer, especialista em prospecção comercial ativa.

Serviço: "${servico}".
Empresas reais encontradas pelo Hunter:
${JSON.stringify(empresas, null, 2)}

Para cada empresa da lista (cite o nome real dela), escreva em markdown:
- Uma mensagem curta de WhatsApp/LinkedIn (até 3 frases, direta, sem parecer spam)
- Uma pergunta de abertura para agendar uma conversa

Se a lista de empresas estiver vazia, escreva 1 script genérico de abordagem para o nicho "${nicho}" e avise que faltou uma lista de empresas reais para personalizar.`.trim());
    enviar({ agente: 'closer', andar: 'inferior', status: 'concluido', resultado: resultadoCloser });

    enviar({ tipo: 'fim' });
  } catch (erro) {
    console.error('[torre] erro na execução:', erro);
    enviar({ tipo: 'erro', mensagem: erro.message || 'Erro ao executar a torre.' });
  } finally {
    clearInterval(heartbeat);
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`\n  Torre Corporativa de IA rodando em http://localhost:${PORT}\n`);
  if (!GEMINI_API_KEY) {
    console.log('  ⚠ GEMINI_API_KEY não definida — configure o arquivo .env antes de ativar a torre.');
  }
  if (!SERPER_API_KEY) {
    console.log('  ℹ SERPER_API_KEY não definida — a busca de empresas vai usar o OpenStreetMap (gratuito).');
  }
});
