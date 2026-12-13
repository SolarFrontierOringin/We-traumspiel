// ==========================================
// NEUIGKEITEN & WIRTSCHAFT – Buttons
// ==========================================
function getColonistSatisfaction(id) {
  const storage = getPlanetStorage(id);
  const water = Number(storage.water || 0) > 1e-12;
  const bread = Number(storage.bread || 0) > 1e-12;
  const body = ensureColonistData(id);
  const wine = body?.wineSupplyEnabled !== false && Number(storage.wine || 0) > 1e-12;
  const computers = body?.computerSupplyEnabled !== false && Number(storage.computers || 0) > 1e-12;
  if (!water) return 0;
  const baseSatisfaction = !bread ? 50 : (wine ? 125 : 100);
  // Wein und Computer sind Zusatzversorgung: beide Boni setzen Wasser und Brot voraus.
  return Math.min(200, baseSatisfaction + (bread && computers ? 25 : 0));
}

function getColonistGrowthStep(id) {
  const satisfaction = getColonistSatisfaction(id);
  if (satisfaction >= 200) return [2, 60];
  if (satisfaction >= 175) return [2, 70];
  if (satisfaction >= 150) return [1, 60];
  if (satisfaction >= 125) return [1, 90];
  if (satisfaction >= 100) return [1, 110];
  if (satisfaction >= 50) return [1, 120];
  return [0, 0];
}

function getColonistHourlyGrowthEstimate(id) {
  const body = ensureColonistData(id);
  const pop = colonistsOnPlanet(id);
  if (!body || pop <= 0 || body.colonistGrowthPercent <= 0 || housingFree(id) <= 0 ||
      getColonistSatisfaction(id) < 50 || !getColonistAtmosphereStatus(id).normalHousingAllowed) return 0;
  const [count, interval] = getColonistGrowthStep(id);
  return interval > 0 ? count / interval * (body.colonistGrowthPercent / 100) * 3600 : 0;
}

