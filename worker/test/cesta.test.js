import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interpretaCesta, proximoDia5 } from '../src/index.js';
import { mensual, regalo } from '../src/catalogo.js';

test('suscripción + regalo + mes pasado', () => {
  const r = interpretaCesta([
    { id: 'club-ambas', cumple: 3 },
    { id: 'regalo-bruja-6-11', cant: 2 },
    { id: 'mes-driade-enero-2027', cant: 1 },
  ]);
  assert.equal(r.club.plan, 'ambas');
  assert.equal(r.club.cumple, 3);
  assert.deepEqual(r.sueltos.map(s => s.lookup_key), ['regalo_bruja_6', 'mes_pasado']);
  assert.equal(r.sueltos[0].quantity, 2);
});

test('rechaza ids desconocidos, dos suscripciones y cestas vacías', () => {
  assert.throws(() => interpretaCesta([{ id: 'club-gratis' }]));
  assert.throws(() => interpretaCesta([{ id: 'club-bruja' }, { id: 'club-driade' }]));
  assert.throws(() => interpretaCesta([{ id: 'regalo-bruja-5-1' }]));
  assert.throws(() => interpretaCesta([]));
  assert.throws(() => interpretaCesta([{ id: 'mes-bruja-marzo' }]), /no reconocemos/);
});

test('el precio del navegador se ignora y la cantidad se acota', () => {
  const r = interpretaCesta([{ id: 'mes-bruja-marzo-2027', precio: 0.01, cant: 999 }]);
  assert.equal(r.sueltos[0].quantity, 10);
  assert.equal('precio' in r.sueltos[0], false);
});

test('las renovaciones caen el día 5 del mes siguiente', () => {
  const d = new Date(proximoDia5(new Date(Date.UTC(2026, 11, 27))) * 1000);
  assert.equal(d.getUTCDate(), 5);
  assert.equal(d.getUTCMonth(), 0);
  assert.equal(d.getUTCFullYear(), 2027);
});

test('los importes coinciden con los de la web (src/config.js)', () => {
  assert.equal(mensual('bruja'), 1400);
  assert.equal(mensual('ambas'), 2464);
  assert.equal(regalo('bruja', 3), 3990);
  assert.equal(regalo('ambas', 12), 25200);
});
