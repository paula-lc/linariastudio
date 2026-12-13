// Pasarela de pago de Linaria Studio (Cloudflare Worker).
// POST /checkout  → recibe la cesta, crea una sesión de Stripe Checkout y devuelve su URL.
// POST /webhook   → recibe los avisos de Stripe (pagos, renovaciones, impagos, devoluciones).
// La web (GitHub Pages) no guarda ninguna clave secreta: solo llama a este Worker.
import Stripe from 'stripe';
import { PLANES, REGALO_MESES, clave } from './catalogo.js';

const MAX_UNIDADES = 10;
const MAX_LINEAS = 20;

const cliente = env => new Stripe(env.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const cors = cabecerasCors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      if (req.method === 'POST' && url.pathname === '/checkout') return await checkout(req, env, cors);
      if (req.method === 'POST' && url.pathname === '/webhook') return await webhook(req, env, ctx);
      return new Response('No encontrado', { status: 404 });
    } catch (e) {
      console.error('Error', e?.type, e?.code, e?.message);
      const status = e instanceof ErrorCesta ? 400 : 500;
      return json({ error: e instanceof ErrorCesta ? e.message : 'No hemos podido iniciar el pago.' }, status, cors);
    }
  },
};

class ErrorCesta extends Error {}

function cabecerasCors(req, env) {
  const origen = req.headers.get('Origin') || '';
  const permitidos = (env.ORIGENES_PERMITIDOS || '').split(',').map(s => s.trim()).filter(Boolean);
  return permitidos.includes(origen)
    ? { 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
    : { Vary: 'Origin' };
}

const json = (datos, status, headers = {}) =>
  new Response(JSON.stringify(datos), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/**
 * Traduce los ids de la cesta del navegador a líneas de Stripe. Solo se aceptan ids conocidos;
 * el precio sale siempre de Stripe, nunca del navegador.
 *   club-{plan}                      suscripción mensual (como mucho una)
 *   regalo-{plan}-{meses}-{cumple}   regalo pagado por adelantado
 *   mes-{plan}-{mes}-{año}           carta suelta de un mes pasado (p. ej. mes-bruja-enero-2027)
 */
export function interpretaCesta(items) {
  if (!Array.isArray(items) || !items.length) throw new ErrorCesta('La cesta está vacía.');
  if (items.length > MAX_LINEAS) throw new ErrorCesta('Demasiados artículos en la cesta.');
  let club = null;
  const sueltos = [];
  const notas = [];
  for (const it of items) {
    const id = String(it?.id ?? '');
    const cant = Math.min(Math.max(parseInt(it?.cant, 10) || 1, 1), MAX_UNIDADES);
    const reserva = it?.reserva === true;
    let m;
    if ((m = id.match(/^club-(bruja|driade|ambas)$/))) {
      if (club) throw new ErrorCesta('Solo puede haber una suscripción en la cesta.');
      const cumple = mesValido(it?.cumple);
      club = { plan: m[1], cumple, reserva };
      notas.push(`${id}${cumple ? ` cumple:${cumple}` : ''}${reserva ? ' reserva' : ''}`);
    } else if ((m = id.match(/^regalo-(bruja|driade|ambas)-(\d+)-(\d+)$/))) {
      const meses = +m[2];
      if (!REGALO_MESES.includes(meses)) throw new ErrorCesta('Duración de regalo no válida.');
      if (!mesValido(m[3])) throw new ErrorCesta('Mes de cumpleaños no válido.');
      sueltos.push({ lookup_key: clave.regalo(m[1], meses), quantity: cant });
      notas.push(`${id} x${cant}${reserva ? ' reserva' : ''}`);
    } else if ((m = id.match(/^mes-(bruja|driade)-([a-záéíóúñ]{3,12})-(20\d\d)$/))) {
      sueltos.push({ lookup_key: clave.mesPasado(), quantity: cant });
      notas.push(`${id} x${cant}`);
    } else {
      throw new ErrorCesta('Hay un artículo que no reconocemos. Vacía la cesta y vuelve a intentarlo.');
    }
  }
  return { club, sueltos, pedido: notas.join(' | ').slice(0, 500) };
}

const mesValido = v => { const n = parseInt(v, 10); return n >= 1 && n <= 12 ? n : null; };

/** Día 5 del mes siguiente, 09:00 hora peninsular (aprox., en UTC): fecha fija de cobro de las renovaciones. */
export function proximoDia5(ahora = new Date()) {
  return Math.floor(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() + 1, 5, 8, 0, 0) / 1000);
}

async function checkout(req, env, cors) {
  if (!cors['Access-Control-Allow-Origin']) return json({ error: 'Origen no permitido.' }, 403, cors);
  const cuerpo = await req.json().catch(() => null);
  const { club, sueltos, pedido } = interpretaCesta(cuerpo?.items);
  const stripe = cliente(env);

  // precios por lookup_key (una sola llamada)
  const claves = [...new Set([
    ...sueltos.map(s => s.lookup_key),
    ...(club ? [clave.mensual(club.plan), clave.primerMes(club.plan)] : []),
  ])];
  const { data } = await stripe.prices.list({ lookup_keys: claves, active: true, limit: 100 });
  const precio = Object.fromEntries(data.map(p => [p.lookup_key, p.id]));
  const falta = claves.find(k => !precio[k]);
  if (falta) throw new Error(`Falta el precio ${falta} en Stripe: ejecuta npm run catalogo`);

  const sitio = env.SITIO_URL.replace(/\/$/, '');
  const lineas = sueltos.map(s => ({ price: precio[s.lookup_key], quantity: s.quantity }));
  const base = {
    line_items: lineas,
    success_url: `${sitio}/gracias.html?pedido={CHECKOUT_SESSION_ID}`,
    cancel_url: `${sitio}/index.html#recetario`,
    automatic_tax: { enabled: true },
    shipping_address_collection: { allowed_countries: (env.PAISES_ENVIO || 'ES').split(',').map(s => s.trim()) },
    phone_number_collection: { enabled: true },
    billing_address_collection: 'auto',
    locale: 'es',
    metadata: { pedido },
    integration_identifier: `linaria_cesta_${letras(8)}`,
  };

  let sesion;
  if (club) {
    // Suscripción: el primer mes se cobra al suscribirse (línea única «Primer mes») y la cuota mensual
    // empieza el día 5 del mes siguiente (trial_end). Stripe no deja combinar productos sueltos con
    // billing_cycle_anchor sin prorrateo en Checkout; así el resultado es el mismo: pago completo hoy
    // y renovaciones siempre el día 5. Mientras tanto Stripe muestra la suscripción como «trialing».
    sesion = await stripe.checkout.sessions.create({
      ...base,
      mode: 'subscription',
      line_items: [
        { price: precio[clave.mensual(club.plan)], quantity: 1 },
        { price: precio[clave.primerMes(club.plan)], quantity: 1 },
        ...lineas,
      ],
      subscription_data: {
        trial_end: proximoDia5(),
        metadata: { plan: club.plan, cumple: String(club.cumple ?? ''), reserva: String(club.reserva) },
      },
      // Checkout etiqueta la cuota como «X días gratis»: aclaramos que hoy se paga la primera carta.
      custom_text: {
        submit: { message: 'Hoy pagas tu primera carta. La cuota mensual se cobra el día 5 de cada mes, empezando el próximo mes. Puedes cancelar cuando quieras desde tu cuenta.' },
      },
    });
  } else {
    sesion = await stripe.checkout.sessions.create({
      ...base,
      mode: 'payment',
      customer_creation: 'always',
      invoice_creation: { enabled: true }, // factura en PDF para cada compra suelta
    });
  }
  return json({ url: sesion.url }, 200, cors);
}

const letras = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => String.fromCharCode(97 + (b % 26))).join('');

