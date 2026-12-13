// Página de vuelta tras pagar en Stripe Checkout: vacía la cesta.
// (El pedido real lo confirma el webhook del Worker, no esta página.)
import { vaciaCesta, recuerdaBienvenida } from './comun.js';

// tras pagar, la carta de bienvenida ya no vuelve a salir
if (new URLSearchParams(location.search).has('pedido')) { vaciaCesta(); recuerdaBienvenida('suscrita'); }
