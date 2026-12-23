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
  const SLEIGH_WIDTH = 110;
  let eventConfig = { ...FALLBACK_EVENT };
  let lastSpokenSegmentKey = '';
  let lastHohoSegmentKey = '';
  let layer = null;
  let sleigh = null;
  let hoho = null;
  let lastMap = null;
  let activeFlightKey = '';
  let clickClaimedThisFlight = false;
  const MEDALS_KEY = 'sfo_permanent_medals_v1';
  const CLAIMS_KEY = 'sfo_christmas_claimed_flights_2026_v1';

  function readStoredArray(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(value) ? value : [];
    } catch (_) { return []; }
  }

  function renderPermanentMedals() {
    const medals = readStoredArray(MEDALS_KEY);
    const count = document.getElementById('player-profile-medals-count');
    const content = document.getElementById('player-medals-window-content');
    if (count) count.textContent = String(medals.length);
    if (!content) return;
    if (!medals.length) {
      content.innerHTML = '<div class="player-medals-empty">Noch keine Medaillen freigeschaltet.</div>';
      return;
    }
    content.innerHTML = medals.map(medal =>
      '<article class="sfo-permanent-medal"><div class="sfo-permanent-medal-icon">🏅</div>' +
      '<div><strong>' + String(medal.name || 'Auszeichnung').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])) + '</strong>' +
      '<div class="hint">' + String(medal.description || '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])) + '</div></div></article>'
    ).join('');
  }

  function unlockChristmasMedal() {
    const medals = readStoredArray(MEDALS_KEY);
    if (!medals.some(medal => medal && medal.id === 'christmas_2026')) {
      medals.push({
        id: 'christmas_2026',
        name: 'Weihnachtsmedaille 2026',
        description: 'Für die Teilnahme am Weihnachts-Event 2026.',
        unlockedAt: new Date().toISOString()
      });
      try { localStorage.setItem(MEDALS_KEY, JSON.stringify(medals)); }
      catch (error) { console.warn('Weihnachtsmedaille konnte nicht gespeichert werden:', error); }
    }
    renderPermanentMedals();
  }

  function showChristmasRewardMessage() {
    const message = 'Ho ho ho! Das gesamte Team von Solar Frontier: Origins wünscht dir frohe Weihnachten! Vielen Dank, dass du Teil unseres Universums bist! Du erhältst 1.000 t Stahl, 1.000 t Wein und 500 t Chips.';
    let toast = document.getElementById('sfo-christmas-reward-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'sfo-christmas-reward-toast';
      toast.className = 'sfo-christmas-reward-toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(() => toast.classList.remove('visible'), 7000);
  }

  function claimFlightReward() {
    if (!activeFlightKey || clickClaimedThisFlight) return;
    const claims = readStoredArray(CLAIMS_KEY);
    if (claims.includes(activeFlightKey)) {
      clickClaimedThisFlight = true;
      return;
    }
    if (typeof window.SFOChristmasReward !== 'function' || !window.SFOChristmasReward()) {
      let toast = document.getElementById('sfo-christmas-reward-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'sfo-christmas-reward-toast';
        toast.className = 'sfo-christmas-reward-toast';
        document.body.appendChild(toast);
      }
      toast.textContent = 'Das Geschenk konnte gerade nicht gespeichert werden. Bitte versuche es erneut.';
      toast.classList.add('visible');
      window.clearTimeout(toast._hideTimer);
      toast._hideTimer = window.setTimeout(() => toast.classList.remove('visible'), 5000);
      return;
    }
    claims.push(activeFlightKey);
    try { localStorage.setItem(CLAIMS_KEY, JSON.stringify(claims.slice(-200))); }
    catch (error) { console.warn('Weihnachtsflug-Belohnung konnte nicht gespeichert werden:', error); }
    clickClaimedThisFlight = true;
    unlockChristmasMedal();
    showChristmasRewardMessage();
  }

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
    layer.setAttribute('aria-hidden', 'false');
    sleigh = document.createElement('div');
    sleigh.className = 'sfo-christmas-sleigh';
    const santaImage = document.createElement('img');
    santaImage.className = 'sfo-christmas-santa-image';
    santaImage.src = 'assets/santa-sleigh.png';
    santaImage.alt = '';
    santaImage.draggable = false;
    hoho = document.createElement('span');
    hoho.className = 'sfo-christmas-hoho';
    hoho.textContent = 'HO HO HO! Frohe Weihnachten!';
    sleigh.append(santaImage, hoho);
    layer.appendChild(sleigh);
    sleigh.setAttribute('role', 'button');
    sleigh.setAttribute('tabindex', '0');
    sleigh.setAttribute('aria-label', 'Weihnachtsmann anklicken und Weihnachtsgeschenk erhalten');
    sleigh.title = 'Anklicken: Weihnachtsgeschenk erhalten';
    sleigh.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      claimFlightReward();
    });
    sleigh.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        claimFlightReward();
      }
    });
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
    const flightKey = String(cycleNumber);
    if (flightKey !== activeFlightKey) {
      activeFlightKey = flightKey;
      clickClaimedThisFlight = readStoredArray(CLAIMS_KEY).includes(flightKey);
    }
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
    // Die Flugstrecke wird gleichmäßig über die gesamte Segmentdauer verteilt.
    // Eine feste Pixelgeschwindigkeit ließ den Schlitten vor Segmentende am
    // Kartenrand stehen bleiben, sobald die berechnete Strecke 2100 px erreichte.
    const segmentProgress = Math.min(1, Math.max(0, segmentElapsedMs / oneSystemMs));
    const x = -SLEIGH_WIDTH / 2 + segmentProgress * (SYSTEM_WIDTH + SLEIGH_WIDTH);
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
    renderPermanentMedals();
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