function renderColonistsPanel() {
  const panel = document.querySelector('#colonists-content');
  if (!panel) return;
  const ids = Object.keys(bodies).filter(id => id !== 'sun').sort((a, b) => { const priority = id => id === 'earth' ? 0 : id === 'luna' ? 1 : 2; return priority(a) - priority(b) || String(bodies[a]?.name || a).localeCompare(String(bodies[b]?.name || b), 'de'); });
  const openPlanetIds = new Set([...panel.querySelectorAll('.colonists-planet-card[open]')].map(card => card.dataset.planetId));
  const allColonists = ids.reduce((sum, id) => sum + colonistsOnPlanet(id), 0);
  const workforceTotals = ids.reduce((sum, id) => {
    const stats = window.SolarFrontierWorkforce?.getSummary?.(id, bodies[id]);
    sum.assigned += Number(stats?.assignedWorkers || 0);
    sum.free += Number(stats?.freeWorkers ?? colonistsOnPlanet(id));
    return sum;
  }, { assigned: 0, free: 0 });
  const foodNeed = allColonists * (0.001 / 86400);
  const waterNeed = allColonists * (2 / 86400);
  panel.innerHTML = `
    <div class="colonists-summary">
      <div class="colonists-summary-card"><span>👥 Kolonisten gesamt</span><strong data-colonists-total>${allColonists.toLocaleString('de-DE')}</strong></div>
      <div class="colonists-summary-card"><span>🧑‍🏭 Beschäftigt</span><strong>${Math.floor(workforceTotals.assigned).toLocaleString('de-DE')}</strong></div>
      <div class="colonists-summary-card"><span>🧑‍🚀 Frei verfügbar</span><strong>${Math.floor(workforceTotals.free).toLocaleString('de-DE')}</strong></div>
      <div class="colonists-summary-card"><span>💵 GünniDollar-Einnahmen</span><strong data-colonists-income>${(allColonists * 0.0002).toLocaleString('de-DE', {maximumFractionDigits:6})}/s</strong></div>
      <div class="colonists-summary-card"><span>🍞 Brotbedarf</span><strong data-bread-need>${foodNeed.toLocaleString('de-DE',{maximumFractionDigits:6})} t/s</strong></div>
      <div class="colonists-summary-card"><span>💧 Wasserbedarf</span><strong data-water-need>${waterNeed.toLocaleString('de-DE',{maximumFractionDigits:4})} L/s</strong></div>
    </div>
    <p class="hint">Die Zufriedenheit wird für jeden Planeten einzeln berechnet: Wasser = 50 %, Wasser und Brot = 100 %, Wasser, Brot und Wein = 125 %. Computer geben zusätzlich 25 Prozentpunkte Zufriedenheit, sofern Wasser vorhanden ist. Die Zufriedenheit bestimmt das Kolonistenwachstum. Wasser ist Grundversorgung; ohne Wasser gibt es kein Wachstum. Freier Wohnraum und geeignete Atmosphärenbedingungen sind ebenfalls erforderlich.</p>
    <div class="colonists-planet-list">
      ${ids.map(id => {
        const body = ensureColonistData(id);
        const storage = getPlanetStorage(id);
        const pop = Number(body?.colonists || 0);
        const capacity = housingCapacity(id);
        const free = Math.max(0, capacity - pop);
        const supplied = pop <= 0 || Number(storage.water || 0) > 0;
        const satisfaction = getColonistSatisfaction(id);
        const [growthBatch, growthInterval] = getColonistGrowthStep(id);
        const satisfactionLabel = satisfaction >= 150 ? 'Wasser, Brot, Wein und Computer' : satisfaction >= 125 ? 'Wasser, Brot und Wein' : satisfaction >= 100 ? 'Wasser und Brot' : satisfaction >= 75 ? 'Wasser und Computer' : satisfaction >= 50 ? 'Nur Wasser' : 'Wasser fehlt';
        const housingText = housingBuildingKeys.filter(key => Number(getBuildingsOnPlanet(id)[key] || 0) > 0).map(key => `${buildingTypes[key].name}: ${getBuildingsOnPlanet(id)[key]}`).join(' · ') || 'Keine Wohngebäude';
        return `<details class="colonists-planet-card" data-planet-id="${id}" ${openPlanetIds.has(id) ? 'open' : ''}>
          <summary class="colonists-planet-head"><h3>${body.name}</h3><span><strong data-pop="${id}">${pop.toLocaleString('de-DE')} Kolonisten</strong><span class="colonists-expand-hint"> · Details</span></span></summary>
          <div class="stat"><span>Wohnraum</span><strong data-housing="${id}">${pop} / ${capacity} · ${free} frei</strong></div>
          <div class="stat"><span>Beschäftigt</span><strong>${Math.floor(Number(window.SolarFrontierWorkforce?.getSummary?.(id, body)?.assignedWorkers || 0)).toLocaleString('de-DE')}</strong></div>
          <div class="stat"><span>Frei verfügbar</span><strong>${Math.floor(Number(window.SolarFrontierWorkforce?.getSummary?.(id, body)?.freeWorkers ?? pop)).toLocaleString('de-DE')}</strong></div>
          <div class="stat"><span>Brot im Oberflächenlager</span><strong data-bread="${id}">${Number(storage.bread || 0).toLocaleString('de-DE',{maximumFractionDigits:4})} t</strong></div>
          <div class="stat"><span>Wasser im Oberflächenlager</span><strong data-water="${id}">${Number(storage.water || 0).toLocaleString('de-DE',{maximumFractionDigits:2})} L</strong></div>
          <div class="stat"><span>Wein im Oberflächenlager</span><strong data-wine="${id}">${Number(storage.wine || 0).toLocaleString('de-DE',{maximumFractionDigits:4})} t</strong></div>
          <div class="stat"><span>Computer im Oberflächenlager</span><strong data-computers="${id}">${Number(storage.computers || 0).toLocaleString('de-DE',{maximumFractionDigits:4})} t</strong></div>
          <div class="colonist-satisfaction" data-satisfaction-card="${id}">
            <div class="colonist-satisfaction-head"><span>Kolonistenzufriedenheit</span><strong data-satisfaction-value="${id}">${satisfaction} %</strong></div>
            <div class="colonist-satisfaction-track"><div class="colonist-satisfaction-fill" data-satisfaction-fill="${id}" style="width:${Math.min(100,satisfaction/1.25)}%"></div></div>
            <small data-satisfaction-label="${id}">${satisfactionLabel}</small>
          </div>
          <div class="stat"><span>Fahrzeuge im Oberflächenlager</span><strong data-vehicles="${id}">${formatTons(Number(storage.vehicles || 0))}</strong></div>
          <div class="luxury-controls" aria-label="Luxusgüter für ${body.name}">
            <div class="luxury-control"><button type="button" data-toggle-vehicle-luxury="${id}" class="luxury-switch ${body.vehicleLuxuryEnabled ? 'is-on' : 'is-off'}" aria-pressed="${body.vehicleLuxuryEnabled ? 'true' : 'false'}">🚗 Fahrzeuge<br><span>${body.vehicleLuxuryEnabled ? 'EIN' : 'AUS'}</span></button><small data-vehicle-luxury-status="${id}">${Number(storage.vehicles || 0) > 1e-12 ? 'Lager: ausreichend · +10 %' : 'Lager: leer · kein Bonus'}</small></div>
            <div class="luxury-control"><button type="button" data-toggle-chocolate-luxury="${id}" class="luxury-switch ${body.chocolateLuxuryEnabled ? 'is-on' : 'is-off'}" aria-pressed="${body.chocolateLuxuryEnabled ? 'true' : 'false'}">🍫 Schokolade<br><span>${body.chocolateLuxuryEnabled ? 'EIN' : 'AUS'}</span></button><small data-chocolate-luxury-status="${id}">${Number(storage.chocolate || 0) > 1e-12 ? 'Lager: ausreichend · +10 %' : 'Lager: leer · kein Bonus'}</small></div>
            <div class="luxury-control"><button type="button" data-toggle-furniture-luxury="${id}" class="luxury-switch ${body.furnitureLuxuryEnabled ? 'is-on' : 'is-off'}" aria-pressed="${body.furnitureLuxuryEnabled ? 'true' : 'false'}">🛋️ Luxusmöbel<br><span>${body.furnitureLuxuryEnabled ? 'EIN' : 'AUS'}</span></button><small data-furniture-luxury-status="${id}">${Number(storage.luxuryFurniture || 0) > 1e-12 ? 'Lager: ausreichend · +10 %' : 'Lager: leer · kein Bonus'}</small></div>
            <div class="luxury-control"><button type="button" data-toggle-wine-supply="${id}" class="luxury-switch ${body.wineSupplyEnabled !== false ? 'is-on' : 'is-off'}" aria-pressed="${body.wineSupplyEnabled !== false ? 'true' : 'false'}">🍷 Wein<br><span>${body.wineSupplyEnabled !== false ? 'EIN' : 'AUS'}</span></button><small data-wine-supply-status="${id}">${Number(storage.wine || 0) > 1e-12 ? 'Lager: vorhanden · +25 %' : 'Lager: leer · kein Bonus'}</small></div>
            <div class="luxury-control"><button type="button" data-toggle-computer-supply="${id}" class="luxury-switch ${body.computerSupplyEnabled !== false ? 'is-on' : 'is-off'}" aria-pressed="${body.computerSupplyEnabled !== false ? 'true' : 'false'}">💻 Computer<br><span>${body.computerSupplyEnabled !== false ? 'EIN' : 'AUS'}</span></button><small data-computer-supply-status="${id}">${Number(storage.computers || 0) > 1e-12 ? 'Lager: vorhanden · +25 %' : 'Lager: leer · kein Bonus'}</small></div>
          </div>
          <div class="stat"><span>Versorgungsstatus</span><strong data-supply="${id}" class="${supplied ? 'good' : 'warn'}">${pop === 0 ? 'Noch keine Kolonisten' : supplied ? 'Versorgung vorhanden' : 'Wachstum gestoppt: Wasser fehlt'}</strong></div>
          <div class="stat"><span>Wohngebäude</span><strong>${housingText}</strong></div>
          <div class="stat"><span>Wachstumsschritt</span><strong data-growth-step="${id}">${growthBatch > 0 ? `${growthBatch} Kolonist${growthBatch > 1 ? 'en' : ''} alle ${growthInterval} Sekunden` : 'Pausiert'}</strong></div>
          <div class="stat"><span>Zugewinn pro Stunde</span><strong data-growth-rate="${id}">${getColonistHourlyGrowthEstimate(id).toLocaleString('de-DE',{maximumFractionDigits:2})} Kolonisten</strong></div>
          <label class="colonists-growth-label" for="colonist-growth-${id}">Bevölkerungswachstum: <strong data-growth-value="${id}">${body.colonistGrowthPercent}%</strong></label>
          <input id="colonist-growth-${id}" class="colonist-growth-slider" type="range" min="0" max="100" step="1" value="${body.colonistGrowthPercent}" data-growth-planet="${id}">
          <div class="colonists-release-row"><label for="colonist-release-${id}">In freie Bevölkerung freigeben</label><input id="colonist-release-${id}" type="number" min="1" max="${pop}" step="1" value="1" data-release-amount="${id}" ${pop > 0 && FREE_POPULATION_PLANETS.has(id) && canReleaseFreePopulation(id) ? '' : 'disabled'}><button type="button" data-release-colonists="${id}" ${pop > 0 && FREE_POPULATION_PLANETS.has(id) && canReleaseFreePopulation(id) ? '' : 'disabled'}>Freigeben</button><small>${getFreePopulationReleaseStatus(id)}</small></div>
          <div class="colonists-remove-row"><label for="colonist-remove-${id}">Kolonisten entfernen</label><input id="colonist-remove-${id}" type="number" min="1" max="${pop}" step="1" value="1" data-remove-amount="${id}" ${pop > 0 ? '' : 'disabled'}><button type="button" data-remove-colonists="${id}" ${pop > 0 ? '' : 'disabled'}>Entfernen</button></div>
        </details>`;
      }).join('')}
    </div>`;
  panel.querySelectorAll('[data-growth-planet]').forEach(input => {
    input.addEventListener('input', () => {
      const id = input.dataset.growthPlanet;
      ensureColonistData(id).colonistGrowthPercent = Math.max(0, Math.min(100, Number(input.value) || 0));
      const output = panel.querySelector(`[data-growth-value="${id}"]`);
      if (output) output.textContent = `${input.value}%`;
    });
    input.addEventListener('change', () => saveGame(false));
  });
  panel.querySelectorAll('[data-toggle-vehicle-luxury]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.toggleVehicleLuxury;
    const body = ensureColonistData(id);
    body.vehicleLuxuryEnabled = body.vehicleLuxuryEnabled === false;
    saveGame(false);
    renderColonistsPanel();
  }));
  panel.querySelectorAll('[data-toggle-furniture-luxury]').forEach(button => button.addEventListener('click', () => {
    const body = ensureColonistData(button.dataset.toggleFurnitureLuxury);
    body.furnitureLuxuryEnabled = body.furnitureLuxuryEnabled === false;
    renderColonistsPanel(); saveGame(false);
  }));
  panel.querySelectorAll('[data-toggle-chocolate-luxury]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.toggleChocolateLuxury;
    const body = ensureColonistData(id);
    body.chocolateLuxuryEnabled = body.chocolateLuxuryEnabled === false;
    saveGame(false);
    renderColonistsPanel();
  }));
  panel.querySelectorAll('[data-toggle-wine-supply]').forEach(button => button.addEventListener('click', () => {
    const body = ensureColonistData(button.dataset.toggleWineSupply);
    body.wineSupplyEnabled = body.wineSupplyEnabled === false;
    saveGame(false);
    renderColonistsPanel();
  }));
  panel.querySelectorAll('[data-toggle-computer-supply]').forEach(button => button.addEventListener('click', () => {
    const body = ensureColonistData(button.dataset.toggleComputerSupply);
    body.computerSupplyEnabled = body.computerSupplyEnabled === false;
    saveGame(false);
    renderColonistsPanel();
  }));
  panel.querySelectorAll('[data-release-colonists]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.releaseColonists;
    const input = panel.querySelector(`[data-release-amount="${id}"]`);
    const amount = Math.floor(Number(input?.value) || 0);
    if (!FREE_POPULATION_PLANETS.has(id) || !canReleaseFreePopulation(id)) { alert(getFreePopulationReleaseStatus(id)); return; }
    const available = colonistsOnPlanet(id);
    if (amount < 1 || amount > available) { alert(`Bitte eine Zahl zwischen 1 und ${available} eingeben.`); return; }
    const removed = removeColonistsFromHousing(id, amount);
    if (removed > 0) {
      const body = ensureFreePopulationData(id);
      body.freePopulation += removed;
      saveGame(false);
      renderColonistsPanel();
      renderFreePopulationPanel();
      renderInfo();
    }
  }));
  panel.querySelectorAll('[data-remove-colonists]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.removeColonists;
    const input = panel.querySelector(`[data-remove-amount="${id}"]`);
    const amount = Math.floor(Number(input?.value) || 0);
    const current = colonistsOnPlanet(id);
    if (amount < 1 || amount > current) { alert(`Bitte eine Zahl zwischen 1 und ${current} eingeben.`); return; }
    if (!confirm(`${amount} Kolonisten auf ${bodies[id].name} wirklich entfernen?`)) return;
    removeColonistsFromHousing(id, amount);
    saveGame(false);
    renderColonistsPanel();
    renderInfo();
  }));
}

