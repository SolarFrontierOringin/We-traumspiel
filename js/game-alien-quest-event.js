/* Solar Frontier: Origins – dauerhaftes Alien-Event
 * Freischaltung: Der verrückte Forscher → Ein grauer Tag (crazy_researcher_gray_day)
 * Zwei UFOs fliegen 5 Minuten quer durch System 1; Pause 3–5 Minuten,
 * Geschwindigkeit dynamisch 30–110 px/s. Echtzeit-Timer bleiben gespeichert.
 */
(function () {
  'use strict';

  const EVENT_KEY = 'alienQuestEvent';
  const IMAGE_SRC = 'assets/00003.png';
  const FLIGHT_MS = 5 * 60 * 1000;
  const MIN_GAP_MS = 3 * 60 * 1000;
  const MAX_GAP_MS = 5 * 60 * 1000;
  const SYSTEM_SIZE = 2100;
  const UFO_SIZE = 80;

  let lastSaveAt = 0;
  let lastRenderAt = 0;
  let ufoNodes = [];

  function eventState() {
    if (!state.tasks || typeof state.tasks !== 'object') state.tasks = {};
    if (!state.tasks[EVENT_KEY] || typeof state.tasks[EVENT_KEY] !== 'object') {
      state.tasks[EVENT_KEY] = {
        unlocked: false,
        nextEventAt: 0,
        flightStartAt: 0,
        flightEndAt: 0,
        eventCount: 0
      };
    }
    return state.tasks[EVENT_KEY];
  }

  function randomGap() {
    return MIN_GAP_MS + Math.floor(Math.random() * (MAX_GAP_MS - MIN_GAP_MS + 1));
  }

  function isUnlocked() {
    return !!state.tasks?.completed?.crazy_researcher_gray_day;
  }

  function isSystemOneVisible() {
    const label = document.getElementById('active-solar-system-label');
    const text = String(label?.textContent || '').toLowerCase();
    const map = document.getElementById('solar-system');
    return (!text || text.includes('sonnensystem 1') || text.includes('unser')) &&
      !map?.classList.contains('system2-expanded');
  }

  function save() {
    try {
      if (typeof saveGame === 'function') saveGame(false);
    } catch (error) {
      console.warn('Alien-Event konnte nicht gespeichert werden:', error);
    }
  }

  function createUfoNode(index) {
    const image = document.createElement('img');
    image.src = IMAGE_SRC;
    image.alt = '';
    image.width = UFO_SIZE;
    image.height = UFO_SIZE;
    image.draggable = false;
    image.className = 'sfo-alien-ufo';
    image.dataset.alienUfo = String(index);
    image.setAttribute('aria-hidden', 'true');
    return image;
  }

  function clearUfos() {
    ufoNodes.forEach(node => node.remove());
    ufoNodes = [];
  }

  function ensureUfos(map) {
    if (ufoNodes.length === 2 && ufoNodes.every(node => node.isConnected && node.parentElement === map)) return;
    clearUfos();
    ufoNodes = [createUfoNode(1), createUfoNode(2)];
    ufoNodes.forEach(node => map.appendChild(node));
  }

  // Deterministische Zufallsfolge: Positionen und Geschwindigkeitswechsel lassen
  // sich aus dem gespeicherten Flugstart auch nach einem Reload rekonstruieren.
  function seededRandom(seed) {
    let value = (Number(seed) >>> 0) || 1;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function simulateUfo(index, elapsedMs, flightStartAt) {
    const random = seededRandom((Number(flightStartAt) + index * 7919) >>> 0);
    const width = SYSTEM_SIZE;
    const height = SYSTEM_SIZE;
    let x = random() * width;
    let y = random() * height;
    let angle = random() * Math.PI * 2;
    let remaining = Math.max(0, elapsedMs) / 1000;

    // Die Flugrichtung wird gelegentlich leicht angepasst, die Geschwindigkeit
    // wechselt alle 3–8 Sekunden zufällig zwischen 30 und 110 Pixeln/Sekunde.
    while (remaining > 0) {
      const segmentSeconds = 3 + random() * 5;
      const seconds = Math.min(remaining, segmentSeconds);
      const speed = 30 + random() * 80;
      angle += (random() - 0.5) * 0.9;
      x += Math.cos(angle) * speed * seconds;
      y += Math.sin(angle) * speed * seconds;

      // UFOs fliegen ohne Kollisionen quer durch die Karte und kommen an
      // der gegenüberliegenden Kante wieder hinein.
      x = ((x % width) + width) % width;
      y = ((y % height) + height) % height;
      remaining -= seconds;
    }
    return { x, y, angle };
  }

  function updatePositions(now, event) {
    const map = document.getElementById('solar-system');
    if (!map || !isSystemOneVisible()) {
      clearUfos();
      return;
    }
    ensureUfos(map);
    const elapsed = Math.max(0, now - Number(event.flightStartAt));

    ufoNodes.forEach((node, index) => {
      const position = simulateUfo(index, elapsed, event.flightStartAt);
      node.style.left = `${position.x}px`;
      node.style.top = `${position.y}px`;
      node.style.transform = `rotate(${position.angle}rad)`;
    });
  }

  function tick() {
    const now = Date.now();
    const event = eventState();

    if (isUnlocked() && !event.unlocked) {
      event.unlocked = true;
      event.nextEventAt = now + randomGap();
      event.flightStartAt = 0;
      event.flightEndAt = 0;
      save();
    }

    if (!isUnlocked()) {
      // Der frühere Start über „Die Suche“ gilt nicht mehr.
      // Bereits gespeicherte Freischaltungen werden bis „Ein grauer Tag“ zurückgesetzt.
      if (event.unlocked || event.nextEventAt || event.flightStartAt || event.flightEndAt) {
        event.unlocked = false;
        event.nextEventAt = 0;
        event.flightStartAt = 0;
        event.flightEndAt = 0;
        save();
      }
      clearUfos();
      return;
    }

    // Aktive Flüge laufen anhand absoluter Echtzeit-Zeitstempel auch dann weiter,
    // wenn der Browser geschlossen oder im Hintergrund war.
    if (event.flightStartAt > 0 && event.flightEndAt > now) {
      updatePositions(now, event);
    } else {
      clearUfos();
      if (event.flightStartAt > 0 && event.flightEndAt <= now) {
        event.flightStartAt = 0;
        event.flightEndAt = 0;
        event.nextEventAt = now + randomGap();
      }

      if (!event.flightStartAt && Number(event.nextEventAt) > 0 && now >= Number(event.nextEventAt)) {
        // Das Ereignis begann auch während der Abwesenheit zum gespeicherten
        // Termin. Beim Wiedereinstieg wird daher nur die echte Restflugzeit gezeigt.
        event.flightStartAt = Number(event.nextEventAt);
        event.flightEndAt = event.flightStartAt + FLIGHT_MS;
        event.eventCount = Math.max(0, Number(event.eventCount) || 0) + 1;
        if (event.flightEndAt > now) {
          updatePositions(now, event);
        } else {
          // Flug komplett verpasst: nicht nachträglich abspielen, sondern
          // den nächsten zufälligen Echtzeit-Abstand ab jetzt planen.
          event.flightStartAt = 0;
          event.flightEndAt = 0;
          event.nextEventAt = now + randomGap();
        }
      }
    }

    if (now - lastSaveAt >= 5000) {
      lastSaveAt = now;
      save();
    }
  }

  function start() {
    if (window.__sfoAlienQuestEventStarted) return;
    window.__sfoAlienQuestEventStarted = true;
    tick();
    window.setInterval(tick, 250);
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) tick();
      else save();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