async function webhook(req, env) {
  const stripe = cliente(env);
  const firma = req.headers.get('stripe-signature');
  const cuerpo = await req.text();
  let evento;
  try {
    evento = await stripe.webhooks.constructEventAsync(cuerpo, firma, env.STRIPE_WEBHOOK_SECRET, undefined, Stripe.createSubtleCryptoProvider());
  } catch (e) {
    console.warn('Firma de webhook no válida', e.message);
    return new Response('Firma no válida', { status: 400 });
  }

  const o = evento.data.object;
  switch (evento.type) {
    // Pedido pagado (tarjeta: al momento; métodos asíncronos: llega después con async_payment_succeeded)
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      if (o.payment_status === 'paid') console.log('PEDIDO PAGADO', o.id, o.customer, o.metadata?.pedido);
      else console.log('Pedido pendiente de pago', o.id);
      break;
    case 'checkout.session.async_payment_failed':
      console.warn('Pago asíncrono fallido', o.id, o.customer);
      break;
    // Ciclo de vida de la suscripción
    case 'invoice.paid':
      console.log('Factura pagada', o.id, o.customer, o.billing_reason, o.amount_paid);
      break;
    case 'invoice.payment_failed':
      console.warn('Cobro fallido (Stripe reintentará)', o.id, o.customer, o.attempt_count);
      break;
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      console.log('Suscripción', evento.type.split('.').pop(), o.id, o.customer, o.status, o.cancel_at_period_end ? 'cancela a fin de periodo' : '');
      break;
    // Riesgo: devoluciones, disputas y avisos de fraude
    case 'charge.refunded':
      console.log('Devolución', o.id, o.customer, o.amount_refunded);
      break;
    case 'charge.dispute.created':
      console.warn('DISPUTA abierta: responder en el Dashboard', o.id, o.charge, o.amount, o.reason);
      break;
    case 'radar.early_fraud_warning.created':
      console.warn('AVISO DE FRAUDE: valorar devolver el pago antes de enviar', o.id, o.charge);
      break;
    default:
      break;
  }
  return new Response('ok');
}