function refreshColonistsPanelLive() {
  const selectedHousing = infoPanel.querySelector(`[data-planet-housing="${state.selected}"]`);
  if (selectedHousing && bodies[state.selected]) {
    const population = colonistsOnPlanet(state.selected);
    const capacity = housingCapacity(state.selected);
    selectedHousing.textContent = `${population.toLocaleString('de-DE')} / ${capacity.toLocaleString('de-DE')} · ${Math.max(0, capacity - population).toLocaleString('de-DE')} frei`;
  }
  const selectedPopulation = infoPanel.querySelector(`[data-planet-colonists="${state.selected}"]`);
  if (selectedPopulation) selectedPopulation.textContent = colonistsOnPlanet(state.selected).toLocaleString('de-DE');
  const panel = document.querySelector('#colonists-panel');
  if (!panel || panel.hidden) return;
  const ids = Object.keys(bodies).filter(id => id !== 'sun');
  const total = ids.reduce((sum, id) => sum + colonistsOnPlanet(id), 0);
  const setText = (selector, value) => { const el = panel.querySelector(selector); if (el) el.textContent = value; };
  const planetCount = infoPanel.querySelector(`[data-planet-colonists="${state.selected}"]`);
  if (planetCount) planetCount.textContent = colonistsOnPlanet(state.selected).toLocaleString('de-DE');
  setText('[data-colonists-total]', total.toLocaleString('de-DE'));
  setText('[data-colonists-income]', `${(total * 0.0002).toLocaleString('de-DE',{maximumFractionDigits:6})}/s`);
  setText('[data-bread-need]', `${(total * (0.001 / 86400)).toLocaleString('de-DE',{maximumFractionDigits:8})} t/s`);
  setText('[data-water-need]', `${(total * (2 / 86400)).toLocaleString('de-DE',{maximumFractionDigits:8})} L/s`);
  for (const id of ids) {
    const pop = colonistsOnPlanet(id), capacity = housingCapacity(id), storage = getPlanetStorage(id);
    const supplied = pop <= 0 || Number(storage.water || 0) > 0;
    setText(`[data-pop="${id}"]`, `${pop.toLocaleString('de-DE')} Kolonisten`);
    setText(`[data-growth-rate="${id}"]`, `${getColonistHourlyGrowthEstimate(id).toLocaleString('de-DE',{maximumFractionDigits:2})} Kolonisten`);
    setText(`[data-housing="${id}"]`, `${pop} / ${capacity} · ${Math.max(0,capacity-pop)} frei`);
    setText(`[data-bread="${id}"]`, `${Number(storage.bread || 0).toLocaleString('de-DE',{maximumFractionDigits:4})} t`);
    setText(`[data-water="${id}"]`, `${Number(storage.water || 0).toLocaleString('de-DE',{maximumFractionDigits:2})} L`);
    setText(`[data-wine="${id}"]`, `${Number(storage.wine || 0).toLocaleString('de-DE',{maximumFractionDigits:4})} t`);
    const satisfaction = getColonistSatisfaction(id);
    const satisfactionValue = panel.querySelector(`[data-satisfaction-value="${id}"]`);
    const satisfactionFill = panel.querySelector(`[data-satisfaction-fill="${id}"]`);
    const satisfactionLabel = panel.querySelector(`[data-satisfaction-label="${id}"]`);
    if (satisfactionValue) satisfactionValue.textContent = `${satisfaction} %`;
    if (satisfactionFill) satisfactionFill.style.width = `${Math.min(100,satisfaction/1.25)}%`;
    if (satisfactionLabel) satisfactionLabel.textContent = satisfaction >= 150 ? 'Wasser, Brot, Wein und Computer' : satisfaction >= 125 ? 'Wasser, Brot und Wein' : satisfaction >= 100 ? 'Wasser und Brot' : satisfaction >= 50 ? 'Nur Wasser' : 'Wasser fehlt';
    const [growthBatch, growthInterval] = getColonistGrowthStep(id);
    setText(`[data-growth-step="${id}"]`, growthBatch > 0 ? `${growthBatch} Kolonist${growthBatch > 1 ? 'en' : ''} alle ${growthInterval} Sekunden` : 'Pausiert');
    setText(`[data-vehicles="${id}"]`, formatTons(Number(storage.vehicles || 0)));
    const luxuryStatus = panel.querySelector(`[data-vehicle-luxury-status="${id}"]`);
    if (luxuryStatus) { luxuryStatus.textContent = Number(storage.vehicles || 0) > 1e-12 ? 'Lager: ausreichend · +10 %' : 'Lager: leer · kein Bonus'; luxuryStatus.classList.toggle('good', ensureColonistData(id).vehicleLuxuryEnabled && Number(storage.vehicles || 0) > 1e-12); luxuryStatus.classList.toggle('warn', !ensureColonistData(id).vehicleLuxuryEnabled || Number(storage.vehicles || 0) <= 1e-12); }
    const luxuryToggle = panel.querySelector(`[data-toggle-vehicle-luxury="${id}"]`);
    if (luxuryToggle) { const on = ensureColonistData(id).vehicleLuxuryEnabled; luxuryToggle.innerHTML = `🚗 Fahrzeuge<br><span>${on ? 'EIN' : 'AUS'}</span>`; luxuryToggle.classList.toggle('is-on', on); luxuryToggle.classList.toggle('is-off', !on); luxuryToggle.setAttribute('aria-pressed', String(on)); }
    const chocolateLuxuryEnabled = ensureColonistData(id).chocolateLuxuryEnabled !== false;
    const chocolateLuxuryStatus = panel.querySelector(`[data-chocolate-luxury-status="${id}"]`);
    if (chocolateLuxuryStatus) {
      const chocolateAvailable = Number(storage.chocolate || 0) > 1e-12;
      chocolateLuxuryStatus.textContent = chocolateAvailable ? 'Lager: ausreichend · +10 %' : 'Lager: leer · kein Bonus';
      chocolateLuxuryStatus.classList.toggle('good', chocolateLuxuryEnabled && chocolateAvailable);
      chocolateLuxuryStatus.classList.toggle('warn', !chocolateLuxuryEnabled || !chocolateAvailable);
    }
    const chocolateLuxuryToggle = panel.querySelector(`[data-toggle-chocolate-luxury="${id}"]`);
    if (chocolateLuxuryToggle) {
      chocolateLuxuryToggle.innerHTML = `🍫 Schokolade<br><span>${chocolateLuxuryEnabled ? 'EIN' : 'AUS'}</span>`;
      chocolateLuxuryToggle.classList.toggle('is-on', chocolateLuxuryEnabled); chocolateLuxuryToggle.classList.toggle('is-off', !chocolateLuxuryEnabled); chocolateLuxuryToggle.setAttribute('aria-pressed', String(chocolateLuxuryEnabled));
    }
    const furnitureEnabled = ensureColonistData(id).furnitureLuxuryEnabled !== false;
    const furnitureAvailable = Number(storage.luxuryFurniture || 0) > 1e-12;
    const furnitureStatus = panel.querySelector(`[data-furniture-luxury-status="${id}"]`);
    if (furnitureStatus) {
      furnitureStatus.textContent = furnitureAvailable ? 'Lager: ausreichend · +10 %' : 'Lager: leer · kein Bonus';
      furnitureStatus.classList.toggle('good', furnitureEnabled && furnitureAvailable);
      furnitureStatus.classList.toggle('warn', !furnitureEnabled || !furnitureAvailable);
    }
    const furnitureToggle = panel.querySelector(`[data-toggle-furniture-luxury="${id}"]`);
    if (furnitureToggle) {
      furnitureToggle.innerHTML = `🛋️ Luxusmöbel<br><span>${furnitureEnabled ? 'EIN' : 'AUS'}</span>`;
      furnitureToggle.classList.toggle('is-on', furnitureEnabled); furnitureToggle.classList.toggle('is-off', !furnitureEnabled); furnitureToggle.setAttribute('aria-pressed', String(furnitureEnabled));
    }
    const wineSupplyEnabled = ensureColonistData(id).wineSupplyEnabled !== false;
    const wineAvailable = Number(storage.wine || 0) > 1e-12;
    const wineSupplyStatus = panel.querySelector(`[data-wine-supply-status="${id}"]`);
    if (wineSupplyStatus) {
      wineSupplyStatus.textContent = wineAvailable ? 'Lager: vorhanden · +25 %' : 'Lager: leer · kein Bonus';
      wineSupplyStatus.classList.toggle('good', wineSupplyEnabled && wineAvailable);
      wineSupplyStatus.classList.toggle('warn', !wineSupplyEnabled || !wineAvailable);
    }
    const wineSupplyToggle = panel.querySelector(`[data-toggle-wine-supply="${id}"]`);
    if (wineSupplyToggle) {
      wineSupplyToggle.innerHTML = `🍷 Wein<br><span>${wineSupplyEnabled ? 'EIN' : 'AUS'}</span>`;
      wineSupplyToggle.classList.toggle('is-on', wineSupplyEnabled);
      wineSupplyToggle.classList.toggle('is-off', !wineSupplyEnabled);
      wineSupplyToggle.setAttribute('aria-pressed', String(wineSupplyEnabled));
    }
    const computerSupplyEnabled = ensureColonistData(id).computerSupplyEnabled !== false;
    const computerAvailable = Number(storage.computers || 0) > 1e-12;
    const computerSupplyStatus = panel.querySelector(`[data-computer-supply-status="${id}"]`);
    if (computerSupplyStatus) {
      computerSupplyStatus.textContent = computerAvailable ? 'Lager: vorhanden · +25 %' : 'Lager: leer · kein Bonus';
      computerSupplyStatus.classList.toggle('good', computerSupplyEnabled && computerAvailable);
      computerSupplyStatus.classList.toggle('warn', !computerSupplyEnabled || !computerAvailable);
    }
    const computerSupplyToggle = panel.querySelector(`[data-toggle-computer-supply="${id}"]`);
    if (computerSupplyToggle) {
      computerSupplyToggle.innerHTML = `💻 Computer<br><span>${computerSupplyEnabled ? 'EIN' : 'AUS'}</span>`;
      computerSupplyToggle.classList.toggle('is-on', computerSupplyEnabled);
      computerSupplyToggle.classList.toggle('is-off', !computerSupplyEnabled);
      computerSupplyToggle.setAttribute('aria-pressed', String(computerSupplyEnabled));
    }
    const status = panel.querySelector(`[data-supply="${id}"]`);
    if (status) {
      status.textContent = pop === 0 ? 'Noch keine Kolonisten' : supplied ? 'Wasser-Grundversorgung vorhanden' : 'Wachstum gestoppt: Wasser fehlt';
      status.classList.toggle('good', supplied);
      status.classList.toggle('warn', !supplied);
    }
    const removeInput = panel.querySelector(`[data-remove-amount="${id}"]`);
    const removeButton = panel.querySelector(`[data-remove-colonists="${id}"]`);
    if (removeInput) { removeInput.max = String(pop); if (Number(removeInput.value) > pop) removeInput.value = String(Math.max(1,pop)); removeInput.disabled = pop <= 0; }
    if (removeButton) removeButton.disabled = pop <= 0;
  }
}




