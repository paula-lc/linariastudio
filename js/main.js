/* Linaria Studio · interacciones de la portada */
import { anadirACesta } from '../src/comun.js';
import { PLAZAS_LIBRES, REGALO_MESES, MAESTRAS, DESCUENTO_DOS, REDES, precioMensual, precioRegalo, descuentoRegalo } from '../src/config.js';
import { t, traduce, euros } from '../src/i18n.js';
import '../src/postal.js';
import { iniciarNaipes } from '../src/naipes.js';
import { iniciarPociones } from '../src/pociones.js';

iniciarNaipes();

(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Redes de las ilustradoras: solo se muestran las que tienen enlace ---------- */
  $$('.ident__enlaces[data-ilustradora]').forEach(p => {
    const redes = REDES[p.dataset.ilustradora] || {};
    $$('a', p).forEach(a => {
      const url = redes[a.getAttribute('href').slice(1)];
      if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; } else a.remove();
    });
    if (!p.querySelector('a')) p.hidden = true;
  });

  /* ---------- Entrada ---------- */
  // las piezas de "Lo que cabe en un sobre" reutilizan las del sobre de la portada
  $$('[data-clona]').forEach(d => { const o = $(d.dataset.clona); if (o) d.append(o.cloneNode(true)); });

  /* ---------- El sobre ---------- */
  const escena = $('.escena');
  const sobre = $('.sobre');
  const CENTRO = { x: 180, y: 162 }; // centro del sobre cerrado, en coordenadas de la escena

  const objetos = $$('.objeto', escena);
  objetos.forEach(o => {
    const { x, y, w, h, r, d } = o.dataset;
    Object.assign(o.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    o.style.setProperty('--r', r + 'deg');
    o.style.setProperty('--d', d);
    o.style.setProperty('--cx', (CENTRO.x - (+x + w / 2)) + 'px');
    o.style.setProperty('--cy', (CENTRO.y - (+y + h / 2)) + 'px');
  });
  $$('.etiqueta', escena).forEach((e, i) => e.style.setProperty('--n', i));

  const estado = s => {
    escena.dataset.estado = s;
    const abierto = s === 'abierto';
    sobre.setAttribute('aria-expanded', abierto);
    sobre.setAttribute('aria-label', abierto ? t('Cerrar el sobre') : t('Abrir el sobre'));
    if (!abierto) {
      objetos.forEach(o => { o.querySelector('.objeto__in').style.cssText = ''; o.classList.remove('is-arriba'); o.style.zIndex = ''; });
      $$('.etiqueta', escena).forEach(et => { et.style.removeProperty('--dx'); et.style.removeProperty('--dy'); et.style.zIndex = ''; });
      quitarFoco();
    }
  };
  sobre.addEventListener('click', () => estado(escena.dataset.estado === 'abierto' ? 'cerrado' : 'abierto'));

  // Si nadie lo abre, se entreabre solo (al hacer scroll o tras un rato)
  let asomo = false;
  const asomar = () => {
    if (asomo || escena.dataset.estado !== 'cerrado') return;
    asomo = true;
    estado('asomado');
  };
  // Al cargar, el sobre siempre está cerrado. Solo se entreabre cuando la persona
  // empieza a moverse por la página (no con el scroll que restaura el navegador).
  escena.dataset.estado = 'cerrado';
  if (!reduce) {
    const alMoverse = () => { if (performance.now() > 1500) asomar(); };
    ['wheel', 'touchmove', 'keydown'].forEach(ev => addEventListener(ev, alMoverse, { passive: true }));
    setTimeout(asomar, 8000);
  }

  // Etiquetas <-> objetos
  const parejas = tag => [$(`.objeto[data-tag="${tag}"]`, escena), $(`.etiqueta[data-tag="${tag}"]`, escena)];
  const quitarFoco = () => $$('.is-foco', escena).forEach(e => e.classList.remove('is-foco'));
  const foco = tag => { quitarFoco(); parejas(tag).forEach(e => e && e.classList.add('is-foco')); };
  $$('.etiqueta', escena).forEach(el => {
    el.addEventListener('pointerenter', e => e.pointerType === 'mouse' && foco(el.dataset.tag));
    el.addEventListener('pointerleave', e => e.pointerType === 'mouse' && quitarFoco());
  });
  $$('.etiqueta', escena).forEach(et => {
    et.addEventListener('click', () => et.classList.contains('is-foco') ? quitarFoco() : foco(et.dataset.tag));
    et.addEventListener('focus', () => foco(et.dataset.tag));
    et.addEventListener('blur', quitarFoco);
  });

  // Arrastrar las piezas, con inclinación según la velocidad
  // Todas las piezas se arrastran; la etiqueta viaja con su pieza (y arrastrar la etiqueta mueve la pieza)
  let z = 20;
  objetos.forEach(o => {
    const inn = o.querySelector('.objeto__in');
    const et = o.dataset.tag ? $(`.etiqueta[data-tag="${o.dataset.tag}"]`, escena) : null;
    let ini = null, ultimo = null, movido = false;

    const empieza = (e, asa) => {
      if (escena.dataset.estado !== 'abierto' || e.button > 0) return;
      e.preventDefault();
      asa.setPointerCapture(e.pointerId);
      const dx = parseFloat(inn.style.getPropertyValue('--dx')) || 0;
      const dy = parseFloat(inn.style.getPropertyValue('--dy')) || 0;
      ini = { x: e.clientX - dx, y: e.clientY - dy, x0: e.clientX, y0: e.clientY };
      ultimo = { x: e.clientX, t: performance.now() };
      movido = false;
      $$('.is-arriba', escena).forEach(x => x.classList.remove('is-arriba'));
      o.classList.add('is-arriba', 'is-arrastra');
      o.style.zIndex = z += 2;
      if (et) { et.style.zIndex = z + 1; et.classList.add('is-arrastra'); }
      inn.style.transition = 'rotate .5s var(--muelle), scale .4s var(--muelle)';
    };
    const mueve = e => {
      if (!ini) return;
      const esc = parseFloat(getComputedStyle(escena).scale) || 1;
      const dx = (e.clientX - ini.x) / esc + 'px', dy = (e.clientY - ini.y) / esc + 'px';
      inn.style.setProperty('--dx', dx); inn.style.setProperty('--dy', dy);
      if (et) { et.style.setProperty('--dx', dx); et.style.setProperty('--dy', dy); }
      if (Math.hypot(e.clientX - ini.x0, e.clientY - ini.y0) > 4) movido = true;
      const now = performance.now();
      const v = (e.clientX - ultimo.x) / Math.max(16, now - ultimo.t);
      inn.style.setProperty('--t', Math.max(-14, Math.min(14, v * 18)) + 'deg');
      ultimo = { x: e.clientX, t: now };
    };
    const suelta = () => {
      if (!ini) return;
      ini = null;
      o.classList.remove('is-arrastra');
      if (et) et.classList.remove('is-arrastra');
      inn.style.transition = '';
      inn.style.setProperty('--t', '0deg');
    };
    [inn, et].filter(Boolean).forEach(asa => {
      asa.addEventListener('pointerdown', e => empieza(e, asa));
      asa.addEventListener('pointermove', mueve);
      asa.addEventListener('pointerup', suelta);
      asa.addEventListener('pointercancel', suelta);
    });
    // un arrastre de la etiqueta no cuenta como clic
    if (et) et.addEventListener('click', e => { if (movido) { e.stopImmediatePropagation(); movido = false; } }, true);
  });

  // La escena se encoge en pantallas estrechas
  const ajusta = () => {
    const ancho = escena.parentElement.clientWidth;
    const e = Math.min(1.12, Math.max(.7, ancho / 360));
    escena.style.setProperty('--escala', e);
    escena.style.marginBottom = (310 * (e - 1)) + 'px';
  };
  ajusta();
  addEventListener('resize', ajusta);

  /* ---------- El recetario: configurador de la suscripción ---------- */
  const form = $('#suscripcion');
  if (form) {
    const recetario = $('#recetario');
    const radios = $$('input[name="maestra"]');
    const regalo = $('#para-regalar');
    const cajaMeses = $('.regalo__meses');
    const cumple = $('#cumple');
    const cifra = $('.precio__cifra');
    const unidad = $('.precio__unidad');
    const resumen = $('.receta__maestra');
    const descuento = $('.precio__descuento');
    const llenaPociones = iniciarPociones(recetario);
    const errMaestra = $('#error-maestra'), errCumple = $('#error-cumple');
    const completo = PLAZAS_LIBRES <= 0;

    // plazas: el número vive en src/config.js
    const pintaPlazas = () => {
      $('.plazas__si').innerHTML = t('Quedan <strong class="plazas__num">{n}</strong> plazas disponibles este mes', { n: PLAZAS_LIBRES });
      if (completo) $('.receta__anadir').textContent = t('Reservar mi plaza');
    };
    recetario.classList.toggle('is-completo', completo);
    pintaPlazas();

    // los meses del regalo salen de la configuración (1, 3, 6, 12)
    $$('input[name="meses"]').forEach(r => { if (!REGALO_MESES.includes(+r.value)) r.closest('label').remove(); });

    const plan = () => radios.find(r => r.checked)?.value || '';
    const meses = () => +($('input[name="meses"]:checked')?.value || REGALO_MESES[0]);

    const actualiza = (animar = true) => {
      const p = plan();
      recetario.dataset.plan = p;
      llenaPociones(p);
      const esRegalo = regalo.checked;
      cajaMeses.hidden = !esRegalo;
      recetario.classList.toggle('es-regalo', esRegalo);
      const n = meses();
      const precio = esRegalo ? precioRegalo(p || 'bruja', n) : precioMensual(p || 'bruja');
      const texto = euros(precio);
      if (cifra.textContent !== texto) {
        cifra.textContent = texto;
        if (animar) { cifra.classList.remove('is-cambia'); void cifra.offsetWidth; cifra.classList.add('is-cambia'); }
      }
      unidad.textContent = !esRegalo ? t('al mes') : n === 1 ? t('pago único · 1 mes') : t('pago único · {n} meses', { n });
      // descuento de cada duración del regalo, junto a su botón
      $$('input[name="meses"]').forEach(r => {
        const dto = descuentoRegalo(p || 'bruja', +r.value);
        r.closest('label').querySelector('.chip__dto').textContent = dto ? `−${Math.round(dto * 100)} %` : '';
      });
      const dto = esRegalo ? descuentoRegalo(p || 'bruja', n) : (p === 'ambas' ? DESCUENTO_DOS : 0);
      const pct = Math.round(dto * 100);
      descuento.textContent = !dto ? ''
        : !esRegalo ? t('−{pct} % por recibir las cartas de las dos', { pct })
        : p === 'ambas' ? (n === 1 ? t('−{pct} % por regalar las cartas de las dos durante 1 mes', { pct }) : t('−{pct} % por regalar las cartas de las dos durante {n} meses', { pct, n }))
        : t('−{pct} % por regalar {n} meses', { pct, n });
      descuento.hidden = !dto;
      resumen.textContent = p ? t(MAESTRAS[p].nombre) : t('aún sin elegir');
      resumen.classList.toggle('is-vacio', !p);
      if (p) errMaestra.hidden = true;
    };
    radios.forEach(r => r.addEventListener('change', () => {
      actualiza();
      recetario.classList.remove('is-remueve'); void recetario.offsetWidth; recetario.classList.add('is-remueve');
    }));
    regalo.addEventListener('change', () => actualiza());
    $$('input[name="meses"]').forEach(r => r.addEventListener('change', () => actualiza()));
    cumple.addEventListener('change', () => { if (cumple.value) { errCumple.hidden = true; cumple.removeAttribute('aria-invalid'); } });
    actualiza(false);
    addEventListener('idioma', () => { pintaPlazas(); actualiza(false); });

    // Pulsar una poción marca a su maestra sin mover la página. Si se deja al navegador, al dar el foco
    // al botón de debajo lo desplaza a la vista (con scroll suave), y al pulsar varias seguidas "baila".
    $$('.pocion__etq').forEach(etq => etq.addEventListener('click', e => {
      e.preventDefault();
      const r = document.getElementById(etq.htmlFor);
      if (!r) return;
      if (!r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
      r.focus({ preventScroll: true, focusVisible: false });
    }));

    // "Elegir sus cartas" en las fichas: marca a la maestra y baja al recetario
    $$('[data-elegir]').forEach(a => a.addEventListener('click', () => {
      const r = radios.find(x => x.value === a.dataset.elegir);
      if (r) { r.checked = true; r.dispatchEvent(new Event('change')); }
    }));

    form.addEventListener('submit', e => {
      e.preventDefault();
      const p = plan();
      errMaestra.hidden = !!p;
      errCumple.hidden = !!cumple.value;
      cumple.toggleAttribute('aria-invalid', !cumple.value);
      if (!p) { radios[0].focus(); radios[0].closest('.maestras').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); return; }
      if (!cumple.value) { cumple.focus(); return; }

      const mesCumple = +cumple.value;
      const item = regalo.checked
        ? { id: `regalo-${p}-${meses()}-${mesCumple}`, tipo: 'regalo', plan: p, meses: meses(), cumple: mesCumple, precio: precioRegalo(p, meses()), unico: true, reserva: completo }
        : { id: `club-${p}`, tipo: 'club', plan: p, cumple: mesCumple, precio: precioMensual(p), reserva: completo };
      anadirACesta(item, $('.receta__anadir'));
    });
  }

  /* ---------- Revelado al hacer scroll ---------- */
  const grupos = new Map();
  $$('.revela').forEach(el => {
    const padre = el.parentElement;
    const i = grupos.get(padre) || 0;
    el.style.setProperty('--i', i);
    grupos.set(padre, i + 1);
  });
  // al bajar, entra desde abajo; al subir, desde arriba. Al salir del todo de la pantalla se vuelve
  // a esconder, para que la vuelta también tenga su pequeño movimiento.
  const io = new IntersectionObserver(entradas => entradas.forEach(en => {
    const el = en.target;
    if (en.isIntersecting && en.intersectionRatio >= .1) {
      el.classList.remove('espera', 'espera--arriba'); el.classList.add('is-visto');
    } else if (!en.isIntersecting) {
      el.classList.remove('is-visto');
      el.classList.add(en.boundingClientRect.top < 0 ? 'espera--arriba' : 'espera');
    }
  }), { threshold: [0, .1] });
  if (!reduce) $$('.revela').forEach(el => {
    if (el.getBoundingClientRect().top > innerHeight) el.classList.add('espera');
    else el.classList.add('is-visto');
    io.observe(el);
  });
  if (reduce) $$('.revela').forEach(el => el.classList.add('is-visto'));

  /* ---------- «Más allá del sobre» en móvil: mazo deslizable ---------- */
  const mazo = $('.servicios');
  if (mazo) {
    const cartas = $$('.servicio', mazo);
    const puntos = document.createElement('div');
    puntos.className = 'servicios__puntos';
    puntos.setAttribute('aria-hidden', 'true'); // las cartas ya se alcanzan con el teclado
    puntos.innerHTML = cartas.map(() => '<button type="button" tabindex="-1">✦</button>').join('');
    mazo.after(puntos);
    const botones = $$('button', puntos);
    const centra = c => mazo.scrollTo({ left: c.offsetLeft - (mazo.clientWidth - c.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
    botones.forEach((b, i) => b.addEventListener('click', () => centra(cartas[i])));
    let marco = 0;
    const marca = () => {
      marco = 0;
      const medio = mazo.scrollLeft + mazo.clientWidth / 2;
      let mejor = 0, dist = Infinity;
      cartas.forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - medio); if (d < dist) { dist = d; mejor = i; } });
      cartas.forEach((c, i) => c.classList.toggle('es-centro', i === mejor));
      botones.forEach((b, i) => b.setAttribute('aria-current', i === mejor ? 'true' : 'false'));
    };
    mazo.addEventListener('scroll', () => { if (!marco) marco = requestAnimationFrame(marca); }, { passive: true });
    addEventListener('resize', marca);
    marca();
  }

  /* ---------- El camino de una carta: el búho cruza el mapa con el scroll ---------- */
  const camino = $('#camino'), ruta = $('#ruta'), buho = $('#buho');
  if (camino && ruta && buho) {
    const largo = ruta.getTotalLength();
    const senal = $('#senal'), chispa = $('#chispa');
    const largoSenal = senal ? senal.getTotalLength() : 0;
    const pasos = $$('.historia__pasos li');
    const mapa = $('.historia__mapa');
    // p: hacia dónde va la historia (scroll o clic) · pv: lo que se ve, que la sigue con inercia
    let pObjetivo = 0, pv = 0, pasoActual = -1, manual = false, anim = null;
    let fase = 0, inclina = 0, alasArriba = null, visible = false, bucle = null, tPrev = 0;
    const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

    // la historia en un instante p (0–1), con el reloj para el aleteo
    // 0–0.14 te apuntas · 0.14–0.3 se prepara · 0.3–0.9 vuela · 0.9–1 llega
    const pinta = (p, dt) => {
      const t = lim((p - .3) / .6);
      // el vuelo arranca y frena con suavidad: sin tirones al despegar ni al llegar
      const tv = t * t * (3 - 2 * t);
      const pt = ruta.getPointAtLength(tv * largo);
      const pt2 = ruta.getPointAtLength(Math.min(largo, tv * largo + 4));
      const vuela = t > 0 && t < 1;
      // inclinación: sigue la ruta con calma (los dibujos ya vuelan en diagonal, así que solo un poco)
      const objetivoAng = vuela ? lim(Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI * .22, -16, 14) : 0;
      inclina += (objetivoAng - inclina) * (1 - Math.exp(-dt / 220));
      // aleteo: lento mientras espera, más vivo en pleno vuelo
      const periodo = vuela ? 760 : 1500;
      fase = (fase + dt / periodo * Math.PI * 2) % (Math.PI * 2);
      const arriba = Math.sin(fase) > 0;
      if (arriba !== alasArriba) { alasArriba = arriba; buho.classList.toggle('alas-arriba', arriba); }
      // flota: sube al bajar las alas y cae un poco al subirlas
      const flota = -Math.cos(fase) * (vuela ? 5 : 3);
      let dy = flota;
      if (p >= .9) dy += Math.sin(lim((p - .9) / .1) * Math.PI) * -10; // se posa en el buzón
      buho.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${(pt.y + dy).toFixed(1)}) rotate(${inclina.toFixed(2)}) scale(1.55)`);
      camino.classList.toggle('is-vuela', vuela);
      // la chispa recorre la señal durante el primer paso
      if (senal) {
        const sp = lim(p / .13);
        senal.style.strokeDasharray = largoSenal;
        senal.style.strokeDashoffset = largoSenal * (1 - sp);
        const q = senal.getPointAtLength(sp * largoSenal);
        chispa.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`);
      }
      const paso = p < .14 ? 0 : p < .3 ? 1 : p < .9 ? 2 : 3;
      if (paso !== pasoActual) {
        pasoActual = paso;
        camino.dataset.paso = paso;
        pasos.forEach((li, i) => { li.classList.toggle('is-activo', i === paso); li.setAttribute('aria-pressed', i === paso); });
      }
    };

    // con el scroll: de cuando el mapa entra por abajo a cuando su centro sube al 30 %
    const leeScroll = () => {
      if (manual) return;
      const r = mapa.getBoundingClientRect();
      pObjetivo = reduce ? 1 : lim((innerHeight * .85 - (r.top + r.height / 2)) / (innerHeight * .55));
    };

    // un único bucle mientras la sección se ve: inercia suave + aleteo continuo
    const fotograma = now => {
      const dt = Math.min(64, now - (tPrev || now)); tPrev = now;
      pv += (pObjetivo - pv) * (manual ? 1 : 1 - Math.exp(-dt / 260));
      if (Math.abs(pObjetivo - pv) < .0005) pv = pObjetivo;
      pinta(pv, dt);
      bucle = visible ? requestAnimationFrame(fotograma) : null;
    };
    const arranca = () => { if (!bucle) { tPrev = 0; bucle = requestAnimationFrame(fotograma); } };

    // con un clic en un paso: se reproduce entero el tramo de ese paso
    const TRAMOS = [[0, .139], [.14, .299], [.3, .899], [.9, 1]];
    const viaja = i => {
      manual = true;
      if (anim) cancelAnimationFrame(anim);
      const [desde, hasta] = TRAMOS[i];
      if (reduce) { pObjetivo = hasta; return pinta(hasta, 0); }
      const dur = 1800 + (hasta - desde) * 5200, t0 = performance.now();
      const suave = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
      pObjetivo = pv = desde;
      const avanza = now => {
        const k = Math.min(1, (now - t0) / dur);
        pObjetivo = desde + (hasta - desde) * suave(k);
        if (k < 1) anim = requestAnimationFrame(avanza);
      };
      anim = requestAnimationFrame(avanza);
      arranca();
    };
    pasos.forEach((li, i) => {
      li.tabIndex = 0;
      li.setAttribute('role', 'button');
      li.addEventListener('click', () => viaja(i));
      li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); viaja(i); } });
    });
    // al volver a hacer scroll, la historia vuelve a seguirlo (con la misma inercia, sin saltos)
    ['wheel', 'touchmove'].forEach(ev => addEventListener(ev, () => { if (manual) { manual = false; if (anim) cancelAnimationFrame(anim); leeScroll(); } }, { passive: true }));
    addEventListener('scroll', leeScroll, { passive: true });
    addEventListener('resize', leeScroll);
    leeScroll(); pv = pObjetivo;

    if (reduce) pinta(pv, 0);
    else new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { leeScroll(); arranca(); } }).observe(camino);
  }

  /* ---------- Preguntas: abrir y cerrar con muelle ---------- */
  $$('.acordeon details').forEach(d => {
    const sum = d.querySelector('summary'), r = d.querySelector('.acordeon__r');
    sum.addEventListener('click', e => {
      if (reduce) return;
      e.preventDefault();
      if (d._anim) d._anim.cancel();
      if (!d.open) {
        d.open = true;
        const h = r.scrollHeight;
        d._anim = r.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }],
          { duration: 700, easing: getComputedStyle(document.documentElement).getPropertyValue('--suave').trim() || 'ease' });
      } else {
        const h = r.scrollHeight;
        d._anim = r.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)' });
        d._anim.onfinish = () => { d.open = false; };
      }
    });
  });

  traduce();
  addEventListener('idioma', () => estado(escena.dataset.estado));
})();
