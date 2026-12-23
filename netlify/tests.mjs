import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { computePrice, shippingCents } from '../assets/js/pricing.js';
import { buildSession } from './functions/checkout.mjs';

const { products } = JSON.parse(readFileSync(new URL('../assets/data/catalogue.json', import.meta.url)));
const ati = { id: 'ati', size: 's', finish: 'peint', qty: 2 };
const build = (...items) => buildSession(items, products, 'https://exemple.test');

test('livraison : paliers Colissimo', () => {
  assert.equal(shippingCents([{ size: 's', qty: 1 }]), 799); // 350 g
  assert.equal(shippingCents([{ size: 's', qty: 2 }]), 799); // 500 g pile
  assert.equal(shippingCents([{ size: 's', qty: 3 }]), 979); // 650 g
  assert.equal(shippingCents([{ size: 'xl', qty: 15 }]), null); // plus de 30 kg
});

test('paiement : le prix vient du catalogue, pas du client', () => {
  const p = build({ ...ati, price: 1, unitPrice: 1 });
  assert.equal(p['line_items[0][price_data][unit_amount]'], 5000);
  assert.equal(p['line_items[0][quantity]'], 2);
  assert.equal(p['shipping_options[0][shipping_rate_data][fixed_amount][amount]'], 799);
});

test('paiement : refuse fan art, sur mesure, valeurs truquées', () => {
  for (const bad of [{ id: 'kurama' }, { id: 'king' }, { id: 'inconnu' }, { size: 'sur-mesure' }, { size: 'constructor' }, { finish: 'x' }, { qty: 0 }, { qty: -1 }, { qty: 1.5 }, { qty: 11 }]) {
    assert.equal(build(ati, { ...ati, ...bad }), null, JSON.stringify(bad));
  }
  assert.equal(build(), null);
  assert.equal(build(null), null);
});

test('prix sur devis', () => assert.equal(computePrice(products[0], 'sur-mesure', 'brut'), null));
