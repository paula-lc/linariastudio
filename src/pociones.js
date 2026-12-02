// Pociones del recetario: al elegir maestra, el líquido de su poción sube (y el de las tres con «Las dos»).
// El líquido se recorta con una superficie ondulada que se mece; al llenarse se agita y luego se calma.
// Todo se anima con JS en un único bucle (Safari no repinta bien los recortes animados por CSS),
// y el bucle se para cuando no hay nada que mover o las pociones no se ven.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SVGNS = 'http://www.w3.org/2000/svg';

// muelle suave: sube, se pasa un poco y se asienta
const muelle = t => 1 - Math.cos(t * Math.PI * 2.2) * Math.exp(-5.2 * t);
const sale = t => 1 - Math.pow(1 - t, 3);
const TRAMOS = 28; // puntos de la superficie del líquido

export function iniciarPociones(raiz = document) {
  const pociones = [...raiz.querySelectorAll('svg.pocion[data-nivel-clip]')].map((svg, i) => {
    const rect = svg.querySelector('.pocion__nivel');
    const vb = svg.viewBox.baseVal;
    const capas = [...svg.querySelectorAll('[data-liquido]')];
    // caja que ocupa el líquido (en unidades del propio dibujo)
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    capas.forEach(c => { const b = c.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
    const alto = y1 - y0, ancho = x1 - x0;
    const vacio = y1 + alto * 0.06, lleno = y0 + alto * 0.03;

    // el rectángulo del recorte pasa a ser una superficie ondulada
    const superficie = document.createElementNS(SVGNS, 'path');
    superficie.setAttribute('class', 'pocion__nivel');
    rect.replaceWith(superficie);

    // tapón: gira desde el centro de su base y sube un 6 % del alto del dibujo al pasar por encima
    const tapon = [...svg.querySelectorAll('[data-tapon]')];
    if (tapon.length) {
      let tx0 = Infinity, tx1 = -Infinity, ty1 = -Infinity;
      tapon.forEach(t => { const b = t.getBBox(); tx0 = Math.min(tx0, b.x); tx1 = Math.max(tx1, b.x + b.width); ty1 = Math.max(ty1, b.y + b.height); });
      svg.style.setProperty('--tapon-origen', `${((tx0 + tx1) / 2).toFixed(0)}px ${ty1.toFixed(0)}px`);
      svg.style.setProperty('--tapon-sube', `${(-vb.height * 0.06).toFixed(0)}px`);
    }

    // destellos: cada uno parpadea a su ritmo
    svg.querySelectorAll('[data-brillo]').forEach((b, k) => {
      b.style.setProperty('--retardo-brillo', `${(-(k * 0.9 + i * 0.4) % 2.8).toFixed(2)}s`);
      b.style.setProperty('--ritmo-brillo', `${(2.2 + (k % 3) * 0.45).toFixed(2)}s`);
    });

    // burbujas dentro del líquido (recortadas igual que él), justo encima de la última capa de líquido
    const g = document.createElementNS(SVGNS, 'g');
    g.setAttribute('clip-path', `url(#${svg.dataset.nivelClip})`);
    [[0.38, 0.92, 0.022, '0s'], [0.55, 0.95, 0.016, '.8s'], [0.66, 0.9, 0.026, '1.5s']].forEach(([fx, fy, fr, retardo]) => {
      const c = document.createElementNS(SVGNS, 'circle');
      c.setAttribute('class', 'pocion__burbuja');
      c.setAttribute('cx', x0 + ancho * fx);
      c.setAttribute('cy', y0 + alto * fy);
      c.setAttribute('r', ancho * fr);
      c.style.setProperty('--sube', `${-alto * 0.55}px`);
      c.style.setProperty('--retardo', retardo);
      g.append(c);
    });
    capas[capas.length - 1].after(g);

    return {
      svg, superficie, vacio, lleno, alto,
      x: vb.x, ancho: vb.width, fondo: vb.y + vb.height,
      nivel: vacio, destino: vacio, desde: vacio, t0: 0, dur: 1, retardo: 0,
      agitacion: 0, fase: i * 1.7,
    };
  });

  // dibuja la superficie: una onda que avanza más una leve inclinación que se mece
  const dibuja = (p, ahora) => {
    const lleno = p.destino === p.lleno || p.nivel < p.vacio - 1;
    const calma = reduce || !lleno ? 0 : 0.008 + p.agitacion * 0.03;
    const amp = p.alto * calma;
    const t = ahora / 1000;
    const inclina = reduce ? 0 : Math.sin(t * 0.9 + p.fase) * (0.012 + p.agitacion * 0.05) * p.alto;
    const puntos = [];
    for (let k = 0; k <= TRAMOS; k++) {
      const u = k / TRAMOS;
      const x = p.x + p.ancho * u;
      const y = p.nivel
        + Math.sin(u * Math.PI * 3 + t * 1.8 + p.fase) * amp
        + Math.sin(u * Math.PI * 5 - t * 1.1 + p.fase) * amp * 0.45
        + (u - 0.5) * 2 * inclina;
      puntos.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    p.superficie.setAttribute('d', `M${puntos.join('L')}L${(p.x + p.ancho).toFixed(1)},${p.fondo + 10}L${p.x.toFixed(1)},${p.fondo + 10}Z`);
  };

  // un único bucle para todas: nivel (con muelle), oleaje y calma
  let anim = 0, visibles = true;
  const hayMovimiento = () => pociones.some(p => p.nivel !== p.destino || p.destino === p.lleno || p.agitacion > 0.001);
  const bucle = ahora => {
    pociones.forEach(p => {
      if (p.nivel !== p.destino) {
        const t = Math.min(1, Math.max(0, (ahora - p.t0 - p.retardo) / p.dur));
        const k = p.destino === p.lleno ? muelle(t) : sale(t);
        p.nivel = t >= 1 ? p.destino : p.desde + (p.destino - p.desde) * k;
      }
      p.agitacion *= 0.985; // el oleaje fuerte se va calmando
      dibuja(p, ahora);
    });
    anim = !reduce && visibles && hayMovimiento() ? requestAnimationFrame(bucle) : 0;
  };
  const arranca = () => { if (!anim) anim = requestAnimationFrame(bucle); };

  // sin pantalla no hace falta mover nada
  if ('IntersectionObserver' in window && pociones[0]) {
    new IntersectionObserver(es => {
      visibles = es.some(e => e.isIntersecting);
      if (visibles) arranca();
    }).observe(pociones[0].svg.closest('.maestras__pociones') || pociones[0].svg);
  }
  pociones.forEach(p => dibuja(p, performance.now()));

  /** Llena la poción de la maestra elegida (o las tres con «ambas») y vacía las demás. */
  return plan => {
    const ahora = performance.now();
    pociones.forEach(p => {
      const clave = ['bruja', 'ambas', 'driade'].find(k => p.svg.classList.contains(`pocion--${k}`));
      const llena = plan === 'ambas' || plan === clave;
      const destino = llena ? p.lleno : p.vacio;
      p.svg.classList.toggle('is-llena', llena);
      if (destino === p.destino) return;
      p.desde = p.nivel; p.destino = destino; p.t0 = ahora;
      p.retardo = plan === 'ambas' ? { bruja: 0, driade: 120, ambas: 240 }[clave] : 0;
      p.dur = llena ? 1500 : 700;
      if (llena) p.agitacion = 1; // al llenarse, el líquido se agita
      if (reduce) { p.nivel = destino; dibuja(p, ahora); }
    });
    arranca();
  };
}
