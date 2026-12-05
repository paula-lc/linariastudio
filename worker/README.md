# Pasarela de pago (Stripe + Cloudflare Worker)

La web sigue en GitHub Pages. Este Worker es lo único que conoce la clave secreta de Stripe.

```
Cesta (web) ──POST /checkout──▶ Worker ──▶ Stripe Checkout (pago, IVA, factura)
                                   ▲
Stripe ──────POST /webhook─────────┘   (pagos, renovaciones, impagos, devoluciones, disputas)
Clienta ──▶ Portal de Stripe (enlace CUENTA_URL): dirección, tarjeta, facturas, cancelar
```

## Cómo cobra

| En la cesta | En Stripe |
| --- | --- |
| `club-{bruja,driade,ambas}` | Suscripción. Hoy se paga la «Primera carta»; la cuota mensual se cobra el **día 5** de cada mes, desde el mes siguiente. |
| `regalo-{plan}-{meses}-{cumple}` | Pago único por adelantado (1, 3, 6 o 12 meses). |
| `mes-{plan}-{mes}` | Pago único, carta suelta. |

Los precios salen de `src/catalogo.js` (con IVA incluido), nunca del navegador.

## Puesta en marcha

```bash
cd worker && npm install
cp .dev.vars.example .dev.vars        # pega aquí la clave de test
npm run catalogo                      # crea productos, precios y portal en Stripe
npm test
npx wrangler login                    # cuenta de Cloudflare
npx wrangler deploy
npx wrangler secret put STRIPE_SECRET_KEY
```

1. Copia la URL del Worker (`https://linaria-pagos.….workers.dev`) en `PAGOS_URL` de `src/config.js`.
2. En Stripe → Desarrolladores → Webhooks, crea un endpoint `https://…workers.dev/webhook` con los eventos:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`,
   `invoice.paid`, `invoice.payment_failed`, `customer.subscription.created|updated|deleted`,
   `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`.
   Copia su secreto: `npx wrangler secret put STRIPE_WEBHOOK_SECRET`.
3. Prueba con la tarjeta `4242 4242 4242 4242`, cualquier fecha futura y CVC.

En local: `npm run dev` + `stripe listen --forward-to localhost:8787/webhook --events …` (los mismos eventos).

## Antes de cobrar de verdad (modo real)

- [ ] Clave **restringida** (`rk_live_…`) en vez de `sk_live_…`, con permisos solo de Checkout, Prices (lectura), Customers y Webhooks.
- [ ] `npm run catalogo` con la clave real (crea el catálogo en modo real) y pegar el nuevo `CUENTA_URL`.
- [ ] **Impuestos**: en modo real NO hay registro de IVA todavía. Sin él Stripe no cobra IVA aunque esté activado.
      Añadir el registro de España en Dashboard → Tax → Registrations. Si las ventas a otros países de la UE
      superan 10.000 €/año, hace falta OSS (ventanilla única): decidirlo con la gestoría.
- [ ] Código de impuesto: `txcd_99999999` (bienes físicos, 21 % en España). Confirmar con la gestoría que no
      aplica un tipo reducido. Lista oficial: https://docs.stripe.com/tax/tax-codes
- [ ] Facturas: Dashboard → Settings → Invoices: NIF, dirección fiscal, numeración y pie legal.
      Revisar con la gestoría si las facturas de Stripe cumplen Verifactu.
- [ ] Métodos de pago (Bizum, Apple Pay, Google Pay…): se activan en el Dashboard, no en el código.
- [ ] Webhook en modo real con su propio secreto.
- [ ] La web promete «pausar»: el portal de Stripe permite cancelar pero no pausar. Cambiar el texto o pausar a mano.
