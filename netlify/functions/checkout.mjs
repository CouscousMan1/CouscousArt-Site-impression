import { CONFIG } from '../../assets/js/config.js';
import { MAX_QTY, computePrice, shippingCents } from '../../assets/js/pricing.js';
import { NETLIFY_SITE, PAGES_SITE, json, stripe } from '../lib/common.mjs';

// Les prix viennent toujours du catalogue en ligne, jamais du navigateur du client.
export function buildSession(items, products, site) {
  if (!Array.isArray(items) || !items.length || items.length > 30) return null;
  const params = {
    mode: 'payment',
    locale: 'fr',
    success_url: `${site}/merci.html?paiement=ok`,
    cancel_url: `${site}/#boutique`,
    'phone_number_collection[enabled]': 'true',
    'shipping_address_collection[allowed_countries][0]': 'FR',
    'shipping_address_collection[allowed_countries][1]': 'MC',
  };
  for (const [i, it] of items.entries()) {
    const product = products.find((p) => p.id === it?.id);
    const price = product?.pay_online === true ? computePrice(product, it.size, it.finish) : null;
    if (price === null || !Number.isInteger(it.qty) || it.qty < 1 || it.qty > MAX_QTY) return null;
    const size = CONFIG.sizeOptions.find((s) => s.id === it.size).label;
    const finish = CONFIG.finishOptions.find((f) => f.id === it.finish).label;
    const note = String(it.note ?? '').slice(0, 80);
    params[`line_items[${i}][quantity]`] = it.qty;
    params[`line_items[${i}][price_data][currency]`] = 'eur';
    params[`line_items[${i}][price_data][unit_amount]`] = price * 100;
    params[`line_items[${i}][price_data][product_data][name]`] = `${product.name} — ${size} — ${finish}${note ? ` — ${note}` : ''}`;
  }
  const colissimo = shippingCents(items);
  if (colissimo === null) return null;
  [['Colissimo suivi à domicile', colissimo], ['Remise en main propre à Marseille', 0]].forEach(([label, amount], i) => {
    const rate = `shipping_options[${i}][shipping_rate_data]`;
    params[`${rate}[type]`] = 'fixed_amount';
    params[`${rate}[display_name]`] = label;
    params[`${rate}[fixed_amount][amount]`] = amount;
    params[`${rate}[fixed_amount][currency]`] = 'eur';
  });
  return params;
}

export default async (req) => {
  if (req.method === 'OPTIONS') return json({});
  if (req.method !== 'POST') return json({ error: 'Méthode refusée' }, 405);
  const body = await req.json().catch(() => null);
  try {
    const res = await fetch(`${PAGES_SITE}/assets/data/catalogue.json`);
    if (!res.ok) throw new Error(`Catalogue ${res.status}`);
    const { products } = await res.json();
    const site = req.headers.get('origin') === NETLIFY_SITE ? NETLIFY_SITE : PAGES_SITE;
    const params = buildSession(body?.items, products, site);
    if (!params) return json({ error: 'Ce panier doit passer par un devis' }, 400);
    return json({ url: (await stripe('checkout/sessions', params)).url });
  } catch (err) {
    console.error(err);
    return json({ error: 'Le paiement est momentanément indisponible' }, 502);
  }
};

export const config = {
  path: '/api/checkout',
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
