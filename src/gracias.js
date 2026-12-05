// Página de vuelta tras pagar en Stripe Checkout: vacía la cesta.
// (El pedido real lo confirma el webhook del Worker, no esta página.)
import { vaciaCesta } from './comun.js';

if (new URLSearchParams(location.search).has('pedido')) vaciaCesta();
