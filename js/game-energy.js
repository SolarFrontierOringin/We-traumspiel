/* =========================================================
   SOLAR FRONTIER: ORIGINS – ZENTRALE ENERGIEVERWALTUNG
   Gebäudeverbraucher, Kraftwerksleistung und Auto-Prioritäten
   werden zentral registriert. Neue Gebäude können hier ergänzt
   werden, ohne die Verteilungslogik umzubauen.
   ========================================================= */
(function () {
  'use strict';

  window.SF_ENERGY_AUTO_PRIORITIES = Object.freeze({
    hydroelectricPlant: 1,
    greenhouse: 1,
    waterElectrolysis: 1,
    crudeOilPump: 3,
    nickelMine: 3,
    goldMine: 3,
    goldRefinery: 3,
    graphiteMine: 3,
    woodcutter: 3,
    forester: 3,
    treeNursery: 3,
    syntheticGraphitePlant: 4,
    megaChipFactory: 4,
    megaNanoChipFactory: 4,
    vehicleFactory: 5,
    lithiumBatteryFactory: 3,
    chocolateFactory: 5,
    luxuryFurnitureFactory: 5
  });

  // MW pro Gebäude. Alle Einträge werden planetarisch getrennt ausgewertet.
  window.SF_ENERGY_CONSUMERS = Object.freeze([
    { key: 'hydroelectricPlant', name: 'Wasserkraftwerk', perBuilding: 3, priority: 1 },
    { key: 'domeFarm', name: 'Kuppelfarm', perBuilding: 0, priority: 1 },
    { key: 'grainFarmI', name: 'Getreidefarm I', perBuilding: 0, priority: 1 },
    { key: 'grainFarmII', name: 'Getreidefarm II', perBuilding: 5, priority: 1 },
    { key: 'domeFarmII', name: 'Kuppelfarm II', perBuilding: 5, priority: 1 },
    { key: 'industrialBakery', name: 'Industriebäckerei', perBuilding: 0, priority: 1 },
    { key: 'electronicsWorks', name: 'Elektronikwerk', perBuilding: 0, priority: 1 },
    { key: 'vineyard', name: 'Weinberg', perBuilding: 0, priority: 1 },
    { key: 'domeVineyard', name: 'Weinberg mit Kuppel', perBuilding: 0, priority: 1 },
    { key: 'wineFactory', name: 'Weinfabrik', perBuilding: 0, priority: 1 },
    { key: 'greenhouse', name: 'Gewächshaus', perBuilding: 2, priority: 1 },
    { key: 'chocolateFactory', name: 'Schokoladenfabrik', perBuilding: 5, priority: 5 },
    { key: 'luxuryFurnitureFactory', name: 'Luxusmöbel-Fabrik', perBuilding: 5, priority: 5 },
    { key: 'forester', name: 'Förster', perBuilding: 2, priority: 3 },
    { key: 'woodcutter', name: 'Sägewerk', perBuilding: 1, priority: 3 },
    { key: 'waterElectrolysis', name: 'Wasserelektrolyseanlage', perBuilding: 1, priority: 1 },
    { key: 'treeNursery', name: 'Baumschule I', perBuilding: 1, priority: 3 },
    { key: 'nickelMine', name: 'Nickelmine', perBuilding: 1, priority: 3 },
    { key: 'goldMine', name: 'Goldmine', perBuilding: 2, priority: 3 },
    { key: 'goldRefinery', name: 'Scheideanstalt', perBuilding: 2, priority: 3 },
    { key: 'megaChipFactory', name: 'MegaChipFabrik', perBuilding: 50, priority: 4 },
    { key: 'megaNanoChipFactory', name: 'MegaNanoChipFabrik', perBuilding: 100, priority: 4 },
    { key: 'graphiteMine', name: 'Graphitmine', perBuilding: 5, priority: 3 },
    { key: 'syntheticGraphitePlant', name: 'Synthetische Graphitproduktion', perBuilding: 10, priority: 4 },
    { key: 'crudeOilPump', name: 'Rohölpumpe', perBuilding: 2, priority: 3 },
    { key: 'vehicleFactory', name: 'Fahrzeugfabrik', perBuilding: 4, priority: 5, countType: 'vehicleFactory' },
    { key: 'lithiumBatteryFactory', name: 'Lithium-Batteriefabrik', perBuilding: 10, priority: 3 }
  ]);

  // Batteriespeicher: Werte pro Gebäude.
  window.SF_ENERGY_STORAGE = Object.freeze({
    capacityMWhPerBuilding: 100,
    maxChargeMWPerBuilding: 10,
    maxDischargeMWPerBuilding: 10,
    minimumReservePercent: 30
  });

  // Lokale Stromerzeugung je Planet.
  window.SF_ENERGY_GENERATORS = Object.freeze([
    { key: 'gasPowerPlant', name: 'Gaskraftwerk', icon: '🔥', perBuilding: 200, fuel: 'gas', fuelPerGameSecond: 0.05 },
    { key: 'coalPowerPlant', name: 'Kohlekraftwerk', icon: '🏭', perBuilding: 20 },
    { key: 'solarPlant', name: 'Solaranlage', icon: '☀️', perBuilding: 20 },
    { key: 'fusionReactor', name: 'Fusionsreaktor', icon: '☢️', perBuilding: 50 },
    { key: 'nuclearReactor', name: 'Kernreaktor I', icon: '⚛️', perBuilding: 1000 },
    { key: 'nuclearReactorII', name: 'Kernreaktor II', icon: '⚛️', perBuilding: 900 }
  ]);
})();
