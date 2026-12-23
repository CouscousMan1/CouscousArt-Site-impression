import { NETLIFY_SITE, appendMessage, notify, store, telegram, telegramSecret } from '../lib/common.mjs';

export default async (req) => {
  // Ouvrir cette adresse dans un navigateur branche le bot sur le site (sans danger si on la rouvre).
  if (req.method === 'GET') {
    await telegram('setWebhook', { url: `${NETLIFY_SITE}/api/telegram`, secret_token: telegramSecret(), allowed_updates: ['message'] });
    return new Response('Bot branché. Envoie-lui maintenant un message sur Telegram.');
  }
  if (req.headers.get('x-telegram-bot-api-secret-token') !== telegramSecret()) return new Response('Refusé', { status: 401 });

  const { message } = await req.json();
  if (!message) return new Response('ok');
  const owner = process.env.TELEGRAM_CHAT_ID;
  if (!owner) {
    await telegram('sendMessage', { chat_id: message.chat.id, text: `Ton TELEGRAM_CHAT_ID : ${message.chat.id}` });
    return new Response('ok');
  }
  if (String(message.chat.id) !== owner) return new Response('ok');

  const chatId = message.reply_to_message && await store().get(`tg/${message.reply_to_message.message_id}`);
  if (!chatId) await notify('⚠️ Pas envoyé, je ne sais pas à quel client tu écris. Fais glisser son message vers la gauche (ou appui long > Répondre), puis écris.');
  else if (!message.text) await notify('⚠️ Pas envoyé : le chat du site accepte seulement du texte.');
  else await appendMessage(chatId, { from: 'jeremy', text: message.text, tg: message.message_id });
  return new Response('ok');
};

export const config = { path: '/api/telegram' };
