// Desistimiento en dos pasos: datos y «Confirmar desistimiento» (art. 106 bis de la ley de consumidores).
// Con FORMULARIO_URL se envía solo. Sin él, abre el correo de la clienta con la declaración escrita.
import './comun.js';
import { FORMULARIO_URL } from './config.js';
import { t, idioma } from './i18n.js';

const CORREO = 'hola@linariastudio.es';
const $ = (s, c = document) => c.querySelector(s);
const form = $('#desistir');
const pasos = { datos: $('#desistir-datos'), revisa: $('#desistir-revisa'), hecho: $('#desistir-hecho') };
const campos = [
  [$('#d-nombre'), v => v],
  [$('#d-correo'), v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)],
  [$('#d-pedido'), v => v],
];
const errorDe = el => $('#e-' + el.id.slice(2));
let fecha = null;

const declaracion = () => t('Yo, {nombre}, desisto de mi contrato de compra con Linaria Studio. Factura o fecha de compra: {pedido}. Correo: {correo}.', {
  nombre: $('#d-nombre').value.trim(), pedido: $('#d-pedido').value.trim(), correo: $('#d-correo').value.trim(),
}) + (fecha ? ' ' + t('Fecha y hora: {fecha}.', { fecha: fecha.toLocaleString(idioma() + '-ES') }) : '');
const pinta = () => form.querySelectorAll('.desistir__declaracion').forEach(el => { el.textContent = declaracion(); });
addEventListener('idioma', pinta);

const muestra = (cual, foco) => {
  Object.entries(pasos).forEach(([k, el]) => { el.hidden = k !== cual; });
  foco?.focus();
};

campos.forEach(([el]) => el.addEventListener('input', () => { errorDe(el).hidden = true; el.removeAttribute('aria-invalid'); }));

form.addEventListener('submit', e => {
  e.preventDefault();
  if (pasos.datos.hidden) return;
  const mal = campos.filter(([el, ok]) => {
    const bien = !!ok(el.value.trim());
    errorDe(el).hidden = bien;
    if (bien) el.removeAttribute('aria-invalid'); else el.setAttribute('aria-invalid', 'true');
    return !bien;
  });
  if (mal.length) { mal[0][0].focus(); return; }
  fecha = null;
  pinta();
  muestra('revisa', $('h2', pasos.revisa));
});

$('[data-vuelve]').addEventListener('click', () => muestra('datos', $('#d-nombre')));

$('[data-confirma]').addEventListener('click', async e => {
  const boton = e.currentTarget;
  $('#e-envio').hidden = true;
  fecha = new Date();
  pinta();
  if (FORMULARIO_URL) {
    boton.disabled = true;
    try {
      const datos = new FormData(form);
      datos.append('asunto', 'Desistimiento');
      datos.append('mensaje', declaracion());
      const r = await fetch(FORMULARIO_URL, { method: 'POST', body: datos, headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(r.status);
    } catch (_) {
      $('#e-envio').hidden = false;
      return;
    } finally { boton.disabled = false; }
  } else {
    location.href = `mailto:${CORREO}?subject=${encodeURIComponent('Desistimiento')}&body=${encodeURIComponent(declaracion())}`;
  }
  const via = FORMULARIO_URL ? 'enviado' : 'correo';
  pasos.hecho.querySelectorAll(`[data-${via}]`).forEach(el => { el.hidden = false; });
  muestra('hecho', $(`h2[data-${via}]`, pasos.hecho));
});
