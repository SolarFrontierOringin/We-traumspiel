/* Solar Frontier: Origins – globaler Chat mit 24-Stunden-Speicherung über Supabase.
 * Nachrichten werden in public.global_chat_messages gespeichert und nach 24 Stunden gelöscht.
 */
(function (global) {
  'use strict';
  const CHANNEL_NAME = 'sfo-global-player-chat-v1';
  const TABLE = 'global_chat_messages';
  const MAX_MESSAGES = 80;
  const MAX_LENGTH = 280;
  const SEND_COOLDOWN_MS = 2000;
  const RETENTION_MS = 24 * 60 * 60 * 1000;
  const REFRESH_MS = 15000;
  let client = null;
  let channel = null;
  let connected = false;
  let lastSentAt = 0;
  let unread = 0;
  let chatOpen = false;
  let reconnecting = false;
  let refreshTimer = null;
  const seenIds = new Set();
  const $ = id => document.getElementById(id);

  function companyLabel() {
    try {
      const profile = global.SFOGuestProfile && global.SFOGuestProfile.getProfile();
      if (profile && profile.companyName) return String(profile.companyName).trim().slice(0, 48);
    } catch (_) {}
    return '';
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
  function appendMessage(payload, own, id, countUnread = true) {
    const list = $('global-chat-messages');
    if (!list || !payload || typeof payload.text !== 'string') return;
    if (id && seenIds.has(id)) return;
    if (id) {
      seenIds.add(id);
      if (seenIds.size > 500) seenIds.delete(seenIds.values().next().value);
    }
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
    time.dateTime = Number.isNaN(date.getTime()) ? '' : date.toISOString();
    time.textContent = Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    meta.append(name, time);
    const body = document.createElement('p');
    body.textContent = text;
    item.append(meta, body);
    list.append(item);
    while (list.children.length > MAX_MESSAGES) list.firstElementChild.remove();
    list.scrollTop = list.scrollHeight;
    if (countUnread && !own && !chatOpen) { unread++; updateUnread(); }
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
  async function deleteExpired() {
    const cutoff = new Date(Date.now() - RETENTION_MS).toISOString();
    const { error } = await client.from(TABLE).delete().lt('sent_at', cutoff);
    if (error) console.warn('SFO Chat: Abgelaufene Nachrichten konnten nicht gelöscht werden.', error);
  }
  async function loadRecentMessages(initialLoad = false) {
    const cutoff = new Date(Date.now() - RETENTION_MS).toISOString();
    const { data, error } = await client.from(TABLE)
      .select('id, company, message, sent_at')
      .gte('sent_at', cutoff)
      .order('sent_at', { ascending: true })
      .limit(MAX_MESSAGES);
    if (error) throw error;
    const list = $('global-chat-messages');
    // Nur beim ersten Laden die Liste aufbauen. Bei späteren Abgleichen
    // bleiben bereits dargestellte Nachrichten und ihre IDs erhalten.
    if (initialLoad) {
      if (list) list.innerHTML = '';
      seenIds.clear();
    }
    (data || []).forEach(row => appendMessage({
      company: row.company, text: row.message, sentAt: row.sent_at
    }, false, String(row.id), !initialLoad));
    if ((!data || !data.length) && list && !list.children.length) {
      const empty = document.createElement('p');
      empty.className = 'global-chat-empty';
      empty.textContent = 'Noch keine Nachrichten. Starte die Unterhaltung!';
      list.append(empty);
    }
  }
  async function refreshMessages() {
    if (!client || !connected) return;
    try { await loadRecentMessages(); }
    catch (error) { console.warn('SFO Chat: Nachrichten konnten nicht aktualisiert werden.', error); }
  }
  async function connect() {
    if (reconnecting || channel) return;
    reconnecting = true;
    try {
      if (!global.SFOCloud || typeof global.SFOCloud.getRealtimeClient !== 'function') throw new Error('Supabase-Client nicht verfügbar');
      client = global.SFOCloud.getRealtimeClient();
      await loadRecentMessages(true);
      connected = true;
      setStatus('Verbunden · Nachrichten bleiben 24 Stunden gespeichert', false);
      if (refreshTimer) global.clearInterval(refreshTimer);
      refreshTimer = global.setInterval(refreshMessages, REFRESH_MS);
      // Broadcast informiert verbundene Spieler sofort; Datenbank bleibt die dauerhafte Quelle.
      const next = client.channel(CHANNEL_NAME, { config: { broadcast: { self: false } } });
      next.on('broadcast', { event: 'chat-message' }, ({ payload }) => {
        if (payload && payload.id) appendMessage({
          company: payload.company, text: payload.text, sentAt: payload.sentAt
        }, false, String(payload.id));
      });
      channel = next;
      next.subscribe(status => {
        if (status === 'SUBSCRIBED') {
          connected = true;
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
      setStatus('Chat nicht erreichbar. Bitte Datenbankeinrichtung prüfen.', true);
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
    const guest = global.SFOGuestProfile && global.SFOGuestProfile.getProfile();
    if (!guest || !guest.companyName) { setStatus('Lege zuerst im Spielerprofil deinen Unternehmensnamen fest.', true); return; }
    if (!connected || !client) { setStatus('Noch nicht verbunden. Bitte kurz warten.', true); return; }
    const now = Date.now();
    if (now - lastSentAt < SEND_COOLDOWN_MS) { setStatus('Bitte kurz warten, bevor du erneut schreibst.', true); return; }
    lastSentAt = now;
    const sentAt = new Date().toISOString();
    try {
      // Sicherstellen, dass das lokale Gastprofil serverseitig existiert.
      // Das verhindert P0001, wenn Chat und Profil-Synchronisierung gleichzeitig starten.
      const registeredGuest = global.SFOGuestProfile && typeof global.SFOGuestProfile.ensureRegistered === 'function'
        ? await global.SFOGuestProfile.ensureRegistered()
        : guest;
      if (!registeredGuest || !registeredGuest.playerId || !registeredGuest.companyName) {
        throw new Error('Gastprofil konnte nicht beim Server registriert werden. Bitte Unternehmensnamen im Spielerprofil speichern.');
      }
      const { data, error } = await client.from(TABLE).insert({
        player_id: registeredGuest.playerId, username: registeredGuest.companyName, company: registeredGuest.companyName, message: text, sent_at: sentAt
      }).select('id, company, message, sent_at').single();
      if (error) throw error;
      const payload = { id: String(data.id), company: data.company, text: data.message, sentAt: data.sent_at };
      appendMessage(payload, true, payload.id);
      if (channel) {
        channel.send({ type: 'broadcast', event: 'chat-message', payload }).catch(() => {});
      }
      input.value = '';
      setStatus('Verbunden · Nachrichten bleiben 24 Stunden gespeichert', false);
    } catch (error) {
      // Den konkreten Datenbankfehler sichtbar machen, damit RLS-, Schema-
      // und Gastprofil-Probleme gezielt behoben werden können.
      const details = [
        error && error.message,
        error && error.code ? 'Code: ' + error.code : '',
        error && error.details ? String(error.details) : '',
        error && error.hint ? 'Hinweis: ' + String(error.hint) : ''
      ].filter(Boolean).join(' · ');
      const safeDetails = details ? details.slice(0, 220) : 'Unbekannter Fehler – bitte Browser-Konsole prüfen.';
      setStatus('Speichern fehlgeschlagen: ' + safeDetails, true);
      console.warn('SFO Chat-Nachricht fehlgeschlagen:', error);
    }
  }

  async function postMarketOffer(offer) {
    if (!offer || !offer.id) throw new Error('Marktangebot nicht gefunden.');
    if (!connected || !client) throw new Error('Der Chat ist noch nicht verbunden.');
    const guest = global.SFOGuestProfile && global.SFOGuestProfile.getProfile();
    if (!guest || !guest.companyName) throw new Error('Lege zuerst deinen Unternehmensnamen im Spielerprofil fest.');

    const marker = `[Markt-ID:${String(offer.id)}]`;
    // The marker makes sharing idempotent even after a page reload.
    const { data: existing, error: lookupError } = await client.from(TABLE)
      .select('id').ilike('message', `%${marker}%`).limit(1);
    if (lookupError) throw lookupError;
    if (existing && existing.length) throw new Error('Dieses Angebot wurde bereits einmal im Chat veröffentlicht.');

    const side = offer.side === 'sell' ? 'Verkaufe' : 'Suche';
    const resource = (global.resourceNames && global.resourceNames[offer.resource_key]) || offer.resource_key;
    const qty = Number(offer.amount_remaining || 0).toLocaleString('de-DE', { maximumFractionDigits: 3 });
    const price = Number(offer.unit_price || 0).toLocaleString('de-DE', { maximumFractionDigits: 2 });
    const text = `${side}: ${qty} ${resource} · ${price} GD/t · Galaktischer Markt ${marker}`.slice(0, MAX_LENGTH);
    const sentAt = new Date().toISOString();
    const { data, error } = await client.from(TABLE).insert({
      player_id: guest.playerId, username: companyLabel(), company: companyLabel(),
      message: text, sent_at: sentAt
    }).select('id, company, message, sent_at').single();
    if (error) throw error;
    const payload = { id: String(data.id), company: data.company, text: data.message, sentAt: data.sent_at };
    appendMessage(payload, true, payload.id);
    if (channel) channel.send({ type: 'broadcast', event: 'chat-message', payload }).catch(() => {});
    setStatus('Marktangebot einmalig im Chat veröffentlicht.', false);
    return true;
  }

  function boot() {
    $('global-chat-toggle')?.addEventListener('click', () => setOpen(!chatOpen));
    $('global-chat-close')?.addEventListener('click', () => setOpen(false));
    $('global-chat-form')?.addEventListener('submit', sendMessage);
    global.addEventListener('sfo:guest-profile-updated', event => {
      const profile = event.detail;
      if (profile && profile.companyName) setStatus('Unternehmen: ' + profile.companyName + ' · Chat wird vorbereitet …', false);
      else setStatus('Bitte lege zuerst im Spielerprofil deinen Unternehmensnamen fest.', true);
    });
    global.addEventListener('online', connect);
    global.addEventListener('offline', () => { connected = false; setStatus('Keine Internetverbindung.', true); });
    global.addEventListener('pagehide', () => {
      if (refreshTimer) global.clearInterval(refreshTimer);
      if (channel && client) { try { client.removeChannel(channel); } catch (_) {} channel = null; }
    });
    connect();
  }
  global.SFOGlobalChat = { postMarketOffer };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(window);
