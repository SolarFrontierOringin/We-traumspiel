/* Solar Frontier: Origins 1.1.1 – Einzigartige Gebäude / Hauptquartier Forschung */
(() => {
  'use strict';

  const DEPARTMENTS = [
    { id: 'nuclear', title: 'Forscher für Nukleartechnik', description: 'Kernenergie, Kernreaktoren und zukünftige Nuklearforschung' },
    { id: 'space', title: 'Forscher für Weltraumtechnik', description: 'Raketen, Antriebe und Raumfahrt' },
    { id: 'atmosphere', title: 'Forscher für Atmosphärenwissenschaft', description: 'Atmosphäre, Klimaforschung und Terraforming' },
    { id: 'probes', title: 'Forscher für Sondentechnik', description: 'Planetensonden und Erkundung' }
  ];
  const DAY_MS = 24 * 60 * 60 * 1000;
  const WAGE_PER_RESEARCHER_DAY = 120;
  const TRAINING_MS = 2 * DAY_MS;
  let lastObservedGameTime = 0;

  function ensureHQ() {
    if (!state.uniqueBuildings || typeof state.uniqueBuildings !== 'object') state.uniqueBuildings = {};
    let hq = state.uniqueBuildings.researchHQ;
    if (!hq || typeof hq !== 'object') {
      hq = state.uniqueBuildings.researchHQ = {};
    }
    hq.built = Boolean(hq.built);
    hq.everBuilt = Boolean(hq.everBuilt || hq.built);
    hq.researchers = Math.max(0, Math.floor(Number(hq.researchers) || 0));
    if (!Array.isArray(hq.trainingQueue)) hq.trainingQueue = [];
    if (!hq.departments || typeof hq.departments !== 'object') hq.departments = {};
    if (!hq.active || typeof hq.active !== 'object') hq.active = {};
    for (const department of DEPARTMENTS) {
      hq.departments[department.id] = Math.max(0, Math.floor(Number(hq.departments[department.id]) || 0));
      hq.active[department.id] = Boolean(hq.active[department.id]);
    }
    hq.lastSalaryDay = Math.max(0, Math.floor(Number(hq.lastSalaryDay) || 0));
    hq.unpaidWages = Math.max(0, Number(hq.unpaidWages) || 0);
    return hq;
  }

  const SILO_COSTS = { steel: 19000, buildingMaterials: 22000, glass: 6000, electronics: 2000, chips: 7000 };
  const NUCLEAR_ROCKET_COSTS = { steel: 15000, graphite: 3000, uranium: 2000, buildingMaterials: 10000, chips: 1000, microchip: 500, electronics: 1500 };
  const NUCLEAR_ROCKET_BUILD_MS = 24 * 60 * 60 * 1000;
  const SATELLITE_CENTER_COSTS = { steel: 5000, buildingMaterials: 5000, batteries: 600 };
  const RESEARCH_SATELLITE_COSTS = { steel: 1300, glass: 400, chips: 300 };
  const SATELLITE_CENTER_BUILD_MS = 12 * 60 * 60 * 1000;
  const RESEARCH_SATELLITE_BUILD_MS = 3 * 60 * 60 * 1000;
  const RESEARCH_SATELLITE_FP_PER_SECOND = 0.05;
  const EXPLORATION_SATELLITE_COSTS = { steel: 200, batteries: 100 };
  const EXPLORATION_SATELLITE_RATE_MS = 30 * 60 * 1000;
  const SATELLITE_STORAGE_CAPACITY = 100;
  const SATELLITE_ORBIT_CAPACITY = 40;

  const INTERSTELLAR_WERFT_COSTS = {
    steel: 20000,
    buildingMaterials: 20000,
    glass: 10000,
    chips: 5000,
    microchip: 3000
  };
  const INTERSTELLAR_WERFT_BUILD_MS = 2 * 60 * 60 * 1000;

  function ensureInterstellarWerft() {
    if (!state.uniqueBuildings || typeof state.uniqueBuildings !== 'object') state.uniqueBuildings = {};
    let werft = state.uniqueBuildings.interstellarWerft;
    if (!werft || typeof werft !== 'object') werft = state.uniqueBuildings.interstellarWerft = {};
    werft.built = Boolean(werft.built);
    werft.everBuilt = Boolean(werft.everBuilt || werft.built);
    werft.constructionStartedAt = Math.max(0, Number(werft.constructionStartedAt) || 0);
    werft.constructionCompletesAt = Math.max(0, Number(werft.constructionCompletesAt) || 0);

    // Fertigstellung läuft ausschließlich über die bestehende lokale Spieluhr.
    if (!werft.built && werft.constructionCompletesAt > 0 && gameNow() >= werft.constructionCompletesAt) {
      werft.built = true;
      werft.everBuilt = true;
      werft.constructionStartedAt = 0;
      werft.constructionCompletesAt = 0;
      saveGame(false);
      notify('Die Interstellare Werft auf Nivaris ist fertiggestellt.');
    }
    return werft;
  }

  function buildInterstellarWerft() {
    const werft = ensureInterstellarWerft();
    if (werft.built || werft.everBuilt || werft.constructionCompletesAt > 0) {
      return notify('Die Interstellare Werft kann pro Spielstand nur einmal errichtet werden.', false);
    }
    if (!bodies.nivaris) return notify('Nivaris wurde in diesem Spielstand nicht gefunden.', false);

    const storage = getPlanetStorage('nivaris');
    const resourceNames = {
      steel: 'Stahl',
      buildingMaterials: 'Baustoffe',
      glass: 'Glas',
      chips: 'Chips',
      microchip: 'MikroChips'
    };
    const missing = Object.entries(INTERSTELLAR_WERFT_COSTS)
      .filter(([key, amount]) => Number(storage[key] || 0) < amount);
    if (missing.length) {
      return notify(
        `Auf Nivaris fehlen Bauressourcen: ${missing.map(([key, amount]) =>
          `${fmt(amount - Number(storage[key] || 0))} t ${resourceNames[key]}`).join(', ')}.`,
        false
      );
    }

    for (const [key, amount] of Object.entries(INTERSTELLAR_WERFT_COSTS)) {
      storage[key] = Number(storage[key] || 0) - amount;
    }
    const now = gameNow();
    werft.constructionStartedAt = now;
    werft.constructionCompletesAt = now + INTERSTELLAR_WERFT_BUILD_MS;
    werft.everBuilt = true;
    saveGame(false);
    renderUniqueBuildings();
    notify('Bau der Interstellaren Werft auf Nivaris gestartet. Bauzeit: 2 Ingame-Stunden.');
  }

  function ensureSilo() {
    if (!state.uniqueBuildings || typeof state.uniqueBuildings !== 'object') state.uniqueBuildings = {};
    let silo = state.uniqueBuildings.rocketSilo;
    if (!silo || typeof silo !== 'object') silo = state.uniqueBuildings.rocketSilo = {};
    silo.built = Boolean(silo.built);
    silo.everBuilt = Boolean(silo.everBuilt || silo.built);
    silo.rocketStock = Math.max(0, Math.floor(Number(silo.rocketStock) || 0));
    if (!Array.isArray(silo.rocketQueue)) silo.rocketQueue = [];
    silo.rocketProductionStartedAt = Math.max(0, Number(silo.rocketProductionStartedAt) || 0);
    silo.rocketProductionCompletesAt = Math.max(0, Number(silo.rocketProductionCompletesAt) || 0);
    return silo;
  }

  function ensureSatelliteCenter() {
    if (!state.uniqueBuildings || typeof state.uniqueBuildings !== 'object') state.uniqueBuildings = {};
    let center = state.uniqueBuildings.satelliteCenter;
    if (!center || typeof center !== 'object') center = state.uniqueBuildings.satelliteCenter = {};
    center.built = Boolean(center.built);
    center.everBuilt = Boolean(center.everBuilt || center.built);
    center.constructionStartedAt = Math.max(0, Number(center.constructionStartedAt) || 0);
    center.constructionCompletesAt = Math.max(0, Number(center.constructionCompletesAt) || 0);
    center.productionStartedAt = Math.max(0, Number(center.productionStartedAt) || 0);
    center.productionCompletesAt = Math.max(0, Number(center.productionCompletesAt) || 0);
    center.stored = Math.min(SATELLITE_STORAGE_CAPACITY, Math.max(0, Math.floor(Number(center.stored) || 0)));
    center.storedExploration = Math.min(SATELLITE_STORAGE_CAPACITY, Math.max(0, Math.floor(Number(center.storedExploration) || 0)));
    center.storedModule = Math.min(SATELLITE_STORAGE_CAPACITY, Math.max(0, Math.floor(Number(center.storedModule) || 0)));
    center.storedMirror = Math.min(SATELLITE_STORAGE_CAPACITY, Math.max(0, Math.floor(Number(center.storedMirror) || 0)));
    center.moduleProductionStartedAt = Math.max(0, Number(center.moduleProductionStartedAt) || 0);
    center.moduleProductionCompletesAt = Math.max(0, Number(center.moduleProductionCompletesAt) || 0);
    center.mirrorProductionStartedAt = Math.max(0, Number(center.mirrorProductionStartedAt) || 0);
    center.mirrorProductionCompletesAt = Math.max(0, Number(center.mirrorProductionCompletesAt) || 0);
    center.explorationProductionStartedAt = Math.max(0, Number(center.explorationProductionStartedAt) || 0);
    center.explorationProductionCompletesAt = Math.max(0, Number(center.explorationProductionCompletesAt) || 0);
    if (!Array.isArray(center.satelliteBuildQueue)) center.satelliteBuildQueue = [];
    if (!center.satelliteActiveBuild || typeof center.satelliteActiveBuild !== 'object') {
      center.satelliteActiveBuild = null;
      // Bereits bezahlte ältere Einzelproduktionen verlustfrei in eine gemeinsame Warteschlange übernehmen.
      const legacy = [
        { type: 'research', startedAt: center.productionStartedAt, completesAt: center.productionCompletesAt },
        { type: 'exploration', startedAt: center.explorationProductionStartedAt, completesAt: center.explorationProductionCompletesAt },
        { type: 'module', startedAt: center.moduleProductionStartedAt, completesAt: center.moduleProductionCompletesAt },
        { type: 'mirror', startedAt: center.mirrorProductionStartedAt, completesAt: center.mirrorProductionCompletesAt }
      ].filter(item => item.completesAt > 0).sort((a, b) => a.completesAt - b.completesAt);
      if (legacy.length) {
        const first = legacy.shift();
        center.satelliteActiveBuild = { type: first.type, startedAt: first.startedAt || 0, completesAt: first.completesAt, paid: true };
        for (const item of legacy) center.satelliteBuildQueue.push({ type: item.type, paid: true, durationMs: Math.max(1, item.completesAt - (item.startedAt || 0)) });
      }
      center.productionStartedAt = center.productionCompletesAt = 0;
      center.explorationProductionStartedAt = center.explorationProductionCompletesAt = 0;
      center.moduleProductionStartedAt = center.moduleProductionCompletesAt = 0;
      center.mirrorProductionStartedAt = center.mirrorProductionCompletesAt = 0;
    }
    center.satelliteBuildQueue = center.satelliteBuildQueue.filter(item => item && ['research', 'exploration', 'module', 'mirror'].includes(item.type)).slice(0, 10);
    return center;
  }

  function buildSatelliteCenter() {
    const center = ensureSatelliteCenter();
    if (center.built || center.constructionCompletesAt > 0) return;
    const storage = getPlanetStorage('earth');
    const missing = Object.entries(SATELLITE_CENTER_COSTS).filter(([key, amount]) => Number(storage[key] || 0) < amount);
    if (missing.length) {
      const names = { steel: 'Stahl', buildingMaterials: 'Baustoffe', batteries: 'Batterien' };
      return notify(`Nicht genügend Bauressourcen. Es fehlen: ${missing.map(([key, amount]) => `${fmt(amount - Number(storage[key] || 0))} t ${names[key]}`).join(', ')}.`, false);
    }
    for (const [key, amount] of Object.entries(SATELLITE_CENTER_COSTS)) storage[key] = Number(storage[key] || 0) - amount;
    const now = gameNow();
    center.constructionStartedAt = now;
    center.constructionCompletesAt = now + SATELLITE_CENTER_BUILD_MS;
    center.everBuilt = true;
    saveGame(false);
    renderUniqueBuildings();
    notify('Satellitenzentrum im Bau. Fertigstellung in 12 Ingame-Stunden.');
  }

  function demolishSatelliteCenter() {
    const center = ensureSatelliteCenter();
    if (!center.built) return;
    if (center.stored > 0 || center.storedExploration > 0 || center.storedModule > 0 || center.satelliteActiveBuild || center.satelliteBuildQueue.length > 0 || center.productionCompletesAt > 0 || center.explorationProductionCompletesAt > 0 || center.moduleProductionCompletesAt > 0) {
      return notify('Das Satellitenzentrum kann nicht abgerissen werden, solange Satelliten gelagert, in Produktion oder in der Bauwarteschlange sind. Bitte zuerst alles abschließen und die Lager leeren.', false);
    }
    if (!confirm('Satellitenzentrum wirklich abreißen? Du erhältst 75 % der Baukosten zurück. Stationierte Satelliten bleiben in ihren Orbits.')) return;
    const storage = getPlanetStorage('earth');
    for (const [key, amount] of Object.entries(SATELLITE_CENTER_COSTS)) storage[key] = Number(storage[key] || 0) + Math.floor(amount * 0.75);
    center.built = false;
    center.everBuilt = false;
    center.constructionStartedAt = 0;
    center.constructionCompletesAt = 0;
    saveGame(false);
    renderUniqueBuildings();
    notify('Satellitenzentrum abgerissen. 75 % der Baukosten wurden erstattet.');
  }

  const SATELLITE_BUILD_TYPES = Object.freeze({
    research: { label: 'Forschungssatellit', storageKey: 'stored', duration: RESEARCH_SATELLITE_BUILD_MS, costs: RESEARCH_SATELLITE_COSTS },
    exploration: { label: 'Entdeckungssatellit', storageKey: 'storedExploration', duration: RESEARCH_SATELLITE_BUILD_MS, costs: EXPLORATION_SATELLITE_COSTS },
    module: { label: 'Modulsatellit', storageKey: 'storedModule', duration: 4 * 60 * 60 * 1000, costs: { steel: 2000, glass: 300, chips: 200, graphite: 200 } },
    mirror: { label: 'Sonnenspiegel', storageKey: 'storedMirror', duration: 2 * 60 * 60 * 1000, costs: { steel: 2000, chips: 500, microchips: 100 } }
  });
  const SATELLITE_BUILD_QUEUE_LIMIT = 10;

  function setLegacySatelliteTimer(center, type, startedAt, completesAt) {
    const map = {
      research: ['productionStartedAt', 'productionCompletesAt'],
      exploration: ['explorationProductionStartedAt', 'explorationProductionCompletesAt'],
      module: ['moduleProductionStartedAt', 'moduleProductionCompletesAt'],
      mirror: ['mirrorProductionStartedAt', 'mirrorProductionCompletesAt']
    };
    for (const [key, pair] of Object.entries(map)) {
      center[pair[0]] = key === type ? startedAt : 0;
      center[pair[1]] = key === type ? completesAt : 0;
    }
  }

  function beginSatelliteBuild(center, type, now, durationMs) {
    const definition = SATELLITE_BUILD_TYPES[type];
    const duration = Math.max(1, Number(durationMs) || definition.duration);
    center.satelliteActiveBuild = { type, startedAt: now, completesAt: now + duration, paid: true };
    setLegacySatelliteTimer(center, type, now, now + duration);
  }

  function enqueueSatelliteBuild(type) {
    const center = ensureSatelliteCenter();
    const definition = SATELLITE_BUILD_TYPES[type];
    if (!definition || !center.built) return;
    if (center.satelliteBuildQueue.length >= SATELLITE_BUILD_QUEUE_LIMIT) {
      return notify('Die Bauwarteschlange ist voll. Maximal 10 Satelliten können warten.', false);
    }
    const queuedOfType = center.satelliteBuildQueue.filter(item => item.type === type).length +
      (center.satelliteActiveBuild?.type === type ? 1 : 0);
    if (Number(center[definition.storageKey] || 0) + queuedOfType >= SATELLITE_STORAGE_CAPACITY) {
      return notify(`Lager und Bauwarteschlange für ${definition.label} sind bereits ausgelastet.`, false);
    }
    const storage = getPlanetStorage('earth');
    const missing = Object.entries(definition.costs).filter(([key, amount]) => Number(storage[key] || 0) < amount);
    if (missing.length) {
      const names = { steel: 'Stahl', glass: 'Glas', chips: 'Chips', microchips: 'Microchips', batteries: 'Batterien', graphite: 'Graphit' };
      return notify(`Nicht genügend Rohstoffe für ${definition.label}. Es fehlen: ${missing.map(([key, amount]) => `${fmt(amount - Number(storage[key] || 0))} t ${names[key] || key}`).join(', ')}.`, false);
    }
    for (const [key, amount] of Object.entries(definition.costs)) storage[key] = Number(storage[key] || 0) - amount;
    if (center.satelliteActiveBuild) {
      center.satelliteBuildQueue.push({ type, paid: true, durationMs: definition.duration });
      notify(`${definition.label} wurde auf Warteschlangenplatz ${center.satelliteBuildQueue.length} eingereiht.`);
    } else {
      beginSatelliteBuild(center, type, gameNow(), definition.duration);
      notify(`${definition.label} wird jetzt gebaut.`);
    }
    saveGame(false);
    renderSatelliteCenterWindow();
  }

  function processSatelliteBuildQueue(center, now) {
    let changed = false;
    let completed = 0;
    while (center.satelliteActiveBuild && center.satelliteActiveBuild.completesAt <= now && completed < 11) {
      const active = center.satelliteActiveBuild;
      const definition = SATELLITE_BUILD_TYPES[active.type];
      if (definition && Number(center[definition.storageKey] || 0) < SATELLITE_STORAGE_CAPACITY) {
        center[definition.storageKey] = Number(center[definition.storageKey] || 0) + 1;
        notify(`${definition.label} fertiggestellt und im Satellitenlager eingelagert.`);
      } else if (definition) {
        notify(`${definition.label} fertiggestellt, aber das Lager ist voll. Bitte Lagerplatz schaffen.`, false);
      }
      center.satelliteActiveBuild = null;
      setLegacySatelliteTimer(center, null, 0, 0);
      changed = true;
      completed++;
      const next = center.satelliteBuildQueue.shift();
      if (next) beginSatelliteBuild(center, next.type, active.completesAt, next.durationMs);
    }
    return changed;
  }

  function startResearchSatelliteProduction() {
    enqueueSatelliteBuild('research');
  }

  function startExplorationSatelliteProduction() {
    enqueueSatelliteBuild('exploration');
  }

  function satelliteBodies() {
    return Object.entries(bodies).filter(([id, body]) => id !== 'sun' && body && typeof body === 'object')
      .map(([id, body]) => ({ id, body }));
  }

  // Einheitliche Anzeige der Satelliten-FP-Produktion für das Forschungsfenster.
  window.getSatelliteResearchPointProduction = function getSatelliteResearchPointProduction() {
    const count = satelliteBodies().reduce((sum, item) =>
      sum + (Array.isArray(item.body.orbitSatellites)
        ? item.body.orbitSatellites.filter(satellite => satellite?.type === 'researchSatellite').length
        : 0), 0);
    return count * RESEARCH_SATELLITE_FP_PER_SECOND;
  };

  function stationResearchSatellites(planetId, requested) {
    const center = ensureSatelliteCenter();
    const amount = Math.max(1, Math.floor(Number(requested) || 1));
    const target = satelliteBodies().find(item => item.id === planetId)?.body;
    if (!center.built || !target) return;
    if (!Array.isArray(target.orbitSatellites)) target.orbitSatellites = [];
    const available = center.stored;
    const free = Math.max(0, SATELLITE_ORBIT_CAPACITY - target.orbitSatellites.length);
    const moved = Math.min(amount, available, free);
    if (!moved) return notify(free <= 0 ? 'Dieser Planetenorbit ist bereits mit 40 Satelliten belegt.' : 'Keine Forschungssatelliten im Lager verfügbar.', false);
    for (let i = 0; i < moved; i++) target.orbitSatellites.push({
      id: `research-sat-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      orbitId: `ORB-${String(planetId).toUpperCase()}`, name: 'Forschungssatellit', type: 'researchSatellite'
    });
    center.stored -= moved;
    center.lastFpTickAt = gameNow();
    saveGame(false);
    renderSatelliteCenterWindow();
    if (typeof renderInfo === 'function') renderInfo();
    notify(`${moved} Forschungssatellit${moved === 1 ? '' : 'en'} zu ${target.name} stationiert.`);
  }

  function stationExplorationSatellite(planetId, requested) {
    const center = ensureSatelliteCenter();
    const amount = Math.max(1, Math.floor(Number(requested) || 1));
    const target = satelliteBodies().find(item => item.id === planetId)?.body;
    if (!center.built || !target) return;
    if (!Array.isArray(target.orbitSatellites)) target.orbitSatellites = [];
    const free = Math.max(0, SATELLITE_ORBIT_CAPACITY - target.orbitSatellites.length);
    const moved = Math.min(amount, center.storedExploration, free);
    if (!moved) return notify(free <= 0 ? 'Dieser Planetenorbit ist bereits mit 40 Satelliten belegt.' : 'Keine Entdeckungssatelliten im Lager verfügbar.', false);
    for (let i = 0; i < moved; i++) target.orbitSatellites.push({
      id: `exploration-sat-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      orbitId: `ORB-${String(planetId).toUpperCase()}`, name: 'Entdeckungssatellit', type: 'explorationSatellite'
    });
    center.storedExploration -= moved;
    target.explorationLastTickAt = gameNow();
    saveGame(false);
    if (typeof taskProgressUpdate === 'function') taskProgressUpdate();
    renderSatelliteCenterWindow();
    if (typeof renderInfo === 'function' && state.selected === planetId) renderInfo();
    notify(`${moved} Entdeckungssatellit${moved === 1 ? '' : 'en'} zu ${target.name} stationiert.`);
  }

  function destroyExplorationSatellite(planetId, requested = 1) {
    const target = bodies[planetId];
    if (!target || !Array.isArray(target.orbitSatellites)) return;
    const amount = Math.max(1, Math.floor(Number(requested) || 1));
    const indexes = [];
    target.orbitSatellites.forEach((sat, index) => { if (sat?.type === 'explorationSatellite') indexes.push(index); });
    const destroyed = Math.min(amount, indexes.length);
    if (!destroyed) return notify('In diesem Orbit befinden sich keine Entdeckungssatelliten.', false);
    if (!confirm(`${destroyed} Entdeckungssatellit${destroyed === 1 ? '' : 'en'} bei ${target.name} endgültig zerstören? Die Satelliten werden nicht ins Lager zurückgebracht.`)) return;
    for (const index of indexes.slice(0, destroyed).reverse()) target.orbitSatellites.splice(index, 1);
    target.explorationLastTickAt = gameNow();
    saveGame(false);
    if (typeof renderInfo === 'function' && state.selected === planetId) renderInfo();
    renderSatelliteCenterWindow();
    notify(`${destroyed} Entdeckungssatellit${destroyed === 1 ? '' : 'en'} bei ${target.name} zerstört.`);
  }
  window.destroyExplorationSatellite = destroyExplorationSatellite;

  function returnResearchSatellites(planetId, requested) {
    const center = ensureSatelliteCenter();
    const amount = Math.max(1, Math.floor(Number(requested) || 1));
    const target = satelliteBodies().find(item => item.id === planetId)?.body;
    if (!target || !Array.isArray(target.orbitSatellites)) return;
    const indexes = [];
    target.orbitSatellites.forEach((sat, index) => { if (sat?.type === 'researchSatellite') indexes.push(index); });
    const moved = Math.min(amount, indexes.length, SATELLITE_STORAGE_CAPACITY - center.stored);
    if (!moved) return notify(center.stored >= SATELLITE_STORAGE_CAPACITY ? 'Das Satellitenlager ist voll.' : 'In diesem Orbit befinden sich keine Forschungssatelliten.', false);
    for (const index of indexes.slice(0, moved).reverse()) target.orbitSatellites.splice(index, 1);
    center.stored += moved;
    center.lastFpTickAt = gameNow();
    saveGame(false);
    renderSatelliteCenterWindow();
    if (typeof renderInfo === 'function') renderInfo();
    notify(`${moved} Forschungssatellit${moved === 1 ? '' : 'en'} zurück ins Lager gebracht.`);
  }

  function returnExplorationSatellites(planetId, requested) {
    const center = ensureSatelliteCenter();
    const amount = Math.max(1, Math.floor(Number(requested) || 1));
    const target = satelliteBodies().find(item => item.id === planetId)?.body;
    if (!target || !Array.isArray(target.orbitSatellites)) return;
    const indexes = [];
    target.orbitSatellites.forEach((sat, index) => { if (sat?.type === 'explorationSatellite') indexes.push(index); });
    const moved = Math.min(amount, indexes.length, SATELLITE_STORAGE_CAPACITY - center.storedExploration);
    if (!moved) return notify(center.storedExploration >= SATELLITE_STORAGE_CAPACITY ? 'Das Lager für Entdeckungssatelliten ist voll.' : 'In diesem Orbit befinden sich keine Entdeckungssatelliten.', false);
    for (const index of indexes.slice(0, moved).reverse()) target.orbitSatellites.splice(index, 1);
    center.storedExploration += moved;
    target.explorationLastTickAt = gameNow();
    saveGame(false);
    renderSatelliteCenterWindow();
    if (typeof renderInfo === 'function') renderInfo();
    notify(`${moved} Entdeckungssatellit${moved === 1 ? '' : 'en'} zurück ins Lager gebracht.`);
  }

  function stationModuleSatellites(planetId, requested) {
    const center = ensureSatelliteCenter();
    const amount = Math.max(1, Math.floor(Number(requested) || 1));
    const target = satelliteBodies().find(item => item.id === planetId)?.body;
    if (!center.built || !target) return;
    if (!Array.isArray(target.orbitSatellites)) target.orbitSatellites = [];
    const free = Math.max(0, SATELLITE_ORBIT_CAPACITY - target.orbitSatellites.length);
    const moved = Math.min(amount, Number(center.storedModule || 0), free);
    if (!moved) return notify(free <= 0 ? 'Dieser Planetenorbit ist bereits mit 40 Satelliten belegt.' : 'Keine Modulsatelliten im Lager verfügbar.', false);
    for (let i = 0; i < moved; i++) target.orbitSatellites.push({
      id: `module-sat-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      orbitId: `ORB-${String(planetId).toUpperCase()}`,
      name: 'Modulsatellit',
      type: 'moduleSatellite'
    });
    center.storedModule = Math.max(0, Number(center.storedModule || 0) - moved);
    saveGame(false);
    renderSatelliteCenterWindow();
    if (typeof renderInfo === 'function' && state.selected === planetId) renderInfo();
    notify(`${moved} Modulsatellit${moved === 1 ? '' : 'en'} zu ${target.name} stationiert.`);
  }

  function stationMirrorSatellites(planetId, requested) {
    const center = ensureSatelliteCenter();
    const amount = Math.max(1, Math.floor(Number(requested) || 1));
    const target = satelliteBodies().find(item => item.id === planetId)?.body;
    if (!center.built || !target) return;
    if (!Array.isArray(target.orbitSatellites)) target.orbitSatellites = [];
    const free = Math.max(0, SATELLITE_ORBIT_CAPACITY - target.orbitSatellites.length);
    const moved = Math.min(amount, Number(center.storedMirror || 0), free);
    if (!moved) return notify(free <= 0 ? 'Dieser Planetenorbit ist bereits mit 40 Satelliten belegt.' : 'Keine Sonnenspiegel im Lager verfügbar.', false);
    for (let i = 0; i < moved; i++) target.orbitSatellites.push({
      id: `mirror-sat-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      orbitId: `ORB-${String(planetId).toUpperCase()}`,
      name: 'Sonnenspiegel',
      type: 'solarMirrorSatellite'
    });
    center.storedMirror = Math.max(0, Number(center.storedMirror || 0) - moved);
    saveGame(false);
    renderSatelliteCenterWindow();
    if (typeof renderInfo === 'function' && state.selected === planetId) renderInfo();
    notify(`${moved} Sonnenspiegel${moved === 1 ? '' : 'e'} zu ${target.name} stationiert. Temperaturwirkung: +${moved * 10} °C.`);
  }

  function findOrbitSatellite(planetId, satelliteId) {
    const target = bodies[planetId];
    if (!target || !Array.isArray(target.orbitSatellites)) return null;
    const index = target.orbitSatellites.findIndex((sat, i) =>
      String(sat?.id || sat?.satelliteId || `SAT-${planetId}-${i + 1}`) === String(satelliteId)
    );
    return index >= 0 ? { target, satellite: target.orbitSatellites[index], index } : null;
  }

  function returnSingleSatelliteToStorage(planetId, satelliteId) {
    const center = ensureSatelliteCenter();
    const found = findOrbitSatellite(planetId, satelliteId);
    if (!found) return notify('Dieser Satellit wurde nicht gefunden. Bitte die Verwaltung aktualisieren.', false);
    const { target, satellite, index } = found;
    let storageKey;
    let label;
    if (satellite.type === 'researchSatellite') { storageKey = 'stored'; label = 'Forschungssatellit'; }
    else if (satellite.type === 'explorationSatellite') { storageKey = 'storedExploration'; label = 'Entdeckungssatellit'; }
    else if (satellite.type === 'moduleSatellite' || satellite.type === 'modulSatellite') { storageKey = 'storedModule'; label = 'Modulsatellit'; }
    else if (satellite.type === 'solarMirrorSatellite') { storageKey = 'storedMirror'; label = 'Sonnenspiegel'; }
    else return notify('Dieser Satellitentyp kann derzeit nicht ins Lager zurückgeholt werden.', false);
    if (Number(center[storageKey] || 0) >= SATELLITE_STORAGE_CAPACITY) return notify(`Das Lager für ${label} ist voll.`, false);
    target.orbitSatellites.splice(index, 1);
    center[storageKey] = Math.max(0, Number(center[storageKey] || 0)) + 1;
    if (satellite.type === 'researchSatellite') center.lastFpTickAt = gameNow();
    if (satellite.type === 'explorationSatellite') target.explorationLastTickAt = gameNow();
    saveGame(false);
    renderSatelliteCenterWindow();
    if (typeof renderInfo === 'function' && state.selected === planetId) renderInfo();
    notify(`${label} von ${target.name || planetId} ins Lager zurückgeholt.`);
  }

  function destroySingleSatellite(planetId, satelliteId) {
    const found = findOrbitSatellite(planetId, satelliteId);
    if (!found) return notify('Dieser Satellit wurde nicht gefunden. Bitte die Verwaltung aktualisieren.', false);
    const { target, satellite, index } = found;
    const id = String(satellite.id || satellite.satelliteId || satelliteId);
    const name = String(satellite.name || 'Satellit');
    if (!confirm(`${name} (${id}) bei ${target.name || planetId} wirklich endgültig zerstören? Dieser Vorgang kann nicht rückgängig gemacht werden.`)) return;
    target.orbitSatellites.splice(index, 1);
    if (satellite.type === 'researchSatellite') ensureSatelliteCenter().lastFpTickAt = gameNow();
    if (satellite.type === 'explorationSatellite') target.explorationLastTickAt = gameNow();
    saveGame(false);
    renderSatelliteCenterWindow();
    if (typeof renderInfo === 'function' && state.selected === planetId) renderInfo();
    notify(`${name} wurde zerstört.`);
  }

  let selectedSatelliteTargetPlanetId = null;

  function renderSatelliteCenterWindow() {
    const root = document.querySelector('#satellite-center-window');
    if (!root) return;
    const center = ensureSatelliteCenter();
    if (!center.built) {
      root.innerHTML = `<section class="unique-building-card"><h3>🔒 Satellitenverwaltung gesperrt</h3><p>Baue zuerst das einzigartige Gebäude <strong>Satellitenzentrum</strong>. Nach dessen Fertigstellung werden Satellitenproduktion, Versand und Orbit-Verwaltung hier freigeschaltet.</p><p class="hint">Das Satellitenzentrum findest du unter „Einzigartige Gebäude“.</p></section>`;
      return;
    }
    const planetChoices = satelliteBodies();
    const currentSelect = root.querySelector('#satellite-target-planet');
    const previouslySelected = currentSelect?.value || selectedSatelliteTargetPlanetId;
    if (previouslySelected && planetChoices.some(item => item.id === previouslySelected)) {
      selectedSatelliteTargetPlanetId = previouslySelected;
    } else if (!selectedSatelliteTargetPlanetId || !planetChoices.some(item => item.id === selectedSatelliteTargetPlanetId)) {
      selectedSatelliteTargetPlanetId = planetChoices[0]?.id || null;
    }
    const options = planetChoices.map(({ id, body }) => `<option value="${id}">${String(body.name || id)} · ${Array.isArray(body.orbitSatellites) ? body.orbitSatellites.length : 0}/40</option>`).join('');
    const orbitCount = satelliteBodies().reduce((sum, item) => sum + (Array.isArray(item.body.orbitSatellites) ? item.body.orbitSatellites.filter(s => s?.type === 'researchSatellite').length : 0), 0);
    const explorationOrbitCount = satelliteBodies().reduce((sum, item) => sum + (Array.isArray(item.body.orbitSatellites) ? item.body.orbitSatellites.filter(s => s?.type === 'explorationSatellite').length : 0), 0);
    const production = center.productionCompletesAt > gameNow()
      ? `<p class="hint">Forschungssatellit in Produktion · noch ${formatGameDuration(center.productionCompletesAt - gameNow())}</p>`
      : '<p class="hint">Derzeit keine Satellitenproduktion.</p>';
    root.innerHTML = `
      <section class="research-hq-dashboard">
        <div class="research-hq-stats">
          <div><span>Forschungssatelliten im Lager</span><strong>${center.stored} / ${SATELLITE_STORAGE_CAPACITY}</strong></div>
          <div><span>Forschungssatelliten im Orbit</span><strong>${orbitCount}</strong></div>
          <div><span>Entdeckungssatelliten im Lager</span><strong>${center.storedExploration} / ${SATELLITE_STORAGE_CAPACITY}</strong></div>
          <div><span>Entdeckungssatelliten im Orbit</span><strong>${explorationOrbitCount}</strong></div>
          <div><span>Modulsatelliten im Lager</span><strong>${center.storedModule} / ${SATELLITE_STORAGE_CAPACITY}</strong></div>
          <div><span>Sonnenspiegel im Lager</span><strong>${center.storedMirror} / ${SATELLITE_STORAGE_CAPACITY}</strong></div>
          <div><span>Forschungsertrag</span><strong>${(orbitCount * RESEARCH_SATELLITE_FP_PER_SECOND).toFixed(2).replace('.', ',')} FP/s</strong></div>
        </div>
        <h3>🛰️ Forschungssatellit produzieren</h3>
        <p>1.300 t Stahl · 400 t Glas · 300 t Chips · 3 Ingame-Stunden</p>
        ${production}
        <button type="button" class="primary-button" data-start-research-satellite ${center.stored >= SATELLITE_STORAGE_CAPACITY ? 'disabled' : ''}>Forschungssatellit in Bauwarteschlange einreihen</button>
        <h3>🌐 Entdeckungssatellit bauen</h3>
        <p>200 t Stahl · 100 t Batterien · Bauzeit 3 Ingame-Stunden</p>
        <p class="hint">Lager: ${center.storedExploration} / ${SATELLITE_STORAGE_CAPACITY} · Im Orbit: ${explorationOrbitCount}</p>
        ${center.explorationProductionCompletesAt > gameNow() ? `<p class="hint">Entdeckungssatellit in Produktion · noch ${formatGameDuration(center.explorationProductionCompletesAt - gameNow())}</p>` : '<p class="hint">Derzeit kein Entdeckungssatellit in Produktion.</p>'}
        <button type="button" class="primary-button" data-start-exploration-satellite ${center.storedExploration >= SATELLITE_STORAGE_CAPACITY ? 'disabled' : ''}>Entdeckungssatellit in Bauwarteschlange einreihen</button>
        ${window.SolarFrontierSatelliteManagement?.renderModuleProductionSection(center, gameNow, formatGameDuration) || ''}
        <h3>☀️ Sonnenspiegel produzieren</h3>
        <p>2.000 t Stahl · 500 t Chips · 100 t Microchips · Bauzeit 2 Ingame-Stunden</p>
        <p class="hint">Lager: ${center.storedMirror} / ${SATELLITE_STORAGE_CAPACITY}</p>
        ${center.mirrorProductionCompletesAt > gameNow() ? `<p class="hint">Sonnenspiegel in Produktion · noch ${formatGameDuration(center.mirrorProductionCompletesAt - gameNow())}</p>` : '<p class="hint">Derzeit kein Sonnenspiegel in Produktion.</p>'}
        <button type="button" class="primary-button" data-start-mirror-satellite ${center.storedMirror >= SATELLITE_STORAGE_CAPACITY ? 'disabled' : ''}>Sonnenspiegel in Bauwarteschlange einreihen</button>
        <section class="satellite-build-queue">
          <h3>🏗️ Bauwarteschlange · ${center.satelliteBuildQueue.length}/10</h3>
          ${center.satelliteActiveBuild ? `<p class="hint">Aktuell im Bau: <strong>${SATELLITE_BUILD_TYPES[center.satelliteActiveBuild.type]?.label || 'Satellit'}</strong> · noch ${formatGameDuration(Math.max(0, center.satelliteActiveBuild.completesAt - gameNow()))}</p>` : '<p class="hint">Derzeit wird kein Satellit gebaut.</p>'}
          ${center.satelliteBuildQueue.length ? `<ol>${center.satelliteBuildQueue.map((item, index) => `<li><span>${index + 1}. ${SATELLITE_BUILD_TYPES[item.type]?.label || 'Satellit'}</span><small>${formatGameDuration(item.durationMs || SATELLITE_BUILD_TYPES[item.type]?.duration || 0)}</small></li>`).join('')}</ol>` : '<p class="hint">Keine weiteren Satelliten eingeplant.</p>'}
        </section>
        <h3>🪐 Satellitenverwaltung</h3>
        <p class="hint">Jeder Planet besitzt eigene 40 Satellitenplätze – auch wenn mehrere Planeten dieselbe Umlaufbahn teilen.</p>
        <label>Planet auswählen<br><select id="satellite-target-planet">${options}</select></label>
        <label>Anzahl<br><input id="satellite-transfer-count" type="number" min="1" max="20" value="1"></label>
        <div class="satellite-station-strip" aria-label="Satellitentyp zum Stationieren auswählen">
          <button type="button" class="satellite-station-pill" data-station-research-satellites title="Forschungssatellit stationieren" aria-label="Forschungssatellit stationieren"><span>🛰️</span></button>
          <button type="button" class="satellite-station-pill" data-station-exploration-satellite title="Entdeckungssatellit stationieren" aria-label="Entdeckungssatellit stationieren"><span>🌐</span></button>
          <button type="button" class="satellite-station-pill" data-station-module-satellite title="Modulsatellit stationieren" aria-label="Modulsatellit stationieren"><span>🧩</span></button>
          <button type="button" class="satellite-station-pill" data-station-mirror-satellite title="Sonnenspiegel stationieren · +10 °C" aria-label="Sonnenspiegel stationieren"><span>☀️</span></button>
        </div>
        <h3>📡 Satelliten im Einsatz</h3>
        <p class="hint">Alle stationierten Satelliten mit ihrer eindeutigen ID und ihrem aktuellen Standort. Du kannst jeden Satelliten einzeln zurückholen oder zerstören.</p>
        <div class="satellite-registry-list">${satelliteBodies().flatMap(({id, body}) => (Array.isArray(body.orbitSatellites) ? body.orbitSatellites : []).map((sat, index) => {
          const satelliteId = String(sat.id || sat.satelliteId || `SAT-${id}-${index + 1}`);
          const satelliteName = String(sat.name || 'Satellit');
          const typeLabel = sat.type === 'researchSatellite' ? 'Forschungssatellit' : sat.type === 'explorationSatellite' ? 'Entdeckungssatellit' : (sat.type === 'moduleSatellite' || sat.type === 'modulSatellite') ? 'Modulsatellit' : sat.type === 'solarMirrorSatellite' ? 'Sonnenspiegel' : String(sat.type || 'Satellit');
          const returnable = ['researchSatellite', 'explorationSatellite', 'moduleSatellite', 'modulSatellite', 'solarMirrorSatellite'].includes(sat.type);
          return `<article class="satellite-registry-card">
            <div class="satellite-registry-card-head"><strong>🛰️ ${satelliteName}</strong><span>${typeLabel}</span></div>
            <div class="satellite-registry-id"><span>ID</span><code>${satelliteId}</code></div>
            <div class="satellite-registry-location"><span>Aktueller Standort</span><strong>📍 ${String(body.name || id)}</strong><small>${String(sat.orbitId || `ORB-${String(id).toUpperCase()}`)}</small></div>
            <div class="satellite-registry-actions">
              <button type="button" class="secondary-button" data-return-single-satellite data-planet-id="${id}" data-satellite-id="${satelliteId}" ${returnable ? '' : 'disabled'}>↩ Ins Lager holen</button>
              <button type="button" class="danger-button" data-destroy-single-satellite data-planet-id="${id}" data-satellite-id="${satelliteId}">🗑 Zerstören</button>
            </div>
            ${returnable ? '' : '<small class="hint">Für diesen Satellitentyp ist das Zurückholen ins Lager noch nicht verfügbar.</small>'}
          </article>`;
        })).join('') || '<p class="hint">Noch keine Satelliten in einem Planetenorbit.</p>'}</div>
      </section>`;
    const planetSelect = root.querySelector('#satellite-target-planet');
    if (planetSelect) {
      planetSelect.value = selectedSatelliteTargetPlanetId || '';
      planetSelect.addEventListener('change', () => {
        selectedSatelliteTargetPlanetId = planetSelect.value;
      });
    }
  }

  function formatGameDuration(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours} h ${minutes} min ${seconds} s`;
  }

  function buildRocketSilo() {
    const silo = ensureSilo();
    if (silo.built) return;
    const storage = getPlanetStorage('earth');
    const missing = Object.entries(SILO_COSTS).filter(([key, amount]) => Number(storage[key] || 0) < amount);
    if (missing.length) {
      const parts = missing.map(([key, amount]) => {
        const names = { steel: 'Stahl', buildingMaterials: 'Baustoffe', glass: 'Glas', electronics: 'Elektronik', chips: 'Chips' };
        return `${fmt(amount - Number(storage[key] || 0))} t ${names[key]}`;
      });
      return notify(`Nicht genügend Bauressourcen. Es fehlen: ${parts.join(', ')}.`, false);
    }
    for (const [key, amount] of Object.entries(SILO_COSTS)) storage[key] = Number(storage[key] || 0) - amount;
    silo.built = true;
    silo.everBuilt = true;
    saveGame(false);
    renderUniqueBuildings();
    renderSiloWindow();
    notify('Raketen-Silo wurde auf der Erde errichtet.');
  }

  function demolishRocketSilo() {
    const silo = ensureSilo();
    if (!silo.built) return;
    if (!confirm('Raketen-Silo wirklich abreißen? Du erhältst 75 % der Baukosten zurück.')) return;
    const storage = getPlanetStorage('earth');
    for (const [key, amount] of Object.entries(SILO_COSTS)) {
      storage[key] = Number(storage[key] || 0) + Math.floor(amount * 0.75);
    }
    silo.built = false;
    saveGame(false);
    const panel = document.querySelector('#rocket-silo-panel');
    if (panel) panel.hidden = true;
    renderUniqueBuildings();
    notify('Raketen-Silo abgerissen. 75 % der Baukosten wurden erstattet.');
  }

  function openSiloWindow() {
    const panel = document.querySelector('#rocket-silo-panel');
    if (!panel || !ensureSilo().built) return;
    ['#unique-buildings-panel','#research-hq-panel'].forEach(selector => {
      const other = document.querySelector(selector);
      if (other) other.hidden = true;
    });
    const menu = document.querySelector('#main-menu');
    if (menu) menu.hidden = true;
    panel.hidden = false;
    renderSiloWindow();
  }

  function enqueueNuclearRockets(amount) {
    const silo = ensureSilo();
    if (!silo.built) return notify('Baue zuerst das Raketen-Silo auf der Erde.', false);
    const count = Math.max(1, Math.min(100, Math.floor(Number(amount) || 1)));
    const storage = getPlanetStorage('earth');
    const missing = Object.entries(NUCLEAR_ROCKET_COSTS).filter(([key,cost]) => Number(storage[key] || 0) < cost * count);
    if (missing.length) {
      const names = {steel:'Stahl',graphite:'Graphit',uranium:'Uran',buildingMaterials:'Baustoffe',chips:'Chips',microchip:'MicroChips',electronics:'Elektronik'};
      return notify('Nicht genügend Rohstoffe für '+count+' Atomrakete(n). Es fehlen: '+missing.map(([key,cost]) => `${fmt(cost*count-Number(storage[key]||0))} t ${names[key]||key}`).join(', '), false);
    }
    for (const [key,cost] of Object.entries(NUCLEAR_ROCKET_COSTS)) storage[key] = Number(storage[key]||0) - cost*count;
    for (let i=0;i<count;i++) silo.rocketQueue.push({id:`nuke-${Date.now()}-${i}-${Math.random().toString(36).slice(2,7)}`,status:'queued'});
    startNextNuclearRocket(); saveGame(false); renderSiloWindow();
    notify(`${count} Atomrakete(n) in die Bauwarteschlange aufgenommen.`);
  }
  function startNextNuclearRocket() {
    const silo = ensureSilo();
    if (!silo.built || silo.rocketProductionCompletesAt > 0 || !silo.rocketQueue.length) return;
    const next = silo.rocketQueue.find(item => item.status === 'queued');
    if (!next) return;
    next.status='building'; silo.rocketProductionStartedAt=gameNow();
    silo.rocketProductionCompletesAt=silo.rocketProductionStartedAt+NUCLEAR_ROCKET_BUILD_MS;
  }
  function updateNuclearRocketProduction(now=gameNow()) {
    const silo=ensureSilo();
    if (!silo.built) return;
    if (silo.rocketProductionCompletesAt>0 && now>=silo.rocketProductionCompletesAt) {
      silo.rocketStock+=1; silo.rocketQueue=silo.rocketQueue.filter(item=>item.status!=='building');
      silo.rocketProductionStartedAt=0; silo.rocketProductionCompletesAt=0;
      startNextNuclearRocket(); saveGame(false);
      notify('Eine Atomrakete wurde fertiggestellt und im Raketen-Silo eingelagert.');
      renderSiloWindow();
    }
  }
  function consumeNuclearRocketForAsteroid() {
    const silo=ensureSilo();
    if (!silo.built) return {ok:false,message:'Das Raketen-Silo ist nicht gebaut.'};
    if (silo.rocketStock<1) return {ok:false,message:'Keine fertige Atomrakete im Lager.'};
    silo.rocketStock-=1; saveGame(false); renderSiloWindow(); return {ok:true};
  }
  function renderSiloWindow() {
    const root=document.querySelector('#rocket-silo-window'); if (!root) return;
    const silo=ensureSilo();
    if (!silo.built) {root.innerHTML='<p class="hint">Das Raketen-Silo wurde noch nicht gebaut.</p>';return;}
    const now=gameNow(), remaining=silo.rocketProductionCompletesAt>now?formatResearchTime((silo.rocketProductionCompletesAt-now)/1000):'Bereit';
    const queued=silo.rocketQueue.filter(item=>item.status==='queued').length;
    const labels={steel:'Stahl',graphite:'Graphit',uranium:'Uran',buildingMaterials:'Baustoffe',chips:'Chips',microchip:'MicroChips',electronics:'Elektronik'};
    const costs=Object.entries(NUCLEAR_ROCKET_COSTS).map(([key,value])=>`<div><span>${labels[key]}</span><strong>${fmt(value)} t</strong></div>`).join('');
    root.innerHTML=`<section class="research-hq-dashboard rocket-silo-dashboard"><div class="research-hq-heading"><div><span class="unique-building-kicker">STRATEGISCHE RAUMFAHRTANLAGE · ERDE</span><h3>🚀 Raketen-Silo</h3></div><span class="unique-building-status is-built">Gebaut · Erde</span></div><div class="research-hq-stats"><div><span>Atomraketen auf Lager</span><strong>${fmt(silo.rocketStock)}</strong></div><div><span>Aktuelle Produktion</span><strong>${remaining}</strong></div><div><span>Warteschlange</span><strong>${queued}</strong></div><div><span>Bauzeit je Rakete</span><strong>24 Ingame-Stunden</strong></div></div></section>
    <section class="research-training-panel"><h3>☢️ Atomrakete · Nuklear I</h3><p>Aktuell ausschließlich zur Zerstörung entdeckter Asteroiden einsetzbar. Militärische Funktionen sind noch nicht aktiviert.</p><div class="unique-building-meta">${costs}</div><label>Anzahl produzieren <input id="nuclear-rocket-count" type="number" min="1" max="100" value="1"></label><button type="button" class="primary-button" data-build-nuclear-rockets>Produktion starten / einreihen</button><p class="unique-building-note">Kosten werden beim Einreihen vollständig abgezogen. Mehrere Raketen können nacheinander produziert werden.</p></section>
    <section class="research-training-panel"><h3>📋 Bauwarteschlange</h3>${silo.rocketQueue.length?`<p>${silo.rocketQueue.some(x=>x.status==='building')?'Eine Rakete befindet sich in Produktion.':'Wartet auf Produktionsstart.'} ${queued} weitere Rakete(n) warten.</p>`:'<p class="hint">Keine Bauaufträge.</p>'}</section>`;
  }

  function fmt(value, digits = 0) {
    return Number(value || 0).toLocaleString('de-DE', { maximumFractionDigits: digits });
  }
  function totalTraining() {
    return ensureHQ().trainingQueue.reduce((sum, item) => sum + Math.max(0, Math.floor(Number(item.count) || 0)), 0);
  }
  function assignedTotal(hq = ensureHQ()) {
    return DEPARTMENTS.reduce((sum, d) => sum + hq.departments[d.id], 0);
  }
  function freeResearchers(hq = ensureHQ()) {
    return Math.max(0, hq.researchers - assignedTotal(hq));
  }
  function currentDay(now = gameNow()) {
    return Math.floor(Math.max(0, now) / DAY_MS);
  }
  function earthPopulation() {
    return Math.max(0, Math.floor(Number(ensureColonistData('earth')?.colonists) || 0));
  }
  function notify(message, good = true) {
    if (typeof showMarketToast === 'function') showMarketToast(message, good);
    else if (!good) alert(message);
  }

  function buildResearchHQ() {
    const hq = ensureHQ();
    if (hq.built) return;
    const storage = getPlanetStorage('earth');
    const costs = { steel: 10000, buildingMaterials: 12000 };
    const missing = Object.entries(costs).filter(([key, amount]) => Number(storage[key] || 0) < amount);
    const researchPoints = Number(state.research?.points || 0);
    if (missing.length || researchPoints < 10000) {
      const parts = [];
      if (Number(storage.steel || 0) < costs.steel) parts.push(`${fmt(costs.steel - Number(storage.steel || 0))} t Stahl`);
      if (Number(storage.buildingMaterials || 0) < costs.buildingMaterials) parts.push(`${fmt(costs.buildingMaterials - Number(storage.buildingMaterials || 0))} t Baustoffe`);
      if (researchPoints < 10000) parts.push(`${fmt(10000 - researchPoints)} Forschungspunkte`);
      return notify(`Nicht genügend Bauressourcen. Es fehlen: ${parts.join(', ')}.`, false);
    }
    storage.steel = Number(storage.steel || 0) - costs.steel;
    storage.buildingMaterials = Number(storage.buildingMaterials || 0) - costs.buildingMaterials;
    state.research.points = researchPoints - 10000;
    hq.built = true;
    hq.everBuilt = true;
    hq.lastSalaryDay = currentDay();
    saveGame(false);
    renderUniqueBuildings();
    notify('Hauptquartier Forschung wurde auf der Erde errichtet.');
  }

  function demolishResearchHQ() {
    const hq = ensureHQ();
    if (!hq.built) return;
    if (hq.researchers > 0 || totalTraining() > 0 || assignedTotal(hq) > 0) {
      return notify('Das Hauptquartier kann nicht abgerissen werden, solange Forscher vorhanden oder in Ausbildung sind.', false);
    }
    if (!confirm('Hauptquartier Forschung wirklich abreißen? Du erhältst 75 % der Baukosten zurück und kannst es später erneut bauen.')) return;

    // 75 % Rückerstattung aller ursprünglichen Baukosten.
    const storage = getPlanetStorage('earth');
    const refund = {
      steel: 7500,
      buildingMaterials: 9000,
      researchPoints: 7500
    };
    storage.steel = Number(storage.steel || 0) + refund.steel;
    storage.buildingMaterials = Number(storage.buildingMaterials || 0) + refund.buildingMaterials;
    state.research = state.research || {};
    state.research.points = Number(state.research.points || 0) + refund.researchPoints;

    hq.built = false;
    Object.keys(hq.active).forEach(id => hq.active[id] = false);
    hq.lastSalaryDay = currentDay();
    saveGame(false);
    renderAll();
    notify('Hauptquartier abgerissen. Erstattet: 7.500 t Stahl, 9.000 t Baustoffe und 7.500 Forschungspunkte.');
  }

  function startTraining(amount) {
    const hq = ensureHQ();
    const count = Math.floor(Number(amount));
    if (!hq.built) return notify('Baue zuerst das Hauptquartier Forschung.', false);
    if (!Number.isFinite(count) || count < 1) return notify('Bitte eine gültige Anzahl Forscher eingeben.', false);
    const availableEarthColonists = earthPopulation();
    if (availableEarthColonists < 1) return notify('Auf der Erde sind keine Kolonisten verfügbar. Bringe zuerst Kolonisten zur Erde.', false);
    if (count > availableEarthColonists) return notify(`Auf der Erde sind nur ${fmt(availableEarthColonists)} Kolonisten verfügbar.`, false);
    const cost = count * 10000;
    if (Number(state.gunniDollar || 0) < cost) return notify(`Nicht genügend GünniDollar. Benötigt werden ${fmt(cost)} GD.`, false);

    const earth = ensureColonistData('earth');
    earth.colonists = Math.max(0, Math.floor(Number(earth.colonists) || 0) - count);
    state.gunniDollar = Number(state.gunniDollar || 0) - cost;
    const now = gameNow();
    hq.trainingQueue.push({
      id: `researcher-training-${now}-${hq.trainingQueue.length + 1}`,
      count,
      startedAt: now,
      completesAt: now + TRAINING_MS
    });
    if (typeof recordCompanyFinance === 'function') {
      recordCompanyFinance('expense', cost, 'Forscher-Ausbildung');
    }
    saveGame(false);
    renderAll();
    notify(`${fmt(count)} Kolonisten befinden sich jetzt in der Forscherausbildung.`);
  }

  function assignResearchers(departmentId, value) {
    const hq = ensureHQ();
    if (!DEPARTMENTS.some(d => d.id === departmentId)) return;
    const requested = Math.max(0, Math.floor(Number(value) || 0));
    const otherAssigned = assignedTotal(hq) - hq.departments[departmentId];
    const maximum = Math.max(0, hq.researchers - otherAssigned);
    const next = Math.min(requested, maximum);
    hq.departments[departmentId] = next;
    saveGame(false);
    renderUniqueBuildings();
  }

  function toggleDepartment(departmentId) {
    const hq = ensureHQ();
    if (!DEPARTMENTS.some(d => d.id === departmentId)) return;
    hq.active[departmentId] = !hq.active[departmentId];
    saveGame(false);
    renderUniqueBuildings();
  }

  function processTime(now) {
    const hq = ensureHQ();
    const center = ensureSatelliteCenter();
    let changed = false;
    let taskMilestoneChanged = false;

    if (!center.built && center.constructionCompletesAt > 0 && center.constructionCompletesAt <= now) {
      center.built = true;
      center.constructionStartedAt = 0;
      center.constructionCompletesAt = 0;
      changed = true;
      taskMilestoneChanged = true;
      notify('Satellitenzentrum wurde fertiggestellt.');
    }
    if (processSatelliteBuildQueue(center, now)) {
      changed = true;
      taskMilestoneChanged = true;
    }
    for (const { body } of satelliteBodies()) {
      if (!Array.isArray(body.orbitSatellites)) body.orbitSatellites = [];
      const count = body.orbitSatellites.filter(s => s?.type === 'explorationSatellite').length;
      if (!count) { body.explorationLastTickAt = now; continue; }
      if (!Number.isFinite(Number(body.explorationProgress))) body.explorationProgress = 0;
      if (!Number.isFinite(Number(body.explorationLastTickAt)) || Number(body.explorationLastTickAt) <= 0 || Number(body.explorationLastTickAt) > now) body.explorationLastTickAt = now;
      const elapsed = Math.max(0, now - Number(body.explorationLastTickAt));
      if (elapsed > 0 && body.explorationProgress < 100) {
        const wasUnlocked = Boolean(body.explorationUnlocked || Number(body.explorationProgress) >= 100);
        body.explorationProgress = Math.min(100, Number(body.explorationProgress) + count * elapsed / EXPLORATION_SATELLITE_RATE_MS);
        body.explorationUnlocked = body.explorationProgress >= 100;
        body.explorationLastTickAt = now;
        changed = true;
        if (!wasUnlocked && body.explorationUnlocked) {
          notify(`${body.name || 'Planet'} wurde vollständig entdeckt und freigeschaltet.`);
          if (typeof renderSystem === 'function') renderSystem();
          if (state.selected && bodies[state.selected] === body && typeof renderInfo === 'function') renderInfo();
        }
        if (state.selected && bodies[state.selected] === body) {
          const value = document.querySelector('[data-exploration-value]');
          const bar = document.querySelector('[data-exploration-bar]');
          const status = document.querySelector('[data-exploration-status]');
          if (value) value.textContent = `${Number(body.explorationProgress).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`;
          if (bar) bar.style.width = `${Number(body.explorationProgress)}%`;
          if (status) status.textContent = body.explorationProgress >= 100 ? 'Planet vollständig erforscht · freigeschaltet' : 'Planet noch nicht freigeschaltet';
        }
      } else if (elapsed > 0) body.explorationLastTickAt = now;
    }
    const satellitesInOrbit = satelliteBodies().reduce((sum, item) => sum + (Array.isArray(item.body.orbitSatellites) ? item.body.orbitSatellites.filter(s => s?.type === 'researchSatellite').length : 0), 0);
    if (typeof state.research !== 'object' || !state.research) state.research = { points: 0 };
    if (typeof state.research.points !== 'number') state.research.points = Number(state.research.points) || 0;
    if (center.lastFpTickAt === undefined || center.lastFpTickAt > now) center.lastFpTickAt = now;
    const elapsedSeconds = Math.max(0, now - center.lastFpTickAt) / 1000;
    if (elapsedSeconds > 0) {
      if (satellitesInOrbit > 0) {
        state.research.points += satellitesInOrbit * RESEARCH_SATELLITE_FP_PER_SECOND * elapsedSeconds;
        changed = true;
      }
      center.lastFpTickAt = now;
    }
    if (!hq.built) {
      if (changed) saveGame(false);
      if (document.querySelector('#satellite-center-panel') && !document.querySelector('#satellite-center-panel').hidden && document.activeElement?.id !== 'satellite-target-planet' && document.activeElement?.id !== 'satellite-transfer-count') renderSatelliteCenterWindow();
      if (document.querySelector('#unique-buildings-panel') && !document.querySelector('#unique-buildings-panel').hidden) renderUniqueBuildings();
      return;
    }

    const finished = hq.trainingQueue.filter(item => Number(item.completesAt) <= now);
    if (finished.length) {
      const newlyTrained = finished.reduce((sum, item) => sum + Math.max(0, Math.floor(Number(item.count) || 0)), 0);
      hq.researchers += newlyTrained;
      hq.trainingQueue = hq.trainingQueue.filter(item => Number(item.completesAt) > now);
      // Neue Forscher werden ab dem nächsten vollständigen Ingame-Tag bezahlt.
      if (hq.researchers === newlyTrained) hq.lastSalaryDay = currentDay(now);
      changed = true;
      notify(`${fmt(newlyTrained)} neue Forscher haben ihre Ausbildung abgeschlossen.`);
    }

    const day = currentDay(now);
    if (day > hq.lastSalaryDay) {
      const elapsedDays = day - hq.lastSalaryDay;
      const wages = hq.researchers * WAGE_PER_RESEARCHER_DAY * elapsedDays;
      if (wages > 0) {
        const available = Math.max(0, Number(state.gunniDollar) || 0);
        const paid = Math.min(available, wages);
        state.gunniDollar = available - paid;
        hq.unpaidWages += wages - paid;
        if (typeof recordCompanyFinance === 'function') {
          recordCompanyFinance('expense', wages, elapsedDays > 1 ? `Forschergehälter (${elapsedDays} Ingame-Tage)` : 'Forschergehälter');
        }
      }
      hq.lastSalaryDay = day;
      changed = true;
    }

    // Offene Gehälter werden aus später verfügbaren Mitteln beglichen.
    if (hq.unpaidWages > 0 && Number(state.gunniDollar || 0) > 0) {
      const paidArrears = Math.min(hq.unpaidWages, Number(state.gunniDollar) || 0);
      state.gunniDollar = Math.max(0, Number(state.gunniDollar) - paidArrears);
      hq.unpaidWages = Math.max(0, hq.unpaidWages - paidArrears);
      changed = true;
    }

    if (changed) {
      saveGame(false);
      renderAll();
    }
    if (taskMilestoneChanged && typeof taskProgressUpdate === 'function') taskProgressUpdate();
  }

  function renderUniqueBuildings() {
    const root = document.querySelector('#unique-buildings-content');
    if (!root) return;
    const hq = ensureHQ();
    const built = hq.built;
    const pending = totalTraining();
    const dailyWages = hq.researchers * WAGE_PER_RESEARCHER_DAY;
    root.innerHTML = `
      <section class="unique-building-card">
        <div class="unique-building-card-head">
          <div><span class="unique-building-kicker">EINZIGARTIGES GEBÄUDE · ERDE</span><h3>🏛️ Hauptquartier Forschung</h3>
          <p class="hint">Zentrale Ausbildungs- und Personalverwaltung für die vier Forschungsabteilungen.</p></div>
          <div class="unique-building-actions">${built
            ? `<span class="unique-building-status is-built">Gebaut</span><button type="button" class="danger-button" data-demolish-research-hq>Abriss</button>`
            : `<button type="button" class="primary-button" data-build-research-hq>Bauen</button>`}</div>
        </div>
        <div class="unique-building-meta">
          <div><span>Bauort</span><strong>Erde</strong></div>
          <div><span>Bauanzahl</span><strong>Maximal 1 gleichzeitig</strong></div>
          <div><span>Baukosten</span><strong>10.000 t Stahl</strong></div>
          <div><span></span><strong>12.000 t Baustoffe</strong></div>
          <div><span></span><strong>10.000 Forschungspunkte</strong></div>
        </div>
        ${built ? `<div class="unique-building-summary">
          <div><span>Forscher insgesamt</span><strong>${fmt(hq.researchers)}</strong></div>
          <div><span>Frei verfügbar</span><strong>${fmt(freeResearchers(hq))}</strong></div>
          <div><span>In Ausbildung</span><strong>${fmt(pending)}</strong></div>
          <div><span>Gehälter / Ingame-Tag</span><strong>${fmt(dailyWages)} GD</strong></div>
        </div>
        <button type="button" class="primary-button unique-open-hq" data-open-research-hq>Forschungshauptquartier öffnen</button>` :
          `<p class="unique-building-note">Das Hauptquartier ist noch nicht gebaut. Nach einem Abriss können 75 % der Baukosten erstattet und das Gebäude erneut errichtet werden.</p>`}
      </section>
      <section class="unique-building-card rocket-silo-card">
        <div class="unique-building-card-head">
          <div><span class="unique-building-kicker">EINZIGARTIGES GEBÄUDE · ERDE</span><h3>🚀 Raketen Silo</h3>
          <p class="hint">Hochsicherer Komplex zum Bau von Nuklearraketen.</p></div>
          <div class="unique-building-actions">${ensureSilo().built
            ? `<span class="unique-building-status is-built">Gebaut</span><button type="button" class="danger-button" data-demolish-rocket-silo>Abriss</button>`
            : `<button type="button" class="primary-button" data-build-rocket-silo>Bauen</button>`}</div>
        </div>
        <div class="unique-building-meta">
          <div><span>Bauort</span><strong>Erde</strong></div>
          <div><span>Bauanzahl</span><strong>Maximal 1 gleichzeitig</strong></div>
          <div><span>Stahl</span><strong>19.000 t</strong></div>
          <div><span>Baustoffe</span><strong>22.000 t</strong></div>
          <div><span>Glas</span><strong>6.000 t</strong></div>
          <div><span>Elektronik</span><strong>2.000 t</strong></div>
          <div><span>Chips</span><strong>7.000 t</strong></div>
          <div><span>Abriss</span><strong>75 % Rückerstattung</strong></div>
        </div>
        ${ensureSilo().built ? `<button type="button" class="primary-button unique-open-hq" data-open-rocket-silo>Raketen-Silo öffnen</button>` :
          `<p class="unique-building-note">Einmalig auf der Erde baubar. Nach einem Abriss werden 75 % der Baukosten erstattet.</p>`}
      </section>
      <section class="unique-building-card satellite-center-card">
        <div class="unique-building-card-head">
          <div><span class="unique-building-kicker">EINZIGARTIGES GEBÄUDE · ERDE</span><h3>🛰️ Satellitenzentrum</h3>
          <p class="hint">Produktion und Lagerung von Satelliten · Verwaltung der Satelliten in allen Planetenorbits.</p></div>
          <div class="unique-building-actions">${ensureSatelliteCenter().built
            ? `<span class="unique-building-status is-built">Gebaut</span><button type="button" class="danger-button" data-demolish-satellite-center>Abriss</button>`
            : ensureSatelliteCenter().constructionCompletesAt > gameNow()
              ? `<span class="unique-building-status">Im Bau</span>`
              : `<button type="button" class="primary-button" data-build-satellite-center>Bauen</button>`}</div>
        </div>
        <div class="unique-building-meta">
          <div><span>Bauort</span><strong>Erde</strong></div>
          <div><span>Stahl</span><strong>5.000 t</strong></div>
          <div><span>Baustoffe</span><strong>5.000 t</strong></div>
          <div><span>Batterien</span><strong>600 t</strong></div>
          <div><span>Bauzeit</span><strong>12 Ingame-Stunden</strong></div>
          <div><span>Lagerkapazität</span><strong>100 Satelliten</strong></div>
          <div><span>Abriss</span><strong>75 % Rückerstattung</strong></div>
        </div>
        ${ensureSatelliteCenter().constructionCompletesAt > gameNow() ? `<p class="unique-building-note">Fertigstellung in ${formatGameDuration(ensureSatelliteCenter().constructionCompletesAt - gameNow())}.</p>` : ''}
        <p class="unique-building-note">Die Satellitenverwaltung ist dauerhaft über das Hauptmenü erreichbar. Ihre Funktionen werden nach Fertigstellung dieses Gebäudes freigeschaltet.</p>
      </section>
      <section class="unique-building-card interstellar-werft-card">
        <div class="unique-building-card-head">
          <div><span class="unique-building-kicker">EINZIGARTIGES GEBÄUDE · NIVARIS</span><h3>🚀 Interstellare Werft</h3>
          <p class="hint">Spezialisierte Werft zur Vorbereitung des interstellaren Raketenbaus.</p></div>
          <div class="unique-building-actions">${ensureInterstellarWerft().built
            ? `<span class="unique-building-status is-built">Fertiggestellt</span>`
            : ensureInterstellarWerft().constructionCompletesAt > gameNow()
              ? `<span class="unique-building-status">Im Bau</span>`
              : ensureInterstellarWerft().everBuilt
                ? `<span class="unique-building-status">Bereits errichtet</span>`
                : `<button type="button" class="primary-button" data-build-interstellar-werft>Bauen</button>`}</div>
        </div>
        <div class="unique-building-meta">
          <div><span>Bauort</span><strong>Nivaris</strong></div>
          <div><span>Bauanzahl</span><strong>Maximal 1 pro Spielstand</strong></div>
          <div><span>Stahl</span><strong>20.000 t</strong></div>
          <div><span>Baustoffe</span><strong>20.000 t</strong></div>
          <div><span>Glas</span><strong>10.000 t</strong></div>
          <div><span>Chips</span><strong>5.000 t</strong></div>
          <div><span>MikroChips</span><strong>3.000 t</strong></div>
          <div><span>Bauzeit</span><strong>2 Ingame-Stunden</strong></div>
        </div>
        ${ensureInterstellarWerft().constructionCompletesAt > gameNow()
          ? `<p class="unique-building-note">Fertigstellung in ${formatGameDuration(ensureInterstellarWerft().constructionCompletesAt - gameNow())}.</p>`
          : ensureInterstellarWerft().everBuilt
            ? `<p class="unique-building-note">Die Interstellare Werft wurde in diesem Spielstand bereits errichtet.</p>`
            : `<p class="unique-building-note">Die Werft kann ausschließlich auf Nivaris gebaut werden. Die Baukosten werden aus dem dortigen Lager abgezogen.</p>`}
      </section>
      <p class="hint unique-building-footnote">Weitere einzigartige Gebäude können später in diesem Menü ergänzt werden.</p>`;
  }

  function renderHQWindow() {
    const root = document.querySelector('#research-hq-window');
    if (!root) return;
    // Das Fenster wird regelmäßig aktualisiert. Während ein Eingabefeld fokussiert
    // ist, darf innerHTML nicht ersetzt werden: Android verliert sonst den Fokus
    // und schließt unmittelbar die Bildschirmtastatur.
    if (root.contains(document.activeElement) &&
        document.activeElement.matches('input, textarea, select')) return;
    const hq = ensureHQ();
    if (!hq.built) {
      root.innerHTML = '<p class="hint">Das Hauptquartier Forschung wurde noch nicht auf der Erde gebaut.</p>';
      return;
    }
    const openDepartments = new Set(Array.from(root.querySelectorAll('details.research-department-card[open]')).map(node => node.dataset.departmentId));
    const now = gameNow();
    const population = earthPopulation();
    const free = freeResearchers(hq);
    const salaryPerDay = hq.researchers * WAGE_PER_RESEARCHER_DAY;
    const queue = hq.trainingQueue.map((item, index) => {
      const count = Math.max(0, Number(item.count) || 0);
      const start = Number(item.startedAt) || 0;
      const end = Number(item.completesAt) || start + TRAINING_MS;
      const progress = Math.max(0, Math.min(100, (now - start) / Math.max(1, end - start) * 100));
      const remaining = Math.max(0, end - now);
      const remainingDays = remaining / DAY_MS;
      return `<div class="research-training-item">
        <div class="research-training-head"><strong>Ausbildungsgruppe ${index + 1} · ${fmt(count)} Kolonisten</strong><span>${fmt(progress, 1)} %</span></div>
        <div class="research-training-track"><span style="width:${progress}%"></span></div>
        <small>Noch ${fmt(remainingDays, 2)} Ingame-Tage (${formatGameDuration(remaining)}) · Gesamtdauer: 2 Ingame-Tage</small>
      </div>`;
    }).join('');
    const departments = DEPARTMENTS.map(department => {
      const count = hq.departments[department.id];
      const active = hq.active[department.id];
      const maximum = hq.researchers - (assignedTotal(hq) - count);
      return `<details class="research-department-card" data-department-id="${department.id}" ${openDepartments.has(department.id) ? 'open' : ''}>
        <summary><span><strong>${department.title}</strong><small>${count} Forscher zugewiesen</small></span><span class="research-department-state">${active ? 'Aktiv' : 'Inaktiv'}</span></summary>
        <div class="research-department-body">
          <p>${department.description}</p>
          <label for="research-assignment-${department.id}">Forscher in dieser Abteilung</label>
          <div class="research-assignment-row">
            <input id="research-assignment-${department.id}" type="number" min="0" max="${maximum}" step="1" value="${count}" data-research-assignment="${department.id}">
            <button type="button" data-assign-researchers="${department.id}">Zuweisen</button>
          </div>
          <div class="research-department-placeholder">Forschungsbonus: Noch keiner festgelegt</div>
          <button type="button" class="research-activate-button ${active ? 'is-active' : ''}" data-toggle-research="${department.id}">${active ? 'Forschung deaktivieren' : 'Forschung aktivieren'}</button>
        </div>
      </details>`;
    }).join('');

    root.innerHTML = `
      <section class="research-hq-dashboard">
        <div class="research-hq-heading"><div><span class="unique-building-kicker">PERSONAL- UND FORSCHUNGSVERWALTUNG</span><h3>🏛️ Hauptquartier Forschung</h3></div><span class="unique-building-status is-built">Gebaut · Erde</span></div>
        <div class="research-hq-stats">
          <div><span>Forscher</span><strong>${fmt(hq.researchers)}</strong></div>
          <div><span>Frei verfügbar</span><strong>${fmt(free)}</strong></div>
          <div><span>In Ausbildung</span><strong>${fmt(totalTraining())}</strong></div>
          <div><span>Gehälter / Tag</span><strong>${fmt(salaryPerDay)} GD</strong></div>
        </div>
        ${hq.unpaidWages > 0 ? `<div class="research-wage-warning">Offene Forschergehälter: ${fmt(hq.unpaidWages)} GD. Sie werden aus später verfügbaren Mitteln beglichen.</div>` : ''}
      </section>
      <section class="research-training-panel">
        <h3>👨‍🚀 Kolonisten zu Forschern ausbilden</h3>
        <p class="hint">Nur Kolonisten von der Erde können ausgebildet werden. Die Kolonisten wechseln nach Abschluss dauerhaft in den Forscherbestand.</p>
        <div class="research-hq-stats research-hq-training-stats">
          <div><span>Kolonisten auf der Erde</span><strong>${fmt(population)}</strong></div>
          <div><span>Kosten je Forscher</span><strong>10.000 GD</strong></div>
          <div><span>Ausbildungsdauer je Gruppe</span><strong>2 Ingame-Tage</strong></div>
        </div>
        <div class="research-training-controls">
          <label for="research-training-count">Anzahl Kolonisten von der Erde</label>
          <input id="research-training-count" type="number" min="1" max="${population}" step="1" value="${population > 0 ? Math.min(10, population) : 0}" ${population < 1 ? 'disabled' : ''}>
          <button type="button" data-start-research-training ${population < 1 ? 'disabled' : ''}>Ausbildung starten</button>
        </div>
        ${population < 1 ? '<p class="research-training-empty">Auf der Erde sind derzeit <strong>0 Kolonisten</strong> verfügbar. Eine Ausbildung ist erst möglich, wenn Kolonisten auf der Erde leben. Kolonisten anderer Planeten können hierfür nicht verwendet werden.</p>' : `<p class="hint">Verfügbar auf der Erde: ${fmt(population)} Kolonisten · Kosten je Ausbildungsgruppe: 10.000 GD pro Kolonist.</p>`}
        ${queue ? `<h4>Laufende Ausbildungsgruppen</h4>${queue}` : '<p class="hint">Aktuell läuft keine Ausbildung. Jede Gruppe benötigt 2 Ingame-Tage. Mehrere Gruppen können gleichzeitig laufen.</p>'}
      </section>
      <section class="research-departments-panel">
        <h3>🔬 Forschungsabteilungen</h3>
        <p class="hint">Forscher können jederzeit kostenlos zwischen den Abteilungen verschoben werden. Die Aktivierung hat aktuell noch keinen Forschungsbonus.</p>
        ${departments}
      </section>`;
  }

  function renderPopulationOverview() {
    const root = document.querySelector('#colonists-content');
    if (!root) return;
    const hq = ensureHQ();
    const existing = root.querySelector('.researcher-population-overview');
    if (existing) existing.remove();
    const card = document.createElement('section');
    card.className = 'colonists-summary-card researcher-population-overview';
    card.innerHTML = `<span>🔬 Forscher auf der Erde</span><strong>${fmt(hq.researchers)}</strong><small>In Ausbildung: ${fmt(totalTraining())} · Keine Verwaltungsfunktionen</small>`;
    const summary = root.querySelector('.colonists-summary');
    if (summary) summary.appendChild(card);
    const earthCard = root.querySelector('.colonists-planet-card[data-planet-id="earth"]');
    if (earthCard) {
      const details = earthCard.querySelector('.stat[data-researcher-overview]');
      if (details) details.remove();
      const row = document.createElement('div');
      row.className = 'stat';
      row.dataset.researcherOverview = 'true';
      row.innerHTML = `<span>Forscher (separate Belegschaft)</span><strong>${fmt(hq.researchers)} · ${fmt(totalTraining())} in Ausbildung</strong>`;
      const firstStat = earthCard.querySelector('.stat');
      if (firstStat) firstStat.insertAdjacentElement('afterend', row);
      else earthCard.appendChild(row);
    }
  }

  function renderAll() {
    renderUniqueBuildings();
    renderHQWindow();
    if (typeof renderColonistsPanel === 'function' && document.querySelector('#colonists-panel') && !document.querySelector('#colonists-panel').hidden) {
      renderColonistsPanel();
    } else {
      renderPopulationOverview();
    }
    if (typeof renderTopResources === 'function') renderTopResources();
    if (typeof renderEconomy === 'function' && document.querySelector('#economy-panel') && !document.querySelector('#economy-panel').hidden) renderEconomy();
    if (document.querySelector('#company-headquarters-panel') && !document.querySelector('#company-headquarters-panel').hidden &&
        typeof renderCompanyHeadquarters === 'function') renderCompanyHeadquarters();
  }

  function openHQWindow() {
    const panel = document.querySelector('#research-hq-panel');
    if (!panel) return;
    const uniquePanel = document.querySelector('#unique-buildings-panel');
    if (uniquePanel) uniquePanel.hidden = true;
    panel.hidden = false;
    renderHQWindow();
  }

  function openSatelliteCenterWindow() {
    const panel = document.querySelector('#satellite-center-panel');
    if (!panel) return;
    ['#unique-buildings-panel','#research-hq-panel','#rocket-silo-panel'].forEach(selector => { const other = document.querySelector(selector); if (other) other.hidden = true; });
    const menu = document.querySelector('#main-menu'); if (menu) menu.hidden = true;
    panel.hidden = false;
    renderSatelliteCenterWindow();
  }

  function setup() {
    ensureHQ();
    ensureSilo();
    ensureSatelliteCenter();
    ensureInterstellarWerft();
    const menuButton = document.querySelector('#unique-buildings-button');
    const panel = document.querySelector('#unique-buildings-panel');
    const close = document.querySelector('#unique-buildings-close');
    menuButton?.addEventListener('click', () => {
      if (!panel) return;
      const shouldOpen = panel.hidden;
      ['#news-panel','#economy-panel','#research-panel','#tasks-panel','#colonists-panel','#free-population-panel','#company-panel','#company-headquarters-panel','#flight-center-panel','#introduction-panel','#settings-panel','#asteroids-panel','#cyclic-missions-panel','#market-panel','#research-hq-panel'].forEach(selector => {
        const other = document.querySelector(selector);
        if (other) other.hidden = true;
      });
      const menu = document.querySelector('#main-menu');
      if (menu) menu.hidden = true;
      panel.hidden = !shouldOpen;
      if (shouldOpen) renderUniqueBuildings();
    });
    close?.addEventListener('click', () => { if (panel) panel.hidden = true; });
    document.querySelector('#satellite-center-close')?.addEventListener('click', () => {
      const satellitePanel = document.querySelector('#satellite-center-panel');
      if (satellitePanel) satellitePanel.hidden = true;
    });
    document.querySelector('#rocket-silo-close')?.addEventListener('click', () => {
      const siloPanel = document.querySelector('#rocket-silo-panel');
      if (siloPanel) siloPanel.hidden = true;
    });
    document.querySelector('#research-hq-close')?.addEventListener('click', () => {
      const hqPanel = document.querySelector('#research-hq-panel');
      if (hqPanel) hqPanel.hidden = true;
    });
    document.addEventListener('click', event => {
      if (event.target.closest('[data-build-interstellar-werft]')) return buildInterstellarWerft();
      const satelliteBuild = event.target.closest('[data-build-satellite-center]');
      if (satelliteBuild) return buildSatelliteCenter();
      const satelliteDemolish = event.target.closest('[data-demolish-satellite-center]');
      if (satelliteDemolish) return demolishSatelliteCenter();
      if (event.target.closest('[data-open-satellite-center]')) return openSatelliteCenterWindow();
      if (event.target.closest('[data-start-research-satellite]')) return startResearchSatelliteProduction();
      if (event.target.closest('[data-start-exploration-satellite]')) return startExplorationSatelliteProduction();
      if (event.target.closest('[data-start-module-satellite]')) return enqueueSatelliteBuild('module');
      if (event.target.closest('[data-start-mirror-satellite]')) return enqueueSatelliteBuild('mirror');
      if (event.target.closest('[data-station-exploration-satellite]')) return stationExplorationSatellite(document.querySelector('#satellite-target-planet')?.value, document.querySelector('#satellite-transfer-count')?.value);
      if (event.target.closest('[data-destroy-exploration-satellites]')) return destroyExplorationSatellite(document.querySelector('#satellite-target-planet')?.value, document.querySelector('#satellite-transfer-count')?.value);
      if (event.target.closest('[data-station-research-satellites]')) return stationResearchSatellites(document.querySelector('#satellite-target-planet')?.value, document.querySelector('#satellite-transfer-count')?.value);
      if (event.target.closest('[data-station-module-satellite]')) return stationModuleSatellites(document.querySelector('#satellite-target-planet')?.value, document.querySelector('#satellite-transfer-count')?.value);
      if (event.target.closest('[data-station-mirror-satellite]')) return stationMirrorSatellites(document.querySelector('#satellite-target-planet')?.value, document.querySelector('#satellite-transfer-count')?.value);
      if (event.target.closest('[data-return-research-satellites]')) return returnResearchSatellites(document.querySelector('#satellite-target-planet')?.value, document.querySelector('#satellite-transfer-count')?.value);
      if (event.target.closest('[data-return-exploration-satellites]')) return returnExplorationSatellites(document.querySelector('#satellite-target-planet')?.value, document.querySelector('#satellite-transfer-count')?.value);
      const returnSingle = event.target.closest('[data-return-single-satellite]');
      if (returnSingle) return returnSingleSatelliteToStorage(returnSingle.dataset.planetId, returnSingle.dataset.satelliteId);
      const destroySingle = event.target.closest('[data-destroy-single-satellite]');
      if (destroySingle) return destroySingleSatellite(destroySingle.dataset.planetId, destroySingle.dataset.satelliteId);
      const siloBuild = event.target.closest('[data-build-rocket-silo]');
      if (siloBuild) return buildRocketSilo();
      if (event.target.closest('[data-build-nuclear-rockets]')) return enqueueNuclearRockets(document.querySelector('#nuclear-rocket-count')?.value);
      const siloDemolish = event.target.closest('[data-demolish-rocket-silo]');
      if (siloDemolish) return demolishRocketSilo();
      if (event.target.closest('[data-open-rocket-silo]')) return openSiloWindow();
      const build = event.target.closest('[data-build-research-hq]');
      if (build) return buildResearchHQ();
      const demolish = event.target.closest('[data-demolish-research-hq]');
      if (demolish) return demolishResearchHQ();
      if (event.target.closest('[data-open-research-hq]')) return openHQWindow();
      const train = event.target.closest('[data-start-research-training]');
      if (train) return startTraining(document.querySelector('#research-training-count')?.value);
      const assign = event.target.closest('[data-assign-researchers]');
      if (assign) {
        const id = assign.dataset.assignResearchers;
        return assignResearchers(id, document.querySelector(`[data-research-assignment="${id}"]`)?.value);
      }
      const toggle = event.target.closest('[data-toggle-research]');
      if (toggle) return toggleDepartment(toggle.dataset.toggleResearch);
    });
    // Andere Menüeinträge schließen auch das Spezialgebäudemenü.
    ['economy-button','company-headquarters-button','colonists-button','research-button','asteroids-button','flight-center-button','satellite-management-button','cyclic-missions-button','tasks-button','save-menu-button','introduction-button'].forEach(id => {
      document.getElementById(id)?.addEventListener('click', () => {
        if (panel) panel.hidden = true;
        const hqPanel = document.querySelector('#research-hq-panel');
        if (hqPanel) hqPanel.hidden = true;
        const siloPanel = document.querySelector('#rocket-silo-panel');
        if (siloPanel) siloPanel.hidden = true;
        const satellitePanel = document.querySelector('#satellite-center-panel');
        if (satellitePanel) satellitePanel.hidden = true;
      });
    });

    // Forscherübersicht in der Bevölkerungszentrale: reine Anzeige, keine Eingriffe.
    const originalColonistsRender = window.renderColonistsPanel;
    if (typeof originalColonistsRender === 'function' && !originalColonistsRender.__researcherWrapped) {
      const wrapped = function(...args) {
        const result = originalColonistsRender.apply(this, args);
        renderPopulationOverview();
        return result;
      };
      wrapped.__researcherWrapped = true;
      window.renderColonistsPanel = wrapped;
    }

    // Das separate Funktionsfenster wird als eigenständiges Panel angelegt.
    const hqPanel = document.querySelector('#research-hq-panel');
    if (hqPanel) hqPanel.hidden = true;
    renderAll();
    renderSiloWindow();
    lastObservedGameTime = gameNow();
    window.setInterval(() => {
      const now = gameNow();
      ensureInterstellarWerft();
      updateNuclearRocketProduction(now);
      if (now !== lastObservedGameTime) {
        lastObservedGameTime = now;
        processTime(now);
        renderHQWindow();
        if (document.querySelector('#satellite-center-panel') && !document.querySelector('#satellite-center-panel').hidden && document.activeElement?.id !== 'satellite-target-planet' && document.activeElement?.id !== 'satellite-transfer-count') renderSatelliteCenterWindow();
        if (document.querySelector('#unique-buildings-panel') && !document.querySelector('#unique-buildings-panel').hidden) renderUniqueBuildings();
      }
    }, 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, { once: true });
  else setup();

  // Öffentliche Schnittstelle für die separate Satellitenverwaltung.
  window.SolarFrontierSatelliteCenter = {
    open: openSatelliteCenterWindow,
    render: renderSatelliteCenterWindow,
    isBuilt: () => ensureSatelliteCenter().built
  };

  // Öffentliche Refresh-Schnittstelle für andere Spielmodule.
  window.SolarFrontierUniqueBuildings = {
    render: renderAll,
    getResearcherCount: () => ensureHQ().researchers,
    getDailyWages: () => ensureHQ().researchers * WAGE_PER_RESEARCHER_DAY,
    isResearchHQBuilt: () => ensureHQ().built,
    isInterstellarWerftBuilt: () => ensureInterstellarWerft().built,
    hasNuclearRocket: () => ensureSilo().rocketStock > 0,
    consumeNuclearRocketForAsteroid
  };
})();
