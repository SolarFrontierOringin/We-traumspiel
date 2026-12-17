/* Solar Frontier: Origins – Online-Spieler und Online-Unternehmensliste
 * Supabase Realtime Presence; keine dauerhafte Online-Status-Tabelle erforderlich.
 */
(function (global) {
  'use strict';

  const CHANNEL_NAME = 'sfo-online-players';
  const HEARTBEAT_INTERVAL_MS = 30 * 1000;
  const $ = id => global.document.getElementById(id);
  const button = () => $('online-player-indicator');
  const countNode = () => $('online-player-count');

  let client = null;
  let channel = null;
  let heartbeatTimer = null;
  let reconnecting = false;
  let currentStatus = 'connecting';

  const sessionKey = global.crypto && typeof global.crypto.randomUUID === 'function'
    ? global.crypto.randomUUID()
    : 'sfo-session-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);

  function getCompanyName() {
    try {
      const profile = global.SFOGuestProfile && global.SFOGuestProfile.getProfile();
      if (profile && profile.companyName) return String(profile.companyName).trim();
    } catch (_) {}
    try {
      if (typeof global.state !== 'undefined' && global.state && global.state.companyName) {
        return String(global.state.companyName).trim();
      }
    } catch (_) {}
    return '';
  }

  function presencePayload() {
    let playerId = '';
    try {
      const profile = global.SFOGuestProfile && global.SFOGuestProfile.getProfile();
      if (profile && profile.playerId) playerId = String(profile.playerId);
    } catch (_) {}
    return {
      session_id: sessionKey,
      player_id: playerId,
      company_name: getCompanyName(),
      last_heartbeat: new Date().toISOString()
    };
  }

  function getOnlineCompanies() {
    if (!channel) return [];
    const state = channel.presenceState() || {};
    const companies = new Map();
    Object.values(state).forEach(sessions => {
      (Array.isArray(sessions) ? sessions : [sessions]).forEach(entry => {
        if (!entry) return;
        const name = String(entry.company_name || '').trim();
        if (!name) return;
        const key = name.toLocaleLowerCase('de-DE');
        if (!companies.has(key)) companies.set(key, {
          companyName: name,
          playerId: String(entry.player_id || ''),
          online: true
        });
      });
    });
    return Array.from(companies.values()).sort((a, b) => a.companyName.localeCompare(b.companyName, 'de'));
  }

  function renderCompanies() {
    const list = $('online-companies-list');
    const status = $('online-companies-status');
    if (!list || !status) return;
    list.replaceChildren();
    if (currentStatus !== 'online') {
      status.textContent = currentStatus === 'offline'
        ? 'Die Online-Verbindung ist derzeit nicht verfügbar.'
        : 'Verbindung wird hergestellt …';
      list.innerHTML = '<div class="online-company-empty">Die Firmenliste ist momentan nicht verfügbar.</div>';
      return;
    }
    const companies = getOnlineCompanies();
    status.textContent = companies.length + ' Unternehmen online';
    if (!companies.length) {
      list.innerHTML = '<div class="online-company-empty">Aktuell wurde kein Unternehmen mit Namen gefunden.</div>';
      return;
    }
    companies.forEach(name => {
      const row = global.document.createElement('div');
      row.className = 'online-company-row';
      const dot = global.document.createElement('span');
      dot.className = 'online-company-dot';
      dot.setAttribute('aria-hidden', 'true');
      const label = global.document.createElement('span');
      label.className = 'online-company-name';
      label.textContent = name.companyName;
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '0');
      row.setAttribute('aria-label', 'Spielerprofil von ' + name.companyName + ' öffnen');
      row.title = 'Spielerprofil anzeigen';
      const openProfile = () => {
        if (global.SFOPlayerProfile && typeof global.SFOPlayerProfile.openRemote === 'function') {
          global.SFOPlayerProfile.openRemote(name);
          closePanel();
        }
      };
      row.addEventListener('click', openProfile);
      row.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openProfile(); }
      });
      row.append(dot, label);
      list.appendChild(row);
    });
  }

  function render(count, status) {
    currentStatus = status;
    const control = button();
    const number = countNode();
    if (control && number) {
      control.classList.toggle('is-online', status === 'online');
      control.classList.toggle('is-offline', status === 'offline');
      control.classList.toggle('is-connecting', status === 'connecting');
      if (status === 'online') {
        number.textContent = String(getOnlineCompanies().length);
        control.disabled = false;
        control.setAttribute('aria-label', 'Unternehmen online: ' + number.textContent);
        control.title = number.textContent + ' Unternehmen online – Liste öffnen';
      } else {
        number.textContent = '–';
        control.disabled = true;
        control.setAttribute('aria-label', status === 'offline' ? 'Online-Anzeige nicht verbunden' : 'Online-Anzeige verbindet');
        control.title = status === 'offline' ? 'Online-Anzeige derzeit nicht verbunden' : 'Online-Anzeige verbindet …';
      }
    }
    renderCompanies();
  }

  function updateCount() {
    if (!channel || currentStatus !== 'online') return;
    render(getOnlineCompanies().length, 'online');
  }

  async function sendHeartbeat() {
    if (!channel || currentStatus !== 'online' || !global.navigator.onLine) return;
    try { await channel.track(presencePayload()); }
    catch (error) { console.warn('SFO Online-Heartbeat fehlgeschlagen:', error); }
  }

  function clearHeartbeat() {
    if (heartbeatTimer) { global.clearInterval(heartbeatTimer); heartbeatTimer = null; }
  }

  async function stopPresence() {
    clearHeartbeat();
    const oldChannel = channel;
    channel = null;
    if (oldChannel && client) {
      try { await client.removeChannel(oldChannel); } catch (_) {}
    }
  }

  async function startPresence() {
    if (reconnecting) return;
    if (!global.navigator.onLine) { render(0, 'offline'); return; }
    reconnecting = true;
    try {
      if (!global.SFOCloud || typeof global.SFOCloud.getRealtimeClient !== 'function') {
        throw new Error('Supabase-Client ist nicht verfügbar.');
      }
      client = global.SFOCloud.getRealtimeClient();
      await stopPresence();
      const nextChannel = client.channel(CHANNEL_NAME, { config: { presence: { key: sessionKey } } });
      nextChannel.on('presence', { event: 'sync' }, updateCount);
      nextChannel.on('presence', { event: 'join' }, updateCount);
      nextChannel.on('presence', { event: 'leave' }, updateCount);
      channel = nextChannel;
      render(0, 'connecting');
      nextChannel.subscribe(async status => {
        if (status === 'SUBSCRIBED') {
          try {
            await nextChannel.track(presencePayload());
            render(getOnlineCompanies().length, 'online');
            clearHeartbeat();
            heartbeatTimer = global.setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);
          } catch (error) {
            console.warn('SFO Online-Status konnte nicht aktiviert werden:', error);
            render(0, 'offline');
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          render(0, 'offline');
          clearHeartbeat();
          if (status !== 'CLOSED') global.setTimeout(() => startPresence(), 5000);
        }
      });
    } catch (error) {
      console.warn('SFO Online-Anzeige nicht verfügbar:', error);
      render(0, 'offline');
    } finally { reconnecting = false; }
  }

  function openPanel() {
    const panel = $('online-companies-panel');
    if (!panel) return;
    panel.hidden = false;
    renderCompanies();
  }
  function closePanel() {
    const panel = $('online-companies-panel');
    if (panel) panel.hidden = true;
  }

  global.addEventListener('online', startPresence);
  global.addEventListener('offline', () => { render(0, 'offline'); clearHeartbeat(); });
  global.addEventListener('pagehide', () => {
    clearHeartbeat();
    if (channel && client) { try { client.removeChannel(channel); } catch (_) {} }
  });
  global.addEventListener('sfo:guest-profile-updated', () => {
    sendHeartbeat();
    updateCount();
  });

  function boot() {
    render(0, 'connecting');
    button()?.addEventListener('click', openPanel);
    $('online-companies-close')?.addEventListener('click', closePanel);
    $('online-companies-panel')?.addEventListener('click', event => {
      if (event.target && event.target.id === 'online-companies-panel') closePanel();
    });
    global.document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !$('online-companies-panel')?.hidden) closePanel();
    });
    startPresence();
  }

  if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(window);
