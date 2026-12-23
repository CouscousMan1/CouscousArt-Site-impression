import { notify, store, stripe } from '../lib/common.mjs';

const euros = (cents) => `${(cents / 100).toFixed(2).replace('.', ',')} €`;

export default async (req) => {
  const event = await req.json().catch(() => null);
  const id = event?.data?.object?.id;
  if (!/^cs_\w+$/.test(id ?? '')) return new Response('ignoré');

  // On relit la commande chez Stripe : un faux appel ne peut donc pas annoncer un faux paiement.
  const s = await stripe(`checkout/sessions/${id}?expand[]=line_items&expand[]=shipping_cost.shipping_rate`);
  const db = store();
  if (s.payment_status !== 'paid' || await db.get(`paid/${id}`)) return new Response('ok');

  const ship = s.collected_information?.shipping_details;
  const a = ship?.address;
  await notify([
    `💰 PAIEMENT REÇU : ${euros(s.amount_total)}${s.livemode ? '' : ' (TEST)'}`,
    '',
    ...s.line_items.data.map((l) => `• ${l.quantity} × ${l.description}`),
    s.shipping_cost && `🚚 ${s.shipping_cost.shipping_rate?.display_name} : ${euros(s.shipping_cost.amount_total)}`,
    '',
    ship?.name ?? s.customer_details?.name,
    a && [a.line1, a.line2, `${a.postal_code} ${a.city}`, a.country].filter(Boolean).join(', '),
    s.customer_details?.email,
    s.customer_details?.phone,
  ].filter((l) => l || l === '').join('\n'));
  // Marqué après l'alerte : si Telegram échoue, Stripe réessaie.
  await db.set(`paid/${id}`, '1');
  return new Response('ok');
};

export const config = { path: '/api/stripe-webhook' };
