// Catálogo de Linaria en Stripe. Los importes se fijan aquí y SOLO aquí del lado del servidor:
// el Worker nunca se fía del precio que manda el navegador, busca el precio por su lookup_key.
// Si cambias un importe, vuelve a ejecutar `npm run catalogo`: crea el precio nuevo y le pasa la lookup_key.
// Deben coincidir con src/config.js (lo que ve la clienta en la web).

export const PLANES = {
  bruja: 'Morna (Bruja)',
  driade: 'Melisa (Dríade)',
  ambas: 'Morna y Melisa',
};

export const PRECIO_MES = 1400; // céntimos, IVA incluido
export const DESCUENTO_DOS = 0.12;
export const REGALO_MESES = [1, 3, 6, 12];
export const DESCUENTO_REGALO = {
  una: { 1: 0, 3: 0.05, 6: 0.07, 12: 0.10 },
  dos: { 1: 0.12, 3: 0.16, 6: 0.20, 12: 0.25 },
};
export const PRECIO_MES_PASADO = 1400;

// Producto físico (cartas y láminas enviadas por correo). Código de Stripe Tax:
// «General - Tangible Goods». Confirmadlo con vuestra gestoría: ver README de esta carpeta.
export const TAX_CODE = 'txcd_99999999';

export const mensual = plan => Math.round(PRECIO_MES * (plan === 'ambas' ? 2 * (1 - DESCUENTO_DOS) : 1));
export const regalo = (plan, meses) =>
  Math.round(PRECIO_MES * (plan === 'ambas' ? 2 : 1) * meses * (1 - DESCUENTO_REGALO[plan === 'ambas' ? 'dos' : 'una'][meses]));

export const clave = {
  mensual: plan => `club_${plan}_mensual`,
  primerMes: plan => `club_${plan}_primer_mes`,
  regalo: (plan, meses) => `regalo_${plan}_${meses}`,
  mesPasado: () => 'mes_pasado',
};

/** Todos los precios que deben existir en Stripe. */
export function precios() {
  const lista = [];
  for (const [plan, nombre] of Object.entries(PLANES)) {
    const club = { id: `club_${plan}`, name: `Mail Club · ${nombre}`, description: 'Una carta ilustrada a mano cada mes. Envío incluido.' };
    lista.push({ producto: club, lookup_key: clave.mensual(plan), unit_amount: mensual(plan), recurring: { interval: 'month' } });
    // Producto aparte para que en Checkout y en la factura se lea «Primera carta» y no se confunda con la cuota.
    const primera = { id: `club_${plan}_primera`, name: `Primera carta · Mail Club · ${nombre}`, description: 'Tu primera carta, que se paga hoy. Las siguientes, el día 5 de cada mes.' };
    lista.push({ producto: primera, lookup_key: clave.primerMes(plan), unit_amount: mensual(plan) });
    const reg = { id: `regalo_${plan}`, name: `Regalo Mail Club · ${nombre}`, description: 'Suscripción de regalo pagada por adelantado. Envío incluido.' };
    for (const m of REGALO_MESES) lista.push({ producto: reg, lookup_key: clave.regalo(plan, m), unit_amount: regalo(plan, m), nickname: `${m} ${m === 1 ? 'mes' : 'meses'}` });
  }
  lista.push({ producto: { id: 'mes_pasado', name: 'Carta de un mes pasado', description: 'Una carta ilustrada de un mes anterior. Envío incluido.' }, lookup_key: clave.mesPasado(), unit_amount: PRECIO_MES_PASADO });
  return lista;
}
