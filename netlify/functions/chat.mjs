import { appendMessage, json, notify, store } from '../lib/common.mjs';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const publicView = (messages) => messages.map(({ from, text, at }) => ({ from, text, at }));

export default async (req) => {
  if (req.method === 'OPTIONS') return json({});
  if (req.method === 'GET') {
    const id = new URL(req.url).searchParams.get('id') ?? '';
    if (!UUID.test(id)) return json({ error: 'Conversation inconnue' }, 400);
    return json({ messages: publicView((await store().get(`chat/${id}`, { type: 'json' })) ?? []) });
  }
  if (req.method !== 'POST') return json({ error: 'Méthode refusée' }, 405);

  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? '');
  const name = String(body?.name ?? '').trim().slice(0, 60);
  const email = String(body?.email ?? '').trim().slice(0, 120);
  const text = String(body?.text ?? '').trim().slice(0, 1500);
  if (!UUID.test(id) || !name || !text) return json({ error: 'Message incomplet' }, 400);

  try {
    // Telegram d'abord : si l'alerte échoue, le client voit une erreur au lieu d'un message que personne ne lira.
    const sent = await notify(`💬 ${name}${email ? ` (${email})` : ''}\n\n${text}\n\n↩️ Pour répondre : fais glisser ce message vers la gauche (ou appui long > Répondre), puis écris.`);
    await store().set(`tg/${sent.message_id}`, id);
    return json({ messages: publicView(await appendMessage(id, { from: 'client', text })) });
  } catch (err) {
    console.error(err);
    return json({ error: 'Le chat est momentanément indisponible' }, 502);
  }
};

export const config = {
  path: '/api/chat',
  rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
