/* Aufgabenverwaltung für Solar Frontier: Origins.
   Wird nach game.js geladen; nutzt dessen globale Spiel- und Speicherfunktionen. */

const taskTypes = {
  start_company: {
    group: 'start',
    name: 'Das Unternehmen',
    description: 'Hallo Meister, willkommen zu Solar Frontier Origins.<br>Baue deine eigene Geschichte. Treffe dich mit Freunden und Handel mit ihnen.<br>80 Gebäude geben dir große Auswahl, wie du mit deinem Unternehmen die Erde verändern kannst.<br>Ich wünsche dir viel Spaß.<br><br><strong>AUFGABE:</strong><br>Gib deinem Unternehmen einen Namen.',
    target: 1,
    unit: 'Unternehmen benannt',
    getProgress: () => (typeof SFOGuestProfile !== 'undefined' && SFOGuestProfile.isReady()) || !!String(state.companyName || '').trim() ? 1 : 0,
    getDetails: () => {
      const name = (typeof SFOGuestProfile !== 'undefined' && SFOGuestProfile.getProfile()?.companyName) || state.companyName || '';
      return name ? `✓ ${name}` : '○ Noch kein Unternehmensname festgelegt';
    },
    isComplete: () => (typeof SFOGuestProfile !== 'undefined' && SFOGuestProfile.isReady()) || !!String(state.companyName || '').trim()
  },
  start_future_step: {
    group: 'start',
    name: 'Ein Schritt in die Zukunft',
    description: 'Meister!<br><br>Gute Nachrichten: Unser Antrag wurde erfolgreich angenommen, und das Unternehmen eröffnet. Damit haben wir jetzt unser eigenes Raumfahrtunternehmen.<br><br>Als neuer Gründer darf ich dir mitteilen, dass wir ein Startkapital bekommen haben.<br><br>Du solltest es gut investieren und damit einen mittleren Wohnkomplex bauen, sodass wir unsere Kolonisten versorgen können.<br><br>Ich mach mich gleich auf die Suche nach Kolonisten.',
    target: 1,
    unit: 'Akzeptiert',
    manualAccept: true,
    getProgress: () => state.tasks?.completed?.start_future_step ? 1 : 0,
    getDetails: () => state.tasks?.completed?.start_future_step
      ? `✓ Belohnung vergeben · ${Number(state.tasks.startFutureStepColonistsAdded || 0)} / 100 Kolonisten eingezogen${Number(state.tasks.startFutureStepColonistsPending || 0) > 0 ? ` · ${Number(state.tasks.startFutureStepColonistsPending)} bereits gutgeschrieben und warten auf Wohnraum` : ''}`
      : '○ Aufgabe noch nicht akzeptiert',
    isComplete: () => !!state.tasks?.completed?.start_future_step
  },
  start_colonists: {
    group: 'start',
    name: 'Die Kolonisten',
    description: 'Meister!<br><br>Ich habe einige Kontakte von dir angeschrieben, die bereit wären, sich dem Unternehmen anzuschließen. Des Weiteren habe ich auch einige meiner Fellgeschwister kontaktiert.<br><br>Unser Postfach ist voll mit Unterstützung.<br><br>Wir sollten sofort mit dem Bau eines mittleren Wohnkomplexes anfangen, damit wir ihnen eine Unterkunft bereitstellen.',
    target: 1,
    unit: 'Akzeptiert',
    reward: 5000,
    manualAccept: true,
    requiresMediumResidentialHouse: true,
    getProgress: () => state.tasks?.completed?.start_colonists ? 1 : 0,
    getDetails: () => state.tasks?.completed?.start_colonists
      ? '✓ Voraussetzung erfüllt · Belohnung von 5.000 GD einmalig gutgeschrieben'
      : (Object.keys(bodies).some(id => id !== 'sun' && Number(getBuildingsOnPlanet(id).mediumResidentialHouse || 0) > 0)
        ? '✓ Mittleres Wohnhaus gebaut · bereit zum Akzeptieren'
        : '○ Baue zuerst ein Mittleres Wohnhaus'),
    isComplete: () => !!state.tasks?.completed?.start_colonists
  },
  luna_introduction: {
    group: 'newHome',
    name: 'DIE EINLEITUNG',
    description: 'Wir sollten anfangen, aus Luna einen Planeten für die Zukunft zu <strong>formen</strong>.<br><br>Es liegt an uns, die Menschheit <strong>weiterzubringen</strong>. <strong>Meister!!!</strong> Wir haben es in der Hand <strong>...!</strong>',
    target: 1,
    unit: 'Akzeptiert',
    manualAccept: true,
    getProgress: () => state.tasks?.completed?.luna_introduction ? 1 : 0,
    isComplete: () => !!state.tasks?.completed?.luna_introduction
  },
  exploration_unknown_terrain: {
    group: 'newHome',
    name: 'Erforschung unbekannten Terrains',
    description: 'Meister, wir sollten anfangen, unser Sonnensystem zu erforschen.<br>Als Start fangen wir mit unserem Mond Luna an.<br>Mit den erhaltenen Details und Informationen sollten wir bald mit der Luna-Mission starten.',
    target: 3,
    unit: 'Aufgaben',
    getProgress: () => {
      const centerBuilt = Boolean(state.uniqueBuildings?.satelliteCenter?.built);
      const center = state.uniqueBuildings?.satelliteCenter || {};
      const hasBuiltExplorationSatellite = Number(center.storedExploration || 0) > 0 ||
        Object.values(bodies).some(body => Array.isArray(body?.orbitSatellites) &&
          body.orbitSatellites.some(satellite => satellite?.type === 'explorationSatellite'));
      const lunaHasExplorationSatellite = Array.isArray(bodies.luna?.orbitSatellites) &&
        bodies.luna.orbitSatellites.some(satellite => satellite?.type === 'explorationSatellite');
      return Number(centerBuilt) + Number(hasBuiltExplorationSatellite) + Number(lunaHasExplorationSatellite);
    },
    getDetails: () => {
      const centerBuilt = Boolean(state.uniqueBuildings?.satelliteCenter?.built);
      const center = state.uniqueBuildings?.satelliteCenter || {};
      const hasBuiltExplorationSatellite = Number(center.storedExploration || 0) > 0 ||
        Object.values(bodies).some(body => Array.isArray(body?.orbitSatellites) &&
          body.orbitSatellites.some(satellite => satellite?.type === 'explorationSatellite'));
      const lunaHasExplorationSatellite = Array.isArray(bodies.luna?.orbitSatellites) &&
        bodies.luna.orbitSatellites.some(satellite => satellite?.type === 'explorationSatellite');
      return `${centerBuilt ? '✓' : '○'} Satellitenzentrum bauen<br>${hasBuiltExplorationSatellite ? '✓' : '○'} Erkundungssatellit bauen<br>${lunaHasExplorationSatellite ? '✓' : '○'} Mindestens 1 Erkundungssatellit zu Luna schicken`;
    },
    isComplete: () => {
      const centerBuilt = Boolean(state.uniqueBuildings?.satelliteCenter?.built);
      const center = state.uniqueBuildings?.satelliteCenter || {};
      const hasBuiltExplorationSatellite = Number(center.storedExploration || 0) > 0 ||
        Object.values(bodies).some(body => Array.isArray(body?.orbitSatellites) &&
          body.orbitSatellites.some(satellite => satellite?.type === 'explorationSatellite'));
      const lunaHasExplorationSatellite = Array.isArray(bodies.luna?.orbitSatellites) &&
        bodies.luna.orbitSatellites.some(satellite => satellite?.type === 'explorationSatellite');
      return centerBuilt && hasBuiltExplorationSatellite && lunaHasExplorationSatellite;
    }
  },
  luna_start: {
    group: 'newHome',
    name: 'Der Start',
    description: 'Meister!!! Wir sollten anfangen, die Infrastruktur aufzubauen. Das wird uns helfen, Luna mit eigenen Rohstoffen zu versorgen!',
    target: 20,
    unit: 'Gebäude',
    getProgress: () => Math.min(10, Number(getBuildingsOnPlanet('luna').ironMine || 0)) + Math.min(10, Number(getBuildingsOnPlanet('luna').stoneQuarry || 0)),
    getDetails: () => `Eisenminen auf Luna: ${Math.min(10, Number(getBuildingsOnPlanet('luna').ironMine || 0))} / 10 · Steinbrüche auf Luna: ${Math.min(10, Number(getBuildingsOnPlanet('luna').stoneQuarry || 0))} / 10`,
    isComplete: () => Number(getBuildingsOnPlanet('luna').ironMine || 0) >= 10 && Number(getBuildingsOnPlanet('luna').stoneQuarry || 0) >= 10
  },
  moon_escape: {
    group: 'moon',
    name: 'Der Ausweg',
    description: 'Wir sollten den Ausbau auf der Erde deutlich beschleunigen. Baue 15 Stahlwerke und 15 Baustoffwerke.',
    target: 30,
    unit: 'Gebäude',
    getProgress: () => Math.min(15, Number(getBuildingsOnPlanet('earth').steelworks || 0)) + Math.min(15, Number(getBuildingsOnPlanet('earth').buildingMaterialsFactory || 0)),
    getDetails: () => `Stahlwerke: ${Math.min(15, Number(getBuildingsOnPlanet('earth').steelworks || 0))} / 15 · Baustoffwerke: ${Math.min(15, Number(getBuildingsOnPlanet('earth').buildingMaterialsFactory || 0))} / 15`,
    isComplete: () => Number(getBuildingsOnPlanet('earth').steelworks || 0) >= 15 && Number(getBuildingsOnPlanet('earth').buildingMaterialsFactory || 0) >= 15
  },
  moon_battery_technology: {
    group: 'moon',
    name: 'Batterien Technik',
    description: 'Es ist an der Zeit, neue Rohstoffe abzubauen. Sie werden uns helfen, die Schwerindustrie in Gang zu bekommen.<br><br><strong>AUFGABE:</strong><br>Baue 2 Lithiummminen und 1 Lithiumraffinerie.',
    target: 3,
    unit: 'Gebäude',
    getProgress: () => Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => {
      const buildings = getBuildingsOnPlanet(id);
      return sum + Math.min(2, Number(buildings.lithiumMine || 0)) +
        Math.min(1, Number(buildings.lithiumRefinery || 0));
    }, 0),
    getDetails: () => {
      const totals = Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => {
        const buildings = getBuildingsOnPlanet(id);
        sum.lithiumMine += Number(buildings.lithiumMine || 0);
        sum.lithiumRefinery += Number(buildings.lithiumRefinery || 0);
        return sum;
      }, { lithiumMine: 0, lithiumRefinery: 0 });
      return `Lithiummminen: ${Math.min(2, totals.lithiumMine)} / 2 · Lithiumraffinerie: ${Math.min(1, totals.lithiumRefinery)} / 1`;
    },
    isComplete: () => Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => {
      const buildings = getBuildingsOnPlanet(id);
      return sum + Number(buildings.lithiumMine || 0);
    }, 0) >= 2 && Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) =>
      sum + Number(getBuildingsOnPlanet(id).lithiumRefinery || 0), 0) >= 1
  },
  research_concept_intro: {
    group: 'researchConcept',
    name: 'Forschung und Forschungsaufträge',
    description: 'Meister!!! Wir haben <strong>einen Wissenschaftsbereich</strong>. Dort haben wir die <strong>Chance</strong>, neue Forschungen und <strong>neue</strong> Wege <strong>freizuschalten</strong>.<br><br>Wir sollten es jetzt gleich <strong>ausprobieren</strong>.',
    target: 1,
    unit: 'Akzeptiert',
    manualAccept: true,
    getProgress: () => state.tasks?.completed?.research_concept_intro ? 1 : 0,
    getDetails: () => state.tasks?.completed?.research_concept_intro
      ? '✓ Forschungsbereich und Forschungsaufträge kennengelernt'
      : '○ Aufgabe noch nicht akzeptiert',
    isComplete: () => !!state.tasks?.completed?.research_concept_intro
  },
  research_concept_first_research: {
    group: 'researchConcept',
    name: 'Beginn der Forschung',
    description: 'Wir sollten anfangen, die erste Forschung zu absolvieren.',
    target: 1,
    unit: 'Forschungen',
    getProgress: () => Object.values(state.research?.completed || {}).some(Boolean) ? 1 : 0,
    getDetails: () => Object.values(state.research?.completed || {}).some(Boolean)
      ? '✓ Erste Forschung erfolgreich abgeschlossen'
      : '○ Noch keine Forschung abgeschlossen',
    isComplete: () => Object.values(state.research?.completed || {}).some(Boolean)
  },
  moon_spaceport: {
    group: 'moon',
    name: 'Weltraumhafen',
    description: 'Wir sollten jetzt anfangen, eine Raketenfabrik zu bauen, damit wir beginnen können, die Raumfahrt zu organisieren. Über die Raketenfabrik schaffen wir es dann, neue Meilensteine zu erreichen.<br><br><strong>Aufgabe:</strong> Baue eine Raketenfabrik auf der Erde.',
    target: 1,
    unit: 'Bedingung erfüllt',
    reward: 10000,
    getProgress: () => Number(getBuildingsOnPlanet('earth').rocketFactory || 0) >= 1 ? 1 : 0,
    getDetails: () => Number(getBuildingsOnPlanet('earth').rocketFactory || 0) >= 1
      ? '✓ Raketenfabrik auf der Erde vollständig gebaut'
      : '○ Raketenfabrik auf der Erde noch nicht fertiggestellt',
    isComplete: () => Number(getBuildingsOnPlanet('earth').rocketFactory || 0) >= 1
  },
  moon_power: {
    group: 'moon',
    name: 'Strom',
    description: 'Es wird Zeit, dass unser Unternehmen anfängt, Strom zu produzieren. Mit diesem Strom ist es möglich, unsere Projekte voranzutreiben.<br><br><strong>AUFGABE:</strong><br>Baue eine Kohlemine auf der Erde und ein Kohlekraftwerk auf der Erde.',
    target: 2,
    unit: 'Gebäude',
    reward: 5000,
    getProgress: () => Math.min(1, Number(getBuildingsOnPlanet('earth').coalMine || 0)) +
      Math.min(1, Number(getBuildingsOnPlanet('earth').coalPowerPlant || 0)),
    getDetails: () => `Kohlemine: ${Math.min(1, Number(getBuildingsOnPlanet('earth').coalMine || 0))} / 1 · Kohlekraftwerk: ${Math.min(1, Number(getBuildingsOnPlanet('earth').coalPowerPlant || 0))} / 1`,
    isComplete: () => Number(getBuildingsOnPlanet('earth').coalMine || 0) >= 1 &&
      Number(getBuildingsOnPlanet('earth').coalPowerPlant || 0) >= 1
  },
  moon_power: {
    group: 'moon',
    name: 'Strom',
    description: 'Es wird Zeit, dass unser Unternehmen anfängt, Strom zu produzieren. Mit diesem Strom ist es möglich, unsere Projekte voranzutreiben.<br><br><strong>AUFGABE:</strong><br>Baue eine Kohlemine auf der Erde und ein Kohlekraftwerk auf der Erde.',
    target: 2,
    unit: 'Gebäude',
    reward: 5000,
    getProgress: () => Math.min(1, Number(getBuildingsOnPlanet('earth').coalMine || 0)) +
      Math.min(1, Number(getBuildingsOnPlanet('earth').coalPowerPlant || 0)),
    getDetails: () => `Kohlemine: ${Math.min(1, Number(getBuildingsOnPlanet('earth').coalMine || 0))} / 1 · Kohlekraftwerk: ${Math.min(1, Number(getBuildingsOnPlanet('earth').coalPowerPlant || 0))} / 1`,
    isComplete: () => Number(getBuildingsOnPlanet('earth').coalMine || 0) >= 1 &&
      Number(getBuildingsOnPlanet('earth').coalPowerPlant || 0) >= 1
  },
  atom_decision: {
    group: 'atom',
    name: 'Neue Entscheidungswege',
    description: 'Wir sollten einen neuen Weg der Energieherstellung einschlagen. Baue einen Kernreaktor I und lasse ihn durchgehend zwei Ingame-Tage lang Strom produzieren.',
    target: 172800,
    unit: 'Ingame-Sekunden',
    getProgress: () => Number(state.tasks?.atomReactorRunSeconds || 0),
    isComplete: () => Number(state.tasks?.atomReactorRunSeconds || 0) >= 172800
  },
  atom_new_way: {
    group: 'atom',
    name: 'Der neue Ausweg',
    description: 'Wir sollten schnellstens anfangen, neue Projekte zu starten, um den wachsenden Stromverbrauch decken zu können. Habe weniger als drei Kohlekraftwerke.',
    target: 1,
    unit: 'Bedingung erfüllt',
    reward: 50000,
    getProgress: () => totalCoalPowerPlantsBuilt() < 3 ? 1 : 0,
    isComplete: () => totalCoalPowerPlantsBuilt() < 3
  },
  atom_ready: {
    group: 'atom',
    name: 'Wir sind bereit für neue Wege',
    description: 'Es ist an der Zeit, neue Wege der Atomtechnik einzuschlagen. Dies wird unsere Leistung deutlich erhöhen und die Umwelt schonen. Produziere 6.000 MW mit Atomkraft.',
    target: 6000,
    unit: 'MW',
    reward: 30000,
    getProgress: () => totalNuclearPowerProduction()
  },
  crazy_researcher_news: {
    group: 'crazyResearch',
    name: 'Die Nachricht',
    description: 'Wir haben soeben von der Erde erfahren, dass unser Forscher Mr. Humpels nicht mehr auf der Erde ist. Es gibt aktuell noch keine Informationen, wo er sein kann. Aber wir halten dich auf dem Laufenden. Zahle 4.000 Forschungspunkte.',
    target: 4000,
    unit: 'Forschungspunkte',
    getProgress: () => Number(state.tasks?.researchPointsPaidForHumpels || 0),
    isComplete: () => Number(state.tasks?.researchPointsPaidForHumpels || 0) >= 4000,
    action: 'payResearch'
  },
  crazy_researcher_biography: {
    group: 'crazyResearch',
    name: 'Dr Humpels Biographie',
    description: 'Dr. Humpels, Atomphysiker und Nobelpreisträger. Sein Wissen hat die Menschheit im Bereich Rüstung und Atomphysik weitergebracht. Seine letzten Ideen waren erste große Fusionskraftwerke. Er ist Vater zweier Kinder und widmete sein Lebenswerk der Atom- und Physikwissenschaft.<br><br>Jetzt scheint er spurlos verschwunden zu sein.',
    target: 1,
    unit: 'Akzeptiert',
    manualAccept: true,
    getProgress: () => state.tasks?.completed?.crazy_researcher_biography ? 1 : 0,
    isComplete: () => !!state.tasks?.completed?.crazy_researcher_biography
  },
  crazy_researcher_gray_day: {
    group: 'crazyResearch',
    name: 'Ein grauer Tag.',
    description: 'Dr. Humpels scheint wirklich nicht mehr da zu sein. Sein Büro ist <strong>vollgestellt</strong>. Seine vertrauten Bilder der Familie <strong>stehen</strong> noch auf dem Tisch.<br><br>Wir haben <strong>keine Anhaltspunkte</strong>. Ich glaube, <strong>dass</strong> er <strong>entführt</strong> wurde. Er würde <strong>sonst nicht</strong> alles stehen lassen, <strong>was</strong> ihm wichtig war',
    target: 1,
    unit: 'Akzeptiert',
    manualAccept: true,
    getProgress: () => state.tasks?.completed?.crazy_researcher_gray_day ? 1 : 0,
    isComplete: () => !!state.tasks?.completed?.crazy_researcher_gray_day
  },
  crazy_researcher_search: {
    group: 'crazyResearch',
    name: 'Die Suche',
    description: 'Wir sollten dringend einen Suchtrupp losschicken ... Sie sollen sich um das Projekt kümmern ... Wir müssen Humpels finden, bevor er anderen in die Hände fällt ...',
    target: 1,
    unit: 'Akzeptiert',
    manualAccept: true,
    requiresSearchTeam: true,
    getProgress: () => state.tasks?.completed?.crazy_researcher_search ? 1 : 0,
    isComplete: () => !!state.tasks?.completed?.crazy_researcher_search
  },
  crazy_researcher_first_findings: {
    group: 'crazyResearch',
    name: 'Erste Erkenntnisse',
    description: 'Meister! Unser Suchtrupp ist angekommen – an dem letzten bekannten Aufenthaltsort von Dr. Humpels. Leider konnte er ihn dort nicht antreffen. Das Büro war stark verwüstet. Auf dem Tisch konnten wir einige Dokumente finden.<br><br>Wir werden jetzt erst mal die Spuren sichern und uns gleich melden.',
    target: 86400000,
    unit: 'Ingame-Zeit',
    manualAccept: true,
    timedAcceptDurationMs: 86400000,
    getProgress: () => {
      if (state.tasks?.crazyResearcherFirstFindingsStarted !== true) return 0;
      const startedAt = Number(state.tasks?.crazyResearcherFirstFindingsStartedAt);
      if (!Number.isFinite(startedAt) || startedAt < 0) return 0;
      return Math.min(86400000, Math.max(0, gameNow() - startedAt));
    },
    isComplete: () => !!state.tasks?.completed?.crazy_researcher_first_findings
  }
};

