/* Solar Frontier: Origins – Weihnachts-Event 2026
 * Gemeinsamer Zeitplan; die Event-Konfiguration kann aus Supabase game_events kommen.
 */
(function () {
  'use strict';

  const EVENT_ID = 'christmas_2026';
  const FALLBACK_EVENT = {
    enabled: true,
    starts_at: '2026-12-21T18:00:00+01:00',
    ends_at: '2026-12-27T00:00:00+01:00',
    interval_seconds: 1800,
    flight_seconds: 1260
  };
  const SYSTEM_WIDTH = 2100;
  const SYSTEM_COUNT = 2; // Der Weihnachtsmann besucht nur Sonnensystem 1 und 2.
  const SPEED_PX_PER_SECOND = 5;
  const SLEIGH_WIDTH = 150;
  let eventConfig = { ...FALLBACK_EVENT };
  let lastSpokenSegmentKey = '';
  let lastHohoSegmentKey = '';
  let layer = null;
  let sleigh = null;
  let hoho = null;
  let lastMap = null;

  // Eigener Event-Song: läuft ausschließlich während eines aktiven Schlittenflugs.
  // Der Titel ist kürzer als die Galaxienreise und wird deshalb nahtlos wiederholt.
  const christmasMusic = new Audio('assets/christmas-event.mp3');
  christmasMusic.preload = 'auto';
  christmasMusic.loop = true;
  christmasMusic.volume = 0.35;
  let christmasMusicActive = false;
  let christmasMusicStarting = false;
  let christmasMusicGeneration = 0;
  let christmasMusicUnlocked = false;
  let christmasMusicDucked = false;
  let lastMusicEnabled = null;

  function readMusicSettings() {
    try {
      const settings = JSON.parse(localStorage.getItem('solarFrontierAudio_v1') || '{}');
      return {
        enabled: settings.musicEnabled !== false,
        volume: Math.max(0, Math.min(1, Number(settings.musicVolume ?? 0.35)))
      };
    } catch (_) {
      return { enabled: true, volume: 0.35 };
    }
  }

  function stopChristmasMusic() {
    christmasMusicGeneration += 1;
    if (christmasMusicActive || christmasMusicStarting) {
      christmasMusic.pause();
      try { christmasMusic.currentTime = 0; } catch (_) {}
      christmasMusicActive = false;
      christmasMusicStarting = false;
    }
    if (christmasMusicDucked) {
      document.dispatchEvent(new Event('sfo-christmas-music-stop'));
      christmasMusicDucked = false;
    }
  }

  function updateChristmasMusic(inFlight) {
    const settings = readMusicSettings();
    christmasMusic.volume = settings.volume;

    if (!inFlight || !settings.enabled) {
      stopChristmasMusic();
      lastMusicEnabled = settings.enabled;
      return;
    }

    if (!christmasMusicDucked) {
      document.dispatchEvent(new Event('sfo-christmas-music-start'));
      christmasMusicDucked = true;
    }

    if (!christmasMusicActive && !christmasMusicStarting && christmasMusicUnlocked) {
      christmasMusicStarting = true;
      const generation = christmasMusicGeneration;
      const attempt = christmasMusic.play();
      if (attempt && typeof attempt.then === 'function') {
        attempt.then(() => {
          if (generation !== christmasMusicGeneration) {
            christmasMusic.pause();
            return;
          }
          christmasMusicStarting = false;
          christmasMusicActive = true;
        }).catch(error => {
          if (generation !== christmasMusicGeneration) return;
          christmasMusicStarting = false;
          // Autoplay-Schutz: nach der nächsten echten Nutzeraktion erneut versuchen.
          if (error && error.name !== 'NotAllowedError') {
            console.warn('Weihnachtsmusik konnte nicht gestartet werden:', error);
          }
        });
      } else {
        christmasMusicStarting = false;
        christmasMusicActive = true;
      }
    }
    lastMusicEnabled = settings.enabled;
  }

  document.addEventListener('sfo-audio-unlocked', () => {
    christmasMusicUnlocked = true;
    if (christmasMusicDucked && !christmasMusicActive) updateChristmasMusic(true);
  });

  function parseTime(value) {
    const time = Date.parse(value);
    return Number.isFinite(time) ? time : NaN;
  }

  function loadEventConfig() {
    try {
      const client = window.SFOCloud && window.SFOCloud.getRealtimeClient
        ? window.SFOCloud.getRealtimeClient()
        : null;
      if (!client) return;
      client.from('game_events')
        .select('enabled,starts_at,ends_at,interval_seconds,flight_seconds')
        .eq('id', EVENT_ID)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error) {
            // Die fest eingebauten Eventdaten halten das Event auch dann lauffähig,
            // wenn die optionale Supabase-Tabelle noch nicht angelegt wurde.
            console.info('Weihnachtsevent nutzt den lokalen Zeitplan:', error.message);
            return;
          }
          if (data) {
            eventConfig = {
              enabled: data.enabled !== false,
              starts_at: data.starts_at || FALLBACK_EVENT.starts_at,
              ends_at: data.ends_at || FALLBACK_EVENT.ends_at,
              interval_seconds: Math.max(60, Number(data.interval_seconds) || FALLBACK_EVENT.interval_seconds),
              flight_seconds: Math.max(60, Number(data.flight_seconds) || FALLBACK_EVENT.flight_seconds)
            };
          }
        })
        .catch(error => console.info('Weihnachtsevent nutzt den lokalen Zeitplan:', error));
    } catch (error) {
      console.info('Weihnachtsevent nutzt den lokalen Zeitplan:', error);
    }
  }

  function activeSystemId(map) {
    if (map.classList.contains('system3-expanded')) return 'system3';
    if (map.classList.contains('system2-expanded')) return 'system2';
    return 'system1';
  }

  function createLayer(map) {
    if (!map || !map.isConnected) return;
    if (map.querySelector('.sfo-christmas-sleigh-layer')) {
      layer = map.querySelector('.sfo-christmas-sleigh-layer');
      sleigh = layer.querySelector('.sfo-christmas-sleigh');
      hoho = layer.querySelector('.sfo-christmas-hoho');
      lastMap = map;
      return;
    }
    layer = document.createElement('div');
    layer.className = 'sfo-christmas-sleigh-layer';
    layer.setAttribute('aria-hidden', 'true');
    sleigh = document.createElement('div');
    sleigh.className = 'sfo-christmas-sleigh';
    const reindeer = document.createElement('span');
    reindeer.className = 'sfo-reindeer';
    reindeer.textContent = '🦌';
    const sled = document.createElement('span');
    sled.className = 'sfo-sled';
    sled.textContent = '🛷';
    const christkind = document.createElement('span');
    christkind.className = 'sfo-christkind';
    christkind.textContent = '👼';
    hoho = document.createElement('span');
    hoho.className = 'sfo-christmas-hoho';
    hoho.textContent = 'HO HO HO! Frohe Weihnachten!';
    sleigh.append(reindeer, sled, christkind, hoho);
    layer.appendChild(sleigh);
    map.appendChild(layer);
    lastMap = map;
  }

  function speakHoHo() {
    if (document.hidden || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance('Ho ho ho! Frohe Weihnachten!');
      utterance.lang = 'de-DE';
      utterance.rate = 0.82;
      utterance.pitch = 0.85;
      utterance.volume = 0.9;
      const voices = window.speechSynthesis.getVoices();
      const germanVoice = voices.find(voice => /^de(-|_)/i.test(voice.lang));
      if (germanVoice) utterance.voice = germanVoice;
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      // Die Sprechblase bleibt auch ohne verfügbare Sprachausgabe sichtbar.
    }
  }

  function hideSleigh() {
    if (sleigh) {
      sleigh.hidden = true;
      sleigh.classList.remove('sfo-hoho-visible');
    }
  }

  function update() {
    const map = document.getElementById('solar-system');
    if (!map) return;
    if (map !== lastMap || !map.querySelector('.sfo-christmas-sleigh-layer')) createLayer(map);
    if (!sleigh || !layer) return;

    const now = Date.now();
    const start = parseTime(eventConfig.starts_at);
    const end = parseTime(eventConfig.ends_at);
    if (!eventConfig.enabled || !Number.isFinite(start) || !Number.isFinite(end) || now < start || now >= end) {
      updateChristmasMusic(false);
      hideSleigh();
      return;
    }

    const intervalMs = Math.max(60000, Number(eventConfig.interval_seconds) * 1000);
    const totalFlightMs = Math.max(60000, Number(eventConfig.flight_seconds) * 1000);
    const oneSystemMs = totalFlightMs / SYSTEM_COUNT;
    const elapsedFromStart = now - start;
    const cycleNumber = Math.floor(elapsedFromStart / intervalMs);
    const cycleStart = start + cycleNumber * intervalMs;
    const elapsedInFlight = now - cycleStart;
    const inFlight = elapsedInFlight >= 0 && elapsedInFlight < totalFlightMs;
    updateChristmasMusic(inFlight);

    if (!inFlight) {
      hideSleigh();
      return;
    }

    const segmentIndex = Math.floor(elapsedInFlight / oneSystemMs);
    if (segmentIndex >= SYSTEM_COUNT) {
      hideSleigh();
      return;
    }
    const currentSystem = activeSystemId(map);
    const segmentSystem = 'system' + (segmentIndex + 1);
    if (currentSystem !== segmentSystem) {
      hideSleigh();
      return;
    }

    const segmentElapsedMs = elapsedInFlight - segmentIndex * oneSystemMs;
    const elapsedSeconds = segmentElapsedMs / 1000;
    const x = Math.min(SYSTEM_WIDTH, elapsedSeconds * SPEED_PX_PER_SECOND);
    sleigh.hidden = false;
    sleigh.style.transform = `translate3d(${x - SLEIGH_WIDTH / 2}px,0,0)`;

    const segmentKey = `${cycleNumber}:${segmentIndex}`;
    const hohoWindow = (segmentElapsedMs % 60000) < 9000;
    sleigh.classList.toggle('sfo-hoho-visible', hohoWindow);
    if (hohoWindow && lastHohoSegmentKey !== `${segmentKey}:${Math.floor(segmentElapsedMs / 60000)}`) {
      lastHohoSegmentKey = `${segmentKey}:${Math.floor(segmentElapsedMs / 60000)}`;
      hoho.textContent = 'HO HO HO! Frohe Weihnachten!';
    }
    // Ein gesprochener Ruf beim Eintritt in jedes Sonnensystem-Segment.
    if (lastSpokenSegmentKey !== segmentKey) {
      lastSpokenSegmentKey = segmentKey;
      speakHoHo();
    }
  }

  function boot() {
    loadEventConfig();
    const map = document.getElementById('solar-system');
    if (map) {
      const observer = new MutationObserver(() => {
        if (!map.querySelector('.sfo-christmas-sleigh-layer')) createLayer(map);
      });
      observer.observe(map, { childList: true });
      createLayer(map);
    }
    update();
    window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
