/* Solar Frontier: Origins – dauerhaftes Alien-Event
 * Freischaltung: Der verrückte Forscher → Ein grauer Tag (crazy_researcher_gray_day)
 * Echtzeit-Timer werden als Zeitstempel im normalen Spielstand gespeichert.
 */
(function () {
  'use strict';

  const EVENT_KEY = 'alienQuestEvent';
  const IMAGE_SRC = 'assets/00003.png';
  const FLIGHT_MS = 5 * 60 * 1000;
  const MIN_GAP_MS = 10 * 60 * 1000;
  const MAX_GAP_MS = 40 * 60 * 1000;
  const SYSTEM_SIZE = 2100;
  const UFO_SIZE = 70;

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

  function updatePositions(now, event) {
    const map = document.getElementById('solar-system');
    if (!map || !isSystemOneVisible()) {
      clearUfos();
      return;
    }
    const duration = Math.max(1, Number(event.flightEndAt) - Number(event.flightStartAt));
    const progress = Math.max(0, Math.min(1, (now - Number(event.flightStartAt)) / duration));
    ensureUfos(map);

    ufoNodes.forEach((node, index) => {
      const reverse = index === 1;
      const x = reverse
        ? (SYSTEM_SIZE + UFO_SIZE) - progress * (SYSTEM_SIZE + UFO_SIZE * 2)
        : -UFO_SIZE + progress * (SYSTEM_SIZE + UFO_SIZE * 2);
      const baseY = index === 0 ? 760 : 1190;
      const drift = Math.sin(progress * Math.PI * 2 + index * 1.7) * 115;
      const y = baseY + drift;
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
      node.style.transform = reverse ? 'scaleX(-1)' : 'none';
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
