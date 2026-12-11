/* Solar Frontier: Origins – Online-Spieleranzeige
 * Supabase Realtime Presence: zählt aktive Spiel-Sitzungen, ohne Online-Status
 * dauerhaft in einer Datenbanktabelle zu speichern.
 */
(function (global) {
  'use strict';

  const CHANNEL_NAME = 'sfo-online-players';
  const HEARTBEAT_INTERVAL_MS = 30 * 1000;
  const button = () => document.getElementById('online-player-indicator');
  const countNode = () => document.getElementById('online-player-count');

  let client = null;
  let channel = null;
  let heartbeatTimer = null;
  let reconnecting = false;
  let currentStatus = 'connecting';

  const sessionKey = global.crypto && typeof global.crypto.randomUUID === 'function'
    ? global.crypto.randomUUID()
    : 'sfo-session-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);

  function render(count, status) {
    currentStatus = status;
    const control = button();
    const number = countNode();
    if (!control || !number) return;

    control.classList.toggle('is-online', status === 'online');
    control.classList.toggle('is-offline', status === 'offline');
    control.classList.toggle('is-connecting', status === 'connecting');

    if (status === 'online') {
      number.textContent = String(Math.max(1, Number(count) || 1));
      control.disabled = false;
      control.setAttribute('aria-label', 'Spieler online: ' + number.textContent);
      control.title = number.textContent + ' Spieler online';
    } else {
      number.textContent = '–';
      control.disabled = true;
      control.setAttribute('aria-label', status === 'offline' ? 'Online-Anzeige nicht verbunden' : 'Online-Anzeige verbindet');
      control.title = status === 'offline' ? 'Online-Anzeige derzeit nicht verbunden' : 'Online-Anzeige verbindet …';
    }
  }

  function updateCount() {
    if (!channel || currentStatus !== 'online') return;
    const state = channel.presenceState();
    render(Object.keys(state || {}).length, 'online');
  }

  async function sendHeartbeat() {
    if (!channel || currentStatus !== 'online' || !global.navigator.onLine) return;
    try {
      await channel.track({
        session_id: sessionKey,
        last_heartbeat: new Date().toISOString()
      });
    } catch (error) {
      console.warn('SFO Online-Heartbeat fehlgeschlagen:', error);
    }
  }

  function clearHeartbeat() {
    if (heartbeatTimer) {
      global.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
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
    if (!global.navigator.onLine) {
      render(0, 'offline');
      return;
    }
    reconnecting = true;
    try {
      if (!global.SFOCloud || typeof global.SFOCloud.getRealtimeClient !== 'function') {
        throw new Error('Supabase-Client ist nicht verfügbar.');
      }
      client = global.SFOCloud.getRealtimeClient();
      await stopPresence();

      const nextChannel = client.channel(CHANNEL_NAME, {
        config: { presence: { key: sessionKey } }
      });

      nextChannel.on('presence', { event: 'sync' }, updateCount);
      nextChannel.on('presence', { event: 'join' }, updateCount);
      nextChannel.on('presence', { event: 'leave' }, updateCount);

      channel = nextChannel;
      render(0, 'connecting');

      nextChannel.subscribe(async status => {
        if (status === 'SUBSCRIBED') {
          try {
            await nextChannel.track({
              session_id: sessionKey,
              last_heartbeat: new Date().toISOString()
            });
            render(Object.keys(nextChannel.presenceState() || {}).length, 'online');
            clearHeartbeat();
            heartbeatTimer = global.setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);
          } catch (error) {
            console.warn('SFO Online-Status konnte nicht aktiviert werden:', error);
            render(0, 'offline');
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          render(0, 'offline');
          clearHeartbeat();
          if (status !== 'CLOSED') {
            global.setTimeout(() => startPresence(), 5000);
          }
        }
      });
    } catch (error) {
      console.warn('SFO Online-Anzeige nicht verfügbar:', error);
      render(0, 'offline');
    } finally {
      reconnecting = false;
    }
  }

  global.addEventListener('online', startPresence);
  global.addEventListener('offline', () => {
    render(0, 'offline');
    clearHeartbeat();
  });
  global.addEventListener('pagehide', () => {
    clearHeartbeat();
    if (channel && client) {
      try { client.removeChannel(channel); } catch (_) {}
    }
  });

  function boot() {
    render(0, 'connecting');
    startPresence();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})(window);
