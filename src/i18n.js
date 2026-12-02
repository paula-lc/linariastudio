// Idiomas de la web: castellano (el del HTML), catalán y euskera.
// El castellano es la clave: cada diccionario traduce "frase en castellano → frase traducida".
// - Los textos fijos se traducen solos recorriendo la página (traduce()).
// - Los textos con datos (precios, nombres, fechas) se piden con t('… {n} …', { n }) y se repintan
//   al escuchar el evento 'idioma'.
import ca from './i18n/ca.js';
import eu from './i18n/eu.js';

export const IDIOMAS = { es: 'Castellano', ca: 'Català', eu: 'Euskara' };
const DICC = { ca, eu };
const CLAVE = 'linaria-idioma';
const ATRIBUTOS = ['aria-label', 'placeholder', 'alt', 'title', 'content'];
// elementos que no se tocan: los rellena el JS con t() o son datos
const SALTA = '[data-i18n-skip], script, style, noscript, input, textarea';

let actual = 'es';
try { actual = localStorage.getItem(CLAVE) || 'es'; } catch (_) {}
if (!IDIOMAS[actual]) actual = 'es';

export const idioma = () => actual;
const normaliza = s => s.replace(/\s+/g, ' ').trim();

/** Traduce una frase (o plantilla con {variables}) al idioma activo. */
export function t(frase, vars) {
  let s = actual === 'es' ? frase : (DICC[actual][frase] ?? frase);
  if (!vars) return s;
  // en catalán, «de» se apostrofa delante de vocal: «carta d'abril», «2 d'octubre»
  if (actual === 'ca') s = s.replace(/\bde \{(\w+)\}/g, (m, k) => (/^[aeiouàèéíòóúh]/i.test(String(vars[k] ?? '')) ? `d'{${k}}` : m));
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
}

// texto original (castellano) de cada nodo y atributo, para poder volver atrás
const originales = new WeakMap();
const attrsOriginales = new WeakMap();

function traduceAtributos(el) {
  let guardados = attrsOriginales.get(el);
  for (const a of ATRIBUTOS) {
    if (!el.hasAttribute(a)) continue;
    if (!guardados) { guardados = {}; attrsOriginales.set(el, guardados); }
    if (!(a in guardados)) guardados[a] = el.getAttribute(a);
    const orig = guardados[a];
    const tr = actual === 'es' ? orig : DICC[actual][normaliza(orig)];
    if (tr != null && el.getAttribute(a) !== tr) el.setAttribute(a, tr);
  }
}

function visita(el) {
  if (el.nodeType !== 1 || el.matches(SALTA)) return;
  traduceAtributos(el);
  let orig = originales.get(el);
  if (orig === undefined) {
    const html = normaliza(el.innerHTML);
    orig = html in ca || html in eu ? html : null;
    originales.set(el, orig);
  }
  if (orig) {
    const destino = actual === 'es' ? orig : (DICC[actual][orig] ?? orig);
    if (normaliza(el.innerHTML) !== normaliza(destino)) el.innerHTML = destino;
    return;
  }
  for (const hijo of el.children) visita(hijo);
}

/** Traduce un trozo de página (por defecto, toda) al idioma activo. */
export function traduce(raiz = document.documentElement) {
  document.documentElement.lang = actual;
  if (raiz === document.documentElement) {
    if (!originales.has(document)) originales.set(document, document.title);
    const titulo = originales.get(document);
    document.title = actual === 'es' ? titulo : (DICC[actual][titulo] ?? titulo);
    document.querySelectorAll('meta[name="description"]').forEach(traduceAtributos);
    visita(document.body);
  } else visita(raiz);
}

/** Cambia de idioma, lo recuerda y avisa a quien pinte textos con datos. */
export function cambiaIdioma(nuevo) {
  if (!IDIOMAS[nuevo]) return;
  actual = nuevo;
  try { localStorage.setItem(CLAVE, nuevo); } catch (_) {}
  traduce();
  dispatchEvent(new CustomEvent('idioma', { detail: nuevo }));
}

/** Formato de euros según el idioma. */
export const euros = n => n.toLocaleString({ es: 'es-ES', ca: 'ca-ES', eu: 'eu-ES' }[actual], { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
