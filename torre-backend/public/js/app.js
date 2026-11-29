(() => {
  'use strict';

  const AGENTES = [
    { id: 'radar', andar: 'superior', nome: 'Radar', funcao: 'Pesquisa de Mercado', ala: 'Ala 1 · Cobertura', cor: 'var(--radar)', corHex: '#2f8fc2' },
    { id: 'hunter', andar: 'superior', nome: 'Hunter', funcao: 'Prospecção de Leads', ala: 'Ala 2 · Cobertura', cor: 'var(--hunter)', corHex: '#d98a33' },
    { id: 'spark', andar: 'inferior', nome: 'Spark', funcao: 'Marketing & Copy', ala: 'Ala 3 · Térreo', cor: 'var(--spark)', corHex: '#c94577' },
    { id: 'pixel', andar: 'inferior', nome: 'Pixel', funcao: 'Design & Identidade', ala: 'Ala 4 · Térreo', cor: 'var(--pixel)', corHex: '#7c5cd9' },
    { id: 'closer', andar: 'inferior', nome: 'Closer', funcao: 'Comercial & Fechamento', ala: 'Ala 5 · Térreo', cor: 'var(--closer)', corHex: '#2e9e6b' }
  ];

  let contadorSvg = 0;

  function criarRoboSVG() {
    contadorSvg += 1;
    const sufixo = 'r' + contadorSvg;
    return `
    <svg class="robo" viewBox="0 0 74 86" fill="none" aria-hidden="true">
      <ellipse cx="37" cy="80" rx="22" ry="5" fill="rgba(0,0,0,0.12)"></ellipse>
      <rect x="20" y="40" width="34" height="30" rx="10" fill="#e7e9ec" stroke="#b9bfc6" stroke-width="1.5"></rect>
      <rect x="26" y="48" width="22" height="14" rx="4" fill="#f4f5f7"></rect>
      <g class="braco-esq">
        <rect x="12" y="46" width="9" height="20" rx="4" fill="#d7dbe0" stroke="#b9bfc6" stroke-width="1.2"></rect>
      </g>
      <g class="braco-dir">
        <rect x="53" y="46" width="9" height="20" rx="4" fill="#d7dbe0" stroke="#b9bfc6" stroke-width="1.2"></rect>
      </g>
      <rect x="18" y="12" width="38" height="28" rx="12" fill="#f4f5f7" stroke="#b9bfc6" stroke-width="1.5"></rect>
      <rect x="25" y="22" width="24" height="8" rx="4" class="led" id="led-${sufixo}"></rect>
      <line x1="37" y1="12" x2="37" y2="4" stroke="#b9bfc6" stroke-width="2"></line>
      <circle cx="37" cy="3" r="3" fill="#b9bfc6"></circle>
    </svg>`;
  }

  function criarEstacao(agente) {
    const artigo = document.createElement('article');
    artigo.className = 'estacao';
    artigo.dataset.agente = agente.id;
    artigo.style.setProperty('--cor', agente.corHex);

    artigo.innerHTML = `
      <div class="balao-fala" data-papel="balao"></div>
      ${criarRoboSVG()}
      <div class="mesa"><div class="monitor"><div class="tela"></div></div></div>
      <div class="rotulo">
        <div class="nome">${agente.nome}</div>
        <div class="funcao">${agente.funcao}</div>
        <div class="ala">${agente.ala}</div>
      </div>
      <span class="status-pill" data-papel="status">Em espera</span>
    `;
    return artigo;
  }

  function montarPredio() {
    const superior = document.getElementById('estacoes-superior');
    const inferior = document.getElementById('estacoes-inferior');
    AGENTES.forEach((agente) => {
      const no = criarEstacao(agente);
      (agente.andar === 'superior' ? superior : inferior).appendChild(no);
    });
  }

  function montarCardsResultado() {
    const grade = document.getElementById('grade-cards');
    AGENTES.forEach((agente) => {
      const card = document.createElement('div');
      card.className = 'card-resultado';
      card.dataset.agente = agente.id;
      card.style.setProperty('--cor', agente.corHex);
      card.innerHTML = `
        <div class="cabecalho-card">
          <h3>${agente.nome} · ${agente.funcao}</h3>
          <button type="button" class="btn-copiar" data-papel="copiar" disabled>Copiar</button>
        </div>
        <div class="conteudo-card vazio" data-papel="conteudo">Aguardando a torre entrar em ação...</div>
      `;
      grade.appendChild(card);

      card.querySelector('[data-papel="copiar"]').addEventListener('click', () => {
        const texto = card.dataset.textoPuro || '';
        if (!texto) return;
        navigator.clipboard.writeText(texto).then(() => {
          const botao = card.querySelector('[data-papel="copiar"]');
          const original = botao.textContent;
          botao.textContent = 'Copiado!';
          setTimeout(() => { botao.textContent = original; }, 1600);
        });
      });
    });
  }

  // --------------------------------------------------------------- utils --

  function escaparHtml(texto) {
    return texto
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // Conversor leve de markdown (negrito, listas, parágrafos) para exibição.
  function markdownParaHtml(bruto) {
    const linhas = escaparHtml(bruto).split(/\r?\n/);
    let html = '';
    let listaAberta = null; // 'ul' | 'ol' | null

    const fecharLista = () => {
      if (listaAberta) { html += `</${listaAberta}>`; listaAberta = null; }
    };

    linhas.forEach((linhaBruta) => {
      const linha = linhaBruta.trim();
      const linhaFormatada = linha.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

      if (!linha) { fecharLista(); return; }

      const marcadorLista = linha.match(/^[-*]\s+(.*)/);
      const marcadorNumerado = linha.match(/^\d+[.)]\s+(.*)/);
      const titulo = linha.match(/^#{1,4}\s+(.*)/);

      if (titulo) {
        fecharLista();
        html += `<p><strong>${titulo[1].replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</strong></p>`;
      } else if (marcadorLista) {
        if (listaAberta !== 'ul') { fecharLista(); html += '<ul>'; listaAberta = 'ul'; }
        html += `<li>${marcadorLista[1].replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</li>`;
      } else if (marcadorNumerado) {
        if (listaAberta !== 'ol') { fecharLista(); html += '<ol>'; listaAberta = 'ol'; }
        html += `<li>${marcadorNumerado[1].replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</li>`;
      } else {
        fecharLista();
        html += `<p>${linhaFormatada}</p>`;
      }
    });
    fecharLista();
    return html || '<p></p>';
  }

  function tabelaEmpresasHtml(empresas) {
    if (!Array.isArray(empresas) || empresas.length === 0) return '';
    const linhas = empresas.map((e) => `
      <tr>
        <td>${escaparHtml(e.nome || '')}</td>
        <td>${escaparHtml(e.endereco || '')}</td>
        <td>${escaparHtml(e.telefone || '—')}</td>
        <td>${e.site ? `<a href="${escaparHtml(e.site)}" target="_blank" rel="noopener">site</a>` : '—'}</td>
      </tr>`).join('');
    return `
      <table class="tabela-empresas">
        <thead><tr><th>Empresa</th><th>Endereço</th><th>Telefone</th><th>Site</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table>`;
  }

  function empresasParaTexto(empresas) {
    if (!Array.isArray(empresas) || empresas.length === 0) return '';
    return empresas.map((e) =>
      `- ${e.nome || 'Empresa sem nome'} — ${e.endereco || 'endereço não informado'}` +
      (e.telefone ? ` — ${e.telefone}` : '') + (e.site ? ` — ${e.site}` : '')
    ).join('\n');
  }

  // --------------------------------------------------------- estado da UI --

  function estacaoPorId(id) {
    return document.querySelector(`.estacao[data-agente="${id}"]`);
  }

  function cardPorId(id) {
    return document.querySelector(`.card-resultado[data-agente="${id}"]`);
  }

  function resetarTudo() {
    document.querySelectorAll('.estacao').forEach((el) => {
      el.classList.remove('ativo', 'concluido');
      const balao = el.querySelector('[data-papel="balao"]');
      balao.textContent = '';
      balao.classList.remove('mostrar-fixo');
      el.querySelector('[data-papel="status"]').textContent = 'Em espera';
    });
    document.querySelectorAll('.card-resultado').forEach((card) => {
      const conteudo = card.querySelector('[data-papel="conteudo"]');
      conteudo.classList.add('vazio');
      conteudo.innerHTML = 'Aguardando a torre entrar em ação...';
      card.dataset.textoPuro = '';
      card.querySelector('[data-papel="copiar"]').disabled = true;
    });
    document.getElementById('eixo-central').querySelectorAll('.particula').forEach((p) => p.remove());
    document.getElementById('btn-exportar').disabled = true;
  }

  function dispararParticula(corHex) {
    const eixo = document.getElementById('eixo-central');
    const particula = document.createElement('div');
    particula.className = 'particula';
    particula.style.setProperty('--cor-particula', corHex);
    eixo.appendChild(particula);
    particula.addEventListener('animationend', () => particula.remove());
  }

  function processarEvento(dados, servico, nicho, cidade) {
    const agenteDef = AGENTES.find((a) => a.id === dados.agente);
    const estacao = estacaoPorId(dados.agente);
    if (!estacao || !agenteDef) return;

    const balao = estacao.querySelector('[data-papel="balao"]');
    const statusEl = estacao.querySelector('[data-papel="status"]');

    if (dados.status === 'ativo') {
      estacao.classList.remove('concluido');
      estacao.classList.add('ativo');
      balao.textContent = dados.balao || 'Trabalhando...';
      balao.classList.remove('mostrar-fixo');
      statusEl.textContent = 'Trabalhando';
    } else if (dados.status === 'concluido') {
      estacao.classList.remove('ativo');
      estacao.classList.add('concluido');
      statusEl.textContent = 'Concluído';
      balao.textContent = 'Entrega pronta abaixo ↓';
      balao.classList.add('mostrar-fixo');

      dispararParticula(agenteDef.corHex);

      const card = cardPorId(dados.agente);
      if (card && typeof dados.resultado === 'string') {
        const conteudo = card.querySelector('[data-papel="conteudo"]');
        conteudo.classList.remove('vazio');

        let htmlFinal = markdownParaHtml(dados.resultado);
        let textoPuro = dados.resultado;

        if (Array.isArray(dados.empresas) && dados.empresas.length > 0) {
          htmlFinal = tabelaEmpresasHtml(dados.empresas) + htmlFinal;
          textoPuro = empresasParaTexto(dados.empresas) + '\n\n' + dados.resultado;
        }

        conteudo.innerHTML = htmlFinal;
        card.dataset.textoPuro = textoPuro;
        card.querySelector('[data-papel="copiar"]').disabled = false;
      }
    }
  }

  function montarMarkdownExportacao(servico, nicho, cidade) {
    const partes = [
      `# Torre Corporativa de IA — resultado da prospecção`,
      ``,
      `**O que você oferece:** ${servico}`,
      `**Nicho / cliente-alvo:** ${nicho}`,
      `**Região:** ${cidade}`,
      ``
    ];
    AGENTES.forEach((agente) => {
      const card = cardPorId(agente.id);
      const texto = (card && card.dataset.textoPuro) || '_(sem entrega)_';
      partes.push(`## ${agente.nome} — ${agente.funcao}`, '', texto, '');
    });
    return partes.join('\n');
  }

  function baixarArquivo(nome, conteudo) {
    const blob = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  // ------------------------------------------------------------- aviso --

  function mostrarAviso(texto, tipo) {
    const aviso = document.getElementById('aviso-topo');
    aviso.textContent = texto;
    aviso.className = `aviso-topo mostrar ${tipo}`;
  }

  function esconderAviso() {
    const aviso = document.getElementById('aviso-topo');
    aviso.className = 'aviso-topo';
  }

  // --------------------------------------------------------------- init --

  document.addEventListener('DOMContentLoaded', () => {
    montarPredio();
    montarCardsResultado();

    const form = document.getElementById('form-torre');
    const botaoAtivar = document.getElementById('btn-ativar');
    const botaoExportar = document.getElementById('btn-exportar');
    let fonteAtual = null;

    form.addEventListener('submit', (evento) => {
      evento.preventDefault();

      const servico = document.getElementById('campo-servico').value.trim();
      const nicho = document.getElementById('campo-nicho').value.trim();
      const cidade = document.getElementById('campo-cidade').value.trim();

      if (!servico || !nicho || !cidade) {
        mostrarAviso('Preencha os três campos antes de ativar a torre.', 'erro');
        return;
      }

      esconderAviso();
      resetarTudo();
      botaoAtivar.disabled = true;
      botaoAtivar.textContent = 'Equipe trabalhando...';

      if (fonteAtual) fonteAtual.close();

      const parametros = new URLSearchParams({ servico, nicho, cidade });
      fonteAtual = new EventSource(`/api/executar-torre?${parametros.toString()}`);

      fonteAtual.onmessage = (evento) => {
        let dados;
        try { dados = JSON.parse(evento.data); } catch { return; }

        if (dados.tipo === 'erro') {
          mostrarAviso(dados.mensagem || 'Ocorreu um erro ao executar a torre.', 'erro');
          fonteAtual.close();
          botaoAtivar.disabled = false;
          botaoAtivar.textContent = 'Colocar Equipe para Trabalhar';
          return;
        }
        if (dados.tipo === 'fim') {
          mostrarAviso('Equipe concluiu o trabalho. Confira as entregas abaixo.', 'ok');
          fonteAtual.close();
          botaoAtivar.disabled = false;
          botaoAtivar.textContent = 'Colocar Equipe para Trabalhar';
          botaoExportar.disabled = false;
          return;
        }
        processarEvento(dados, servico, nicho, cidade);
      };

      fonteAtual.onerror = () => {
        mostrarAviso('Conexão com o servidor foi interrompida.', 'erro');
        fonteAtual.close();
        botaoAtivar.disabled = false;
        botaoAtivar.textContent = 'Colocar Equipe para Trabalhar';
      };
    });

    botaoExportar.addEventListener('click', () => {
      const servico = document.getElementById('campo-servico').value.trim();
      const nicho = document.getElementById('campo-nicho').value.trim();
      const cidade = document.getElementById('campo-cidade').value.trim();
      const conteudo = montarMarkdownExportacao(servico, nicho, cidade);
      baixarArquivo('torre-corporativa-ia-resultado.md', conteudo);
    });
  });
})();
