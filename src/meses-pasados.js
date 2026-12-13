// Meses pasados: pestañas Dríade / Bruja, cuadrícula por meses y ficha con botón de compra.
import { anadirACesta } from './comun.js';
import { MESES_PASADOS, PRECIO_MES_PASADO, MAESTRAS } from './config.js';
import { t, euros } from './i18n.js';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const panel = $('#archivo');
if (panel) {
  const rejilla = $('.archivo__rejilla', panel);
  const detalle = $('.detalle', panel);
  const pestanas = $$('[role="tab"]');
  const vacio = $('.archivo__vacio');

  let maestra = 'driade';
  let indice = 0;

  // la pestaña, el mes y el año viajan en la dirección (#bruja-marzo-2027) para poder compartir el enlace
  const clave = c => `${c.mes.toLowerCase()}-${c.anio}`;
  const leeHash = () => {
    const [m, ...resto] = decodeURIComponent(location.hash.slice(1)).toLowerCase().split('-');
    if (MESES_PASADOS[m]) {
      maestra = m;
      const i = MESES_PASADOS[m].findIndex(c => clave(c) === resto.join('-'));
      indice = i >= 0 ? i : 0;
    }
  };
  const escribeHash = () => {
    const c = MESES_PASADOS[maestra][indice];
    history.replaceState(null, '', c ? `#${maestra}-${clave(c)}` : `#${maestra}`);
  };

  // sin cartas de esa maestra: se esconde la cuadrícula y la ficha y sale el aviso
  const pintaVacio = () => {
    const sinCartas = !MESES_PASADOS[maestra].length;
    panel.hidden = sinCartas;
    vacio.hidden = !sinCartas;
    if (sinCartas) $('.archivo__vacio-txt', vacio).textContent =
      t('Todavía no ha salido ninguna carta de {nombre}. En cuanto salga la primera, la guardaremos aquí.', { nombre: MAESTRAS[maestra].corto });
    return sinCartas;
  };

  const pintaRejilla = () => {
    rejilla.innerHTML = MESES_PASADOS[maestra].map((c, i) => `
      <li>
        <button class="mes-carta" type="button" data-i="${i}" aria-pressed="${i === indice}">
          <span class="mes-carta__img"><img src="${c.img}" alt="" loading="lazy" width="400" height="400"></span>
          <span class="mes-carta__mes">${t(c.mes)} <small>${c.anio}</small></span>
          <span class="mes-carta__tema">${t(c.tema)}</span>
        </button>
      </li>`).join('');
  };

  const pintaDetalle = (animar = true) => {
    const c = MESES_PASADOS[maestra][indice];
    if (!c) return;
    const img = $('.detalle__img img', detalle);
    img.src = c.img;
    img.alt = t('Ilustración de la carta de {mes} de {anio}: {tema}', { mes: t(c.mes).toLocaleLowerCase(), anio: c.anio, tema: t(c.tema) });
    $('.detalle__maestra', detalle).textContent = t(MAESTRAS[maestra].nombre);
    $('.detalle__mes', detalle).innerHTML = `${t(c.mes)} <small>${c.anio}</small>`;
    $('.detalle__tema', detalle).textContent = t(c.tema);
    $('.detalle__desc', detalle).textContent = t(c.texto);
    $('.detalle__cifra', detalle).textContent = euros(PRECIO_MES_PASADO);
    $('.detalle__meses', detalle).innerHTML = MESES_PASADOS[maestra].map((m, i) =>
      `<button class="chip-mes" type="button" data-i="${i}" aria-pressed="${i === indice}">${t(m.mes)} ${m.anio}</button>`).join('');
    $$('.mes-carta', rejilla).forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === indice));
    if (animar && !reduce) { detalle.classList.remove('is-cambia'); void detalle.offsetWidth; detalle.classList.add('is-cambia'); }
  };

  const eligeMaestra = (m, foco = false) => {
    maestra = m;
    pestanas.forEach(t => {
      const activa = t.dataset.maestra === m;
      t.setAttribute('aria-selected', activa);
      t.tabIndex = activa ? 0 : -1;
      if (activa && foco) t.focus();
    });
    panel.dataset.maestra = m;
    panel.setAttribute('aria-labelledby', `tab-${m}`);
    vacio.setAttribute('aria-labelledby', `tab-${m}`);
    if (pintaVacio()) return;
    pintaRejilla();
    pintaDetalle();
  };

  const eligeMes = (i, bajar) => {
    indice = i;
    pintaDetalle();
    escribeHash();
    // en móvil la ficha está debajo de la cuadrícula: bajamos hasta ella
    if (bajar && matchMedia('(max-width: 860px)').matches) detalle.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  pestanas.forEach(t => {
    t.addEventListener('click', () => { indice = 0; eligeMaestra(t.dataset.maestra); escribeHash(); });
    t.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const i = pestanas.indexOf(t);
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? pestanas.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + pestanas.length) % pestanas.length;
      indice = 0;
      eligeMaestra(pestanas[n].dataset.maestra, true);
      escribeHash();
    });
  });
  rejilla.addEventListener('click', e => { const b = e.target.closest('.mes-carta'); if (b) eligeMes(+b.dataset.i, true); });
  detalle.addEventListener('click', e => { const b = e.target.closest('.chip-mes'); if (b) eligeMes(+b.dataset.i, false); });

  $('.detalle__comprar', detalle).addEventListener('click', e => {
    const c = MESES_PASADOS[maestra][indice];
    if (!c) return;
    anadirACesta({
      id: `mes-${maestra}-${clave(c)}`,
      tipo: 'mes', plan: maestra, mes: c.mes, anio: c.anio, tema: c.tema,
      precio: PRECIO_MES_PASADO,
      unico: true,
    }, e.currentTarget);
  });

  leeHash();
  eligeMaestra(maestra);
  addEventListener('hashchange', () => { leeHash(); eligeMaestra(maestra); });
  addEventListener('idioma', () => { if (!pintaVacio()) { pintaRejilla(); pintaDetalle(false); } });
}
