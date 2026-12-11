/* Solar Frontier: Origins – globaler Live-Chat über Supabase Realtime Broadcast.
 * Keine Datenbanktabelle erforderlich. Nachrichten werden live übertragen und
 * bleiben bewusst nur während der aktuellen Sitzung im Chatfenster erhalten.
 */
(function (global) {
  'use strict';
  const CHANNEL_NAME = 'sfo-global-player-chat-v1';
  const MAX_MESSAGES = 80;
  const MAX_LENGTH = 280;
  const SEND_COOLDOWN_MS = 2000;
  let client = null;
  let channel = null;
  let connected = false;
  let lastSentAt = 0;
  let unread = 0;
  let messageCount = 0;
  let chatOpen = false;
  let reconnecting = false;
  const $ = id => document.getElementById(id);

  function companyLabel() {
    try {
      if (typeof state !== 'undefined' && state && state.companyName) return String(state.companyName).trim().slice(0, 48);
    } catch (_) {}
    return 'Unbekanntes Unternehmen';
  }
  function setStatus(message, isError) {
    const el = $('global-chat-status');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('is-error', !!isError);
  }
  function updateUnread() {
    const badge = $('global-chat-unread');
    if (!badge) return;
    badge.hidden = unread < 1 || chatOpen;
    badge.textContent = unread > 99 ? '99+' : String(unread);
  }
  function appendMessage(payload, own) {
    const list = $('global-chat-messages');
    if (!list || !payload || typeof payload.text !== 'string') return;
    const text = payload.text.trim().slice(0, MAX_LENGTH);
    const sender = String(payload.company || 'Unbekanntes Unternehmen').slice(0, 48);
    if (!text) return;
    const empty = list.querySelector('.global-chat-empty');
    if (empty) empty.remove();
    const item = document.createElement('article');
    item.className = 'global-chat-message' + (own ? ' is-own' : '');
    const meta = document.createElement('div');
    meta.className = 'global-chat-message-meta';
    const name = document.createElement('strong');
    name.textContent = sender;
    const time = document.createElement('time');
    const date = payload.sentAt ? new Date(payload.sentAt) : new Date();
    time.textContent = Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    meta.append(name, time);
    const body = document.createElement('p');
    body.textContent = text;
    item.append(meta, body);
    list.append(item);
    while (list.children.length > MAX_MESSAGES) list.firstElementChild.remove();
    list.scrollTop = list.scrollHeight;
    if (!own && !chatOpen) { unread++; updateUnread(); }
    messageCount++;
  }
  function setOpen(open) {
    chatOpen = !!open;
    const panel = $('global-chat-panel');
    const toggle = $('global-chat-toggle');
    if (panel) panel.hidden = !chatOpen;
    if (toggle) toggle.setAttribute('aria-expanded', String(chatOpen));
    if (chatOpen) {
      unread = 0;
      updateUnread();
      const input = $('global-chat-input');
      if (input) input.focus();
      const list = $('global-chat-messages');
      if (list) list.scrollTop = list.scrollHeight;
    }
  }
  async function connect() {
    if (reconnecting || channel) return;
    reconnecting = true;
    try {
      if (!global.SFOCloud || typeof global.SFOCloud.getRealtimeClient !== 'function') throw new Error('Supabase-Client nicht verfügbar');
      client = global.SFOCloud.getRealtimeClient();
      const next = client.channel(CHANNEL_NAME, { config: { broadcast: { self: false } } });
      next.on('broadcast', { event: 'chat-message' }, ({ payload }) => appendMessage(payload, false));
      channel = next;
      next.subscribe(status => {
        if (status === 'SUBSCRIBED') {
          connected = true;
          setStatus('Verbunden · Nachrichten werden live übertragen', false);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          connected = false;
          channel = null;
          setStatus('Verbindung unterbrochen – erneuter Verbindungsversuch …', true);
          if (status !== 'CLOSED') global.setTimeout(connect, 4000);
        }
      });
    } catch (error) {
      connected = false;
      channel = null;
      setStatus('Chat momentan nicht erreichbar.', true);
      console.warn('SFO Global-Chat:', error);
      global.setTimeout(connect, 5000);
    } finally { reconnecting = false; }
  }
  async function sendMessage(event) {
    event.preventDefault();
    const input = $('global-chat-input');
    if (!input) return;
    const text = input.value.trim().slice(0, MAX_LENGTH);
    if (!text) return;
    if (!connected || !channel) { setStatus('Noch nicht verbunden. Bitte kurz warten.', true); return; }
    const now = Date.now();
    if (now - lastSentAt < SEND_COOLDOWN_MS) { setStatus('Bitte kurz warten, bevor du erneut schreibst.', true); return; }
    lastSentAt = now;
    const payload = { company: companyLabel(), text, sentAt: new Date().toISOString() };
    try {
      const result = await channel.send({ type: 'broadcast', event: 'chat-message', payload });
      if (result !== 'ok') throw new Error('Nachricht konnte nicht übertragen werden.');
      appendMessage(payload, true);
      input.value = '';
      setStatus('Verbunden · Nachrichten werden live übertragen', false);
    } catch (error) {
      setStatus('Nachricht konnte nicht gesendet werden.', true);
      console.warn('SFO Chat-Nachricht fehlgeschlagen:', error);
    }
  }
  function boot() {
    $('global-chat-toggle')?.addEventListener('click', () => setOpen(!chatOpen));
    $('global-chat-close')?.addEventListener('click', () => setOpen(false));
    $('global-chat-form')?.addEventListener('submit', sendMessage);
    global.addEventListener('online', connect);
    global.addEventListener('offline', () => { connected = false; setStatus('Keine Internetverbindung.', true); });
    global.addEventListener('pagehide', () => { if (channel && client) { try { client.removeChannel(channel); } catch (_) {} channel = null; } });
    connect();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(window);