function totalIronMinesBuilt() {
  return Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => sum + Number(getBuildingsOnPlanet(id).ironMine || 0), 0);
}
function totalSteelworksBuilt() {
  return Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => sum + Number(getBuildingsOnPlanet(id).steelworks || 0), 0);
}
function totalStoneQuarriesBuilt() {
  return Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => sum + Number(getBuildingsOnPlanet(id).stoneQuarry || 0), 0);
}
function totalBuildingMaterialsFactoriesBuilt() {
  return Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => sum + Number(getBuildingsOnPlanet(id).buildingMaterialsFactory || 0), 0);
}
function totalCoalPowerPlantsBuilt() {
  return Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => sum + Number(getBuildingsOnPlanet(id).coalPowerPlant || 0), 0);
}
function totalNuclearPowerProduction() {
  return Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => {
    const b = getOperationalBuildingsOnPlanet(id);
    const storage = getPlanetStorage(id);
    const reactorIOutput = Number(storage.nuclearFuel || 0) > 0 ? Number(b.nuclearReactor || 0) * 1000 : 0;
    const reactorIIOutput = Number(storage.uranium || 0) > 0 ? Number(b.nuclearReactorII || 0) * 900 : 0;
    return sum + reactorIOutput + reactorIIOutput;
  }, 0);
}
function updateAtomReactorRuntime(deltaGameSeconds) {
  if (!state.tasks) state.tasks = {};
  const hasProducingReactor = Object.keys(bodies).some(id =>
    id !== 'sun' && nuclearReactorElectricityProduction(id) > 0 && Number(getPlanetStorage(id).nuclearFuel || 0) > 0
  );
  if (hasProducingReactor) {
    if (deltaGameSeconds > 0) {
      state.tasks.atomReactorRunSeconds = Math.min(172800, Number(state.tasks.atomReactorRunSeconds || 0) + deltaGameSeconds);
    }
  } else {
    // Eine Unterbrechung der Stromproduktion setzt den zusammenhängenden Zwei-Tage-Zeitraum zurück.
    state.tasks.atomReactorRunSeconds = 0;
  }
}
function taskProgress(key) {
  const task = taskTypes[key];
  if (!task) return 0;
  return Math.min(task.target, Math.max(0, Number(task.getProgress()) || 0));
}
function taskIsComplete(key) {
  const task = taskTypes[key];
  if (!task) return false;
  if (state.tasks?.completed?.[key]) return true;
  if (typeof task.isComplete === 'function') return !!task.isComplete();
  return taskProgress(key) >= task.target;
}
function updateTasks() {
  if (!state.tasks) state.tasks = {};
  state.tasks.completed = state.tasks.completed || {};
  Object.keys(state.tasks.completed).forEach(key => {
    if (!Object.prototype.hasOwnProperty.call(taskTypes, key)) delete state.tasks.completed[key];
  });
  state.tasks.atomReactorRunSeconds = Number(state.tasks.atomReactorRunSeconds || 0);
  state.tasks.researchPointsPaidForHumpels = Number(state.tasks.researchPointsPaidForHumpels || 0);
  let changed = false;
  // Einmalige Reparaturmigration: Die Startkapital-Belohnung wird bei bereits
  // abgeschlossenen Spielständen zuverlässig dem Erd-Lager gutgeschrieben.
  // Eigener V3-Marker verhindert jede doppelte Auszahlung.
  if (state.tasks.completed.start_future_step && !state.tasks.startFutureStepRewardedV3) {
    const earthStorage = getPlanetStorage('earth');
    earthStorage.steel = Number(earthStorage.steel || 0) + 3000;
    earthStorage.buildingMaterials = Number(earthStorage.buildingMaterials || 0) + 3000;
    earthStorage.glass = Number(earthStorage.glass || 0) + 400;
    state.tasks.startFutureStepRewarded = true;
    state.tasks.startFutureStepRewardedV2 = true;
    state.tasks.startFutureStepRewardedV3 = true;
    changed = true;
  }
  // Ältere Migration bleibt für Spielstände erhalten, in denen die Aufgabe
  // noch nicht abgeschlossen ist.
  if (false && state.tasks.completed.start_future_step && !state.tasks.startFutureStepRewardedV2) {
    const earthStorage = getPlanetStorage('earth');
    if (state.tasks.startFutureStepRewarded) {
      // Ältere Versionen haben 2.000 Stahl, 2.000 Baustoffe und 500 Glas vergeben.
      earthStorage.steel = Number(earthStorage.steel || 0) + 1000;
      earthStorage.buildingMaterials = Number(earthStorage.buildingMaterials || 0) + 1000;
    } else {
      earthStorage.steel = Number(earthStorage.steel || 0) + 3000;
      earthStorage.buildingMaterials = Number(earthStorage.buildingMaterials || 0) + 3000;
      earthStorage.glass = Number(earthStorage.glass || 0) + 400;
      state.tasks.startFutureStepRewarded = true;
    }
    state.tasks.startFutureStepRewardedV2 = true;
    changed = true;
  }
  // Die 100 Start-Kolonisten werden sofort als Anspruch gutgeschrieben,
  // auch wenn noch kein Wohnraum vorhanden ist. Sie ziehen später automatisch
  // ein, sobald auf der Erde freier Wohnraum gebaut wurde.
  if (state.tasks.completed.start_future_step && !state.tasks.startFutureStepColonistsRewarded) {
    const alreadyAdded = Math.max(0, Number(state.tasks.startFutureStepColonistsAdded || 0));
    const alreadyPending = Math.max(0, Number(state.tasks.startFutureStepColonistsPending || 0));
    state.tasks.startFutureStepColonistsPending = Math.max(alreadyPending, 100 - alreadyAdded);
    state.tasks.startFutureStepColonistsRewarded = true;
    changed = true;
  }
  const findingsStartedAt = Number(state.tasks.crazyResearcherFirstFindingsStartedAt);
  if (!state.tasks.completed.crazy_researcher_first_findings &&
      state.tasks.crazyResearcherFirstFindingsStarted === true &&
      Number.isFinite(findingsStartedAt) && findingsStartedAt >= 0 &&
      gameNow() - findingsStartedAt >= 86400000) {
    state.tasks.completed.crazy_researcher_first_findings = true;
    changed = true;
  }
  Object.keys(taskTypes).forEach(key => {
    if (!state.tasks.completed[key] && taskIsComplete(key)) {
      state.tasks.completed[key] = true;
      if (key === 'atom_new_way' && !state.tasks.atomNewWayRewarded) {
        state.gunniDollar = Number(state.gunniDollar || 0) + 50000;
        state.tasks.atomNewWayColonistsAdded = Number(state.tasks.atomNewWayColonistsAdded || 0);
        state.tasks.atomNewWayColonistsPending = 20;
        state.tasks.atomNewWayRewarded = true;
      }
      if (key === 'atom_ready' && !state.tasks.atomReadyRewarded) {
        state.gunniDollar = Number(state.gunniDollar || 0) + 30000;
        state.tasks.atomReadyRewarded = true;
      }
      if (key === 'moon_spaceport' && !state.tasks.moonSpaceportRewarded) {
        state.gunniDollar = Number(state.gunniDollar || 0) + 10000;
        state.tasks.moonSpaceportRewarded = true;
      }
      changed = true;
    }
  });
  const pendingColonists = Math.max(0, Number(state.tasks.atomNewWayColonistsPending || 0));
  if (pendingColonists > 0) {
    const added = addColonistsToPlanet('earth', pendingColonists);
    if (added > 0) {
      state.tasks.atomNewWayColonistsAdded = Number(state.tasks.atomNewWayColonistsAdded || 0) + added;
      state.tasks.atomNewWayColonistsPending = pendingColonists - added;
      changed = true;
    }
  }
  const startFuturePending = Math.max(0, Number(state.tasks.startFutureStepColonistsPending || 0));
  if (startFuturePending > 0) {
    const added = addColonistsToPlanet('earth', startFuturePending);
    if (added > 0) {
      state.tasks.startFutureStepColonistsAdded = Number(state.tasks.startFutureStepColonistsAdded || 0) + added;
      state.tasks.startFutureStepColonistsPending = startFuturePending - added;
      changed = true;
    }
  }
  return changed;
}
function payHumpelsResearchPoints() {
  if (taskIsComplete('crazy_researcher_news')) return;
  const available = Number(state.research?.points || 0);
  if (available < 4000) {
    if (typeof showToast === 'function') showToast('Du benötigst 4.000 Forschungspunkte.');
    else alert('Du benötigst 4.000 Forschungspunkte.');
    return;
  }
  state.research.points = available - 4000;
  state.tasks.researchPointsPaidForHumpels = 4000;
  taskProgressUpdate();
  saveGame(false);
  renderTopResources();
  if (typeof renderResearch === 'function') renderResearch();
}
function renderTasks() {
  const panel = document.querySelector('#tasks-content');
  if (!panel) return;
  updateTasks();
  const view = panel.dataset.activeTaskView || 'home';
  const taskGroupLabels = {
    start: '🚀 Der Start',
    moon: '🌙 Griff nach dem Mond',
    newHome: '🌍 Die neue Heimat',
    atom: '⚛️ Projekt Atom',
    crazyResearch: '🧪 Der Verrückte Forscher',
    researchConcept: '📚 Forschungskonzept'
  };
  const groupOrder = ['start', 'moon', 'newHome', 'atom', 'crazyResearch', 'researchConcept'];
  const taskGroups = groupOrder.map(id => ({
    id, label: taskGroupLabels[id],
    keys: Object.keys(taskTypes).filter(key => taskTypes[key].group === id)
  }));
  const renderTaskCard = key => {
    const t = taskTypes[key], progress = taskProgress(key), done = taskIsComplete(key);
    const percent = t.target > 0 ? Math.min(100, Math.floor(progress / t.target * 100)) : 0;
    const displayProgress = t.unit === 'Ingame-Sekunden'
      ? formatGameDuration(progress)
      : (t.unit === 't' ? progress.toFixed(2) : progress.toLocaleString('de-DE', { maximumFractionDigits: 0 }));
    const target = t.unit === 'Ingame-Sekunden' ? '2 Tage' : Number(t.target).toLocaleString('de-DE');
    const timedStarted = t.timedAcceptDurationMs
      ? state.tasks?.crazyResearcherFirstFindingsStarted === true
      : false;
    const remaining = t.timedAcceptDurationMs ? Math.max(0, t.timedAcceptDurationMs - progress) : 0;
    const progressLabel = t.timedAcceptDurationMs
      ? (done ? 'Untersuchung abgeschlossen' : timedStarted ? `Verbleibend: ${formatGameDuration(remaining / 1000)}` : 'Warte auf Annahme')
      : (t.unit === 'Bedingung erfüllt'
        ? (done ? 'Bedingung erfüllt' : 'Noch nicht erfüllt')
        : `${displayProgress} / ${target} ${t.unit}`);
    return `<div class="task-card ${done ? 'task-done' : 'task-pending'}">
      <div class="task-title"><strong>${done ? '✅' : '⬜'} ${t.name}</strong>${t.reward ? `<span class="task-reward">+${t.reward.toLocaleString('de-DE')} GD</span>` : ''}</div>
      ${key === 'start_company' ? '<img class="task-illustration task-start-company-gif" src="assets/00001.gif" alt="Ratte hält einen Unternehmens-Anmeldebogen">' : ''}
      ${key === 'start_future_step' ? '<img class="task-illustration task-start-future-gif" src="assets/00002.gif" alt="Ein Schritt in die Zukunft">' : ''}
      <div class="hint">${t.description}</div>
      <div class="task-progress-text"><span>Fortschritt</span><strong>${percent}%</strong></div>
      <div class="task-progress"><i style="width:${percent}%"></i></div>
      <div class="task-progress-text"><span>${progressLabel}</span></div>
      ${t.getDetails ? `<div class="task-progress-text"><span>${t.getDetails()}</span></div>` : ''}
      ${t.manualAccept ? `<button type="button" class="small-button" data-accept-task="${key}" ${(done || (t.timedAcceptDurationMs && timedStarted) || (t.requiresMediumResidentialHouse && !Object.keys(bodies).some(id => id !== 'sun' && Number(getBuildingsOnPlanet(id).mediumResidentialHouse || 0) > 0))) ? 'disabled' : ''}>${done ? 'Abgeschlossen ✓' : (t.timedAcceptDurationMs && timedStarted ? 'In Bearbeitung' : 'Akzeptieren')}</button>` : ''}
      ${key === 'start_company' ? `<div class="task-company-name-entry"><label for="task-company-name-input">Unternehmensname (3–32 Zeichen)</label><div class="player-profile-name-row"><input id="task-company-name-input" type="text" minlength="3" maxlength="32" autocomplete="organization" placeholder="Name deines Unternehmens" value="${String((typeof SFOGuestProfile !== 'undefined' && SFOGuestProfile.getProfile()?.companyName) || state.companyName || '').replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]))}" ${done ? 'disabled' : ''}><button type="button" class="small-button" data-save-task-company ${done ? 'disabled' : ''}>${done ? 'Unternehmen benannt ✓' : 'Namen festlegen'}</button></div><p class="hint" data-task-company-status>${done ? 'Dein Unternehmensname wurde gespeichert.' : 'Der Name wird auf weltweite Einzigartigkeit geprüft.'}</p></div>` : ''}
      ${t.action === 'payResearch' ? `<button type="button" class="small-button" data-pay-humpels ${done ? 'disabled' : ''}>${done ? 'Forschungspunkte bezahlt' : '4.000 Forschungspunkte einzahlen'}</button>` : ''}
      ${key === 'research_concept_first_research' ? `<button type="button" class="small-button" data-open-research>🔬 Forschung</button>` : ''}
      ${key === 'atom_new_way' && done ? `<div class="hint">Belohnung: 50.000 GD · Kolonisten auf der Erde: ${Number(state.tasks.atomNewWayColonistsAdded || 0)} / 20${Number(state.tasks.atomNewWayColonistsPending || 0) > 0 ? ` · ${Number(state.tasks.atomNewWayColonistsPending)} warten auf freien Wohnraum` : ''}</div>` : ''}
      ${key === 'start_future_step' ? '<div class="hint">Belohnung: 3.000 t Stahl · 3.000 t Baustoffe · 400 t Glas</div>' : ''}
      ${key === 'start_colonists' ? '<div class="hint">Voraussetzung: Mittleres Wohnhaus bauen<br>Belohnung: 5.000 GD</div>' : ''}
    </div>`;
  };
  if (view === 'home') {
    panel.innerHTML = `<div class="task-home-tiles">
      <button type="button" class="task-home-tile task-home-tile-quests" data-task-view="tasks"><span class="task-home-icon">📋</span><strong>Aufgaben</strong><span>Alle Aufträge und Ziele</span></button>
    </div>`;
    panel.querySelectorAll('[data-task-view]').forEach(button => button.addEventListener('click', () => {
      panel.dataset.activeTaskView = button.dataset.taskView;
      renderTasks();
    }));
    return;
  }
  const total = taskGroups.reduce((sum, group) => sum + group.keys.length, 0);
  const completed = taskGroups.reduce((sum, group) => sum + group.keys.filter(taskIsComplete).length, 0);
  panel.innerHTML = `<div class="task-subview">
    <button type="button" class="small-button" data-task-home>← Zur Auswahl</button>
    <h3>📋 Aufgaben · Ziele und Fortschritt</h3>
    <div class="task-overall-progress">${completed} / ${total} Aufgaben abgeschlossen</div>
    ${taskGroups.map(group => {
      const count = group.keys.filter(taskIsComplete).length;
      const open = panel.dataset['openGroup_' + group.id] !== 'false';
      return `<section class="task-group-section">
        <button type="button" class="task-group-toggle" data-task-group="${group.id}" aria-expanded="${open}">
          <span>${open ? '▾' : '▸'} ${group.label}</span><strong>${count} / ${group.keys.length}</strong>
        </button>
        ${open ? `<div class="tasks-list">${group.keys.length ? group.keys.map(renderTaskCard).join('') : '<div class="hint">Hier werden künftig neue Aufgaben erscheinen.</div>'}</div>` : ''}
      </section>`;
    }).join('')}
  </div>`;
  panel.querySelector('[data-task-home]')?.addEventListener('click', () => {
    panel.dataset.activeTaskView = 'home';
    renderTasks();
  });
  panel.querySelectorAll('[data-task-group]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.taskGroup;
    panel.dataset['openGroup_' + id] = button.getAttribute('aria-expanded') === 'true' ? 'false' : 'true';
    renderTasks();
  }));
  panel.querySelector('[data-save-task-company]')?.addEventListener('click', async () => {
    const input = panel.querySelector('#task-company-name-input');
    const status = panel.querySelector('[data-task-company-status]');
    const button = panel.querySelector('[data-save-task-company]');
    if (!input || typeof SFOGuestProfile === 'undefined') {
      if (status) status.textContent = 'Unternehmensprofil ist derzeit nicht verfügbar.';
      return;
    }
    try {
      if (button) button.disabled = true;
      if (status) status.textContent = 'Unternehmensname wird geprüft …';
      const profile = await SFOGuestProfile.setCompanyName(input.value);
      state.companyName = profile.companyName;
      saveGame(false);
      if (status) status.textContent = `Unternehmen „${profile.companyName}“ erfolgreich angelegt!`;
      renderTasks();
    } catch (error) {
      if (status) status.textContent = error.message || 'Der Name konnte nicht gespeichert werden.';
      if (button) button.disabled = false;
    }
  });
  panel.querySelector('[data-pay-humpels]')?.addEventListener('click', payHumpelsResearchPoints);
  panel.querySelector('[data-open-research]')?.addEventListener('click', () => {
    const tasksPanel = document.querySelector('#tasks-panel');
    if (tasksPanel) tasksPanel.hidden = true;
    document.body.classList.remove('tasks-window-open');
    const researchButton = document.querySelector('#research-button');
    if (researchButton) {
      researchButton.click();
    } else {
      const researchPanel = document.querySelector('#research-panel');
      if (researchPanel) {
        researchPanel.hidden = false;
        renderResearch();
      }
    }
  });
  panel.querySelectorAll('[data-accept-task]').forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.acceptTask;
    const task = taskTypes[key];
    if (!task || !task.manualAccept || taskIsComplete(key)) return;
    if (task.timedAcceptDurationMs) {
      if (!state.tasks) state.tasks = {};
      if (state.tasks.crazyResearcherFirstFindingsStarted === true) return;
      state.tasks.crazyResearcherFirstFindingsStartedAt = gameNow();
      state.tasks.crazyResearcherFirstFindingsStarted = true;
      saveGame(false);
      renderTasks();
      if (typeof showMarketToast === 'function') {
        showMarketToast('Die Spuren werden gesichert. Die Untersuchung dauert einen Ingame-Tag.', true);
      }
      return;
    }
    if (task.requiresMediumResidentialHouse && !Object.keys(bodies).some(id => id !== 'sun' && Number(getBuildingsOnPlanet(id).mediumResidentialHouse || 0) > 0)) {
      if (typeof showMarketToast === 'function') showMarketToast('Baue zuerst ein Mittleres Wohnhaus.', false);
      return;
    }
    if (task.requiresSearchTeam) {
      const hq = state.uniqueBuildings?.researchHQ;
      const researcherCount = Math.max(0, Math.floor(Number(hq?.researchers) || 0));
      const assigned = ['nuclear', 'space', 'atmosphere', 'probes']
        .reduce((sum, department) => sum + Math.max(0, Math.floor(Number(hq?.departments?.[department]) || 0)), 0);
      const available = Math.max(0, researcherCount - assigned);
      if (!hq?.built || available < 3) {
        const message = !hq?.built
          ? 'Die Aufgabe kann nicht gestartet werden: Das Forschungszentrum ist nicht verfügbar.'
          : `Die Aufgabe kann nicht gestartet werden: Es fehlen Forscher. Benötigt werden 3 freie Forscher, verfügbar sind ${available}.`;
        if (typeof showMarketToast === 'function') showMarketToast(message, false);
        else alert(message);
        return;
      }
      hq.researchers = researcherCount - 3;
      if (!state.tasks) state.tasks = {};
      state.tasks.humpelsSearchResearchersAssigned = 3;
    }
    if (!state.tasks) state.tasks = {};
    if (!state.tasks.completed) state.tasks.completed = {};
    if (key === 'start_future_step' && !state.tasks.startFutureStepRewardedV3) {
      const earthStorage = getPlanetStorage('earth');
      earthStorage.steel = Number(earthStorage.steel || 0) + 3000;
      earthStorage.buildingMaterials = Number(earthStorage.buildingMaterials || 0) + 3000;
      earthStorage.glass = Number(earthStorage.glass || 0) + 400;
      state.tasks.startFutureStepRewarded = true;
      state.tasks.startFutureStepRewardedV2 = true;
      state.tasks.startFutureStepRewardedV3 = true;
    }
    state.tasks.completed[key] = true;
    if (key === 'start_colonists' && !state.tasks.startColonistsRewarded) {
      state.gunniDollar = Number(state.gunniDollar || 0) + 5000;
      state.tasks.startColonistsRewarded = true;
    }
    saveGame(false);
    if (key === 'start_future_step') {
      if (typeof renderTopResources === 'function') renderTopResources();
      if (typeof showMarketToast === 'function') showMarketToast('Startkapital gutgeschrieben: 3.000 t Stahl, 3.000 t Baustoffe und 400 t Glas auf der Erde.', true);
    }
    if (key === 'start_colonists') {
      if (typeof renderTopResources === 'function') renderTopResources();
      if (typeof showMarketToast === 'function') showMarketToast('Aufgabe abgeschlossen! 5.000 GD wurden gutgeschrieben.', true);
    }
    renderTasks();
    if (task.requiresSearchTeam && typeof showMarketToast === 'function') {
      showMarketToast('Suchtrupp zusammengestellt: 3 Forscher wurden dem Projekt zugeteilt.', true);
    }
  }));
}
function taskProgressUpdate() {
  const changed = updateTasks();
  const panel = document.querySelector('#tasks-panel');
  const active = document.activeElement;
  // Android-Tastatur: Das Namensfeld darf während der Eingabe nicht durch
  // einen periodischen Aufgaben-Refresh ersetzt werden, sonst verliert es
  // den Fokus und die Bildschirmtastatur schließt sich sofort.
  const editingCompanyName = active && active.id === 'task-company-name-input';
  if (panel && !panel.hidden && !editingCompanyName) renderTasks();
  updateCompanyHeadquartersMenu();
  if (changed) saveGame(false);
}


function formatGameDuration(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (days > 0) return `${days} Tag${days === 1 ? '' : 'e'} · ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}
