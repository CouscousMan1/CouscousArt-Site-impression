import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const PAGES_ORIGIN = 'https://couscousman1.github.io';
export const PAGES_SITE = `${PAGES_ORIGIN}/CouscousArt-Site-impression`;
export const NETLIFY_SITE = 'https://couscousart-atelier.netlify.app';

export const store = () => getStore({ name: 'couscousart', consistency: 'strong' });

export function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      'Access-Control-Allow-Origin': PAGES_ORIGIN,
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
    },
  });
}

export const telegramSecret = () => createHash('sha256').update(process.env.TELEGRAM_BOT_TOKEN).digest('hex');

export async function telegram(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`Telegram ${method} : ${data.description}`);
  return data.result;
}

// Telegram refuse les messages de plus de 4096 caractères.
export const notify = (text) => telegram('sendMessage', { chat_id: process.env.TELEGRAM_CHAT_ID, text: text.slice(0, 4000) });

export async function stripe(path, params) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Stripe-Version': '2025-03-31.basil' },
    body: params && new URLSearchParams(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Stripe ${res.status} : ${data.error?.message}`);
  return data;
}

// Ajoute un message à une conversation, sans perdre ceux écrits au même moment.
export async function appendMessage(chatId, message) {
  const db = store();
  const key = `chat/${chatId}`;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const current = await db.getWithMetadata(key, { type: 'json' });
    const messages = current?.data ?? [];
    if (message.tg && messages.some((m) => m.tg === message.tg)) return messages;
    if (messages.length >= 300) throw new Error('Conversation pleine');
    const next = [...messages, { ...message, at: Date.now() }];
    const { modified } = await db.setJSON(key, next, current ? { onlyIfMatch: current.etag } : { onlyIfNew: true });
    if (modified) return next;
  }
  throw new Error('Conversation occupée');
}