// Freie Bevölkerung: getrennt vom noch nicht freigegebenen Kolonistenbestand.
const FREE_POPULATION_GAS_GIANTS = new Set(Object.keys(bodies).filter(id => String(bodies[id]?.type || '').toLowerCase() === 'gasplanet'));
// Freie Bevölkerung kann auf geeigneten festen Planeten entstehen. Nur die Erde
// startet mit Einwohnern; auf allen anderen Planeten muss der Spieler sie zuerst freigeben.
const FREE_POPULATION_PLANETS = new Set(Object.keys(bodies).filter(id => id !== 'sun' && !FREE_POPULATION_GAS_GIANTS.has(id)));
const FREE_POPULATION_START_CAPITAL = 200000;
const FREE_POPULATION_GROWTH_INTERVAL_SECONDS = 20 * 60; // 20 Ingame-Minuten

function ensureFreePopulationData(id) {
  const body = bodies[id];
  if (!body || id === 'sun') return null;
  if (!FREE_POPULATION_PLANETS.has(id)) {
    body.freePopulation = 0;
    body.freePopulationGrowthAccumulator = 0;
    delete body.freePopulationFacilities;
    delete body.freePopulationStorage;
    return body;
  }
  // Einmalige, save-kompatible Startbevölkerung: bestehende Spielstände erhalten
  // genau einmal 10.000 freie Einwohner auf der Erde. Danach wird der Bestand nie
  // automatisch zurückgesetzt oder aufgefüllt.
  if (id === 'earth' && state.freePopulationEarthSeeded !== true) {
    body.freePopulation = 10000;
    body.freePopulationGrowthAccumulator = 0;
    state.freePopulationEarthSeeded = true;
  }
  body.freePopulation = Math.max(0, Math.floor(Number(body.freePopulation) || 0));
  body.freePopulationGrowthAccumulator = Math.max(0, Number(body.freePopulationGrowthAccumulator) || 0);

  // Eigenständiges Versorgungslager der freien Bevölkerung (getrennt vom Unternehmenslager).
  delete body.freePopulationFacilities;
  if (!body.freePopulationStorage || typeof body.freePopulationStorage !== 'object') {
    body.freePopulationStorage = { bread: 0, water: 0 };
  }
  body.freePopulationStorage.bread = Math.max(0, Number(body.freePopulationStorage.bread) || 0);
  body.freePopulationStorage.water = Math.max(0, Number(body.freePopulationStorage.water) || 0);
  if (body.freePopulationCash === undefined || !Number.isFinite(Number(body.freePopulationCash))) {
    body.freePopulationCash = FREE_POPULATION_START_CAPITAL;
  }
  body.freePopulationCash = Math.max(0, Number(body.freePopulationCash) || 0);
  return body;
}
function freePopulationOnPlanet(id) { return Number(ensureFreePopulationData(id)?.freePopulation || 0); }
function freePopulationConditionsMet(id) {
  if (!id || !FREE_POPULATION_PLANETS.has(id) || id === 'sun' || FREE_POPULATION_GAS_GIANTS.has(id) || !bodies[id]) return false;
  const temp = planetTemperatureCelsius(id);
  const atmosphere = getColonistAtmosphereStatus(id);
  return Number.isFinite(temp) && temp >= -10 && temp <= 50 && atmosphere.pressure >= 0.8 && atmosphere.pressure <= 2 && atmosphere.oxygenPercent >= 15 && atmosphere.oxygenPercent <= 25;
}
function canReleaseFreePopulation(id) { return FREE_POPULATION_PLANETS.has(id) && colonistsOnPlanet(id) > 0 && freePopulationConditionsMet(id); }
function getFreePopulationReleaseStatus(id) {
  if (!FREE_POPULATION_PLANETS.has(id)) return 'Freie Bevölkerung ist auf diesem Himmelskörper nicht möglich.';
  const temp = planetTemperatureCelsius(id);
  const atmosphere = getColonistAtmosphereStatus(id);
  if (temp < -10 || temp > 50) return `Temperatur muss −10 bis +50 °C betragen (aktuell ${temp.toFixed(0)} °C).`;
  if (atmosphere.pressure < 0.8 || atmosphere.pressure > 2) return `Druck muss 0,8–2 bar betragen (aktuell ${atmosphere.pressure.toFixed(2)} bar).`;
  if (atmosphere.oxygenPercent < 15 || atmosphere.oxygenPercent > 25) return `Sauerstoff muss 15–25 % betragen (aktuell ${atmosphere.oxygenPercent.toFixed(1)} %).`;
  if (colonistsOnPlanet(id) <= 0) return 'Zuerst müssen Kolonisten auf diesem Planeten leben.';
  return 'Freigabe möglich.';
}
function freePopulationGrowthPerInterval(population) {
  return population >= 15000 ? 7 : population >= 12000 ? 6 : population >= 8000 ? 5 : population >= 5000 ? 4 : population >= 1000 ? 3 : population >= 500 ? 2 : 1;
}
const FREE_POPULATION_BREAD_PER_PERSON_DAY = 0.001; // t Brot je Einwohner und Ingame-Tag
const FREE_POPULATION_WATER_PER_PERSON_DAY = 2; // Liter Wasser je Einwohner und Ingame-Tag

