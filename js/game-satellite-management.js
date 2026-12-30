/* Solar Frontier: Origins – zentraler Einstieg zur Satellitenverwaltung.
 * Die vorhandene Satellitenproduktion und der Satellitenbestand werden weiterverwendet.
 * Dieses Modul stellt den eigenen Menüpunkt bereit und öffnet dasselbe Verwaltungsfenster
 * unabhängig davon, ob das Satellitenzentrum bereits fertiggestellt wurde.
 */
(function () {
  'use strict';

  function openSatelliteManagement() {
    const menu = document.getElementById('main-menu');
    if (menu) menu.hidden = true;
    const panel = document.getElementById('satellite-center-panel');
    if (!panel) return;
    ['#unique-buildings-panel', '#research-hq-panel', '#rocket-silo-panel', '#tasks-panel', '#colonists-panel', '#research-panel', '#economy-panel', '#market-panel', '#flight-center-panel'].forEach(selector => {
      const other = document.querySelector(selector);
      if (other) other.hidden = true;
    });
    panel.hidden = false;
    const root = document.getElementById('satellite-center-window');
    try {
      const satelliteCenter = window.SolarFrontierSatelliteCenter;
      if (satelliteCenter && typeof satelliteCenter.open === 'function') {
        satelliteCenter.open();
        // Zweiter expliziter Render-Aufruf: Das Vollbildfenster darf nicht mit leerem
        // Inhaltsbereich geöffnet bleiben, falls ein vorheriger Fokus-Guard blockiert.
        if (typeof satelliteCenter.render === 'function') satelliteCenter.render();
      } else if (root) {
        root.innerHTML = '<section class="unique-building-card"><h3>Satellitenverwaltung konnte nicht geladen werden</h3><p>Die Verwaltungsfunktion wurde beim Start nicht registriert. Bitte Seite neu laden. Deine Spielstände wurden nicht verändert.</p></section>';
      }
      if (root && !root.innerHTML.trim()) {
        root.innerHTML = '<section class="unique-building-card"><h3>Satellitenverwaltung ohne Inhalt</h3><p>Die Anzeige wurde geöffnet, aber es wurden keine Verwaltungsdaten ausgegeben. Bitte Seite neu laden. Deine Spielstände wurden nicht verändert.</p></section>';
      }
    } catch (error) {
      console.error('Satellitenverwaltung konnte nicht gerendert werden:', error);
      if (root) root.innerHTML = '<section class="unique-building-card"><h3>Fehler beim Laden der Satellitenverwaltung</h3><p>Beim Aufbau der Anzeige ist ein Fehler aufgetreten. Bitte Seite neu laden. Deine Spielstände wurden nicht verändert.</p></section>';
    }
  }

  const MODULE_SATELLITE_COSTS = Object.freeze({ steel: 2000, glass: 300, chips: 200, graphite: 200 });
  const MODULE_SATELLITE_BUILD_MS = 4 * 60 * 60 * 1000;
  const MODULE_SATELLITE_STORAGE_CAPACITY = 100;

  function startModuleSatelliteProduction({ center, gameNow, getPlanetStorage, saveGame, render, notify, fmt }) {
    if (!center?.built) return;
    if (center.moduleProductionCompletesAt > gameNow()) return notify('Ein Modulsatellit befindet sich bereits in Produktion.', false);
    if (center.storedModule >= MODULE_SATELLITE_STORAGE_CAPACITY) return notify('Das Modulsatellitenlager ist voll. Maximal 100 Satelliten.', false);
    const storage = getPlanetStorage('earth');
    const missing = Object.entries(MODULE_SATELLITE_COSTS).filter(([key, amount]) => Number(storage[key] || 0) < amount);
    if (missing.length) {
      const names = { steel: 'Stahl', glass: 'Glas', chips: 'Chips', graphite: 'Graphit' };
      return notify(`Nicht genügend Rohstoffe. Es fehlen: ${missing.map(([key, amount]) => `${fmt(amount - Number(storage[key] || 0))} t ${names[key]}`).join(', ')}.`, false);
    }
    for (const [key, amount] of Object.entries(MODULE_SATELLITE_COSTS)) storage[key] = Number(storage[key] || 0) - amount;
    const now = gameNow();
    center.moduleProductionStartedAt = now;
    center.moduleProductionCompletesAt = now + MODULE_SATELLITE_BUILD_MS;
    saveGame(false);
    render();
    notify('Modulsatellit in Produktion. Fertigstellung in 4 Ingame-Stunden.');
  }

  function processModuleProduction(center, now, notify) {
    if (!center || !(center.moduleProductionCompletesAt > 0 && center.moduleProductionCompletesAt <= now)) return false;
    if (center.storedModule < MODULE_SATELLITE_STORAGE_CAPACITY) center.storedModule += 1;
    center.moduleProductionStartedAt = 0;
    center.moduleProductionCompletesAt = 0;
    notify('Modulsatellit fertiggestellt und im Satellitenlager eingelagert.');
    return true;
  }

  function renderModuleProductionSection(center, gameNow, formatGameDuration) {
    const now = gameNow();
    return `
      <h3>🧩 Modulsatellit bauen</h3>
      <p>2.000 t Stahl · 300 t Glas · 200 t Chips · 200 t Graphit · Bauzeit 4 Ingame-Stunden</p>
      <p class="hint">Lager: ${center.storedModule} / ${MODULE_SATELLITE_STORAGE_CAPACITY}</p>
      ${center.moduleProductionCompletesAt > now ? `<p class="hint">Modulsatellit in Produktion · noch ${formatGameDuration(center.moduleProductionCompletesAt - now)}</p>` : '<p class="hint">Derzeit kein Modulsatellit in Produktion.</p>'}
      <button type="button" class="primary-button" data-start-module-satellite ${center.moduleProductionCompletesAt > now || center.storedModule >= MODULE_SATELLITE_STORAGE_CAPACITY ? 'disabled' : ''}>Modulsatellit bauen</button>
    `;
  }

  window.SolarFrontierSatelliteManagement = Object.assign(window.SolarFrontierSatelliteManagement || {}, {
    startModuleSatelliteProduction,
    processModuleProduction,
    renderModuleProductionSection
  });

  function setup() {
    const button = document.getElementById('satellite-management-button');
    if (button && !button.dataset.satelliteManagementBound) {
      button.dataset.satelliteManagementBound = 'true';
      button.addEventListener('click', openSatelliteManagement);
    }
    const close = document.getElementById('satellite-center-close');
    if (close && !close.dataset.satelliteManagementBound) {
      close.dataset.satelliteManagementBound = 'true';
      close.addEventListener('click', () => {
        const panel = document.getElementById('satellite-center-panel');
        if (panel) panel.hidden = true;
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, { once: true });
  else setup();
})();
