// Galeria de plataformas de gestão + modal com carrossel manual (setas / arrastar).
import modelos from '../data/modelos-gestao.json';
import { montarRola } from './toque.js';
import { lenis } from './rolagem.js';

// "Clinic One" → "Clinic <em>One</em>" (a última palavra ganha a cor de destaque)
function marcaHtml(marca = '') {
  const i = marca.lastIndexOf(' ');
  if (i < 0) return marca;
  return `${marca.slice(0, i)} <em>${marca.slice(i + 1)}</em>`;
}

export function iniciarGestao() {
  const secao = document.querySelector('#modelos');
  const modal = document.querySelector('[data-gestao-modal]');
  if (!secao || !modal) return null;

  const grade = secao.querySelector('[data-gestao-grade]');
  if (!grade) return null;

  grade.innerHTML = modelos.map(cardHtml).join('');
  montarRola(grade);

  const els = {
    tipo: modal.querySelector('[data-gestao-tipo]'),
    marca: modal.querySelector('[data-gestao-marca]'),
    nome: modal.querySelector('[data-gestao-nome]'),
    resumo: modal.querySelector('[data-gestao-resumo]'),
    contem: modal.querySelector('[data-gestao-contem]'),
    ideal: modal.querySelector('[data-gestao-ideal]'),
    comprar: modal.querySelector('[data-gestao-comprar]'),
    trilha: modal.querySelector('[data-gestao-trilha]'),
    viewport: modal.querySelector('[data-gestao-viewport]'),
    dots: modal.querySelector('[data-gestao-dots]'),
    rotulo: modal.querySelector('.gestao-carrossel__rotulo'),
    legendas: [],
    painel: modal.querySelector('[data-gestao-painel]'),
    prev: modal.querySelector('[data-gestao-prev]'),
    next: modal.querySelector('[data-gestao-next]'),
  };

  let ultimoFoco = null;
  let atual = null;
  let slideAtual = 0;
  let totalSlides = 0;
  let arrastoX = 0;
  let arrastando = false;

  function irPara(i) {
    if (!totalSlides) return;
    slideAtual = ((i % totalSlides) + totalSlides) % totalSlides;
    els.trilha.style.transform = `translateX(-${slideAtual * 100}%)`;
    els.dots.querySelectorAll('button').forEach((b, idx) => {
      b.classList.toggle('is-ativo', idx === slideAtual);
      b.setAttribute('aria-current', idx === slideAtual ? 'true' : 'false');
    });
    if (els.rotulo && els.legendas[slideAtual]) els.rotulo.textContent = els.legendas[slideAtual];
  }

  function montarCarrossel(m) {
    const slides = m.slides || [];
    totalSlides = slides.length;
    slideAtual = 0;
    els.legendas = slides.map((s) => s.rotulo || '');
    els.trilha.innerHTML = slides.map((s) => `
      <div class="gestao-carrossel__slide">
        <img class="gestao-carrossel__foto" src="${s.src}" alt="" width="1200" height="800" decoding="async">
      </div>`).join('');
    els.dots.innerHTML = slides
      .map((_, i) => `<button type="button" aria-label="Foto ${i + 1}" data-gestao-dot="${i}"></button>`)
      .join('');
    els.trilha.style.transform = 'translateX(0)';
    irPara(0);
    const varias = totalSlides > 1;
    if (els.prev) els.prev.hidden = !varias;
    if (els.next) els.next.hidden = !varias;
  }

  function abrir(slug) {
    const m = modelos.find((x) => x.slug === slug);
    if (!m) return;
    ultimoFoco = document.activeElement;
    els.tipo.textContent = m.tipo;
    els.nome.textContent = m.nome;
    if (els.marca) els.marca.innerHTML = marcaHtml(m.marca);
    els.resumo.textContent = m.resumo;
    els.contem.innerHTML = m.contem.map((t) => `<li>${t}</li>`).join('');
    els.ideal.innerHTML = m.ideal.map((t) => `<li>${t}</li>`).join('');
    atual = m;
    montarCarrossel(m);

    modal.hidden = false;
    document.documentElement.classList.add('gestao-modal-aberto');
    lenis?.stop();
    requestAnimationFrame(() => {
      modal.classList.add('is-aberto');
      if (els.painel) els.painel.scrollTop = 0;
    });
    modal.querySelector('[data-gestao-fechar]')?.focus();
  }

  function fechar() {
    if (modal.hidden || !modal.classList.contains('is-aberto')) return;
    modal.classList.remove('is-aberto');
    document.documentElement.classList.remove('gestao-modal-aberto');
    lenis?.start();
    let fechou = false;
    const done = () => {
      if (fechou) return;
      fechou = true;
      modal.hidden = true;
      if (ultimoFoco && typeof ultimoFoco.focus === 'function') ultimoFoco.focus();
    };
    modal.addEventListener('transitionend', done, { once: true });
    setTimeout(done, 350);
  }

  grade.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-gestao-abrir]');
    if (!btn) return;
    abrir(btn.getAttribute('data-gestao-abrir'));
  });

  modal.addEventListener('click', (e) => {
    if (e.target.closest('[data-gestao-comprar]') && atual) {
      // "Quero este Modelo" → conversa com o Thon (WhatsApp só no fim do chat)
      const modelo = atual.marca || atual.nome;
      const descricao = atual.marca ? atual.nome : '';
      ultimoFoco = null;
      fechar();
      document.dispatchEvent(new CustomEvent('thon:abrir', { detail: { tipo: 'gestao', modelo, descricao } }));
      return;
    }
    if (e.target.closest('[data-gestao-fechar]') || e.target.matches('[data-gestao-backdrop]')) {
      e.preventDefault();
      fechar();
      return;
    }
    if (e.target.closest('[data-gestao-prev]')) {
      irPara(slideAtual - 1);
      return;
    }
    if (e.target.closest('[data-gestao-next]')) {
      irPara(slideAtual + 1);
      return;
    }
    const dot = e.target.closest('[data-gestao-dot]');
    if (dot) irPara(Number(dot.getAttribute('data-gestao-dot')));
  });

  // arrastar / swipe horizontal no carrossel (vertical continua rolando o modal)
  const alvoArrasto = els.viewport || els.trilha;
  let arrastoY = 0;
  alvoArrasto?.addEventListener('pointerdown', (e) => {
    if (totalSlides < 2) return;
    arrastando = true;
    arrastoX = e.clientX;
    arrastoY = e.clientY;
  });
  alvoArrasto?.addEventListener('pointerup', (e) => {
    if (!arrastando) return;
    arrastando = false;
    const dx = e.clientX - arrastoX;
    const dy = e.clientY - arrastoY;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
    irPara(slideAtual + (dx < 0 ? 1 : -1));
  });
  alvoArrasto?.addEventListener('pointercancel', () => { arrastando = false; });

  // Lenis captura a roda do mouse: força a rolagem nativa do painel
  els.painel?.addEventListener('wheel', (e) => {
    if (modal.hidden) return;
    const el = els.painel;
    const max = el.scrollHeight - el.clientHeight;
    if (max <= 0) return;
    const noTopo = el.scrollTop <= 0 && e.deltaY < 0;
    const noFim = el.scrollTop >= max - 1 && e.deltaY > 0;
    if (noTopo || noFim) return;
    el.scrollTop += e.deltaY;
    e.preventDefault();
    e.stopPropagation();
  }, { passive: false });

  document.addEventListener('keydown', (e) => {
    if (modal.hidden) return;
    if (e.key === 'Escape') fechar();
    if (e.key === 'ArrowLeft') irPara(slideAtual - 1);
    if (e.key === 'ArrowRight') irPara(slideAtual + 1);
  });

  return { abrir, fechar };
}

function cardHtml(m) {
  return `
  <li class="card-gestao">
    <button class="card-gestao__hit" type="button" data-gestao-abrir="${m.slug}" aria-label="Ver modelo ${m.marca ? `${m.marca} — ` : ''}${m.nome}">
      <span class="card-gestao__preview" aria-hidden="true">
        <img src="${m.capa}" alt="" width="960" height="640" loading="lazy" decoding="async">
        <span class="card-gestao__selo">Video One</span>
      </span>
      <span class="card-gestao__meta">
        ${m.marca ? `<span class="card-gestao__marca">${marcaHtml(m.marca)}</span>` : ''}
        <span class="card-gestao__titulo">${m.nome}</span>
        <span class="card-gestao__tag">${m.tipo}</span>
      </span>
      <span class="botao-vidro" aria-hidden="true">Ver Modelo</span>
    </button>
  </li>`;
}