function freePopulationSupplyStatus(id) {
  if (id === 'earth') return { exempt: true, supplied: true, breadNeedDay: 0, waterNeedDay: 0, bread: 0, water: 0, surfaceBread: 0, surfaceWater: 0 };
  const population = freePopulationOnPlanet(id);
  const body = ensureFreePopulationData(id);
  const reserve = body?.freePopulationStorage || { bread: 0, water: 0 };
  const surface = getPlanetStorage(id);
  const breadNeedDay = population * FREE_POPULATION_BREAD_PER_PERSON_DAY;
  const waterNeedDay = population * FREE_POPULATION_WATER_PER_PERSON_DAY;
  const bread = Math.max(0, Number(reserve.bread) || 0);
  const water = Math.max(0, Number(reserve.water) || 0);
  return {
    exempt: false,
    supplied: population <= 0 || (breadNeedDay <= 0 || bread > 0) && (waterNeedDay <= 0 || water > 0),
    breadNeedDay, waterNeedDay, bread, water,
    surfaceBread: Math.max(0, Number(surface.bread) || 0),
    surfaceWater: Math.max(0, Number(surface.water) || 0)
  };
}

// Übernimmt Vorräte aus dem Oberflächenlager in das separate Versorgungslager.
// Raketenlieferungen landen wie bisher im Oberflächenlager und können danach hier übernommen werden.
function stockFreePopulationSupplies(id, resource, amount) {
  if (id === 'earth' || !FREE_POPULATION_PLANETS.has(id) || !['bread', 'water'].includes(resource)) return false;
  const quantity = Number(amount);
  if (!Number.isFinite(quantity) || quantity <= 0) return false;
  const body = ensureFreePopulationData(id);
  const source = getPlanetStorage(id);
  const available = Math.max(0, Number(source[resource]) || 0);
  if (quantity > available + 1e-9) {
    alert(`Im Oberflächenlager sind nur ${available.toLocaleString('de-DE')} ${resource === 'bread' ? 't Brot' : 'Liter Wasser'} verfügbar.`);
    return false;
  }
  source[resource] = Math.max(0, available - quantity);
  body.freePopulationStorage[resource] = Math.max(0, Number(body.freePopulationStorage[resource]) || 0) + quantity;
  saveGame(false);
  renderFreePopulationPanel();
  renderInfo();
  return true;
}

