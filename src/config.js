// Datos del Mail Club que cambian a mano. Todo lo que el estudio tenga que actualizar está aquí.

// Plazas libres este mes. GitHub Pages no tiene servidor: este número NO baja solo con las compras,
// hay que actualizarlo a mano (o conectarlo a la plataforma de pago cuando exista).
export const PLAZAS_LIBRES = 30;
export const PLAZAS_TOTALES = 50;

// Precio de una maestra al mes, con envío e impuestos incluidos.
export const PRECIO_MES = 14;
// Descuento al elegir las dos maestras.
export const DESCUENTO_DOS = 0.12;

// Regalo: pago único por adelantado. Descuento según la duración y según sea una maestra o las dos.
// (La suscripción normal, sin regalo, se paga mes a mes: PRECIO_MES, o las dos con DESCUENTO_DOS.)
export const REGALO_MESES = [1, 3, 6, 12];
export const DESCUENTO_REGALO = {
  una: { 1: 0, 3: 0.05, 6: 0.07, 12: 0.10 },
  dos: { 1: 0.12, 3: 0.16, 6: 0.20, 12: 0.25 },
};
export const descuentoRegalo = (plan, meses) => DESCUENTO_REGALO[plan === 'ambas' ? 'dos' : 'una'][meses] ?? 0;
export const precioRegalo = (plan, meses) =>
  +(PRECIO_MES * (plan === 'ambas' ? 2 : 1) * meses * (1 - descuentoRegalo(plan, meses))).toFixed(2);

export const MAESTRAS = {
  bruja: { nombre: 'Morna (Bruja)', corto: 'Morna' },
  driade: { nombre: 'Melisa (Dríade)', corto: 'Melisa' },
  ambas: { nombre: 'Las dos', corto: 'Morna y Melisa' },
};

export const precioMensual = plan =>
  plan === 'ambas' ? +(PRECIO_MES * 2 * (1 - DESCUENTO_DOS)).toFixed(2) : PRECIO_MES;

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export { euros } from './i18n.js';

// Pagos con Stripe. La clave secreta vive SOLO en el Worker (carpeta worker/), nunca aquí.
// PAGOS_URL: dirección del Worker desplegado (Cloudflare → Workers & Pages → linaria-pagos → Settings → Domains & Routes)
//   (vacío = el botón de pagar avisa de que los pagos aún no están activos).
// CUENTA_URL: enlace al portal de clientas de Stripe (lo imprime `npm run catalogo` en worker/).
//   Ahora es el de MODO PRUEBA: cambiarlo por el de modo real al pasar a producción.
export const PAGOS_URL = 'https://linaria-pagos.bakethegirl.workers.dev';
export const CUENTA_URL = 'https://billing.stripe.com/p/login/test_cNiaEX1FL7x30ivaRcdQQ00';

// Formulario de contacto. Vacío = modo de prueba (la postal no se envía).
// Para que llegue al correo: crear un formulario en formspree.io y pegar aquí su dirección,
// por ejemplo 'https://formspree.io/f/xxxxxxx'.
export const FORMULARIO_URL = '';

// Meses pasados: cartas que ya salieron y se pueden comprar sueltas.
// De momento no ha salido ninguna: la página muestra un aviso en cada pestaña.
// Cuando salga una carta, añádela al principio de la lista de su maestra (la más reciente primero)
// y sube su ilustración a assets/img/meses/ (cuadrada o 4:3, unos 800 px de ancho). La ruta de la imagen
// va dentro de new URL(…) para que Vite la copie al publicar. Ejemplo:
//   bruja: [
//     { mes: 'Enero', anio: 2027, tema: 'El caldero de año nuevo', img: new URL('../assets/img/meses/bruja-enero.webp', import.meta.url).href,
//       texto: 'Lo que cuenta la carta, en una o dos frases.' },
//   ],
// «mes» va en castellano con mayúscula (Enero, Febrero…) y «anio» es el año de la carta: así Enero de 2027
// y Enero de 2028 son cartas distintas (también en la cesta y en el pago). Para el català y el euskara, añade el tema
// y el texto también en src/i18n/ca.js y src/i18n/eu.js.
export const PRECIO_MES_PASADO = 14;
export const MESES_PASADOS = {
  driade: [],
  bruja: [],
};

// Redes de cada ilustradora (dorso de su carta). Un enlace vacío no se muestra.
export const REDES = {
  anna: { portfolio: '', instagram: '' },
  isabel: { portfolio: '', instagram: '' },
};

// Datos legales (legal.html). Los dan las artistas. Lo que esté vacío sale marcado como pendiente en la página.
// Los nombres de las dos vendedoras están escritos en legal.html.
export const LEGAL = {
  // domicilio: calle, número, código postal y ciudad
  annaNif: '', annaDomicilio: '', annaTelefono: '',
  isabelNif: '', isabelDomicilio: '', isabelTelefono: '',
  lasDos: '',       // quién vende y factura el plan con las dos maestras
  stripe: '',       // a nombre de quién está la cuenta de Stripe
  devolucion: '',   // «corre de tu cuenta.» o «lo pagamos nosotras.»
  proveedores: '',  // quién más ve los datos de las clientas: correo, gestoría, envíos…
  actualizado: '',  // fecha de la última revisión, por ejemplo «20 de enero de 2027»
};
