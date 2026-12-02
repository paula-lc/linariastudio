// Pociones del recetario: al elegir maestra, el líquido de su poción sube (y el de las tres con «Las dos»).
// Cada poción trae un rectángulo .pocion__nivel que recorta sus capas de líquido; aquí se anima su "y".
// Se anima con JS y no con CSS porque Safari no repinta bien los recortes animados por CSS.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SVGNS = 'http://www.w3.org/2000/svg';

// muelle suave: sube, se pasa un poco y se asienta
const muelle = t => 1 - Math.cos(t * Math.PI * 2.2) * Math.exp(-5.2 * t);

export function iniciarPociones(raiz = document) {
  const pociones = [...raiz.querySelectorAll('svg.pocion[data-nivel-clip]')].map(svg => {
    const nivel = svg.querySelector('.pocion__nivel');
    const capas = [...svg.querySelectorAll('[data-liquido]')];
    // caja que ocupa el líquido (en unidades del propio dibujo)
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    capas.forEach(c => { const b = c.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
    const vacio = y1 + 2, lleno = y0 - (y1 - y0) * 0.04;

    // tapón: gira desde el centro de su base y sube un 6 % del alto del dibujo al pasar por encima
    const tapon = [...svg.querySelectorAll('[data-tapon]')];
    if (tapon.length) {
      let tx0 = Infinity, tx1 = -Infinity, ty1 = -Infinity;
      tapon.forEach(t => { const b = t.getBBox(); tx0 = Math.min(tx0, b.x); tx1 = Math.max(tx1, b.x + b.width); ty1 = Math.max(ty1, b.y + b.height); });
      const altoDibujo = svg.viewBox.baseVal.height;
      svg.style.setProperty('--tapon-origen', `${((tx0 + tx1) / 2).toFixed(0)}px ${ty1.toFixed(0)}px`);
      svg.style.setProperty('--tapon-sube', `${(-altoDibujo * 0.06).toFixed(0)}px`);
    }
    nivel.setAttribute('y', vacio);

    // burbujas dentro del líquido (recortadas igual que él), justo encima de la última capa de líquido
    const g = document.createElementNS(SVGNS, 'g');
    g.setAttribute('clip-path', `url(#${svg.dataset.nivelClip})`);
    const alto = y1 - y0, ancho = x1 - x0;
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
    return { svg, nivel, vacio, lleno, actual: vacio, anim: 0 };
  });

  const mueve = (p, destino, retardo) => {
    cancelAnimationFrame(p.anim);
    clearTimeout(p.espera);
    p.svg.classList.toggle('is-llena', destino === p.lleno);
    if (reduce) { p.actual = destino; p.nivel.setAttribute('y', destino); return; }
    const desde = p.actual, dur = destino === p.lleno ? 1500 : 700;
    p.espera = setTimeout(() => {
      const t0 = performance.now();
      const paso = ahora => {
        const t = Math.min(1, (ahora - t0) / dur);
        const k = destino === p.lleno ? muelle(t) : 1 - Math.pow(1 - t, 3);
        p.actual = desde + (destino - desde) * k;
        p.nivel.setAttribute('y', p.actual.toFixed(1));
        if (t < 1) p.anim = requestAnimationFrame(paso);
      };
      p.anim = requestAnimationFrame(paso);
    }, retardo);
  };

  /** Llena la poción de la maestra elegida (o las tres con «ambas») y vacía las demás. */
  return plan => {
    pociones.forEach(p => {
      const clave = ['bruja', 'ambas', 'driade'].find(k => p.svg.classList.contains(`pocion--${k}`));
      const llena = plan === 'ambas' || plan === clave;
      const retardo = plan === 'ambas' ? { bruja: 0, driade: 120, ambas: 240 }[clave] : 0;
      const destino = llena ? p.lleno : p.vacio;
      if (destino !== p.actual || llena !== p.svg.classList.contains('is-llena')) mueve(p, destino, retardo);
    });
  };
}