function processFreePopulation(id, delta) {
  const body = ensureFreePopulationData(id);
  if (!body || !FREE_POPULATION_PLANETS.has(id) || body.freePopulation <= 0 || delta <= 0) return;

  // Jeder freie Bewohner erwirtschaftet 0,001 GünniDollar pro Ingame-Sekunde.
  body.freePopulationCash += body.freePopulation * 0.001 * delta;

  // Die Erde ist ausgenommen. Andere Planeten verbrauchen ausschließlich das
  // separate Versorgungslager der freien Bevölkerung – niemals direkt das Firmenlager.
  let supplied = true;
  if (id !== 'earth') {
    const reserve = body.freePopulationStorage || (body.freePopulationStorage = { bread: 0, water: 0 });
    const foodNeed = body.freePopulation * (FREE_POPULATION_BREAD_PER_PERSON_DAY / 86400) * delta;
    const waterNeed = body.freePopulation * (FREE_POPULATION_WATER_PER_PERSON_DAY / 86400) * delta;
    const foodAvailable = Math.max(0, Number(reserve.bread) || 0);
    const waterAvailable = Math.max(0, Number(reserve.water) || 0);
    supplied = foodAvailable + 1e-12 >= foodNeed && waterAvailable + 1e-9 >= waterNeed;
    reserve.bread = Math.max(0, foodAvailable - Math.min(foodAvailable, foodNeed));
    reserve.water = Math.max(0, waterAvailable - Math.min(waterAvailable, waterNeed));
  }

  // Lebensbedingungen und vollständige Versorgung sind Voraussetzung für Wachstum.
  // Einwohnerzahl und Einnahmen sinken bei Versorgungsengpässen niemals.
  if (!supplied || !freePopulationConditionsMet(id)) {
    body.freePopulationLastGrowthPaused = !supplied ? 'Versorgung fehlt' : 'Lebensbedingungen ungeeignet';
    refreshFreePopulationCard(id);
    return;
  }
  body.freePopulationLastGrowthPaused = '';
  body.freePopulationGrowthAccumulator += delta;
  while (body.freePopulationGrowthAccumulator >= FREE_POPULATION_GROWTH_INTERVAL_SECONDS) {
    body.freePopulation += freePopulationGrowthPerInterval(body.freePopulation);
    body.freePopulationGrowthAccumulator -= FREE_POPULATION_GROWTH_INTERVAL_SECONDS;
  }
  refreshFreePopulationCard(id);
}

