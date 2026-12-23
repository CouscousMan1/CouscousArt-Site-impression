import { CONFIG } from './config.js';

const $ = (id) => document.getElementById(id);
const API = `${CONFIG.apiBase}/api/chat`;
const KEY = 'couscousart_chat_v1';
const DEFAULT_NOTE = $('chatNote').textContent;

// { id, name, email, seen } : l'identifiant secret de la conversation reste dans ce navigateur.
let me = null;
try { me = JSON.parse(localStorage.getItem(KEY)); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch {} };

function addText(el, text, withLinks) {
  if (!withLinks) { el.textContent = text; return; }
  // Seuls les liens envoyés par Jérémy (paiement d'un devis, photos) deviennent cliquables.
  for (const part of text.split(/(https:\/\/\S+)/)) {
    if (!part.startsWith('https://')) { el.append(part); continue; }
    const a = document.createElement('a');
    a.href = part;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = part;
    el.append(a);
  }
}

function render(messages) {
  const log = $('chatLog');
  if (messages.length !== log.childElementCount || !messages.length) {
    log.replaceChildren(...messages.map((m) => {
      const p = document.createElement('p');
      p.className = `chat-msg ${m.from === 'jeremy' ? 'from-jeremy' : 'from-client'}`;
      addText(p, m.text, m.from === 'jeremy');
      return p;
    }));
    if (!messages.length) log.textContent = 'Une question sur une pièce, un délai, un devis ? Écris-moi ici.';
    log.scrollTop = log.scrollHeight;
  }
  if (!me) return;
  if (!$('chatPanel').hidden && me.seen !== messages.length) { me.seen = messages.length; save(); }
  $('chatDot').hidden = messages.length <= (me.seen ?? 0);
}

async function refresh() {
  if (!me) { render([]); return; }
  const res = await fetch(`${API}?id=${me.id}`);
  if (res.ok) render((await res.json()).messages);
}

function open(show) {
  $('chatPanel').hidden = !show;
  $('chatOpenBtn').setAttribute('aria-expanded', String(show));
  if (!show) { $('chatOpenBtn').focus(); return; }
  $('chatWho').hidden = Boolean(me);
  $('chatName').disabled = Boolean(me);
  refresh().catch(console.error);
  $(me ? 'chatText' : 'chatName').focus();
}

$('chatOpenBtn').addEventListener('click', () => open($('chatPanel').hidden));
$('chatCloseBtn').addEventListener('click', () => open(false));
$('chatPanel').addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });

$('chatForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const sender = me ?? { id: crypto.randomUUID(), name: $('chatName').value.trim(), email: $('chatEmail').value.trim() };
  $('chatSendBtn').disabled = true;
  $('chatNote').textContent = 'Envoi…';
  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: sender.id, name: sender.name, email: sender.email, text: $('chatText').value }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { messages } = await res.json();
    me = sender;
    save();
    $('chatWho').hidden = true;
    $('chatName').disabled = true;
    $('chatText').value = '';
    $('chatNote').textContent = DEFAULT_NOTE;
    render(messages);
  } catch (err) {
    console.error(err);
    $('chatNote').textContent = 'Message non envoyé. Réessaie, ou écris-moi par email ou sur Instagram.';
  } finally {
    $('chatSendBtn').disabled = false;
  }
});

// shortcut: interrogation toutes les 6 s chat ouvert, passer au temps réel si beaucoup de clients écrivent en même temps
setInterval(() => {
  if (me && !$('chatPanel').hidden && !document.hidden) refresh().catch(console.error);
}, 6000);
if (me) refresh().catch(console.error);
