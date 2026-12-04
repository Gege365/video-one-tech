// Thon — conversa guiada estilo WhatsApp + envio para Google Sheets.
import { lenis } from './rolagem.js';

const WA = 'https://wa.me/5534998335489';
const DELAY = 3000;
const SHEETS_URL = import.meta.env.VITE_THON_SHEETS_URL || '';

export function iniciarThon() {
  const chat = document.querySelector('[data-thon-chat]');
  const botoesAbrir = document.querySelectorAll('[data-thon-abrir]');
  if (!chat || !botoesAbrir.length) return null;

  const els = {
    msgs: chat.querySelector('[data-thon-msgs]'),
    opcoes: chat.querySelector('[data-thon-opcoes]'),
    composer: chat.querySelector('[data-thon-composer]'),
    input: chat.querySelector('[data-thon-input]'),
    status: chat.querySelector('[data-thon-status]'),
    fim: chat.querySelector('[data-thon-fim]'),
    fimTexto: chat.querySelector('[data-thon-fim-texto]'),
    finalizar: chat.querySelector('[data-thon-finalizar]'),
    tela: chat.querySelector('[data-thon-tela]'),
  };

  let lead = criarLead();
  let passo = null;
  let ocupado = false;
  let timers = [];
  let sheetsEnviado = false;
  let contexto = null; // { tipo: 'gestao' | 'site', modelo } quando vem de "Quero este Modelo"

  function criarLead() {
    const id = `VO-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    return {
      id,
      nome: '',
      whatsapp: '',
      interesse: '',
      nicho: '',
      negocio: '',
      clareza: '',
      detalhe: '',
      modelo: '',
      horario: '',
      historico: [],
    };
  }

  function limparTimers() {
    timers.forEach((t) => clearTimeout(t));
    timers = [];
  }

  function esperar(ms) {
    return new Promise((resolve) => {
      const t = setTimeout(resolve, ms);
      timers.push(t);
    });
  }

  function scrollMsgs() {
    requestAnimationFrame(() => {
      els.msgs.scrollTop = els.msgs.scrollHeight;
    });
  }

  function preencherBolha(el, texto) {
    const partes = String(texto).split(/(\*\*[^*]+\*\*)/g);
    for (const parte of partes) {
      if (parte.startsWith('**') && parte.endsWith('**')) {
        const strong = document.createElement('strong');
        strong.textContent = parte.slice(2, -2);
        el.appendChild(strong);
      } else if (parte) {
        el.appendChild(document.createTextNode(parte));
      }
    }
  }

  function addBolha(texto, quem) {
    const div = document.createElement('div');
    div.className = `thon-chat__bolha thon-chat__bolha--${quem}`;
    preencherBolha(div, texto);
    els.msgs.appendChild(div);
    scrollMsgs();
    return div;
  }

  function addTyping() {
    const div = document.createElement('div');
    div.className = 'thon-chat__bolha thon-chat__bolha--thon thon-chat__bolha--typing';
    div.innerHTML = '<span></span><span></span><span></span>';
    div.setAttribute('aria-label', 'Thon está digitando');
    els.msgs.appendChild(div);
    scrollMsgs();
    return div;
  }

  async function thonFala(frases) {
    ocupado = true;
    els.status.textContent = 'digitando...';
    esconderEntrada();
    for (const frase of frases) {
      const typing = addTyping();
      await esperar(DELAY);
      typing.remove();
      addBolha(frase, 'thon');
      lead.historico.push({ de: 'thon', texto: frase });
    }
    els.status.textContent = 'online';
    ocupado = false;
  }

  function esconderEntrada() {
    els.composer.hidden = true;
    els.opcoes.hidden = true;
    els.opcoes.innerHTML = '';
    els.input.value = '';
  }

  function mostrarTexto(placeholder = 'Digite aqui...') {
    els.composer.hidden = false;
    els.opcoes.hidden = true;
    els.input.placeholder = placeholder;
    els.input.focus();
  }

  function mostrarOpcoes(lista) {
    els.composer.hidden = true;
    els.opcoes.hidden = false;
    els.opcoes.innerHTML = lista
      .map((o) => `<button type="button" class="thon-chat__chip" data-thon-choice="${encodeURIComponent(o)}">${o}</button>`)
      .join('');
  }

  function tpl(texto) {
    return texto
      .replaceAll('{Nome}', lead.nome || 'amigo(a)')
      .replaceAll('{modelo}', lead.modelo || 'modelo')
      .replaceAll('{descricao}', contexto?.descricao ? ` (${contexto.descricao})` : '')
      .replaceAll('{interesse}', lead.interesse || 'seu projeto')
      .replaceAll('{nicho}', lead.nicho || 'seu negócio');
  }

  const fluxos = {
    inicio: {
      thon: [
        'E aí, meu nome é Thon, o assistente virtual da Video One',
        'Como eu posso te chamar?',
      ],
      tipo: 'texto',
      campo: 'nome',
      placeholder: 'Seu nome',
      proximo: 'whatsapp',
    },
    whatsapp: {
      thon: ['Legal {Nome}, qual o seu WhatsApp?'],
      tipo: 'texto',
      campo: 'whatsapp',
      placeholder: 'DDD + número',
      proximo: () => {
        if (contexto?.tipo === 'gestao') return 'modelo_info_gestao';
        if (contexto?.tipo === 'site') return 'modelo_info_site';
        return 'interesse';
      },
    },
    // Entrada vinda do botão "Quero este Modelo" (gestão ou site)
    inicio_modelo: {
      thon: [
        'E aí, meu nome é Thon, o assistente virtual da Video One',
        'Vi que você gostou do modelo **{modelo}**{descricao}. Ótima escolha!',
        'Pra começar, como eu posso te chamar?',
      ],
      tipo: 'texto',
      campo: 'nome',
      placeholder: 'Seu nome',
      proximo: 'whatsapp',
    },
    modelo_info_gestao: {
      thon: [
        'O **{modelo}** a gente adapta ao seu negócio. Finalizamos o projeto em até 10 dias e você usa tanto no computador quanto no Celular em formato de Aplicativo. Ah! E **SEM MENSALIDADES! PAGAMENTO ÚNICO**. Consultoria de 2 Meses para testar o projeto na prática!',
      ],
      tipo: 'continuar',
      proximo: 'negocio_gestao',
    },
    modelo_info_site: {
      thon: [
        'Esse modelo a gente adapta à sua marca e ao seu negócio, com domínio incluso e entrega em até 10 dias. E o melhor: **SEM MENSALIDADES!**',
      ],
      tipo: 'continuar',
      proximo: 'negocio_gestao',
    },
    interesse: {
      thon: ['Agora me diz {Nome}, sobre o que você gostaria de conversar?'],
      tipo: 'opcoes',
      campo: 'interesse',
      opcoes: [
        'Plataforma/App de Gestão',
        'Site Profissional',
        'Quero Plataforma de Gestão e Site',
      ],
      proximo: (valor) => {
        if (valor.includes('Gestão e Site')) return 'nicho_ambos';
        if (valor.includes('Site')) return 'nicho_site';
        return 'nicho_gestao';
      },
    },
    nicho_gestao: {
      thon: ['Beleza. Qual plataforma de gestão te interessa?'],
      tipo: 'opcoes',
      campo: 'nicho',
      opcoes: ['Gestão para Clínicas', 'Gestão para Advocacia', 'Projeto Personalizado'],
      proximo: 'clareza_gestao',
    },
    nicho_site: {
      thon: ['Perfeito. Qual o nicho do seu negócio?'],
      tipo: 'opcoes',
      campo: 'nicho',
      opcoes: ['Clínicas', 'Advocacia', 'Comércio / Serviços', 'Outro'],
      proximo: 'clareza_site',
    },
    nicho_ambos: {
      thon: ['Ótimo combo. Qual plataforma de gestão combina com o seu negócio?'],
      tipo: 'opcoes',
      campo: 'nicho',
      opcoes: ['Gestão para Clínicas', 'Gestão para Advocacia', 'Projeto Personalizado'],
      proximo: 'clareza_ambos',
    },
    clareza_gestao: {
      thon: [
        'Nós desenvolvemos uma Plataforma de Gestão Ideal para você. Finalizamos o projeto em até 10 dias e você pode usar tanto no computador quanto no Celular em formato de Aplicativo. Ah! E **SEM MENSALIDADES! PAGAMENTO ÚNICO**. Consultoria de 2 Meses para testar o projeto na prática!',
        'Você já sabe o que precisa no sistema, ou prefere orientação da equipe?',
      ],
      tipo: 'opcoes',
      campo: 'clareza',
      opcoes: ['Já sei o que preciso', 'Quero orientação especializada'],
      proximo: (v) => (v.startsWith('Já sei') ? 'ja_sei_gestao' : 'orientacao_gestao'),
    },
    ja_sei_gestao: {
      thon: ['Perfeito {Nome}'],
      tipo: 'continuar',
      proximo: 'negocio_gestao',
    },
    clareza_site: {
      thon: [
        'O site a gente adapta à sua marca, com domínio incluso e entrega em até 10 dias — sem mensalidade.',
        'Você já viu algum modelo no site que gostou?',
      ],
      tipo: 'opcoes',
      campo: 'clareza',
      opcoes: ['Sim, vi um modelo', 'Ainda não / quero orientação'],
      proximo: (v) => (v.startsWith('Sim') ? 'modelo_site' : 'negocio'),
    },
    clareza_ambos: {
      thon: [
        'Dá pra unir gestão + site sem mensalidade, tudo no seu nome.',
        'Você já tem clareza do que precisa, ou quer orientação da equipe?',
      ],
      tipo: 'opcoes',
      campo: 'clareza',
      opcoes: ['Já tenho clareza', 'Quero orientação especializada'],
      proximo: (v) => (v.startsWith('Já') ? 'detalhe' : 'orientacao_ambos'),
    },
    detalhe: {
      thon: ['Me conta em poucas palavras o que você precisa.'],
      tipo: 'texto',
      campo: 'detalhe',
      placeholder: 'Ex.: agenda, financeiro, CRM...',
      proximo: 'negocio',
    },
    orientacao_gestao: {
      thon: ['Perfeito. Vamos preparar a orientação com foco em {nicho}.'],
      tipo: 'continuar',
      proximo: 'negocio_gestao',
      aoEntrar: (l) => { l.modelo = `Orientação — ${l.nicho}`; },
    },
    orientacao_ambos: {
      thon: ['Fechado. A equipe vai orientar gestão + site com foco em {nicho}.'],
      tipo: 'continuar',
      proximo: 'negocio',
      aoEntrar: (l) => { l.modelo = `Orientação gestão+site — ${l.nicho}`; },
    },
    modelo_site: {
      thon: ['Qual modelo te chamou atenção?'],
      tipo: 'texto',
      campo: 'modelo',
      placeholder: 'Nome do modelo',
      proximo: 'negocio',
    },
    negocio_gestao: {
      thon: ['Conta um pouco pra mim sobre o seu negócio, o que você faz e como funciona.'],
      tipo: 'texto',
      campo: 'negocio',
      placeholder: 'Ex.: clínica odontológica',
      proximo: 'horario',
    },
    negocio: {
      thon: [
        'Em poucas palavras, me descreve o negócio de atuação de vocês?',
        'Ex.: clínica estética, odontologia, fisioterapia, escritório trabalhista…',
      ],
      tipo: 'texto',
      campo: 'negocio',
      placeholder: 'Ex.: clínica odontológica',
      proximo: 'horario',
    },
    horario: {
      thon: ['Pra gente te chamar no WhatsApp, qual horário fica melhor?'],
      tipo: 'opcoes',
      campo: 'horario',
      opcoes: ['Manhã', 'Tarde', 'Noite'],
      proximo: 'fim',
    },
    fim: {
      tipo: 'fim',
    },
  };

  async function rodarPasso(id) {
    passo = id;
    const cfg = fluxos[id];
    if (!cfg) return;

    if (cfg.tipo === 'fim') {
      await mostrarFim();
      return;
    }

    if (typeof cfg.aoEntrar === 'function') cfg.aoEntrar(lead);

    const frases = (cfg.thon || []).map(tpl);
    await thonFala(frases);

    if (cfg.tipo === 'continuar') {
      await rodarPasso(typeof cfg.proximo === 'function' ? cfg.proximo() : cfg.proximo);
      return;
    }
    if (cfg.tipo === 'texto') mostrarTexto(cfg.placeholder || 'Digite aqui...');
    if (cfg.tipo === 'opcoes') mostrarOpcoes(cfg.opcoes || []);
  }

  async function receberResposta(valorBruto) {
    if (ocupado || !passo) return;
    const valor = String(valorBruto || '').trim();
    if (!valor) return;

    const cfg = fluxos[passo];
    if (!cfg || cfg.tipo === 'fim') return;

    addBolha(valor, 'eu');
    lead.historico.push({ de: 'eu', texto: valor });
    if (cfg.campo) lead[cfg.campo] = valor;

    // se escolheu Outro no nicho, pede texto livre
    if (cfg.campo === 'nicho' && valor === 'Outro') {
      await thonFala(['Pode me dizer qual é o nicho?']);
      passo = 'nicho_livre';
      mostrarTexto('Seu nicho / área');
      return;
    }

    esconderEntrada();
    const next = typeof cfg.proximo === 'function' ? cfg.proximo(valor) : cfg.proximo;
    await rodarPasso(next);
  }

  // passo auxiliar quando nicho = Outro
  fluxos.nicho_livre = {
    tipo: 'texto',
    campo: 'nicho',
    placeholder: 'Seu nicho / área',
    proximo: () => {
      if (lead.interesse.includes('Gestão e Site')) return 'clareza_ambos';
      if (lead.interesse.includes('Site')) return 'clareza_site';
      return 'clareza_gestao';
    },
  };

  function payloadSheets() {
    return {
      data: new Date().toISOString(),
      id: lead.id,
      nome: lead.nome,
      whatsapp: lead.whatsapp,
      interesse: lead.interesse,
      nicho: lead.nicho,
      negocio: lead.negocio,
      clareza: lead.clareza,
      detalhe: lead.detalhe,
      modelo: lead.modelo,
      horario: lead.horario,
    };
  }

  function enviarParaPlanilha() {
    if (!SHEETS_URL || sheetsEnviado) return;
    sheetsEnviado = true;
    const corpo = JSON.stringify(payloadSheets());
    // text/plain evita preflight CORS; Apps Script lê e.postData.contents
    fetch(SHEETS_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: corpo,
    }).catch(() => {
      sheetsEnviado = false;
    });
  }

  async function mostrarFim() {
    esconderEntrada();
    els.msgs.hidden = true;
    els.fim.hidden = false;
    els.status.textContent = 'online';
    els.fimTexto.textContent =
      `Beleza ${lead.nome}, já anotei tudo e a nossa equipe Especializada da Video One já está com sua ideia em mãos para Te passar um orçamento e quem sabe iniciarmos essa parceria que será incrível!`;

    const resumo = [
      'Olá. Acabei de falar com o Thon no site e ele me redirecionou aqui para o Time Video One.',
      `ID: ${lead.id}`,
      `Nome: ${lead.nome}`,
      lead.modelo ? `Modelo de interesse: ${lead.modelo}` : '',
    ].filter(Boolean).join('\n');

    els.finalizar.href = `${WA}?text=${encodeURIComponent(resumo)}`;
    window.__thonLead = { ...lead };
    enviarParaPlanilha();
  }

  function abrir(novoContexto = null) {
    lead = criarLead();
    contexto = novoContexto && novoContexto.modelo ? novoContexto : null;
    if (contexto) {
      lead.modelo = contexto.modelo;
      lead.interesse = contexto.tipo === 'site' ? 'Site Profissional' : 'Plataforma/App de Gestão';
      lead.clareza = 'Escolheu modelo no site';
      if (contexto.tipo === 'gestao') lead.nicho = contexto.descricao || contexto.modelo;
    }
    passo = null;
    ocupado = false;
    sheetsEnviado = false;
    limparTimers();
    els.msgs.innerHTML = '';
    els.msgs.hidden = false;
    els.fim.hidden = true;
    esconderEntrada();
    els.status.textContent = 'online';

    chat.hidden = false;
    document.documentElement.classList.add('thon-chat-aberto');
    lenis?.stop();
    requestAnimationFrame(() => {
      chat.classList.add('is-aberto');
      rodarPasso(contexto ? 'inicio_modelo' : 'inicio');
    });
  }

  function fechar() {
    if (chat.hidden) return;
    limparTimers();
    chat.classList.remove('is-aberto');
    document.documentElement.classList.remove('thon-chat-aberto');
    lenis?.start();
    const done = () => { chat.hidden = true; };
    chat.addEventListener('transitionend', done, { once: true });
    setTimeout(done, 320);
  }

  botoesAbrir.forEach((btn) => btn.addEventListener('click', () => abrir()));

  chat.addEventListener('click', (e) => {
    if (e.target.closest('[data-thon-fechar]')) {
      e.preventDefault();
      fechar();
      return;
    }
    const chip = e.target.closest('[data-thon-choice]');
    if (chip && !ocupado) {
      receberResposta(decodeURIComponent(chip.getAttribute('data-thon-choice')));
    }
  });

  els.composer?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (ocupado) return;
    const valor = els.input.value;
    els.input.value = '';
    receberResposta(valor);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !chat.hidden) fechar();
  });

  document.addEventListener('thon:abrir', (e) => abrir(e.detail));

  return { abrir, fechar };
}