function refreshFreePopulationCard(id) {
  const panel = document.querySelector('#free-population-panel');
  if (!panel || panel.hidden) return;
  const card = panel.querySelector(`[data-free-population-planet="${id}"]`);
  if (!card) return;
  const body = ensureFreePopulationData(id);
  const pop = Number(body?.freePopulation || 0);
  const supply = freePopulationSupplyStatus(id);
  const conditions = freePopulationConditionsMet(id);
  const status = supply.exempt ? 'Erde: keine Versorgung erforderlich' :
    !supply.supplied ? 'Versorgung unzureichend · Wachstum pausiert' :
    !conditions ? 'Lebensbedingungen ungeeignet · Wachstum pausiert' : 'Versorgung vorhanden · Wachstum aktiv';
  const set = (key, value) => { const el = card.querySelector(`[data-free-population-${key}]`); if (el) el.textContent = value; };
  set('count', `${pop.toLocaleString('de-DE')} freie Bevölkerung`);
  set('status', status);
  set('bread-stock', `${supply.bread.toLocaleString('de-DE',{maximumFractionDigits:4})} t`);
  set('water-stock', `${supply.water.toLocaleString('de-DE',{maximumFractionDigits:2})} L`);
  set('surface-bread', `${supply.surfaceBread.toLocaleString('de-DE',{maximumFractionDigits:4})} t`);
  set('surface-water', `${supply.surfaceWater.toLocaleString('de-DE',{maximumFractionDigits:2})} L`);
  set('request', supply.exempt ? 'Keine Anforderung' : (supply.bread < supply.breadNeedDay * 2 || supply.water < supply.waterNeedDay * 2) ? 'Nachschub angefordert: Vorrat unter 2 Tagesbedarfen' : 'Kein Nachschub erforderlich');
  set('bread-need', supply.exempt ? 'Keine Anforderung' : `${supply.breadNeedDay.toLocaleString('de-DE',{maximumFractionDigits:4})} t / Ingame-Tag`);
  set('water-need', supply.exempt ? 'Keine Anforderung' : `${supply.waterNeedDay.toLocaleString('de-DE',{maximumFractionDigits:2})} L / Ingame-Tag`);
}
function renderFreePopulationPanel() {
  const content = document.querySelector('#free-population-content');
  if (!content) return;
  const ids = [...FREE_POPULATION_PLANETS].filter(id => bodies[id]).sort((a, b) => { const priority = id => id === 'earth' ? 0 : id === 'luna' ? 1 : 2; return priority(a) - priority(b) || String(bodies[a]?.name || a).localeCompare(String(bodies[b]?.name || b), 'de'); });
  const total = ids.reduce((sum,id)=>sum+freePopulationOnPlanet(id),0);
  const totalCash = ids.reduce((sum,id)=>sum+Number(ensureFreePopulationData(id).freePopulationCash || 0),0);
  const totalIncome = total * 0.001;
  content.innerHTML = `<div class="colonists-summary">
    <div class="colonists-summary-card"><span>🏘️ Freie Bevölkerung gesamt</span><strong>${total.toLocaleString('de-DE')}</strong></div>
    <div class="colonists-summary-card"><span>💰 Einnahmen gesamt</span><strong>${totalIncome.toLocaleString('de-DE',{maximumFractionDigits:3})} GünniDollar/s</strong></div>
    <div class="colonists-summary-card"><span>🏦 Kontostände gesamt</span><strong>${totalCash.toLocaleString('de-DE',{maximumFractionDigits:2})} GünniDollar</strong></div>
  </div>
  <details class="free-population-info">
    <summary>ℹ️ Informationen zur freien Bevölkerung</summary>
    <p class="hint">Die Erde ist von der Versorgungspflicht ausgenommen. Auf allen anderen Planeten benötigt jeder freie Einwohner pro Ingame-Tag 0,001 t Brot und 2 Liter Wasser. Die Bevölkerung fordert diese Mengen über den angezeigten Bedarf an; geliefert wird über ein separates Bevölkerungs-Versorgungslager. Ressourcen können direkt aus dem Unternehmenslager übernommen werden. Lieferungen von anderen Planeten kommen per Rakete im Oberflächenlager an und werden anschließend in das Versorgungslager übernommen. Nur dieses Versorgungslager wird automatisch verbraucht. Fehlt Brot oder Wasser, pausiert ausschließlich das Bevölkerungswachstum – die Einwohnerzahl sinkt niemals. Zusätzlich müssen Temperatur (−10 bis +50 °C), Luftdruck (0,8–2 bar) und Sauerstoffanteil (15–25 %) stimmen. Jeder Bewohner erzeugt weiterhin 0,001 GünniDollar pro Ingame-Sekunde. Das Wachstum folgt der bestehenden Wachstumstabelle. Jeder Planet besitzt ein eigenes Geldkonto.</p>
  </details>
  <div class="colonists-planet-list">${ids.map(id => {
    const pop = freePopulationOnPlanet(id);
    const body = ensureFreePopulationData(id);
    const supply = freePopulationSupplyStatus(id);
    const conditions = freePopulationConditionsMet(id);
    const status = supply.exempt ? 'Erde: keine Versorgung erforderlich' :
      !supply.supplied ? 'Versorgung unzureichend · Wachstum pausiert' :
      !conditions ? 'Lebensbedingungen ungeeignet · Wachstum pausiert' : 'Versorgung vorhanden · Wachstum aktiv';
    const cash = Number(body.freePopulationCash || 0).toLocaleString('de-DE',{maximumFractionDigits:2});
    const income = (pop * 0.001).toLocaleString('de-DE',{maximumFractionDigits:3});
    return `<article class="colonists-planet-card" data-free-population-planet="${id}">
      <div class="colonists-planet-head"><h3>${bodies[id].name}</h3><strong data-free-population-count>${pop.toLocaleString('de-DE')} freie Bevölkerung</strong></div>
      <p class="hint" data-free-population-status>${status}</p>
      ${supply.exempt ? `<div class="stat"><span>Versorgung</span><strong>Keine Brot oder Wasser erforderlich</strong></div>` : `
      <div class="stat"><span>🍞 Angeforderte Brot</span><strong data-free-population-bread-need>${supply.breadNeedDay.toLocaleString('de-DE',{maximumFractionDigits:4})} t / Ingame-Tag</strong></div>
      <div class="stat"><span>💧 Angefordertes Wasser</span><strong data-free-population-water-need>${supply.waterNeedDay.toLocaleString('de-DE',{maximumFractionDigits:2})} L / Ingame-Tag</strong></div>
      <div class="stat"><span>🍞 Brot im Bevölkerungs-Vorrat</span><strong data-free-population-bread-stock>${supply.bread.toLocaleString('de-DE',{maximumFractionDigits:4})} t</strong></div>
      <div class="stat"><span>💧 Wasser im Bevölkerungs-Vorrat</span><strong data-free-population-water-stock>${supply.water.toLocaleString('de-DE',{maximumFractionDigits:2})} L</strong></div>
      <div class="stat"><span>Brot im Unternehmenslager</span><strong data-free-population-surface-bread>${supply.surfaceBread.toLocaleString('de-DE',{maximumFractionDigits:4})} t</strong></div>
      <div class="stat"><span>Wasser im Unternehmenslager</span><strong data-free-population-surface-water>${supply.surfaceWater.toLocaleString('de-DE',{maximumFractionDigits:2})} L</strong></div>
      <div class="stat"><span>Nachschubstatus</span><strong data-free-population-request>${(supply.bread < supply.breadNeedDay * 2 || supply.water < supply.waterNeedDay * 2) ? 'Nachschub angefordert: Vorrat unter 2 Tagesbedarfen' : 'Kein Nachschub erforderlich'}</strong></div>
      <div class="free-population-stock-controls">
        <label>Brot aus Unternehmenslager übernehmen (t)
          <input type="number" min="0" step="0.001" value="0" data-free-population-transfer-bread="${id}">
        </label>
        <button type="button" data-free-population-stock-bread="${id}">Brot bereitstellen</button>
        <label>Wasser aus Unternehmenslager übernehmen (Liter)
          <input type="number" min="0" step="1" value="0" data-free-population-transfer-water="${id}">
        </label>
        <button type="button" data-free-population-stock-water="${id}">Wasser bereitstellen</button>
        <p class="hint">Direkt auf diesem Planeten: aus dem Unternehmenslager übernehmen. Für Lieferungen von anderen Planeten zuerst wie gewohnt per Rakete anliefern; die Fracht kommt im Oberflächenlager an und kann anschließend hier bereitgestellt werden.</p>
      </div>`}
      <div class="stat"><span>🏦 Eigenes Konto</span><strong>${cash} GünniDollar</strong></div>
      <div class="stat"><span>💰 Einnahmen</span><strong>${income} GünniDollar/s</strong></div>
      <div class="stat"><span>📈 Wachstum</span><strong>${FREE_POPULATION_GROWTH_INTERVAL_SECONDS / 60} Ingame-Minuten je Wachstumsschritt</strong></div>
    </article>`;
  }).join('')}</div>`;
  content.querySelectorAll('[data-free-population-stock-bread], [data-free-population-stock-water]').forEach(button => {
    button.addEventListener('click', () => {
      const id = button.dataset.freePopulationStockFood || button.dataset.freePopulationStockWater;
      const resource = button.dataset.freePopulationStockFood ? 'bread' : 'water';
      const input = content.querySelector(`[data-free-population-transfer-${resource}="${id}"]`);
      const amount = Number(input?.value || 0);
      if (!Number.isFinite(amount) || amount <= 0) { alert('Bitte eine Menge größer als 0 eingeben.'); return; }
      if (stockFreePopulationSupplies(id, resource, amount) && input) input.value = '0';
    });
  });
}
