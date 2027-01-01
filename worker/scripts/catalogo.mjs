// Crea o actualiza en Stripe los productos, precios y el portal de clientas.
// Idempotente: se puede ejecutar las veces que haga falta.
//   STRIPE_SECRET_KEY=sk_test_... npm run catalogo
import Stripe from 'stripe';
import { precios, TAX_CODE } from '../src/catalogo.js';

const key = process.env.STRIPE_SECRET_KEY;
if (!key) { console.error('Falta STRIPE_SECRET_KEY'); process.exit(1); }
const stripe = new Stripe(key);
const modo = key.startsWith('sk_live') || key.startsWith('rk_live') ? 'LIVE' : 'test';
console.log(`Modo: ${modo}\n`);

// 1. Productos y precios
const productos = new Set();
for (const p of precios()) {
  if (!productos.has(p.producto.id)) {
    productos.add(p.producto.id);
    const datos = { name: p.producto.name, description: p.producto.description, tax_code: TAX_CODE, shippable: true };
    try {
      await stripe.products.update(p.producto.id, datos);
    } catch (e) {
      if (e.code !== 'resource_missing') throw e;
      await stripe.products.create({ id: p.producto.id, ...datos });
    }
  }
  const [actual] = (await stripe.prices.list({ lookup_keys: [p.lookup_key], active: true, limit: 1 })).data;
  const igual = actual && actual.unit_amount === p.unit_amount && actual.product === p.producto.id
    && actual.tax_behavior === 'inclusive' && !!actual.recurring === !!p.recurring;
  if (igual) { console.log(`  = ${p.lookup_key} ${p.unit_amount / 100} €`); continue; }
  const nuevo = await stripe.prices.create({
    product: p.producto.id,
    currency: 'eur',
    unit_amount: p.unit_amount,
    tax_behavior: 'inclusive', // los precios de la web ya llevan el IVA dentro
    lookup_key: p.lookup_key,
    transfer_lookup_key: true,
    ...(p.recurring && { recurring: p.recurring }),
    ...(p.nickname && { nickname: p.nickname }),
  });
  if (actual) await stripe.prices.update(actual.id, { active: false });
  console.log(`  + ${p.lookup_key} ${p.unit_amount / 100} € (${nuevo.id})`);
}

// 2. Portal de clientas: cambiar dirección, tarjeta, ver facturas y cancelar.
const portal = {
  business_profile: {
    headline: 'Linaria Studio · Tu suscripción al Mail Club',
    privacy_policy_url: 'https://linariastudio.es/legal.html#privacidad',
    terms_of_service_url: 'https://linariastudio.es/legal.html#condiciones',
  },
  features: {
    customer_update: { enabled: true, allowed_updates: ['email', 'address', 'shipping', 'phone', 'name'] },
    payment_method_update: { enabled: true },
    invoice_history: { enabled: true },
    subscription_cancel: { enabled: true, mode: 'at_period_end', cancellation_reason: { enabled: true, options: ['too_expensive', 'unused', 'other'] } },
  },
  login_page: { enabled: true },
  metadata: { linaria: 'portal' },
};
const confs = (await stripe.billingPortal.configurations.list({ active: true, limit: 100 })).data;
const nuestra = confs.find(c => c.metadata?.linaria === 'portal');
const conf = nuestra
  ? await stripe.billingPortal.configurations.update(nuestra.id, portal)
  : await stripe.billingPortal.configurations.create({ ...portal, default_return_url: 'https://linariastudio.es/' });
console.log(`\nPortal de clientas: ${conf.login_page.url}`);
console.log('  → pégalo en CUENTA_URL de src/config.js');

// 3. Impuestos: sin registro activo, Stripe Tax NO cobra IVA aunque esté activado.
const settings = await stripe.tax.settings.retrieve();
const regs = (await stripe.tax.registrations.list({ status: 'active', limit: 100 })).data;
console.log(`\nStripe Tax: ${settings.status}. Registros activos: ${regs.map(r => r.country).join(', ') || 'NINGUNO'}`);
if (!regs.some(r => r.country === 'ES')) console.log('  ⚠ Sin registro en ES no se calcula IVA. Ver worker/README.md');
