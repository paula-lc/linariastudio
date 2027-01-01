// Página legal: escribe los datos de LEGAL (src/config.js) y los precios en su sitio.
// Lo que siga vacío se queda marcado como «[pendiente: …]» y sale un aviso de borrador arriba.
import './comun.js';
import { LEGAL, PRECIO_MES, PRECIO_MES_PASADO, precioMensual } from './config.js';
import { euros } from './i18n.js';

const $$ = s => [...document.querySelectorAll(s)];

$$('[data-legal]').forEach(el => {
  const valor = LEGAL[el.dataset.legal];
  if (!valor) return;
  // un <mark> relleno deja de ser un hueco
  if (el.matches('.hueco')) el.replaceWith(valor);
  else el.textContent = valor;
});
$$('[data-legal-opcional]').forEach(el => { el.hidden = !LEGAL[el.dataset.legalOpcional]; });

const precios = { una: PRECIO_MES, dos: precioMensual('ambas'), pasado: PRECIO_MES_PASADO };
const pintaPrecios = () => $$('[data-precio]').forEach(el => { el.textContent = euros(precios[el.dataset.precio]); });
pintaPrecios();
addEventListener('idioma', pintaPrecios);

const faltan = new Set($$('.hueco').map(el => el.dataset.legal)).size;
if (faltan) {
  const aviso = document.getElementById('legal-borrador');
  aviso.textContent = `Borrador: faltan ${faltan} datos por completar.`;
  aviso.hidden = false;
}
