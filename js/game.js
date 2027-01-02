// ==========================================
// WELTRAUM GAME – Rohstoffabbau
// ==========================================
const solarSystem = document.querySelector('#solar-system');
const infoPanel = document.querySelector('#info-panel');
const topResources = document.querySelector('#top-resources');
const saveMenu = document.querySelector('#save-menu');
const saveStatus = document.querySelector('#save-status');
// Zwei vollständig getrennte lokale Spielstände.
const ACTIVE_SAVE_SLOT_KEY = 'solarFrontierOriginsActiveSlot_v1';
const LEGACY_SAVE_KEY = 'weltraumGameSave_v1';
const LEGACY_SAVE_KEY_V2 = 'solarFrontierOriginsSave_v2';
const LEGACY_BACKUP_SAVE_KEY = 'solarFrontierOriginsSave_backup_v2';
let activeSaveSlot = (() => {
  try {
    const value = Number(localStorage.getItem(ACTIVE_SAVE_SLOT_KEY) || 1);
    return value === 2 ? 2 : 1;
  } catch (_) { return 1; }
})();
function getSaveSlotKeys(slot = activeSaveSlot) {
  const id = slot === 2 ? 2 : 1;
  return {
    save: `solarFrontierOriginsSave_slot${id}_v1`,
    backup: `solarFrontierOriginsSave_slot${id}_backup_v1`
  };
}

let activeSolarSystemId = 'system1';

// ==========================================
// AUDIO – Hintergrundmusik und Spielsounds
// ==========================================
const AUDIO_SETTINGS_KEY = 'solarFrontierAudio_v1';
const musicTracks = [
  { src: 'nickpanek-epic-symphonic-metal-instrumental-263322.mp3', title: 'Epic Symphonic Metal' },
  { src: 'humanstudioed-cyberpunk-techno-510219.mp3', title: 'Cyberpunk Techno' },
  { src: 'audio/psychronic-celtic-winds-439101.mp3', title: 'Celtic Winds' },
  { src: 'background-music-04.mp3', title: 'Traditional Irish Tin Whistle' },
  { src: 'alanajordan-how-do-we-fix-this-345216.mp3', title: 'How Do We Fix This' }
];
let currentMusicTrack = 0;
let audioSettings = (() => {
  try {
    return Object.assign(
      { musicEnabled: true, musicVolume: 0.35, soundsEnabled: true },
      JSON.parse(localStorage.getItem(AUDIO_SETTINGS_KEY) || '{}')
    );
  } catch (_) {
    return { musicEnabled: true, musicVolume: 0.35, soundsEnabled: true };
  }
})();
audioSettings.musicVolume = Math.max(0, Math.min(1, Number(audioSettings.musicVolume) || 0));
const backgroundMusic = new Audio();
backgroundMusic.loop = false;
backgroundMusic.preload = 'auto';
backgroundMusic.volume = audioSettings.musicVolume;
let audioUnlocked = false;
// Die Eventmusik hat Vorrang; normale Musik darf währenddessen nicht neu starten.
let christmasEventMusicPriority = false;
let soundContext = null;
let failedTrackAttempts = 0;

function updateMusicControls() {
  const title = document.querySelector('#music-track-name');
  const mute = document.querySelector('#music-mute');
  const volume = document.querySelector('#music-volume');
  const value = document.querySelector('#music-volume-value');
  const track = musicTracks[currentMusicTrack];
  if (title) title.textContent = track ? track.title : 'Kein Titel';
  if (mute) {
    mute.textContent = audioSettings.musicEnabled ? '🔊 Musik an' : '🔇 Stumm';
    mute.classList.toggle('off', !audioSettings.musicEnabled);
    mute.setAttribute('aria-pressed', String(!audioSettings.musicEnabled));
  }
  if (volume) volume.value = String(Math.round(audioSettings.musicVolume * 100));
  if (value) value.textContent = `${Math.round(audioSettings.musicVolume * 100)} %`;
}

function saveAudioSettings() {
  try { localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(audioSettings)); } catch (_) {}
}

function playCurrentMusic() {
  if (christmasEventMusicPriority || !audioSettings.musicEnabled || !audioUnlocked || !backgroundMusic.src) return;
  backgroundMusic.volume = audioSettings.musicVolume;
  const playAttempt = backgroundMusic.play();
  if (playAttempt && typeof playAttempt.catch === 'function') {
    playAttempt.catch(error => {
      // Browser blockiert Wiedergabe ohne gültige Nutzerinteraktion:
      // beim nächsten echten Tipp erneut versuchen.
      if (error && error.name === 'NotAllowedError') audioUnlocked = false;
    });
  }
}

function setMusicTrack(index, shouldPlay = true, resetFailures = true) {
  currentMusicTrack = (index + musicTracks.length) % musicTracks.length;
  if (resetFailures) failedTrackAttempts = 0;
  const track = musicTracks[currentMusicTrack];
  backgroundMusic.pause();
  backgroundMusic.src = track.src;
  backgroundMusic.load();
  updateMusicControls();
  if (shouldPlay) playCurrentMusic();
}

function nextMusicTrack(randomize = false) {
  let nextIndex = (currentMusicTrack + 1) % musicTracks.length;
  if (randomize && musicTracks.length > 1) {
    do {
      nextIndex = Math.floor(Math.random() * musicTracks.length);
    } while (nextIndex === currentMusicTrack);
  }
  setMusicTrack(nextIndex, true);
}
function previousMusicTrack() {
  // Bei mehr als 3 Sekunden Wiedergabe startet „Zurück“ den aktuellen Titel neu.
  if (backgroundMusic.currentTime > 3) {
    backgroundMusic.currentTime = 0;
    playCurrentMusic();
    return;
  }
  setMusicTrack(currentMusicTrack - 1, true);
}

backgroundMusic.addEventListener('ended', () => nextMusicTrack(true));
backgroundMusic.addEventListener('error', () => {
  // Fehlende Audiodateien überspringen, statt die gesamte Wiedergabe zu stoppen.
  if (!audioUnlocked || !audioSettings.musicEnabled || failedTrackAttempts >= musicTracks.length) return;
  failedTrackAttempts += 1;
  setMusicTrack(currentMusicTrack + 1, true, false);
});

function unlockAudio() {
  audioUnlocked = true;
  document.dispatchEvent(new Event('sfo-audio-unlocked'));
  if (!backgroundMusic.src) setMusicTrack(currentMusicTrack, false);
  playCurrentMusic();
}

// Während des Weihnachtsschlittenflugs hat der Event-Song Vorrang vor der normalen Musik.
document.addEventListener('sfo-christmas-music-start', () => {
  christmasEventMusicPriority = true;
  backgroundMusic.pause();
});
document.addEventListener('sfo-christmas-music-stop', () => {
  christmasEventMusicPriority = false;
  playCurrentMusic();
});

function playUiSound(type = 'click') {
  if (!audioSettings.soundsEnabled || !audioUnlocked) return;
  try {
    soundContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (soundContext.state === 'suspended') soundContext.resume();
    const o = soundContext.createOscillator();
    const gain = soundContext.createGain();
    const now = soundContext.currentTime;
    const cfg = type === 'research' ? { a: 660, b: 990, d: .18 } :
      type === 'build' ? { a: 440, b: 660, d: .14 } : { a: 520, b: 700, d: .08 };
    o.type = 'sine';
    o.frequency.setValueAtTime(cfg.a, now);
    o.frequency.exponentialRampToValueAtTime(cfg.b, now + cfg.d);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.08, now + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, now + cfg.d);
    o.connect(gain);
    gain.connect(soundContext.destination);
    o.start(now);
    o.stop(now + cfg.d + .02);
  } catch (_) {}
}

function setupAudio() {
  const mute = document.querySelector('#music-mute');
  const previous = document.querySelector('#music-previous');
  const next = document.querySelector('#music-next');
  const volume = document.querySelector('#music-volume');
  const soundToggle = document.querySelector('#sound-toggle');

  updateMusicControls();
  setMusicTrack(currentMusicTrack, false);

  mute?.addEventListener('click', () => {
    audioSettings.musicEnabled = !audioSettings.musicEnabled;
    saveAudioSettings();
    if (audioSettings.musicEnabled) {
      unlockAudio();
    } else {
      backgroundMusic.pause();
      updateMusicControls();
    }
  });
  previous?.addEventListener('click', () => {
    unlockAudio();
    previousMusicTrack();
  });
  next?.addEventListener('click', () => {
    unlockAudio();
    nextMusicTrack();
  });
  volume?.addEventListener('input', () => {
    audioSettings.musicVolume = Math.max(0, Math.min(1, Number(volume.value) / 100));
    backgroundMusic.volume = audioSettings.musicVolume;
    saveAudioSettings();
    updateMusicControls();
  });
  soundToggle?.addEventListener('click', () => {
    unlockAudio();
    audioSettings.soundsEnabled = !audioSettings.soundsEnabled;
    saveAudioSettings();
    soundToggle.textContent = audioSettings.soundsEnabled ? 'Ein' : 'Aus';
    soundToggle.classList.toggle('off', !audioSettings.soundsEnabled);
    if (audioSettings.soundsEnabled) playUiSound('click');
  });
}

// Audio darf erst nach einer echten Nutzeraktion starten (Browser-Autoplay-Schutz).
// Deshalb auf den allerersten Tipp/Tastendruck reagieren – nicht erst auf den Menü-Klick.
document.addEventListener('pointerdown', unlockAudio, true);
document.addEventListener('keydown', unlockAudio, true);

// ==========================================
// ZENTRALE SPIELUHR – Galaktischer Standardkalender
// Start: 01.01.2027, 00:00:00; Spielzeit wird durch die gewählte Geschwindigkeit skaliert.
// ==========================================
const GAME_EPOCH_UTC = Date.UTC(2027, 0, 1, 0, 0, 0);
const GAME_SPEEDS = [1, 2, 3, 5, 10];
let gameClockElapsedMs = 0;
let gameClockLastReal = performance.now();
let gameSpeed = 1;
function gameNow() {
  const realNow = performance.now();
  const realDelta = Math.max(0, realNow - gameClockLastReal);
  // Mobile-Browser pausieren die Spielwelt im Hintergrund, statt beim Zurückkehren
  // einen großen Zeitsprung und einen unkontrollierten Verbrauchsschub auszulösen.
  if (typeof document !== 'undefined' && !document.hidden) {
    gameClockElapsedMs += realDelta * 12 * gameSpeed;
  }
  gameClockLastReal = realNow;
  return gameClockElapsedMs;
}
function setGameSpeed(value) {
  const now = gameNow();
  const next = Number(value);
  if (!GAME_SPEEDS.includes(next)) return;
  gameSpeed = next;
  gameClockLastReal = performance.now();
  updateGameClockDisplay(now);
  saveGame(false);
}
function updateGameClockDisplay(now = gameNow()) {
  const clock = document.querySelector('#game-clock-value');
  const speedLabel = document.querySelector('#game-clock-speed-label');
  if (clock) {
    const date = new Date(GAME_EPOCH_UTC + Math.max(0, now));
    const pad = n => String(n).padStart(2, '0');
    clock.textContent = `${pad(date.getUTCDate())}.${pad(date.getUTCMonth()+1)}.${date.getUTCFullYear()} · ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
  }
  if (speedLabel) speedLabel.textContent = `x${gameSpeed} · ${10 * gameSpeed} Spielsek./Sek.`;
  document.querySelectorAll('[data-game-speed]').forEach(button => {
    const active = Number(button.dataset.gameSpeed) === gameSpeed;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}
function setupGameClockControls() {
  document.querySelectorAll('[data-game-speed]').forEach(button => {
    button.addEventListener('click', () => setGameSpeed(button.dataset.gameSpeed));
  });
  updateGameClockDisplay();
}


const MARKET_START_BUDGET = 10000000;
const MARKET_RESTOCK_INTERVAL_MS = 3 * 60 * 60 * 1000;
const MARKET_RESOURCES = {
 stone:{base:2,capacity:100000,initial:100000,unit:'t'}, ice:{base:8,capacity:30000,initial:20000,unit:'t'},
 coal:{base:5,capacity:60000,initial:60000,unit:'t'},
 co2:{base:3,capacity:50000,initial:50000,unit:'t'}, carbon:{base:20,capacity:15000,initial:10000,unit:'t'},
 oxygen:{base:15,capacity:20000,initial:20000,unit:'t'}, crudeOil:{base:18,capacity:30000,initial:25000,unit:'L'},
 polymers:{base:40,capacity:15000,initial:12000,unit:'t'}, rubber:{base:55,capacity:12000,initial:8000,unit:'t'}, plastics:{base:65,capacity:10000,initial:6000,unit:'t'}, wood:{base:8,capacity:100000,initial:50000,unit:'t'}, biomass:{base:7,capacity:12000,initial:9000,unit:'t'}, iron:{base:10,capacity:100000,initial:100000,unit:'t'},
 steel:{base:25,capacity:50000,initial:40000,unit:'t'}, silicon:{base:12,capacity:50000,initial:45000,unit:'t'},
 lithium:{base:45,capacity:20000,initial:15000,unit:'t'}, copperOre:{base:12,capacity:30000,initial:30000,unit:'t'},
 copper:{base:24,capacity:20000,initial:15000,unit:'t'}, batteries:{base:70,capacity:12000,initial:8000,unit:'t'}, lithiumBatteries:{base:950,capacity:1200,initial:0,unit:'t'},
 buildingMaterials:{base:8,capacity:60000,initial:60000,unit:'t'}, machines:{base:90,capacity:10000,initial:6000,unit:'t'},
 glass:{base:20,capacity:20000,initial:16000,unit:'t'}, electronics:{base:100,capacity:10000,initial:6000,unit:'t'}, computers:{base:1300,capacity:5000,initial:1000,unit:'t'},
 hydrogen:{base:12,capacity:20000,initial:16000,unit:'t'}, nitrogen:{base:9,capacity:20000,initial:15000,unit:'t'},
 helium3:{base:250,capacity:5000,initial:2500,unit:'t'}, uranium:{base:100,capacity:5000,initial:2500,unit:'t'}, plutonium:{base:150000,capacity:10000,initial:10000,unit:'t'},
 processedUranium:{base:180,capacity:3000,initial:1500,unit:'t'}, nuclearFuel:{base:350,capacity:1500,initial:700,unit:'t'},
 bauxite:{base:5,capacity:30000,initial:30000,unit:'t'}, aluminiumOxide:{base:16,capacity:12000,initial:9000,unit:'t'},
 aluminium:{base:35,capacity:12000,initial:9000,unit:'t'}, water:{base:2,capacity:100000,initial:100000,unit:'L'},
 grain:{base:2,capacity:1000000,initial:1000000,unit:'t'}, grapes:{base:3,capacity:1000000,initial:1000000,unit:'t'}, wine:{base:4,capacity:1000000,initial:1000000,unit:'t'}, vegetables:{base:8,capacity:20000,initial:15000,unit:'t'},
 chips:{base:180,capacity:6000,initial:3000,unit:'t'},
 titanOre:{base:50,capacity:10000,initial:5000,unit:'t'}, processedTitan:{base:100,capacity:6000,initial:3000,unit:'t'},
  titanium:{base:180,capacity:4000,initial:2000,unit:'t'},
  vehicles:{base:2500,capacity:5000,initial:1000,unit:'t'},

  luxuryFurniture:{base:300,capacity:4000,initial:1000,unit:'t'},
  liquidFuel:{base:4,capacity:100000,initial:50000,unit:'L'},
  nickelOre:{base:35,capacity:5000,initial:5000,unit:'t'}, graphite:{base:45,capacity:10000,initial:5000,unit:'t'}, goldOre:{base:250,capacity:20000,initial:5000,unit:'t'}, gold:{base:2500,capacity:5000,initial:1000,unit:'t'}, microchip:{base:8000,capacity:2000,initial:200,unit:'t'}, nanochips:{base:500000,capacity:100,initial:0,unit:'t'}, germanium:{base:15000,capacity:500,initial:50,unit:'t'}
};
let market = {budget:MARKET_START_BUDGET,lastRestockSlot:0,lastPriceUpdateMs:0,
 resources:Object.fromEntries(Object.entries(MARKET_RESOURCES).map(([k,c])=>[k,{stock:c.initial,soldStock:0,price:c.base,demand:0,supply:0}]))};
function migrateFoodToBreadV3(){
  if(state.breadFoodMigrationV3) return;
  const earthLegacy = Math.max(0, Number(state.food) || 0);
  if(earthLegacy > 0) state.bread = Math.max(0, Number(state.bread) || 0) + earthLegacy;
  delete state.food; delete state.algaeBiomass;
  for(const body of Object.values(bodies || {})){
    if(!body || typeof body !== 'object') continue;
    if(!body.storage || typeof body.storage !== 'object') body.storage = {};
    if(!body.resources || typeof body.resources !== 'object') body.resources = {};
    const legacy = Math.max(0, Number(body.storage.food ?? body.resources.food) || 0);
    if(legacy > 0) body.storage.bread = Math.max(0, Number(body.storage.bread) || 0) + legacy;
    delete body.storage.food;
    delete body.storage.algaeBiomass;
    delete body.resources.food;
    delete body.resources.algaeBiomass;
    if(body.buildings){
      delete body.buildings.foodFactory; delete body.buildings.algaeFarm; delete body.buildings.algaeFoodProcessor;
    }
    const fp = body.freePopulationStorage;
    if(fp && typeof fp === 'object'){
      const old = Math.max(0, Number(fp.food) || 0);
      if(old > 0) fp.bread = Math.max(0, Number(fp.bread) || 0) + old;
      delete fp.food;
    }
  }
  if(market?.resources){ delete market.resources.food; delete market.resources.algaeBiomass; }
  if(market?.priceHistory){ delete market.priceHistory.food; delete market.priceHistory.algaeBiomass; }
  if(Array.isArray(market?.tradeHistory)) market.tradeHistory = market.tradeHistory.filter(t=>!['food','algaeBiomass'].includes(t.resource));
  state.breadFoodMigrationV3 = true;
}
function ensureMarketHistory(){
  migrateFoodToBreadV3();
 if(!market.priceHistory||typeof market.priceHistory!=='object') market.priceHistory={};
 if(!Array.isArray(market.tradeHistory)) market.tradeHistory=[];
 // Einmalige Umstellung des Getreidemarkts: 1 Mio. t Angebot und 2 GD Grundpreis.
 if(!market.grainMarketV2){
  if(!market.resources) market.resources={};
  market.resources.grain={stock:1000000,soldStock:0,price:2,demand:0,supply:0,priceDirection:'flat'};
  market.grainMarketV2=true;
 }
 for(const k of Object.keys(MARKET_RESOURCES)){
  if(!Array.isArray(market.priceHistory[k])) market.priceHistory[k]=[];
  if(!market.resources[k]) market.resources[k]={stock:MARKET_RESOURCES[k].initial,soldStock:0,price:MARKET_RESOURCES[k].base,demand:0,supply:0};
  const item=market.resources[k];
  if(item && !item.priceDirection) item.priceDirection='flat';
 }
 return market;
}
function recordMarketPriceHistory(now=gameNow()){
 ensureMarketHistory();
 const cutoff=now-24*60*60*1000;
 for(const k of Object.keys(MARKET_RESOURCES)){
  const item=market.resources[k]; if(!item) continue;
  const arr=market.priceHistory[k];
  const last=arr[arr.length-1];
  // Preisprotokoll höchstens alle 10 Spielminuten aktualisieren.
  if(!last || now-last.time>=10*60*1000 || last.price!==Number(item.price)) arr.push({time:now,price:Number(item.price)||MARKET_RESOURCES[k].base});
  market.priceHistory[k]=arr.filter(x=>Number(x.time)>=cutoff).slice(-145);
 }
}
function recordMarketTrade(side,k,amount,unitPrice,total){
 ensureMarketHistory();
 market.tradeHistory.unshift({side,resource:k,name:resourceNames[k]||k,amount:Number(amount)||0,unitPrice:Number(unitPrice)||0,total:Number(total)||0,time:gameNow()});
 market.tradeHistory=market.tradeHistory.slice(0,100);
}
function marketMoney(v){return `${Number(v||0).toLocaleString('de-DE',{maximumFractionDigits:2})} GünniDolla`;}
function marketAmount(k,v){return `${Number(v||0).toLocaleString('de-DE',{maximumFractionDigits:2})} ${MARKET_RESOURCES[k]?.unit||'t'}`;}
function marketPrice(k,side='buy'){
 const c=MARKET_RESOURCES[k],i=market.resources[k];
 if(k==='grain') return Math.max(c.base*.65,Math.min(c.base*1.15,Number(i.price||c.base)));
 if(k==='grapes') return Math.max(c.base*.75,Math.min(c.base*1.25,Number(i.price||c.base)));
 if(k==='wine') return Math.max(c.base*.55,Math.min(c.base*1.65,Number(i.price||c.base)));
 return Math.max(c.base*.25,Math.min(c.base*4,Number(i.price||c.base)))*(side==='buy'?1.05:.95);
}
function updateMarket(now=gameNow()){
 // Entfernt einen eventuell noch gespeicherten Betonbestand aus älteren Spielständen.
 if (market.resources) delete market.resources.concrete;
 const slot=Math.floor(Math.max(0,now)/(3*60*60*1000));
 if(slot>Number(market.lastRestockSlot||0)){
  Object.entries(MARKET_RESOURCES).forEach(([k,c])=>{if(!market.resources[k]) market.resources[k]={stock:c.initial,soldStock:0,price:c.base,demand:0,supply:0}; const i=market.resources[k];i.stock=c.capacity;i.soldStock=0;i.demand*=.5;i.supply*=.5;});
  market.lastRestockSlot=slot; saveGame(false);
 }
 // Neue Marktressourcen werden auch in älteren Spielständen ergänzt.
 Object.entries(MARKET_RESOURCES).forEach(([k,c])=>{if(!market.resources[k]) market.resources[k]={stock:c.initial,soldStock:0,price:c.base,demand:0,supply:0};});
 // Jeder Rohstoff erhält bei jeder Preisrunde eine eigene Marktbewegung.
 // Angebot und Nachfrage geben eine Tendenz vor; unabhängige Zufallsschwankungen
 // verhindern, dass alle Preise gleichzeitig steigen oder fallen.
 const ps=Math.floor(Math.max(0,now)/(10*60*1000));
 if(ps>Number(market.lastPriceUpdateMs||0)){
  Object.entries(MARKET_RESOURCES).forEach(([k,c])=>{
   const i=market.resources[k];
   const ratio=Math.max(0,Math.min(1,Number(i.stock||0)/c.capacity));
   const minMultiplier=k==='grapes'?.75:k==='wine'?.55:k==='computers'?.65:.25; const maxMultiplier=k==='grapes'?1.25:k==='wine'?1.65:k==='computers'?1.35:4;
   const target=Math.max(c.base*minMultiplier,Math.min(c.base*maxMultiplier,
    c.base*(1.65-ratio*1.3+Math.min(.5,Number(i.demand||0)*.01)-Math.min(.5,Number(i.supply||0)*.01))));
   const current=Math.max(c.base*minMultiplier,Math.min(c.base*maxMultiplier,Number(i.price||c.base)));
   const marketPressure=Math.max(-.06,Math.min(.06,(target-current)/Math.max(c.base,current)*.35));
   // Meist 2–8 % Zufallsschwankung; gelegentlich sind 10–20 % möglich.
   const randomMove=Math.random()<.12
    ? (Math.random()<.5?-1:1)*(.10+Math.random()*.10)
    : (Math.random()*2-1)*(.02+Math.random()*.06);
   const change=Math.max(-.20,Math.min(.20,marketPressure+randomMove));
   i.previousPrice=current;
   const minPrice=k==='grain'?c.base*.65:k==='grapes'?c.base*.75:k==='wine'?c.base*.55:k==='computers'?c.base*.65:c.base*.25;
   const maxPrice=k==='grain'?c.base*1.15:k==='grapes'?c.base*1.25:k==='wine'?c.base*1.65:k==='computers'?c.base*1.35:c.base*4;
   i.price=Math.max(minPrice,Math.min(maxPrice,current*(1+change)));
   i.priceDirection=i.price>current?'up':i.price<current?'down':'flat';
   i.demand=Math.max(0,Number(i.demand||0)*.8);
   i.supply=Math.max(0,Number(i.supply||0)*.8);
  });
  market.lastPriceUpdateMs=ps;
  recordMarketPriceHistory(now);
 } else { recordMarketPriceHistory(now); }
}
function marketNotice(msg,good=true){const e=document.querySelector('#market-status');if(e){e.textContent=msg;e.className='market-status '+(good?'good':'warn');}}
function showMarketToast(message){
 let toast=document.querySelector('#market-toast');
 if(!toast){
  toast=document.createElement('div');
  toast.id='market-toast';
  toast.className='market-toast';
  toast.setAttribute('role','status');
  toast.setAttribute('aria-live','polite');
  document.body.appendChild(toast);
 }
 toast.className='market-toast';
 toast.textContent=message;
 toast.hidden=false;
 clearTimeout(showMarketToast.timer);
 showMarketToast.timer=setTimeout(()=>{toast.classList.add('market-toast-hide');setTimeout(()=>{toast.hidden=true;toast.classList.remove('market-toast-hide');},250);},3200);
}
function ensureCompanyFinance() {
  if (!state.companyFinance || typeof state.companyFinance !== 'object') {
    state.companyFinance = { incomeTotal: 0, expenseTotal: 0, recurringIncomeTotal: 0, recurringExpenseTotal: 0, history: [], periods: { days: {}, months: {}, years: {} } };
  }
  const finance = state.companyFinance;
  finance.incomeTotal = Math.max(0, Number(finance.incomeTotal) || 0);
  finance.expenseTotal = Math.max(0, Number(finance.expenseTotal) || 0);
  finance.recurringIncomeTotal = Math.max(0, Number(finance.recurringIncomeTotal) || 0);
  finance.recurringExpenseTotal = Math.max(0, Number(finance.recurringExpenseTotal) || 0);
  if (!Array.isArray(finance.history)) finance.history = [];
  if (!finance.periods || typeof finance.periods !== 'object') finance.periods = {};
  for (const periodType of ['days', 'months', 'years']) {
    if (!finance.periods[periodType] || typeof finance.periods[periodType] !== 'object') finance.periods[periodType] = {};
  }
  return finance;
}
function getCompanyFinancePeriodKeys() {
  const date = new Date(GAME_EPOCH_UTC + Math.max(0, gameNow()));
  const year = String(date.getUTCFullYear());
  const month = `${year}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  const day = `${month}-${String(date.getUTCDate()).padStart(2, '0')}`;
  return { year, month, day, date: `${day} ${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}` };
}
function addCompanyFinancePeriodValue(period, type, amount) {
  if (!period || !Number.isFinite(amount) || amount <= 0) return;
  if (!Number.isFinite(Number(period.income))) period.income = 0;
  if (!Number.isFinite(Number(period.expense))) period.expense = 0;
  if (type === 'income') period.income += amount;
  else period.expense += amount;
}
function recordCompanyFinance(type, amount, description, addHistory = true) {
  const value = Math.max(0, Number(amount) || 0);
  if (!value) return;
  const finance = ensureCompanyFinance();
  if (type === 'income') finance.incomeTotal += value;
  else finance.expenseTotal += value;
  const label = String(description || (type === 'income' ? 'Einnahme' : 'Ausgabe')).slice(0, 100);
  if (label === 'Kolonisten-Einnahmen' || label.startsWith('Dividende:')) finance.recurringIncomeTotal += value;
  if (label === 'Habitat-Unterhalt') finance.recurringExpenseTotal += value;
  const periodKeys = getCompanyFinancePeriodKeys();
  for (const [periodType, key] of [['days', periodKeys.day], ['months', periodKeys.month], ['years', periodKeys.year]]) {
    const period = finance.periods[periodType][key] ||= { income: 0, expense: 0 };
    addCompanyFinancePeriodValue(period, type, value);
  }
  if (addHistory) {
    finance.history.unshift({
      type,
      amount: value,
      description: label,
      date: new Date().toISOString(),
      gameDate: periodKeys.date,
      gameDay: periodKeys.day,
      gameMonth: periodKeys.month,
      gameYear: periodKeys.year
    });
    finance.history = finance.history.slice(0, 30);
  } else if (type === 'income' && label === 'Kolonisten-Einnahmen') {
    // Laufende Einnahmen werden gesammelt statt pro Spieltick protokolliert.
    let entry = finance.history.find(item => item.type === 'income' && item.description === label);
    if (!entry) {
      entry = { type: 'income', amount: 0, description: label, date: new Date().toISOString() };
      finance.history.unshift(entry);
    }
    entry.amount = Math.max(0, Number(entry.amount) || 0) + value;
    entry.date = new Date().toISOString();
    entry.gameDate = periodKeys.date;
    entry.gameDay = periodKeys.day;
    entry.gameMonth = periodKeys.month;
    entry.gameYear = periodKeys.year;
    finance.history = finance.history.slice(0, 30);
  }
}
function marketTrade(side,k,amount){
 const c=MARKET_RESOURCES[k],i=market.resources[k],qty=Number(amount);
 if(!c||!i||!Number.isFinite(qty)||qty<=0)return marketNotice('Bitte eine gültige Menge eingeben.',false);
  if(k==='nickelOre' && !state.research?.completed?.nickelMining) return marketNotice('Nickelerz ist global gesperrt. Schließe zuerst „Grabung nach Nickelerz“ ab.',false);
 const mode=state.viewMode==='orbit'?'orbit':'surface'; const storage=getLocationStorage(state.selected,mode),p=marketPrice(k,side); let successMessage=''; const fuelKey=liquidTankLocationKey(state.selected,mode); const isFuel=k==='liquidFuel'; const fuelAvailable=isFuel?liquidFuelAmount(state.selected,mode):Number(storage[k]||0); const fuelFree=isFuel?Math.max(0,liquidTankCapacity(state.selected,mode)-fuelAvailable):Infinity;
 if(side==='buy'){
  // Einkauf ist durch den verfügbaren Marktbestand und das Spielerguthaben begrenzt.
  const n=Math.min(qty,Math.max(0,Number(i.stock)||0),Math.floor((Number(state.gunniDollar||0)/p)*100)/100,isFuel?fuelFree:Infinity);
  if(n<=0)return marketNotice(isFuel&&fuelFree<=0?'Das Flüssiglager ist voll oder es wurde noch kein Tank gebaut.':Number(i.stock||0)<=0?'Der Marktbestand ist ausverkauft.':'Nicht genügend GünniDolla.',false);
  const cost=n*p;recordMarketTrade('buy',k,n,p,cost);i.stock=Math.max(0,Number(i.stock||0)-n);market.budget+=cost;state.gunniDollar=Math.max(0,Number(state.gunniDollar||0)-cost);recordCompanyFinance('expense',cost,`Markteinkauf: ${resourceNames[k]||k} (${marketAmount(k,n)})`); if(isFuel) ensureLiquidTankData(state.selected).liquidFuel[mode]=fuelAvailable+n; else storage[k]=Number(storage[k]||0)+n;i.demand+=n/Math.max(1,c.capacity*.01);
  successMessage=`✅ Kauf erfolgreich! ${marketAmount(k,n)} für ${marketMoney(cost)}.`; marketNotice(successMessage);
 }else{
  // Der Markt nimmt beliebige Mengen an. Das imaginäre Lager zählt ausschließlich verkaufte Waren.
  const avail=fuelAvailable,n=Math.min(qty,avail);
  if(n<=0)return marketNotice('Nicht genug Vorrat im ausgewählten Lager.',false);
  const revenue=n*p;recordMarketTrade('sell',k,n,p,revenue); if(isFuel) ensureLiquidTankData(state.selected).liquidFuel[mode]=avail-n; else storage[k]=avail-n;i.soldStock=Number(i.soldStock||0)+n;market.budget=Math.max(0,Number(market.budget||0)-revenue);state.gunniDollar=Number(state.gunniDollar||0)+revenue;recordCompanyFinance('income',revenue,`Marktverkauf: ${resourceNames[k]||k} (${marketAmount(k,n)})`);i.supply+=n/Math.max(1,c.capacity*.01);
  successMessage=`✅ Verkauf erfolgreich! ${marketAmount(k,n)} für ${marketMoney(revenue)}.`; marketNotice(successMessage);
 }
 renderMarket();renderTopResources();renderSystem();renderInfo();saveGame(false);showMarketToast(successMessage);
}
function renderMarket(){
 const panel=document.querySelector('#market-content');if(!panel)return;updateMarket(gameNow());ensureMarketHistory();
 const keys=Object.keys(MARKET_RESOURCES),selected=document.querySelector('#market-resource-select')?.value;
 keys.forEach(k=>{if(!market.resources[k]){const c=MARKET_RESOURCES[k];market.resources[k]={stock:c.initial,soldStock:0,price:c.base,demand:0,supply:0};}});
 const opts=keys.map(k=>`<option value="${k}" ${k===selected?'selected':''}>${resourceIcons[k]||'📦'} ${resourceNames[k]||k}</option>`).join('');
 const rows=keys.map(k=>{const c=MARKET_RESOURCES[k],i=market.resources[k],direction=i.priceDirection||'flat',trend=direction==='up'?'↑ Preis steigt':direction==='down'?'↓ Preis fällt':'↔ Preis stabil';
 return `<div class="market-row market-trend-${direction}"><span>${resourceIcons[k]||'📦'} ${resourceNames[k]||k}</span><strong>${marketMoney(i.price)}/${c.unit}</strong><span>Kaufbestand: ${marketAmount(k,i.stock)} / ${marketAmount(k,c.capacity)}</span><small>${trend} · Grundpreis: ${marketMoney(c.base)}/${c.unit} · Von dir verkauft: ${marketAmount(k,i.soldStock||0)}</small></div>`;}).join('');
 const history=market.tradeHistory.slice(0,30).map(t=>`<div class="market-history-row ${t.side==='buy'?'market-history-buy':'market-history-sell'}"><span>${t.side==='buy'?'🛒 Kauf':'💸 Verkauf'} · ${t.name||resourceNames[t.resource]||t.resource}</span><strong>${marketAmount(t.resource,t.amount)}</strong><small>${marketMoney(t.unitPrice)}/${MARKET_RESOURCES[t.resource]?.unit||'t'} · Gesamt ${marketMoney(t.total)} · ${new Date(GAME_EPOCH_UTC+Number(t.time||0)).toISOString().slice(0,16).replace('T',' ')}</small></div>`).join('')||'<p class="hint">Noch keine Handelsgeschäfte aufgezeichnet.</p>';
 const changes=keys.map(k=>{const arr=market.priceHistory[k]||[],old=arr[0]?.price??market.resources[k].price,now=Number(market.resources[k].price)||MARKET_RESOURCES[k].base;return {k,delta:old?((now-old)/old*100):0};}).sort((a,b)=>b.delta-a.delta);
 const winners=changes.slice(0,5),losers=[...changes].sort((a,b)=>a.delta-b.delta).slice(0,5);
 const rank=items=>items.map(x=>`<div class="market-opportunity-row market-trend-${x.delta>0?'up':x.delta<0?'down':'flat'}"><span>${resourceIcons[x.k]||'📦'} ${resourceNames[x.k]||x.k}</span><strong>${x.delta>0?'+':''}${x.delta.toFixed(1)}%</strong></div>`).join('');
 const chosen=selected||keys[0],pricePoints=(market.priceHistory[chosen]||[]).filter(p=>p.time>=gameNow()-24*60*60*1000);
 const values=pricePoints.map(p=>p.price); if(!values.length)values.push(Number(market.resources[chosen]?.price||MARKET_RESOURCES[chosen].base));
 const min=Math.min(...values),max=Math.max(...values),range=Math.max(.01,max-min);
 const poly=values.map((v,i)=>`${values.length<2?50:i/(values.length-1)*280+10},${85-(v-min)/range*65}`).join(' ');
 const chart=`<svg class="market-price-chart" viewBox="0 0 300 100" role="img" aria-label="Preisverlauf der letzten 24 Spielstunden"><line x1="10" y1="85" x2="290" y2="85"/><polyline points="${poly}"/><text x="10" y="12">${marketMoney(max)}</text><text x="10" y="98">${marketMoney(min)}</text></svg>`;
 panel.innerHTML=`<div class="market-summary"><div><span>💰 Dein Guthaben</span><strong>${marketMoney(state.gunniDollar)}</strong></div><div><span>🏦 Marktbudget</span><strong>${marketMoney(market.budget)}</strong></div><div><span>🪐 Handelsort</span><strong>${bodies[state.selected]?.name||state.selected} · ${state.viewMode==='orbit'?'Orbitlager':'Oberflächenlager'}</strong></div></div>
 <div class="market-trade-box"><label for="market-resource-select">Rohstoff</label><select id="market-resource-select">${opts}</select><label for="market-amount">Menge</label><input id="market-amount" type="number" min=".01" step=".01" value="10"><div id="market-price-preview" class="market-price-preview"></div>
 <div class="market-actions"><button id="market-buy" type="button">🛒 Kaufen</button><button id="market-sell" type="button">💸 Verkaufen</button></div><p id="market-status" class="market-status" aria-live="polite">Käufe kommen ins gewählte Lager. Das imaginäre Marktlager zählt nur verkaufte Waren.</p></div>
 <h3>📈 Preisverlauf · letzte 24 Spielstunden</h3><div class="market-chart-card"><strong id="market-chart-title">${resourceNames[chosen]||chosen}</strong>${chart}<small>Der Verlauf wird im eigenen Spielstand gespeichert. Frühere Daten beginnen ab dem Einbau dieser Funktion.</small></div>
 <h3>🏆 Marktchancen · Gewinner</h3><div class="market-opportunities">${rank(winners)}</div><h3>📉 Verlierer</h3><div class="market-opportunities">${rank(losers)}</div>
 <h3>🧾 Handelsgeschichte · letzte 30 Geschäfte</h3><div class="market-history">${history}</div><h3>📦 Marktpreise und Lagerbestände</h3><div class="market-list">${rows}</div>`;
 const preview=()=>{const k=document.querySelector('#market-resource-select').value,a=Math.max(0,Number(document.querySelector('#market-amount').value)||0),c=MARKET_RESOURCES[k];
 document.querySelector('#market-price-preview').innerHTML=`Kauf: <strong>${marketMoney(marketPrice(k,'buy')*a)}</strong> (${marketMoney(marketPrice(k,'buy'))}/${c.unit}) · Verkauf: <strong>${marketMoney(marketPrice(k,'sell')*a)}</strong> (${marketMoney(marketPrice(k,'sell'))}/${c.unit})`;
 document.querySelector('label[for="market-amount"]').textContent=`Menge (${c.unit})`;};
 document.querySelector('#market-resource-select').addEventListener('change',()=>{preview();renderMarket();});
 document.querySelector('#market-amount').addEventListener('input',preview);
 document.querySelector('#market-buy').addEventListener('click',()=>marketTrade('buy',document.querySelector('#market-resource-select').value,document.querySelector('#market-amount').value));
 document.querySelector('#market-sell').addEventListener('click',()=>marketTrade('sell',document.querySelector('#market-resource-select').value,document.querySelector('#market-amount').value));preview();
}

const state = {
  selected: 'earth',
  viewMode: 'surface',
  // Spielerbestand: Nur hier landen Rohstoffe, die tatsächlich abgebaut wurden.
  stone: 0,
  ice: 0,
  coal: 0,
  gas: 0,
  co2: 1000000,
  earthCo2StockV1Added: true,
  freePopulationEarthSeeded: false,
  recruitment: { planets: {} },
  carbon: 0,
  oxygen: 0,
  crudeOil: 0,
  polymers: 0,
  rubber: 0,
  plastics: 0,
  wood: 0,
  biomass: 0,
  vehicles: 0,
  electronics: 0,
  computers: 0,
  iron: 0,
  steel: 0,
  batteries: 0,
  glass: 0,
  buildingMaterials: 0,
  uranium: 0,
  processedUranium: 0,
  nuclearFuel: 0,
  chips: 0,
  microchip: 0,
  nanochips: 0,
  goldOre: 0,
  gold: 0,
  bauxite: 0,
  aluminiumOxide: 0,
  aluminium: 0,
  water: 0,
  grain: 0,
  grapes: 0,
  wine: 0,
  vegetables: 0,
  luxuryFurniture: 0,
  batteryStorageData: {}, // Ladestand und Hybridsteuerung je Planet
  // GünniDollar bleibt bis zur späteren Einführung der Kolonisten bei 0.
  gunniDollar: 0,
  companyName: '',
  companyOrders: { reputation: 0, offers: [], active: [], completed: [], failed: [], lastCycleSlot: null, nextId: 1, unlockedLevel: 1 },
  buildings: {
    companyHeadquarters: 0,
    gasCarbonStorage: 0,
    gasCarbonStorageOrbit: 0,
    steelworks: 0,
    stoneQuarry: 0,
    buildingMaterialsFactory: 0,
    coalMine: 0,
    gasPlant: 0,
    co2ProcessingPlant: 0,
    orbitalCo2Extractor: 0,
    ironMine: 0,
    goldMine: 0,
    goldRefinery: 0,
    megaChipFactory: 0,
    megaNanoChipFactory: 0,
    nickelMine: 0,
    graphiteMine: 0,
    lithiumBatteryFactory: 0,
    syntheticGraphitePlant: 0,
    lithiumMine: 0,
    copperMine: 0,
    copperSmelter: 0,
    lithiumRefinery: 0,
    machineFactory: 0,
    glassFactory: 0,
    heliumExtractor: 0,
    fusionReactor: 0,
    outpost: 0,
    rocketFactory: 0,
    landingPad: 0,
    coalPowerPlant: 0,
    gasPowerPlant: 0,
    researchLab: 0,
    observatory: 0,
    moonBase: 0,
    crudeOilPump: 0,
    refinery: 0,
    polymerFactory: 0,
    rubberFactory: 0,
    plasticFactory: 0,
    vehicleFactory: 0,
    electronicsFactory: 0,
    uraniumMine: 0,
    ioniumMine: 0,
    uraniumProcessingPlant: 0,
    nuclearFuelPlant: 0,
    nuclearReactor: 0,
    radioactiveStorageSurface: 0,
    radioactiveStorageOrbit: 0,
    chipFactory: 0,
    solarSail: 0,
    warmingSail: 0,
    bauxiteMine: 0,
    aluminiumOxideRefinery: 0,
    aluminiumSmelter: 0,
    hydroelectricPlant: 0,
    greenhouse: 0,
    grainFarmI: 0,
    grainFarmII: 0,
    domeFarmII: 0,
    domeFarm: 0,
    industrialBakery: 0,
    electronicsWorks: 0,
    iceProcessingPlant: 0,
    iceMine: 0,
    residentialHouse: 0,
    mediumResidentialHouse: 0,
    residentialComplex: 0,
    habitat: 0,
    
    luxuryFurnitureFactory: 0,
    woodcutter: 0,
    forester: 0,
    atmosphereRegulator: 0,
    gasRemoval: 0,
    waterElectrolysis: 0,
    treeNursery: 0,
    treeNurseryII: 0,
    domeTreeNurseryI: 0
  },
  lastUpdate: gameNow(),
  buildMenuOpen: false,
  research: {
    points: 0,
    active: null,
    completed: {},
    orders: { active: null, completed: {}, asteroidObservationStarted: null, discoveredAsteroids: [] }
  },
  tasks: {
    completed: {},
    ironMined: 0,
    stoneMined: 0,
    steelProduced: 0,
    companyOrdersCompleted: 0,
    companyNameChosen: false
  }
};

// Weihnachts-Event: Belohnungen werden direkt dem Erd-Lager gutgeschrieben.
window.SFOChristmasReward = function () {
  try {
    const previous = {
      steel: Number(state.steel || 0),
      wine: Number(state.wine || 0),
      chips: Number(state.chips || 0)
    };
    state.steel = previous.steel + 1000;
    state.wine = previous.wine + 1000;
    state.chips = previous.chips + 500;
    const saved = typeof saveGame === 'function' ? saveGame(false) : false;
    if (!saved) {
      state.steel = previous.steel;
      state.wine = previous.wine;
      state.chips = previous.chips;
      return false;
    }
    if (typeof renderTopResources === 'function') renderTopResources();
    if (typeof renderInfo === 'function') renderInfo();
    return true;
  } catch (error) {
    console.error('Weihnachtsbelohnung konnte nicht gutgeschrieben werden:', error);
    return false;
  }
};

const rocketTypes = {
  hercules1: { name: 'Herkules 1', icon: '🚀', cost: 45, capacity: 120 },
  hercules2: { name: 'Herkules 2', icon: '🚀', costSteel: 300, costBatteries: 50, costAluminium: 50, capacity: 300, compartments: 3 },
  atlas1: { name: 'Atlas 1', icon: '🚀', costSteel: 340, costChips: 150, costBatteries: 200, costAluminium: 100, capacity: 500, compartments: 3, buildTime: 7200 },
  titan1: { name: 'Titan 1', icon: '🚀', costSteel: 2000, costAluminium: 300, costChips: 250, costBatteries: 200, costTitanium: 120, capacity: 1500, compartments: 3, buildTime: 120 },
  colonistShuttle: { name: 'Kolonisten-Shuttle', icon: '🧑‍🚀', capacity: 25, costSteel: 500, costElectronics: 200, costChips: 150, costPolymers: 100, buildTime: 60 },
  mobileMiner: { name: 'Mobile Minerrakete', icon: '⛏️', costSteel: 1900, costGlass: 600, costChips: 1400, costElectronics: 1100, costPolymers: 300, buildTime: 600 },
  tankRocket: { name: 'Tankrakete', icon: '🛢️', costSteel: 120, costBatteries: 30, costElectronics: 20, capacity: 10000, buildTime: 60 },
  adler1: { name: 'Adler 1', icon: '🚀', costSteel: 2500, costGlass: 250, costChips: 400, costElectronics: 100, capacity: 10000, buildTime: 3600, compartments: 3 },
  nexusSpace: { name: 'Nexus Space', icon: '🚀', costSteel: 400, costGraphite: 400, costMicrochip: 1000, capacity: 20000, fuelRequired: 600, buildTime: 60, interstellar: true }
};

// Flugzeiten in Sekunden für Oberflächenziele; Ceres ist ein reguläres Flugziel. Orbitziele sind 3 Sekunden schneller.
const flightTimes = {
  mercury: 10,
  venus: 45,
  earth: 5,
  mars: 60,
  jupiter: 120,
  neptune: 120,
  pluto: 180,
  ceres: 150,
  io: 135,
  luna: 20
};

function flightDurationSeconds(destination, mode = 'surface') {
  const base = Number(flightTimes[destination] || 20);
  return mode === 'orbit' ? Math.max(1, base - 3) : base;
}

// Einheitliche Raketenphysik für beide Sonnensysteme.
// Die Positionen werden genau beim Start aus den aktuellen Umlaufwinkeln gelesen.
const ROCKET_KM_PER_PIXEL = 50000;
const ROCKET_SPEED_KM_PER_INGAME_SECOND = 20000;
const ROCKET_KM_PER_FUEL_LITER = 1000000; // 1 t je 1 Mio. km; 1 t entspricht im Spiel 1,0 L.
const SYSTEM1_INITIAL_ROCKET_ANGLES = { mercury:25, venus:150, earth:250, mars:70, ceres:90, jupiter:145, saturn:200, uranus:35, neptune:275, pluto:230, nivaris:320, io:315, europa:235 };
const SYSTEM2_INITIAL_ROCKET_ANGLES = { themepatin:145, rethroxid:325, noxaris:230, pyrophor:50, verdantia:50, terogoda:230, terragosil:328 };
function rocketMapPositionAtLaunch(id) {
  const body = bodies[id];
  if (!body) return null;
  if (id === 'sun' || id === 'elyndra') return { x: 0, y: 0 };
  if (id === 'luna') {
    const earth = rocketMapPositionAtLaunch('earth');
    const angle = (solarOrbitAngles?.earth ?? SYSTEM1_INITIAL_ROCKET_ANGLES.earth * Math.PI / 180) + Math.PI / 2;
    const radius = Number(bodies.earth?.orbit || 0) / 2;
    return { x: earth.x + Math.cos(angle) * radius, y: earth.y + Math.sin(angle) * radius };
  }
  const system2Body = futureSolarSystem.bodies.some(item => item.id === id);
  const angleMap = system2Body ? system2OrbitAngles : solarOrbitAngles;
  const fallback = system2Body ? SYSTEM2_INITIAL_ROCKET_ANGLES[id] : SYSTEM1_INITIAL_ROCKET_ANGLES[id];
  const angle = Number.isFinite(angleMap?.[id]) ? angleMap[id] : (Number(fallback || 0) * Math.PI / 180);
  const radius = Number(body.orbit || 0) / (system2Body ? 1 : 2);
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}
function bodySolarSystemId(id) {
  if (id === 'nox') return 'system3';
  return futureSolarSystem.bodies.some(item => item.id === id) ? 'system2' : 'system1';
}
function calculateRocketFlightPlan(source, destination) {
  const sourceSystem = bodySolarSystemId(source);
  const destinationSystem = bodySolarSystemId(destination);
  if (sourceSystem !== destinationSystem) return null;
  const start = rocketMapPositionAtLaunch(source);
  const target = rocketMapPositionAtLaunch(destination);
  if (!start || !target) return null;
  const distancePx = Math.hypot(target.x - start.x, target.y - start.y);
  const distanceKm = distancePx * ROCKET_KM_PER_PIXEL;
  const flightDurationSeconds = distanceKm / ROCKET_SPEED_KM_PER_INGAME_SECOND;
  const fuelCostLiters = distanceKm / ROCKET_KM_PER_FUEL_LITER;
  return {
    startCoordinates: { x: start.x, y: start.y },
    targetCoordinates: { x: target.x, y: target.y },
    distancePixels: distancePx,
    distanceKm,
    speedKmPerIngameSecond: ROCKET_SPEED_KM_PER_INGAME_SECOND,
    flightDurationSeconds,
    flightDurationMs: flightDurationSeconds * 1000,
    fuelCostLiters,
    launchSystemId: futureSolarSystem.bodies.some(item => item.id === source) ? 'system2' : 'system1'
  };
}
function getLocationStorage(id, mode = 'surface') {
  return mode === 'orbit' ? getOrbitStorage(id) : getPlanetStorage(id);
}
function canReceivePlutonium(id, mode = 'surface', amount = 0) {
  if (mode !== 'surface' || !hasPlanetSurface(id) || Number(getBuildingsOnPlanet(id).radioactiveStorageSurface || 0) < 1) return false;
  const storage = getPlanetStorage(id);
  return radioactiveStoredAmount(storage) + Math.max(0, Number(amount) || 0) <= radioactiveStorageCapacity(id, 'surface') + 0.000001;
}
function hasPlanetSurface(id) {
  if (!id || id === 'sun') return false;
  const body = bodies[id] || (typeof futureSolarSystem !== 'undefined'
    ? futureSolarSystem.bodies.find(item => item.id === id)
    : null);
  const bodyType = String(body?.type || '').toLowerCase().replace(/[\s_-]/g, '');
  if (body?.hasSurface === false) return false;
  // Gasplaneten haben keine nutzbare feste Oberfläche. Die Typprüfung
  // schließt auch künftig neu angelegte Gasplaneten automatisch aus.
  if (bodyType.includes('gasplanet')) return false;
  return !['jupiter', 'saturn', 'uranus', 'neptune'].includes(id);
}
function rocketCanLand(id) { return hasPlanetSurface(id); }
function getOrbitBuildings(id) {
  if (!bodies[id]) return {};
  if (!bodies[id].orbitBuildings || typeof bodies[id].orbitBuildings !== 'object') bodies[id].orbitBuildings = {};
  return bodies[id].orbitBuildings;
}
function getOrbitLandingPadCount(id) { return Math.max(0, Number(getOrbitBuildings(id).orbitLandingPad) || 0); }
function getOrbitRocketSlotsUsed(id) {
  const stored = ['hercules1','hercules2','atlas1','titan1','adler1'].reduce((sum,type) => sum + getRocketStockCount(type,id,'orbit'), 0);
  const assigned = orbitMissions.filter(m => m.source === id && m.sourceMode === 'orbit').length;
  return stored + assigned;
}
function getFreeOrbitRocketSlots(id) { return Math.max(0, getOrbitLandingPadCount(id) - getOrbitRocketSlotsUsed(id)); }
function orbitMissionFuelCost(m) {
  const factors = { hercules1: 1, hercules2: 2, atlas1: 3, titan1: 5 };
  return Math.ceil((flightDurationSeconds(m.destination, m.destinationMode || 'surface') + flightDurationSeconds(m.source, 'orbit')) * (factors[m.rocketType] || 1));
}

// Der berechnete einfache Streckenverbrauch deckt Hin- und Rückflug bereits ab.
function rocketRoundTripFuelCost(type, source, destination, sourceMode = 'surface', targetMode = 'surface') {
  const plan = calculateRocketFlightPlan(source, destination);
  return plan ? plan.fuelCostLiters : 0;
}
function chargeRocketRoundTripFuel(type, source, destination, sourceMode = 'surface', targetMode = 'surface', count = 1, flightPlan = null) {
  const plan = flightPlan || calculateRocketFlightPlan(source, destination);
  if (!plan) { rocketLaunchError('Die Flugstrecke konnte nicht berechnet werden.'); return false; }
  const costPerRocket = plan.fuelCostLiters;
  const totalCost = costPerRocket * Math.max(1, Math.floor(Number(count) || 1));
  const available = liquidFuelAmount(source, sourceMode);
  if (available + 0.000001 < totalCost) {
    rocketLaunchError(`Nicht genügend Treibstoff im ${sourceMode === 'orbit' ? 'Orbit-Flüssiglager' : 'Oberflächen-Flüssiglager'}. Benötigt: ${totalCost.toLocaleString('de-DE')} L, vorhanden: ${available.toLocaleString('de-DE')} L.`);
    return false;
  }
  const tankData = ensureLiquidTankData(source);
  tankData.liquidFuel[sourceMode] = Math.max(0, available - totalCost);
  return true;
}
function reservedOrbitFuel(id) {
  return rockets.reduce((sum,r) => sum + (r.type === 'tankRocket' && r.to === id && r.targetMode === 'orbit' && !r.fuelDelivered ? Math.max(0, Number(r.fuelCargoLiters)||0) : 0), 0);
}

// Jede Start- & Landerampe auf einem Körper mit Oberfläche erhöht das systemweite Limit um 1.
function getRocketPlatformLimit() {
  return Object.keys(bodies).filter(id => hasPlanetSurface(id))
    .reduce((sum, id) => sum + Math.max(0, Number(getBuildingsOnPlanet(id).landingPad) || 0), 0);
}
function getActiveRocketCount() {
  const manualFlights = (Array.isArray(rockets) ? rockets : []).filter(rocket => rocket && typeof rocket === 'object' && rocket.status !== 'returned').length;
  // Eine zyklische Mission belegt dauerhaft einen Platz – auch während Wartezeit oder Pause.
  return manualFlights + orbitMissions.length;
}
function checkRocketLimit(additional = 1) {
  const limit = getRocketPlatformLimit();
  const active = getActiveRocketCount();
  if (active + additional <= limit) return true;
  rocketLaunchError(`Raketenlimit erreicht: ${active} von ${limit} Raketenplätzen belegt. Baue weitere Start- & Landeplattformen oder beende eine Mission.`);
  return false;
}
function getRocketStockHome(preferredId) {
  if (hasPlanetSurface(preferredId) && Number(getBuildingsOnPlanet(preferredId).landingPad || 0) > 0) return preferredId;
  return Object.keys(bodies).find(id => hasPlanetSurface(id) && Number(getBuildingsOnPlanet(id).landingPad || 0) > 0) || preferredId;
}
function addRocketToStock(type, preferredId, mode = 'surface') {
  const stockByType = { hercules1: rocketStock, hercules2: rocketStock2, atlas1: rocketStockAtlas1, titan1: rocketStockTitan1, adler1: rocketStockAdler1, nexusSpace: rocketStockNexusSpace, colonistShuttle: rocketStockColonistShuttle, mobileMiner: rocketStockMobileMiner, tankRocket: rocketStockTankRocket };
  const stock = stockByType[type];
  if (!stock) return;
  const home = mode === 'orbit' ? preferredId : getRocketStockHome(preferredId);
  ensureRocketData(home);
  const key = rocketStockKey(home, mode);
  stock[key] = Number(stock[key] || 0) + 1;
}

const rockets = [];
// Dauerhafte Einzelverwaltung aller gebauten Raketen (unabhängig von der Flottenansicht).
const rocketRegistry = { nextId: 1, items: [] };
// Dauerhafte, zyklische Orbitmissionen; Zeitstempel in Echtzeit ermöglichen Fortsetzung nach Neustart.
const orbitMissions = [];
let orbitMissionCounter = 1;
const rocketBuildQueue = {};
const rocketBuildStarted = {};
const rocketStock = {};
const rocketStock2 = {};
const rocketBuildQueue2 = {};
const rocketBuildStarted2 = {};
const rocketStockAtlas1 = {};
const rocketBuildQueueAtlas1 = {};
const rocketBuildStartedAtlas1 = {};
const rocketStockTitan1 = {};
const rocketStockColonistShuttle = {};
const rocketStockMobileMiner = {};
const rocketStockTankRocket = {};
const rocketStockAdler1 = {};
const rocketStockNexusSpace = {};
const liquidTankBuildQueue = {};
const liquidTankBuildStarted = {};
const orbitRocketStockSuffix = '__orbit';
function rocketStockKey(id, mode='surface') { return mode === 'orbit' ? `${id}${orbitRocketStockSuffix}` : id; }
function getRocketStockMap(type) { return ({hercules1:rocketStock,hercules2:rocketStock2,atlas1:rocketStockAtlas1,titan1:rocketStockTitan1,adler1:rocketStockAdler1,nexusSpace:rocketStockNexusSpace,colonistShuttle:rocketStockColonistShuttle,mobileMiner:rocketStockMobileMiner,tankRocket:rocketStockTankRocket})[type] || null; }
function getRocketStockCount(type,id,mode='surface') { const map=getRocketStockMap(type); return Math.max(0,Number(map?.[rocketStockKey(id,mode)]||0)); }
function changeRocketStock(type,id,mode,delta) { const map=getRocketStockMap(type); if(!map)return; const key=rocketStockKey(id,mode); map[key]=Math.max(0,Number(map[key]||0)+Number(delta||0)); }
function ensureLiquidTankData(id) { if(!bodies[id])return null; if(!bodies[id].liquidTanks||typeof bodies[id].liquidTanks!=='object') bodies[id].liquidTanks={surface:0,orbit:0}; bodies[id].liquidTanks.surface=Math.max(0,Number(bodies[id].liquidTanks.surface)||0); bodies[id].liquidTanks.orbit=Math.max(0,Number(bodies[id].liquidTanks.orbit)||0); if(!bodies[id].liquidFuel||typeof bodies[id].liquidFuel!=='object') bodies[id].liquidFuel={surface:0,orbit:0}; bodies[id].liquidFuel.surface=Math.max(0,Number(bodies[id].liquidFuel.surface)||0); bodies[id].liquidFuel.orbit=Math.max(0,Number(bodies[id].liquidFuel.orbit)||0); return bodies[id]; }
function liquidTankCapacity(id,mode='surface') { const body=ensureLiquidTankData(id); return body ? body.liquidTanks[mode]*50000 : 0; }
function liquidFuelAmount(id,mode='surface') { const body=ensureLiquidTankData(id); return body ? body.liquidFuel[mode] : 0; }
function liquidTankLocationKey(id,mode='surface') { return `${id}:${mode}`; }
function startLiquidTankBuild(id,mode='surface') { if(!bodies[id]||id==='sun')return; const key=liquidTankLocationKey(id,mode); if(liquidTankBuildQueue[key]) return; const storage=getLocationStorage(id,mode); const costs={buildingMaterials:500,steel:500}; if(!Object.entries(costs).every(([r,n])=>Number(storage[r]||0)>=n)) { rocketLaunchError('Für einen Flüssigtank werden 500 t Baustoffe und 500 t Stahl benötigt.'); return; } Object.entries(costs).forEach(([r,n])=>storage[r]=Number(storage[r]||0)-n); liquidTankBuildQueue[key]=1; liquidTankBuildStarted[key]=gameNow(); playUiSound('build'); renderSystem(); renderInfo(); renderTopResources(); saveGame(false); }
const rocketFactoryQueue = {};
const rocketFactoryStarted = {};
const rocketFactoryBuildQueue = {};
const rocketFactoryBuildStarted = {};
const outpostBuildQueue = {};
const outpostBuildStarted = {};
let rocketQuantity = 1;
let rocketCargoResource = 'stone';
let rocketCargoAmount = 0;
let rocketDestination = 'mars';
let rocketDestinationMode = 'surface';
let rocketCargoSlots = [
  { resource: 'stone', amount: 0 },
  { resource: 'iron', amount: 0 },
  { resource: 'steel', amount: 0 }
];
let planetResourcesOpen = false;
// Merkt sich die zuletzt geöffnete Gebäudekategorie über Neubauten hinweg.
let activeBuildingCategoryTitle = null;
// Dauerhafter UI-Zustand der Bauliste: bleibt auch erhalten, wenn renderSystem()
// das Menü nach einem Bauvorgang vollständig neu erzeugt.
let persistentBuildMenuUiState = null;

function rememberBuildMenuUiState(menu = document.querySelector('.planet-build-menu')) {
  if (!menu) return persistentBuildMenuUiState;
  const openHeading = menu.querySelector('.building-category-toggle[aria-expanded="true"]');
  const category = openHeading?.querySelector('span')?.textContent || activeBuildingCategoryTitle || persistentBuildMenuUiState?.category || null;
  if (category) activeBuildingCategoryTitle = category;
  persistentBuildMenuUiState = {
    scrollTop: menu.scrollTop || 0,
    scrollLeft: menu.scrollLeft || 0,
    search: menu.querySelector('.building-search')?.value || '',
    production: !!menu.querySelector('.building-filter-production')?.checked,
    consumption: !!menu.querySelector('.building-filter-consumption')?.checked,
    showUnavailable: !!menu.querySelector('.building-show-unavailable')?.checked,
    category
  };
  return persistentBuildMenuUiState;
}

function runBuildAction(action) {
  // Scrollposition unmittelbar vor dem Bau sichern. Der Bauvorgang kann
  // renderSystem() auslösen und das Gebäudemenü dabei vollständig neu erzeugen.
  const currentMenu = document.querySelector('.planet-build-menu');
  const savedState = currentMenu ? { ...rememberBuildMenuUiState(currentMenu) } : { ...(persistentBuildMenuUiState || {}) };
  const scrollTop = Number(currentMenu?.scrollTop ?? savedState.scrollTop ?? 0);
  const scrollLeft = Number(currentMenu?.scrollLeft ?? savedState.scrollLeft ?? 0);
  savedState.scrollTop = scrollTop;
  savedState.scrollLeft = scrollLeft;
  persistentBuildMenuUiState = savedState;

  action();

  // Nach dem erneuten Rendern dieselbe Position wiederherstellen.
  const restore = () => {
    const menu = document.querySelector('.planet-build-menu');
    if (!menu) return;
    menu.scrollTop = scrollTop;
    menu.scrollLeft = scrollLeft;
    // Dieselbe Kategorie bleibt geöffnet, auch wenn der Bauvorgang
    // renderSystem() und damit einen Neuaufbau der Gebäudekarten auslöst.
    const wantedCategory = savedState.category || activeBuildingCategoryTitle;
    if (wantedCategory) {
      menu.querySelectorAll('.building-category-toggle').forEach(heading => {
        const isWanted = heading.querySelector('span')?.textContent === wantedCategory;
        heading.setAttribute('aria-expanded', isWanted ? 'true' : 'false');
        const content = heading.nextElementSibling;
        if (content) content.hidden = !isWanted;
        const arrow = heading.querySelector('.building-category-arrow');
        if (arrow) arrow.textContent = isWanted ? '▾' : '▸';
      });
      activeBuildingCategoryTitle = wantedCategory;
    }
    const search = menu.querySelector('.building-search');
    if (search) search.value = savedState.search || '';
    const production = menu.querySelector('.building-filter-production');
    if (production) production.checked = !!savedState.production;
    const consumption = menu.querySelector('.building-filter-consumption');
    if (consumption) consumption.checked = !!savedState.consumption;
    const unavailable = menu.querySelector('.building-show-unavailable');
    if (unavailable) unavailable.checked = !!savedState.showUnavailable;
    rememberBuildMenuUiState(menu);
  };
  restore();
  requestAnimationFrame(() => {
    restore();
    requestAnimationFrame(restore);
  });
  setTimeout(restore, 100);
  setTimeout(restore, 250);
}

/* Planetendaten werden aus js/game-planets.js geladen. */

const resourceNames = { ice: 'Eis', titanOre: 'Titanerz', processedTitan: 'Aufbereitetes Titan', titanium: 'Titan', bauxite: 'Bauxit', aluminiumOxide: 'Aluminiumoxid', aluminium: 'Aluminium', co2: 'CO₂', carbon: 'Kohlenstoff', oxygen: 'Sauerstoff', stone: 'Stein', coal: 'Kohle', gas: 'Gas', iron: 'Eisen', goldOre: 'Golderz', gold: 'Gold', microchip: 'Mikrochip', nanochips: 'Nanochips', silicon: 'Silizium', lithium: 'Lithium', copperOre: 'Kupfererz', copper: 'Kupfer', batteries: 'Batterien', lithiumBatteries: 'Lithium-Batterien', buildingMaterials: 'Baustoffe', machines: 'Maschinen', glass: 'Glas', electronics: 'Elektronik', computers: 'Computer', computers: 'Computer', steel: 'Stahl', hydrogen: 'Wasserstoff', helium3: 'Helium-3', nitrogen: 'Stickstoff', crudeOil: 'Rohöl', polymers: 'Polymere', rubber: 'Gummi', plastics: 'Kunststoff', wood: 'Bretter', biomass: 'Biomasse', vehicles: 'Fahrzeuge', luxuryFurniture: 'Luxusmöbel', nickelOre: 'Nickelerz', graphite: 'Graphit', liquidFuel: 'Treibstoff', trees: 'Bäume', uranium: 'Uran', plutonium: 'Plutonium', processedUranium: 'Aufbereitetes Uran', nuclearFuel: 'Kernbrennstoff', ionium: 'Ionium', germanium: 'Germanium', chips: 'Chips', water: 'Wasser', grain: 'Getreide', grapes: 'Trauben', wine: 'Wein', vegetables: 'Gemüse', bread: 'Brot' };
const resourceIcons = { ice: '🧊', titanOre: '⚙️', processedTitan: '⚗️', titanium: '🔩', bauxite: '🪨', aluminiumOxide: '⚗️', aluminium: '🥈', co2: '🌫️', carbon: '⚫', oxygen: '🫧', stone: '🪨', coal: '⚫', gas: '🔥', iron: '🧲', goldOre: '🟨', gold: '🪙', microchip: '💠', nanochips: '🔬', silicon: '🔷', lithium: '🔋', copperOre: '🟠', copper: '🟤', batteries: '🔋', lithiumBatteries: '🔋', buildingMaterials: '🧱', machines: '⚙️', glass: '🪟', electronics: '💻', computers: '🖥️', computers: '🖥️', steel: '🔩', hydrogen: '💨', helium3: '🧪', nitrogen: '🌬️', crudeOil: '🛢️', polymers: '🧬', rubber: '⚫', plastics: '🧴', wood: '🪵', biomass: '🌿', vehicles: '🚗', luxuryFurniture: '🛋️', nickelOre: '🪨', graphite: '⚫', liquidFuel: '🛢️', trees: '🌳', uranium: '☢️', plutonium: '☢️', processedUranium: '🧪', nuclearFuel: '⚛️', ionium: '☢️', germanium: '💎', chips: '💾', water: '💧', grain: '🌾', grapes: '🍇', wine: '🍷', vegetables: '🥦', bread: '🍞' };

function formatTons(value) { return `${Number(value || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t`; }
function formatLargeTons(value) {
  const n = Number(value || 0);
  if (Math.abs(n) >= 1e12) return `${(n / 1e12).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Billionen t`;
  return formatTons(n);
}
function venusCo2Remaining() { return Math.max(0, Number(bodies.venus?.resources?.co2 || 0)); }
function venusCo2ExtractedTotal() {
  const initial = Number(bodies.venus?.atmosphere?.co2Initial ?? 100000000000000);
  return Math.max(0, initial - venusCo2Remaining());
}
function formatAtmosphereTons(value) {
  return `${Math.max(0, Number(value) || 0).toLocaleString('de-DE', { maximumFractionDigits: 3 })} t`;
}
// 4 Tonnen Gas je km² Oberfläche ergeben 1 bar; ohne Gravitation/Skalierung.
function venusCo2ExtractionRate(id='venus') { return Number(getOperationalBuildingsOnPlanet(id).co2Extraction || 0) * 0.25; }

function getBuildingsOnPlanet(id) {
  if (id === 'earth' && state.buildings) delete state.buildings.grainFarm;
  if (id !== 'earth' && bodies[id]?.buildings) delete bodies[id].buildings.grainFarm;
  if (id === 'earth') {
    if (state.buildings.companyHeadquarters === undefined) state.buildings.companyHeadquarters = 0;
    if (state.buildings.gasPowerPlant === undefined) state.buildings.gasPowerPlant = 0;
    if (state.buildings.gasCarbonStorage === undefined) state.buildings.gasCarbonStorage = 0;
    if (state.buildings.gasCarbonStorageOrbit === undefined) state.buildings.gasCarbonStorageOrbit = 0;
    if (state.buildings.iceMine === undefined) state.buildings.iceMine = 0;
    if (state.buildings.goldMine === undefined) state.buildings.goldMine = 0;
    if (state.buildings.goldRefinery === undefined) state.buildings.goldRefinery = 0;
    if (state.buildings.megaChipFactory === undefined) state.buildings.megaChipFactory = 0;
    if (state.buildings.megaNanoChipFactory === undefined) state.buildings.megaNanoChipFactory = 0;
    if (state.buildings.iceProcessingPlant === undefined) state.buildings.iceProcessingPlant = 0;
    if (state.buildings.observatory === undefined) state.buildings.observatory = 0;
    if (state.buildings.forester === undefined) state.buildings.forester = 0;
    if (state.buildings.atmosphereRegulator === undefined) state.buildings.atmosphereRegulator = 0;
    if (state.buildings.refinery === undefined) state.buildings.refinery = 0;
    if (state.buildings.radioactiveStorageSurface === undefined) state.buildings.radioactiveStorageSurface = 0;
    if (state.buildings.radioactiveStorageOrbit === undefined) state.buildings.radioactiveStorageOrbit = 0;
    if (state.buildings.woodcutter === undefined) state.buildings.woodcutter = 0;
    if (state.buildings.nickelMine === undefined) state.buildings.nickelMine = 0;
    if (state.buildings.germaniumMineI === undefined) state.buildings.germaniumMineI = 0;
    if (state.buildings.syntheticGraphitePlant === undefined) state.buildings.syntheticGraphitePlant = 0;
    if (state.buildings.electronicsWorks === undefined) state.buildings.electronicsWorks = 0;
    return state.buildings;
  }
  if (!bodies[id].buildings) {
    bodies[id].buildings = { companyHeadquarters: 0, gasCarbonStorageOrbit: 0, iceMine: 0, residentialHouse: 0, mediumResidentialHouse: 0, residentialComplex: 0, habitat: 0, observatory: 0, steelworks: 0, stoneQuarry: 0, buildingMaterialsFactory: 0, coalMine: 0, gasPlant: 0, co2Extraction: 0, co2ProcessingPlant: 0, orbitalCo2Extractor: 0, ironMine: 0, goldMine: 0, goldRefinery: 0, megaChipFactory: 0, megaNanoChipFactory: 0, nickelMine: 0, germaniumMineI: 0, graphiteMine: 0, syntheticGraphitePlant: 0, siliconMine: 0, lithiumMine: 0, copperMine: 0, copperSmelter: 0, lithiumRefinery: 0, machineFactory: 0, glassFactory: 0, heliumExtractor: 0, fusionReactor: 0, outpost: 0, coalPowerPlant: 0, gasPowerPlant: 0, solarPlant: 0, researchLab: 0, moonBase: 0, crudeOilPump: 0, refinery: 0, polymerFactory: 0, rubberFactory: 0, plasticFactory: 0, vehicleFactory: 0, electronicsFactory: 0, uraniumMine: 0, ioniumMine: 0, uraniumProcessingPlant: 0, nuclearFuelPlant: 0, nuclearReactor: 0, nuclearReactorII: 0, radioactiveStorageSurface: 0, radioactiveStorageOrbit: 0, chipFactory: 0, solarSail: 0, warmingSail: 0, bauxiteMine: 0, titanMine: 0, titanProcessing: 0, titanRefinery: 0, aluminiumOxideRefinery: 0, aluminiumSmelter: 0, hydroelectricPlant: 0, greenhouse: 0, electronicsWorks: 0, woodcutter: 0, forester: 0, atmosphereRegulator: 0, gasRemoval: 0, waterElectrolysis: 0, treeNursery: 0, treeNurseryII: 0, domeTreeNurseryI: 0 }
  }
  if (bodies[id].buildings.goldMine === undefined) bodies[id].buildings.goldMine = 0;
  if (bodies[id].buildings.goldRefinery === undefined) bodies[id].buildings.goldRefinery = 0;
  if (bodies[id].buildings.megaChipFactory === undefined) bodies[id].buildings.megaChipFactory = 0;
  if (bodies[id].buildings.megaNanoChipFactory === undefined) bodies[id].buildings.megaNanoChipFactory = 0;
  if (bodies[id].buildings.nickelMine === undefined) bodies[id].buildings.nickelMine = 0;
  if (bodies[id].buildings.germaniumMineI === undefined) bodies[id].buildings.germaniumMineI = 0;
  if (bodies[id].buildings.syntheticGraphitePlant === undefined) bodies[id].buildings.syntheticGraphitePlant = 0;
  if (bodies[id].buildings.electronicsWorks === undefined) bodies[id].buildings.electronicsWorks = 0;
  if (bodies[id].buildings.companyHeadquarters === undefined) bodies[id].buildings.companyHeadquarters = 0;
  if (bodies[id].buildings.gasPowerPlant === undefined) bodies[id].buildings.gasPowerPlant = 0;
  if (bodies[id].buildings.gasCarbonStorage === undefined) bodies[id].buildings.gasCarbonStorage = 0;
  if (bodies[id].buildings.gasCarbonStorageOrbit === undefined) bodies[id].buildings.gasCarbonStorageOrbit = 0;
  if (bodies[id].buildings.observatory === undefined) bodies[id].buildings.observatory = 0;
  if (bodies[id].buildings.radioactiveStorageSurface === undefined) bodies[id].buildings.radioactiveStorageSurface = 0;
  if (bodies[id].buildings.radioactiveStorageOrbit === undefined) bodies[id].buildings.radioactiveStorageOrbit = 0;
  if (bodies[id].buildings.forester === undefined) bodies[id].buildings.forester = 0;
  if (bodies[id].buildings.atmosphereRegulator === undefined) bodies[id].buildings.atmosphereRegulator = 0;
  if (bodies[id].buildings.waterElectrolysis === undefined) bodies[id].buildings.waterElectrolysis = 0;
  if (bodies[id].buildings.gasRemoval === undefined) bodies[id].buildings.gasRemoval = 0;
  if (bodies[id].buildings.treeNursery === undefined) bodies[id].buildings.treeNursery = 0;
  if (bodies[id].buildings.treeNurseryII === undefined) bodies[id].buildings.treeNurseryII = 0;
  if (bodies[id].buildings.domeTreeNurseryI === undefined) bodies[id].buildings.domeTreeNurseryI = 0;
  if (bodies[id].buildings.refinery === undefined) bodies[id].buildings.refinery = 0;
  if (bodies[id].buildings.woodcutter === undefined) bodies[id].buildings.woodcutter = 0;
  if (bodies[id].buildings.residentialHouse === undefined) bodies[id].buildings.residentialHouse = 0;
  if (bodies[id].buildings.mediumResidentialHouse === undefined) bodies[id].buildings.mediumResidentialHouse = 0;
  if (bodies[id].buildings.residentialComplex === undefined) bodies[id].buildings.residentialComplex = 0;
  if (bodies[id].buildings.habitat === undefined) bodies[id].buildings.habitat = 0;
  if (bodies[id].buildings.electronicsFactory === undefined) bodies[id].buildings.electronicsFactory = 0;
  if (bodies[id].buildings.vehicleFactory === undefined) bodies[id].buildings.vehicleFactory = 0;
  if (bodies[id].buildings.iceMine === undefined) bodies[id].buildings.iceMine = 0;
  if (bodies[id].buildings.iceProcessingPlant === undefined) bodies[id].buildings.iceProcessingPlant = 0;
  if (bodies[id].buildings.luxuryFurnitureFactory === undefined) bodies[id].buildings.luxuryFurnitureFactory = 0;
  return bodies[id].buildings;
}

// Individuelle Produktionsleistung je Gebäudetyp und Planet.
const PERFORMANCE_CONTROLLED_BUILDINGS = new Set([
  'stoneQuarry','buildingMaterialsFactory','coalMine','gasPlant','co2Extraction','co2ProcessingPlant','orbitalCo2Extractor',
  'ironMine','goldMine','goldRefinery','megaChipFactory','megaNanoChipFactory','steelworks','nickelMine','graphiteMine','bauxiteMine','aluminiumOxideRefinery','aluminiumSmelter','siliconMine',
  'lithiumMine','copperMine','copperSmelter','lithiumRefinery','machineFactory','glassFactory','heliumExtractor',
  'fusionReactor','coalPowerPlant','solarPlant','hydroelectricPlant','greenhouse','woodcutter','forester','treeNursery',
  'waterElectrolysis','iceMine','iceProcessingPlant',
  'luxuryFurnitureFactory','crudeOilPump','refinery','uraniumMine','ioniumMine','uraniumProcessingPlant',
  'nuclearFuelPlant','nuclearReactor','nuclearReactorII','gasRemoval','chipFactory','electronicsFactory','polymerFactory','rubberFactory','plasticFactory',
  'syntheticGraphitePlant','lithiumBatteryFactory','vehicleFactory','titanMine','titanProcessing','titanRefinery'
]);

function getBuildingPerformancePercent(planetId, buildingKey) {
  const body = bodies[planetId];
  if (!body || !PERFORMANCE_CONTROLLED_BUILDINGS.has(buildingKey)) return 100;
  if (!body.buildingPerformance || typeof body.buildingPerformance !== 'object') body.buildingPerformance = {};
  const raw = Number(body.buildingPerformance[buildingKey]);
  return Math.max(0, Math.min(100, Math.round((Number.isFinite(raw) ? raw : 100) / 5) * 5));
}

function setBuildingPerformancePercent(planetId, buildingKey, value) {
  const body = bodies[planetId];
  if (!body || !PERFORMANCE_CONTROLLED_BUILDINGS.has(buildingKey)) return;
  if (!body.buildingPerformance || typeof body.buildingPerformance !== 'object') body.buildingPerformance = {};
  body.buildingPerformance[buildingKey] = Math.max(0, Math.min(100, Math.round((Number(value) || 0) / 5) * 5));

  // Produktionsänderungen sofort an die Arbeitskräfteverwaltung melden.
  const workforce = globalThis.SolarFrontierWorkforce;
  if (workforce && typeof workforce.syncBuildings === 'function') {
    workforce.syncBuildings(planetId, body, getBuildingsOnPlanet(planetId), body.buildingPerformance || {}, electricityPriorityAllocation(planetId));
    if (typeof workforce.syncPowerFactors === 'function') workforce.syncPowerFactors(planetId, body, electricityPriorityAllocation(planetId));
    if (typeof workforce.renderPanel === 'function') workforce.renderPanel();
  }
}

function getOperationalBuildingsOnPlanet(planetId) {
  const buildings = getBuildingsOnPlanet(planetId);
  return new Proxy(buildings, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof property !== 'string' || !PERFORMANCE_CONTROLLED_BUILDINGS.has(property)) return value;
      return (Number(value) || 0) * getBuildingPerformancePercent(planetId, property) / 100;
    }
  });
}

function ensureVehicleFactoryQueue(id) {
  if (!bodies[id] || id === 'sun') return [];
  if (!Array.isArray(bodies[id].vehicleFactoryBuildQueue)) bodies[id].vehicleFactoryBuildQueue = [];
  bodies[id].vehicleFactoryBuildQueue = bodies[id].vehicleFactoryBuildQueue.filter(item => Number.isFinite(Number(item?.started)));
  return bodies[id].vehicleFactoryBuildQueue;
}
function getPlanetStorage(id) {
  // Ungültige oder veraltete Planet-IDs dürfen die Ressourcenabfrage nicht
  // zum Absturz bringen. Ein fehlender Planet besitzt kein Spielerlager.
  if (!id || !bodies[id] || typeof bodies[id] !== 'object') return {};
  if (id === 'earth') {
    delete state.potassium; delete state.sodium; delete state.sulfurDioxide; delete state.helium; delete state.argon; delete state.methane; delete state.carbonMonoxide;
    return state;
  }
  if (!bodies[id].storage) bodies[id].storage = {};
  delete bodies[id].storage.potassium; delete bodies[id].storage.sodium; delete bodies[id].storage.sulfurDioxide; delete bodies[id].storage.helium; delete bodies[id].storage.argon; delete bodies[id].storage.methane; delete bodies[id].storage.carbonMonoxide;
  if (bodies[id].storage.glass === undefined) bodies[id].storage.glass = 0;
  if (bodies[id].storage.wood === undefined) bodies[id].storage.wood = 0;
  if (bodies[id].storage.biomass === undefined) bodies[id].storage.biomass = 0;
  if (bodies[id].storage.lithiumBatteries === undefined) bodies[id].storage.lithiumBatteries = 0;
  if (bodies[id].storage.computers === undefined) bodies[id].storage.computers = 0;
  return bodies[id].storage;
}
function getOrbitStorage(id) {
  if (!bodies[id]) return {};
  if (!bodies[id].orbitStorage) bodies[id].orbitStorage = {};
  delete bodies[id].orbitStorage.potassium; delete bodies[id].orbitStorage.sodium; delete bodies[id].orbitStorage.sulfurDioxide; delete bodies[id].orbitStorage.helium; delete bodies[id].orbitStorage.argon; delete bodies[id].orbitStorage.methane; delete bodies[id].orbitStorage.carbonMonoxide;
  if (bodies[id].orbitStorage.glass === undefined) bodies[id].orbitStorage.glass = 0;
  if (bodies[id].orbitStorage.wood === undefined) bodies[id].orbitStorage.wood = 0;
  if (bodies[id].orbitStorage.biomass === undefined) bodies[id].orbitStorage.biomass = 0;
  if (bodies[id].orbitStorage.lithiumBatteries === undefined) bodies[id].orbitStorage.lithiumBatteries = 0;
  return bodies[id].orbitStorage;
}
// Gaslagerkapazität wird getrennt für Oberfläche und Orbit geführt.
// Jeder atmosphärische Gasbestand benötigt ein Gaslager; Kapazität: 100.000 t je Gas und Gebäude.
const ATMOSPHERIC_STORAGE_GASES = [...Object.keys(ATMOSPHERE_RELEASE_GASES), 'gas'];
function gasCarbonStorageCount(id, mode = 'surface') {
  const buildings = getBuildingsOnPlanet(id);
  return Math.max(0, Number(buildings[mode === 'orbit' ? 'gasCarbonStorageOrbit' : 'gasCarbonStorage']) || 0);
}
function gasCarbonStorageCapacity(id, mode = 'surface') {
  return gasCarbonStorageCount(id, mode) * 100000;
}
function addStoredAtmosphericGas(id, mode, key, amount) {
  const storage = mode === 'orbit' ? getOrbitStorage(id) : getPlanetStorage(id);
  if (!ATMOSPHERIC_STORAGE_GASES.includes(key)) return 0;
  const capacity = gasCarbonStorageCapacity(id, mode);
  const current = Math.min(capacity, Math.max(0, Number(storage[key]) || 0));
  const accepted = Math.min(Math.max(0, Number(amount) || 0), Math.max(0, capacity - current));
  storage[key] = current + accepted;
  return accepted;
}
function addStoredCO2(id, mode, amount) { return addStoredAtmosphericGas(id, mode, 'co2', amount); }
function enforceCO2StorageCapacity(id) {
  for (const mode of ['surface', 'orbit']) {
    const storage = mode === 'orbit' ? getOrbitStorage(id) : getPlanetStorage(id);
    const capacity = gasCarbonStorageCapacity(id, mode);
    for (const key of ATMOSPHERIC_STORAGE_GASES) {
      // Bereits vorhandene Gasbestände älterer Spielstände nicht löschen,
      // nur weil vor dem Update noch kein Gaslager gebaut wurde.
      if (key === 'gas' && capacity <= 0) continue;
      storage[key] = Math.min(capacity, Math.max(0, Number(storage[key]) || 0));
    }
  }
}
function storageAmount(id, resource) { return Number(getPlanetStorage(id)[resource] || 0); }
function radioactiveStorageCapacity(id, mode = 'surface') {
  const key = mode === 'orbit' ? 'radioactiveStorageOrbit' : 'radioactiveStorageSurface';
  return Math.max(0, Number(getBuildingsOnPlanet(id)[key] || 0)) * 10000;
}
function radioactiveStoredAmount(storage) { return ['uranium','processedUranium','nuclearFuel','ionium','plutonium'].reduce((sum, key) => sum + Math.max(0, Number(storage[key] || 0)), 0); }
function refreshPlanetStorageDisplay() {
  const storageContent = document.querySelector('.planet-storage-content');
  if (!storageContent || !state.selected || !bodies[state.selected]) return;

  // Offene Unterbereiche (Flüssiglager und Radioaktivstofflager) beim
  // Aktualisieren offen lassen, damit die Ansicht beim Spielen nicht zuklappt.
  const openDetails = Array.from(storageContent.querySelectorAll('details')).map((details, index) => ({
    index,
    open: details.open
  }));
  storageContent.innerHTML = formatStorage(state.selected);
  storageContent.querySelectorAll('details').forEach((details, index) => {
    const previous = openDetails.find(item => item.index === index);
    if (previous) details.open = previous.open;
  });
}

function formatStorage(id) {
  if (state.viewMode === 'orbit') return '';
  const mode = 'surface';
  const st = mode === 'orbit' ? getOrbitStorage(id) : getPlanetStorage(id);
  const keys = ['stone','ice','coal','crudeOil','polymers','rubber','plastics','wood','biomass','iron','goldOre','gold','microchip','nanochips','silicon','lithium','copperOre','copper','batteries','buildingMaterials','machines','glass','electronics','steel','helium3','chips','germanium','bauxite','aluminiumOxide','aluminium','titanOre','processedTitan','titanium','nickelOre','graphite','water','grain','grapes','wine','vegetables','bread','vehicles','luxuryFurniture'];
  const resourceCategory = k => ['stone','ice','coal','crudeOil','iron','goldOre','silicon','lithium','copperOre','uranium','helium3','bauxite','titanOre','nickelOre','graphite','water','grain','vegetables'].includes(k) ? 'ore' : ['vehicles','luxuryFurniture'].includes(k) ? 'luxury' : ['rubber','plastics','polymers','wood','biomass','processedTitan','processedUranium','aluminiumOxide'].includes(k) ? 'intermediate' : 'finished';
  const rows = keys.filter(k => Number(st[k] || 0) > 0.000001).map(k => `<div class="stat resource-tile resource-${resourceCategory(k)}"><span>${resourceIcons[k] || ''} ${resourceNames[k] || k}</span><strong>${k === 'water' ? Number(st[k]).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' L' : formatTons(st[k])}</strong></div>`);
  const gasCapacity = gasCarbonStorageCapacity(id, mode);
  const gasKeys = ATMOSPHERIC_STORAGE_GASES;
  const gasUsed = gasKeys.reduce((sum, key) => sum + Math.max(0, Number(st[key] || 0)), 0);
  const gasPct = gasCapacity > 0 ? Math.min(100, gasUsed / (gasCapacity * gasKeys.length) * 100) : 0;
  const gasRow = `<details class="planet-resource-section gas-storage-section"><summary>🌫️ Gaslager <strong>${formatTons(gasUsed)} / ${formatTons(gasCapacity * gasKeys.length)}</strong></summary><div class="planet-resource-list"><small class="hint">Je Gas 100.000 t Kapazität pro gebautem Gaslager · ${mode === 'orbit' ? 'Orbit' : 'Planetenoberfläche'}</small><div class="liquid-storage-meter"><div class="liquid-storage-meter-label"><span>Gesamtauslastung</span><strong>${gasPct.toFixed(1)} %</strong></div><div class="liquid-storage-progress"><i style="width:${gasPct}%"></i></div></div>${gasKeys.map(key => `<div class="stat"><span>${ATMOSPHERE_RELEASE_GASES[key]?.icon || '🔥'} ${ATMOSPHERE_RELEASE_GASES[key]?.label || resourceNames[key] || 'Gas'}</span><strong>${formatAtmosphereTons(Number(st[key] || 0))} / ${formatAtmosphereTons(gasCapacity)}</strong></div>`).join('')}${gasCapacity <= 0 ? '<p class="hint">Noch kein Gaslager an diesem Standort gebaut. Atmosphärische Gase können hier nicht gelagert werden.</p>' : ''}</div></details>`;
  const radioactiveCapacity = radioactiveStorageCapacity(id, mode);
  const radioactiveUsed = radioactiveStoredAmount(st);
  const radioactiveSummary = `<details class="planet-resource-section radioactive-storage-section"><summary>☢️ Radioaktivstofflager <strong>${formatTons(radioactiveUsed)} / ${formatTons(radioactiveCapacity)}</strong></summary><div class="planet-resource-list"><small class="hint">Ionium und andere radioaktive Stoffe sind in diesem Lager abgeschirmt. Kapazität: 10.000 t je gebautem Radioaktivstofflager · ${mode === 'orbit' ? 'Orbit' : 'Oberfläche'}</small>${['uranium','processedUranium','nuclearFuel','ionium','plutonium'].map(k => `<div class="stat"><span>${resourceIcons[k] || '☢️'} ${resourceNames[k] || k}</span><strong>${formatTons(Number(st[k] || 0))}</strong></div>`).join('')}${radioactiveCapacity <= 0 ? '<p class="hint">Noch kein Radioaktivstofflager an diesem Standort gebaut.</p>' : ''}</div></details>`;
  const fuel = liquidFuelAmount(id, mode);
  const fuelCapacity = liquidTankCapacity(id, mode);
  const fuelPct = fuelCapacity > 0 ? Math.min(100, fuel / fuelCapacity * 100) : 0;
  const fuelRow = `<details class="planet-resource-section liquid-storage-section"><summary>🛢️ Flüssiglager <strong>${fuel.toLocaleString('de-DE', { maximumFractionDigits: 2 })} / ${fuelCapacity.toLocaleString('de-DE')} L</strong></summary><div class="planet-resource-list"><div class="liquid-storage-meter"><div class="liquid-storage-meter-label"><span>Füllstand</span><strong>${fuelPct.toFixed(1)} %</strong></div><div class="liquid-storage-progress"><i style="width:${fuelPct}%"></i></div></div><div class="stat liquid-storage-status"><span>⛽ Treibstoff</span><strong>${fuel.toLocaleString('de-DE', { maximumFractionDigits: 2 })} L</strong></div><div class="stat"><span>Tankkapazität</span><strong>${fuelCapacity.toLocaleString('de-DE')} L</strong></div><div class="hint liquid-storage-hint">${fuelCapacity > 0 ? 'Flüssiglager an diesem Standort vorhanden.' : 'Noch kein Flüssiglager gebaut.'}</div></div></details>`;
  return `${rows.length ? `<div class="planet-storage-grid">${rows.join('')}</div>` : '<p class="hint">Keine normalen Rohstoffe im Lager.</p>'}${gasRow}${fuelRow}${radioactiveSummary}`;
}

const housingBuildingKeys = ['residentialHouse', 'mediumResidentialHouse', 'residentialComplex', 'habitat'];
const housingCapacities = { residentialHouse: 100, mediumResidentialHouse: 150, residentialComplex: 500, habitat: 150 };
const housingCosts = {
  residentialHouse: { steel: 1900, buildingMaterials: 900 },
  mediumResidentialHouse: { steel: 180, buildingMaterials: 250, glass: 40 },
  residentialComplex: { steel: 600, buildingMaterials: 800, glass: 150 },
  habitat: { steel: 200, buildingMaterials: 250 }
};

// Einheitliche Kolonisten-Atmosphärenregeln für alle Planeten einschließlich Venus.
// Außerhalb der Grenzwerte pausiert nur die Vermehrung; bestehende Kolonisten bleiben.
const COLONIST_ATMOSPHERE_MIN_PRESSURE = 0.8;
const COLONIST_ATMOSPHERE_MAX_PRESSURE = 2.0;
const COLONIST_OXYGEN_MIN_PERCENT = 15;
const COLONIST_OXYGEN_MAX_PERCENT = 25;

function getColonistAtmosphereStatus(id) {
  if (!id || !bodies[id] || !hasPlanetSurface(id)) {
    return { pressure: 0, oxygenPercent: 0, breathable: false, normalHousingAllowed: false, habitatAllowed: false, label: 'Keine feste Oberfläche – Terraforming und Kolonisten sind hier nicht verfügbar.' };
  }
  const atmosphere = ensurePlanetAtmosphere(id);
  const pressure = atmosphericPressureFromMass(id, atmosphere?.totalGas || 0);
  const gases = atmosphere?.gases || {};
  const total = Math.max(0, Number(atmosphere?.totalGas) || 0);
  const oxygen = Math.max(0, Number(gases.oxygen ?? atmosphere?.oxygen) || 0);
  const oxygenPercent = total > 0 ? oxygen / total * 100 : 0;
  const oxygenOk = oxygenPercent >= COLONIST_OXYGEN_MIN_PERCENT && oxygenPercent <= COLONIST_OXYGEN_MAX_PERCENT;
  const pressureOk = pressure >= COLONIST_ATMOSPHERE_MIN_PRESSURE && pressure <= COLONIST_ATMOSPHERE_MAX_PRESSURE;
  const normalHousingAllowed = pressureOk && oxygenOk;
  const habitatAllowed = true;
  let label = normalHousingAllowed
    ? 'Atmosphärendruck und Sauerstoffanteil geeignet – normale Wohngebäude und Kolonistenvermehrung freigegeben.'
    : 'Atmosphäre außerhalb des Freigabebereichs – keine neuen Kolonisten in normalen Wohngebäuden und keine Vermehrung. Bestehende Kolonisten bleiben und arbeiten weiter; Habitate bleiben nutzbar.';
  return { pressure, oxygenPercent, breathable: oxygenOk, pressureOk, normalHousingAllowed, habitatAllowed, label };
}
function canHouseColonistInBuilding(id, buildingKey) {
  return hasPlanetSurface(id) && (buildingKey === 'habitat' || getColonistAtmosphereStatus(id).normalHousingAllowed);
}

function ensureColonistData(id) {
  if (!bodies[id] || id === 'sun') return null;
  const body = bodies[id];
  body.colonists = Math.max(0, Math.floor(Number(body.colonists) || 0));
  body.colonistGrowthPercent = Math.max(0, Math.min(100, Number.isFinite(Number(body.colonistGrowthPercent)) ? Number(body.colonistGrowthPercent) : 100));
  body.colonistGrowthAccumulator = Math.max(0, Number(body.colonistGrowthAccumulator) || 0);
  if (body.vehicleLuxuryEnabled === undefined) body.vehicleLuxuryEnabled = true;
  if (body.furnitureLuxuryEnabled === undefined) body.furnitureLuxuryEnabled = true;
  if (body.wineSupplyEnabled === undefined) body.wineSupplyEnabled = true;
  if (body.computerSupplyEnabled === undefined) body.computerSupplyEnabled = true;
  body.colonistHousing ||= {};
  const bld = getBuildingsOnPlanet(id);
  for (const key of housingBuildingKeys) {
    const count = Math.max(0, Math.floor(Number(bld[key]) || 0));
    if (!Array.isArray(body.colonistHousing[key])) body.colonistHousing[key] = [];
    body.colonistHousing[key] = body.colonistHousing[key].slice(0, count);
    while (body.colonistHousing[key].length < count) body.colonistHousing[key].push(0);
    body.colonistHousing[key] = body.colonistHousing[key].map(v => Math.max(0, Math.min(housingCapacities[key], Math.floor(Number(v) || 0))));
  }
  let assigned = housingBuildingKeys.reduce((sum, key) => sum + body.colonistHousing[key].reduce((a, n) => a + n, 0), 0);
  // Migration of older saves or a future arrival event: assign any unallocated residents to available housing.
  let unassigned = Math.max(0, body.colonists - assigned);
  for (const key of housingBuildingKeys) {
    for (let i = 0; i < body.colonistHousing[key].length && unassigned > 0; i++) {
      const room = housingCapacities[key] - body.colonistHousing[key][i];
      const moved = Math.min(room, unassigned);
      body.colonistHousing[key][i] += moved;
      unassigned -= moved;
    }
  }
  assigned = housingBuildingKeys.reduce((sum, key) => sum + body.colonistHousing[key].reduce((a, n) => a + n, 0), 0);
  if (assigned < body.colonists) body.colonists = assigned;
  return body;
}
function colonistsOnPlanet(id) { return Number(ensureColonistData(id)?.colonists || 0); }
function totalColonists() { return Object.keys(bodies).filter(id => id !== 'sun').reduce((sum, id) => sum + colonistsOnPlanet(id), 0); }
function colonistIncomeRate() { return totalColonists() * 0.0002; }
function housingCapacity(id) {
  const bld = getBuildingsOnPlanet(id);
  return housingBuildingKeys.reduce((sum, key) => sum + Math.max(0, Number(bld[key]) || 0) * housingCapacities[key], 0);
}
function housingOccupied(id) { return colonistsOnPlanet(id); }
function colonistsReservedForArrival(id) { return rockets.reduce((sum, rocket) => { const reserving = rocket.type === 'colonistShuttle' && rocket.to === id && !rocket.passengersDelivered && ['outbound', 'orbit', 'returning'].includes(rocket.status); return sum + (reserving ? Math.max(0, Number(rocket.passengers) || 0) : 0); }, 0); }
function housingFree(id) { return Math.max(0, housingCapacity(id) - housingOccupied(id) - colonistsReservedForArrival(id)); }
function addColonistsFromShuttle(id, amount) {
  const body = ensureColonistData(id);
  if (!body) return 0;
  let remaining = Math.min(Math.max(0, Math.floor(Number(amount) || 0)), Math.max(0, housingCapacity(id) - body.colonists));
  const requested = remaining;
  for (const key of housingBuildingKeys) {
    if (!canHouseColonistInBuilding(id, key)) continue;
    const slots = body.colonistHousing[key];
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      const moved = Math.min(remaining, housingCapacities[key] - slots[i]);
      if (moved > 0) { slots[i] += moved; remaining -= moved; body.colonists += moved; }
    }
  }
  return requested - remaining;
}
function addColonistToHousing(id) {
  const body = ensureColonistData(id);
  if (!body || housingFree(id) < 1) return false;
  for (const key of housingBuildingKeys) {
    if (!canHouseColonistInBuilding(id, key)) continue;
    const slots = body.colonistHousing[key];
    for (let i = 0; i < slots.length; i++) {
      if (slots[i] < housingCapacities[key]) {
        slots[i]++;
        body.colonists++;
        return true;
      }
    }
  }
  return false;
}
function removeColonistsFromHousing(id, amount) {
  const body = ensureColonistData(id);
  if (!body) return 0;
  let remaining = Math.min(body.colonists, Math.max(0, Math.floor(Number(amount) || 0)));
  const requested = remaining;
  for (const key of [...housingBuildingKeys].reverse()) {
    const slots = body.colonistHousing[key];
    for (let i = slots.length - 1; i >= 0 && remaining > 0; i--) {
      const removed = Math.min(slots[i], remaining);
      slots[i] -= removed;
      remaining -= removed;
    }
  }
  body.colonists = Math.max(0, body.colonists - (requested - remaining));
  return requested - remaining;
}
function processColonists(id, delta) {
  const body = ensureColonistData(id);
  if (!body || body.colonists <= 0 || delta <= 0) return;
  const storage = getPlanetStorage(id);
  const colonistIncome = body.colonists * 0.0002 * delta;
  state.gunniDollar = Math.max(0, Number(state.gunniDollar) || 0) + colonistIncome;
  recordCompanyFinance('income', colonistIncome, 'Kolonisten-Einnahmen', false);
  const breadNeed = body.colonists * (0.001 / 86400) * delta; // 0,001 t Brot je Kolonist und Spieltag
  const waterNeedLitres = body.colonists * (2 / 86400) * delta; // 2 Liter Wasser je Kolonist und Spieltag
  const breadAvailable = Math.max(0, Number(storage.bread) || 0);
  const waterAvailable = Math.max(0, Number(storage.water) || 0);
  storage.bread = Math.max(0, breadAvailable - Math.min(breadAvailable, breadNeed));
  storage.water = Math.max(0, waterAvailable - Math.min(waterAvailable, waterNeedLitres));
  const vehicleStockBefore = Math.max(0, Number(storage.vehicles || 0));
  const vehicleLuxuryActive = body.vehicleLuxuryEnabled !== false && body.colonists > 0 && vehicleStockBefore > 1e-12;
  let luxurySeconds = 0;
  if (vehicleLuxuryActive) {
    const vehicleRate = body.colonists * 0.00002;
    luxurySeconds = vehicleRate > 0 ? Math.min(delta, vehicleStockBefore / vehicleRate) : 0;
    storage.vehicles = Math.max(0, vehicleStockBefore - vehicleRate * luxurySeconds);
  }
  const furnitureStockBefore = Math.max(0, Number(storage.luxuryFurniture || 0));
  const furnitureLuxuryActive = body.furnitureLuxuryEnabled !== false && body.colonists > 0 && furnitureStockBefore > 1e-12;
  let furnitureLuxurySeconds = 0;
  if (furnitureLuxuryActive) {
    const furnitureRate = body.colonists * 0.00002;
    furnitureLuxurySeconds = furnitureRate > 0 ? Math.min(delta, furnitureStockBefore / furnitureRate) : 0;
    storage.luxuryFurniture = Math.max(0, furnitureStockBefore - furnitureRate * furnitureLuxurySeconds);
  }
  const supplied = waterAvailable + 1e-12 >= waterNeedLitres && waterAvailable > 1e-12;
  // Die Grundversorgung mit Wasser ist zwingend. Brot und Wein erhöhen die Zufriedenheit.
  if (!getColonistAtmosphereStatus(id).normalHousingAllowed) return;
  if (!supplied || body.colonistGrowthPercent <= 0 || housingFree(id) <= 0) {
    body.colonistGrowthAccumulator = 0;
    return;
  }
  const waterAvailableForSatisfaction = waterAvailable > 1e-12;
  const breadAvailableForSatisfaction = breadAvailable > 1e-12;
  const wineAvailableForSatisfaction = Number(storage.wine || 0) > 1e-12;
  const satisfaction = !waterAvailableForSatisfaction ? 0 : !breadAvailableForSatisfaction ? 50 : wineAvailableForSatisfaction ? 125 : 100;
  const [growthCount, growthInterval] = satisfaction >= 200 ? [2, 60]
    : satisfaction >= 175 ? [2, 70]
    : satisfaction >= 150 ? [1, 60]
    : satisfaction >= 125 ? [1, 90]
    : satisfaction >= 100 ? [1, 110]
    : satisfaction >= 50 ? [1, 120]
    : [0, 0];
  if (growthCount <= 0 || growthInterval <= 0) {
    body.colonistGrowthAccumulator = 0;
    return;
  }
  // Der Wachstumsregler bleibt als zusätzlicher Multiplikator erhalten.
  const baseGrowthPerSecond = (1 / growthInterval) * (body.colonistGrowthPercent / 100);
  const vehicleBonusSeconds = vehicleLuxuryActive ? luxurySeconds * 0.10 : 0;
  const furnitureBonusSeconds = furnitureLuxuryActive ? furnitureLuxurySeconds * 0.10 : 0;
  body.colonistGrowthAccumulator += baseGrowthPerSecond * (delta + vehicleBonusSeconds + furnitureBonusSeconds);
  while (body.colonistGrowthAccumulator >= 1 && housingFree(id) >= growthCount) {
    let added = 0;
    for (let i = 0; i < growthCount; i++) if (addColonistToHousing(id)) added++;
    if (added !== growthCount) break;
    body.colonistGrowthAccumulator -= 1;
  }
  if (housingFree(id) <= 0) body.colonistGrowthAccumulator = 0;
}

function housingResidentsInDemolishedBuildings(id, key, amount) {
  const body = ensureColonistData(id);
  if (!body || !housingBuildingKeys.includes(key)) return 0;
  const slots = body.colonistHousing[key] || [];
  return slots.slice(Math.max(0, slots.length - amount)).reduce((sum, n) => sum + Number(n || 0), 0);
}
function addColonistsToPlanet(id, amount) {
  const body = ensureColonistData(id);
  if (!body) return 0;
  let added = 0;
  const requested = Math.max(0, Math.floor(Number(amount) || 0));
  while (added < requested && housingFree(id) > 0) {
    if (!addColonistToHousing(id)) break;
    added++;
  }
  if (added) { saveGame(false); renderTopResources(); if (!document.querySelector('#colonists-panel')?.hidden) renderColonistsPanel(); }
  return added;
}

function ironProduction(id = state.selected) {
  const available = Number(bodies[id]?.resources?.iron || 0);
  return available > 0 ? getOperationalBuildingsOnPlanet(id).ironMine * 0.1 : 0;
}
function steelProduction(id = state.selected) { return getOperationalBuildingsOnPlanet(id).steelworks * 0.2; }
function ironUse(id = state.selected) { return getOperationalBuildingsOnPlanet(id).steelworks * 0.2; }
function siliconProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).siliconMine || 0) * 0.3; }
function siliconUse(id = state.selected) { return 0; }
function lithiumProduction(id = state.selected) { return getOperationalBuildingsOnPlanet(id).lithiumMine * 0.05; }
function copperProduction(id = state.selected) { return getOperationalBuildingsOnPlanet(id).copperMine * 0.05; }
function copperSmeltingProduction(id = state.selected) { return getOperationalBuildingsOnPlanet(id).copperSmelter * 0.08; }
function copperSmeltingUse(id = state.selected) { return getOperationalBuildingsOnPlanet(id).copperSmelter * 0.10; }
function lithiumRefineryLithiumUse(id = state.selected) { return getOperationalBuildingsOnPlanet(id).lithiumRefinery * 0.3; }
function lithiumRefineryCopperUse(id = state.selected) { return getOperationalBuildingsOnPlanet(id).lithiumRefinery * 0.3; }
function batteryProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).lithiumRefinery || 0) * 0.1; }
function batteryProductionChain(id = state.selected) { return { lithium: lithiumRefineryLithiumUse(id), copper: lithiumRefineryCopperUse(id), batteries: batteryProduction(id) }; }
function buildingMaterialsStoneUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).buildingMaterialsFactory || 0) * 0.20; }
function buildingMaterialsProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).buildingMaterialsFactory || 0) * 0.15; }
function machineFactorySteelUse(id = state.selected) { return getOperationalBuildingsOnPlanet(id).machineFactory * 0.10; }
function machineFactoryCopperUse(id = state.selected) { return getOperationalBuildingsOnPlanet(id).machineFactory * 0.05; }
function machineProduction(id = state.selected) { return getOperationalBuildingsOnPlanet(id).machineFactory * 0.05; }
function glassFactorySiliconUse(id = state.selected) { return getOperationalBuildingsOnPlanet(id).glassFactory * 0.20; }
function glassFactoryStoneUse(id = state.selected) { return getOperationalBuildingsOnPlanet(id).glassFactory * 0.10; }
function glassProduction(id = state.selected) { return getOperationalBuildingsOnPlanet(id).glassFactory * 0.15; }
function helium3Production(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).heliumExtractor || 0) * 0.1; }
function fusionHelium3Use(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).fusionReactor || 0) * 0.02; }
function fusionElectricityProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).fusionReactor || 0) * 50; }
function solarElectricityProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).solarPlant || 0) * 20; }
function hydroelectricWaterProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).hydroelectricPlant || 0) * 0.1; }
function greenhouseWaterUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).greenhouse || 0) * 0.01; }
function greenhouseCropProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).greenhouse || 0) * 0.2; }

// Zentrale, planetare Strompriorisierung. Stufe 1 hat Vorrang vor Stufe 5.
// Prioritäten und Verbraucherdefinitionen liegen im separaten Modul game-energy.js.
const ELECTRICITY_AUTO_PRIORITIES = window.SF_ENERGY_AUTO_PRIORITIES || {
  hydroelectricPlant: 1, greenhouse: 1, waterElectrolysis: 1,
  crudeOilPump: 3, nickelMine: 3, goldMine: 3, goldRefinery: 3, graphiteMine: 3,
  woodcutter: 3, forester: 3, treeNursery: 3, 
  syntheticGraphitePlant: 4, vehicleFactory: 5,
  luxuryFurnitureFactory: 5, megaChipFactory: 4
};
function ensureElectricityPrioritySettings(id = state.selected) {
  if (!state.electricityPrioritySettings || typeof state.electricityPrioritySettings !== 'object') state.electricityPrioritySettings = {};
  if (!state.electricityPrioritySettings[id]) state.electricityPrioritySettings[id] = { mode: 'auto', priorities: {} };
  const cfg = state.electricityPrioritySettings[id];
  if (!['auto','manual'].includes(cfg.mode)) cfg.mode = 'auto';
  if (!cfg.priorities || typeof cfg.priorities !== 'object') cfg.priorities = {};
  return cfg;
}
function getElectricityPriority(id, key) {
  const cfg = ensureElectricityPrioritySettings(id);
  if (cfg.mode === 'auto') return ELECTRICITY_AUTO_PRIORITIES[key] || 3;
  const n = Number(cfg.priorities[key]);
  return Number.isFinite(n) ? Math.max(1, Math.min(5, Math.round(n))) : (ELECTRICITY_AUTO_PRIORITIES[key] || 3);
}
function syncPlanetWorkforcePower(id = state.selected) {
  const planet = bodies?.[id];
  const workforce = globalThis.SolarFrontierWorkforce;
  if (!planet || id === 'sun' || !workforce) return;
  const buildings = getBuildingsOnPlanet(id);
  const factors = electricityPriorityAllocation(id);
  if (typeof workforce.syncBuildings === 'function') {
    workforce.syncBuildings(id, planet, buildings, planet.buildingPerformance || {}, factors);
  }
  if (typeof workforce.syncPowerFactors === 'function') {
    workforce.syncPowerFactors(id, planet, factors);
  }
  if (typeof workforce.renderPanel === 'function') workforce.renderPanel();
}

function setElectricityPriorityMode(id, mode) {
  const cfg = ensureElectricityPrioritySettings(id);
  cfg.mode = mode === 'manual' ? 'manual' : 'auto';
  syncPlanetWorkforcePower(id);
  saveGame(false); renderInfo();
}
function setElectricityPriority(id, key, value) {
  const cfg = ensureElectricityPrioritySettings(id);
  cfg.priorities[key] = Math.max(1, Math.min(5, Math.round(Number(value) || 3)));
  cfg.mode = 'manual';
  syncPlanetWorkforcePower(id);
  saveGame(false); renderInfo();
}
function electricityPriorityAllocation(id = state.selected) {
  const consumers = electricityConsumptionBreakdown(id);
  let available = Math.max(0, electricityProduction(id));
  const factors = {};
  const tiers = [1,2,3,4,5];
  for (const tier of tiers) {
    const group = consumers.filter(item => getElectricityPriority(id, item.key) === tier);
    const demand = group.reduce((sum, item) => sum + item.mw, 0);
    const ratio = demand > 0 ? Math.min(1, available / demand) : 1;
    group.forEach(item => { factors[item.key] = ratio; });
    available = Math.max(0, available - demand * ratio);
  }
  return factors;
}
function getBuildingPowerFactor(id, key) {
  const allocation = electricityPriorityAllocation(id);
  return allocation[key] === undefined ? 1 : allocation[key];
}
function electricityPriorityControlsHtml(id, item) {
  const cfg = ensureElectricityPrioritySettings(id);
  const priority = getElectricityPriority(id, item.key);
  const options = [1,2,3,4,5].map(n => `<option value="${n}" ${priority===n?'selected':''}>${n} · ${['Lebensnotwendig','Sehr wichtig','Normal','Niedrig','Luxus'][n-1]}</option>`).join('');
  return `<label class="electricity-priority-control">${cfg.mode==='auto'?'Auto':'Prio'} <select aria-label="Strompriorität ${item.name}" onchange="setElectricityPriority('${id}','${item.key}',this.value)" ${cfg.mode==='auto'?'disabled':''}>${options}</select></label>`;
}
function electricityPrioritySettingsHtml(id) {
  const cfg = ensureElectricityPrioritySettings(id);
  return `<div class="electricity-priority-settings"><div class="stat"><span><strong>Stromverteilung</strong></span><select aria-label="Prioritätsmodus" onchange="setElectricityPriorityMode('${id}',this.value)"><option value="auto" ${cfg.mode==='auto'?'selected':''}>Automatische Priorität</option><option value="manual" ${cfg.mode==='manual'?'selected':''}>Manuell einstellen</option></select></div><p class="hint">Priorität 1 wird zuerst versorgt. Gebäude gleicher Priorität teilen die verfügbare Leistung anteilig. Im Automatikmodus gelten sinnvolle Standardprioritäten; im manuellen Modus kannst du jede Gebäudekategorie selbst einstellen.</p></div>`;
}

function newBuildingPowerFactor(id = state.selected) {
  const b = getOperationalBuildingsOnPlanet(id);
  const demand = Number(b.hydroelectricPlant || 0) * 3 + Number(b.greenhouse || 0) * 2 + Number(b.luxuryFurnitureFactory || 0) * 5 + Number(b.forester || 0) * 2 + Number(b.woodcutter || 0) * 1 + Number(b.waterElectrolysis || 0) * 1 + Number(b.treeNursery || 0) * 1 + Number(b.nickelMine || 0) * 1 + Number(b.goldMine || 0) * 2 + Number(b.goldRefinery || 0) * 2 + Number(b.megaChipFactory || 0) * 50 + Number(b.megaNanoChipFactory || 0) * 100 + Number(b.graphiteMine || 0) * 5 + Number(b.syntheticGraphitePlant || 0) * 10 + Number(b.lithiumBatteryFactory || 0) * 10 + crudeOilElectricityUse(id) + vehicleFactoryElectricityUse(id);
  // Bei Strommangel wird die verfügbare Leistung anteilig auf strompflichtige
  // Gebäude verteilt, statt sämtliche Produktion abrupt auf null zu setzen.
  if (demand <= 0) return 1;
  return Math.max(0, Math.min(1, electricityProduction(id) / demand));
}
function updateGeneratorFuelConsumption(id, buildings, storage, deltaGameSeconds) {
  const planet = bodies[id];
  if (!planet) return;
  if (!planet.generatorFuelFactors || typeof planet.generatorFuelFactors !== 'object') planet.generatorFuelFactors = {};
  const generators = window.SF_ENERGY_GENERATORS || [];
  generators.forEach(source => {
    if (!source.fuel || !(Number(source.fuelPerGameSecond) > 0)) return;
    const count = Math.max(0, Number(buildings[source.key]) || 0);
    if (!count) {
      planet.generatorFuelFactors[source.key] = 1;
      return;
    }
    const requested = count * Number(source.fuelPerGameSecond) * Math.max(0, Number(deltaGameSeconds) || 0);
    const available = Math.max(0, Number(storage[source.fuel]) || 0);
    if (requested <= 0) {
      planet.generatorFuelFactors[source.key] = available > 0 ? 1 : 0;
      return;
    }
    const consumed = Math.min(available, requested);
    storage[source.fuel] = Math.max(0, available - consumed);
    // Bei einem fast leeren Lager wird die Leistung für diesen Tick anteilig reduziert.
    planet.generatorFuelFactors[source.key] = Math.max(0, Math.min(1, consumed / requested));
  });
}
function baseElectricityProduction(id = state.selected) {
  // Lokales Stromnetz: Kraftwerke dieses Planeten versorgen nur diesen Planeten.
  const b = getOperationalBuildingsOnPlanet(id);
  const generators = window.SF_ENERGY_GENERATORS || [
    { key:'coalPowerPlant', perBuilding:20 },
    { key:'solarPlant', perBuilding:20 },
    { key:'fusionReactor', perBuilding:50 },
    { key:'nuclearReactor', perBuilding:1000 },
    { key:'nuclearReactorII', perBuilding:900 }
  ];
  return generators.reduce((sum, source) => {
    const count = Math.max(0, Number(b[source.key]) || 0);
    const fuelFactor = source.fuel
      ? Math.max(0, Math.min(1, Number(bodies[id]?.generatorFuelFactors?.[source.key] ?? (Number(getPlanetStorage(id)[source.fuel] || 0) > 0 ? 1 : 0))))
      : 1;
    return sum + count * source.perBuilding * fuelFactor;
  }, 0);
}
function batteryDischargePower(id = state.selected) {
  const count = Math.max(0, Number(getBuildingsOnPlanet(id).batteryStorage) || 0);
  if (!count) return 0;
  const d = ensureBatteryStorageData(id);
  if (d.mode === 'manual' && !['auto','discharge'].includes(d.manualAction)) return 0;
  const capacity = count * Number(window.SF_ENERGY_STORAGE?.capacityMWhPerBuilding || 100);
  const reserve = capacity * d.reservePercent / 100;
  const availableMWh = Math.max(0, d.chargeMWh - reserve);
  if (availableMWh <= 0) return 0;
  const deficit = Math.max(0, electricityConsumption(id) - baseElectricityProduction(id));
  return Math.min(count * Number(window.SF_ENERGY_STORAGE?.maxDischargeMWPerBuilding || 10), deficit, availableMWh * 0.9 * 3600);
}
function electricityProduction(id = state.selected) {
  return baseElectricityProduction(id) + batteryDischargePower(id);
}
function electricityProductionBreakdown(id = state.selected) {
  const b = getOperationalBuildingsOnPlanet(id);
  const generators = window.SF_ENERGY_GENERATORS || [];
  return generators.map(source => ({
    key: source.key,
    name: source.name,
    icon: source.icon || '⚡',
    mw: Number(b[source.key] || 0) * source.perBuilding * (source.fuel
      ? Math.max(0, Math.min(1, Number(bodies[id]?.generatorFuelFactors?.[source.key] ?? (Number(getPlanetStorage(id)[source.fuel] || 0) > 0 ? 1 : 0))))
      : 1)
  })).concat([
    { key: 'batteryStorage', name: 'Batteriespeicher (Entladung)', icon: '🔋', mw: batteryDischargePower(id) }
  ]).filter(source => source.mw > 0);
}
function electricityConsumptionBreakdown(id = state.selected) {
  const b = getOperationalBuildingsOnPlanet(id);
  const definitions = window.SF_ENERGY_CONSUMERS || [
    { key:'hydroelectricPlant', name:'Wasserkraftwerk', perBuilding:3 },
    { key:'greenhouse', name:'Gewächshaus', perBuilding:2 },
    { key:'luxuryFurnitureFactory', name:'Luxusmöbel-Fabrik', perBuilding:5 },
    { key:'forester', name:'Förster', perBuilding:2 },
    { key:'woodcutter', name:'Sägewerk', perBuilding:1 },
    { key:'waterElectrolysis', name:'Wasserelektrolyseanlage', perBuilding:1 },
    { key:'treeNursery', name:'Baumschule I', perBuilding:1 },
    { key:'nickelMine', name:'Nickelmine', perBuilding:1 },
    { key:'goldMine', name:'Goldmine', perBuilding:2 },
    { key:'goldRefinery', name:'Scheideanstalt', perBuilding:2 },
    { key:'megaChipFactory', name:'MegaChipFabrik', perBuilding:50 },
    { key:'megaNanoChipFactory', name:'MegaNanoChipFabrik', perBuilding:100 },
    { key:'graphiteMine', name:'Graphitmine', perBuilding:5 },
    { key:'syntheticGraphitePlant', name:'Synthetische Graphitproduktion', perBuilding:10 },
    
    { key:'crudeOilPump', name:'Rohölpumpe', perBuilding:2 },
    { key:'vehicleFactory', name:'Fahrzeugfabrik', perBuilding:4, countType:'vehicleFactory' }
  ];
  return definitions.map(item => {
    const count = item.countType === 'vehicleFactory'
      ? vehicleFactoryCount(id)
      : Number(b[item.key] || 0);
    return { ...item, count, mw: count * item.perBuilding };
  }).filter(item => item.count > 0);
}
function electricityConsumption(id = state.selected) {
  return electricityConsumptionBreakdown(id).reduce((total, item) => total + item.mw, 0);
}
function formatElectricPower(mw) {
  const value = Number(mw) || 0;
  const abs = Math.abs(value);
  if (abs >= 1000000) return `${(value / 1000000).toLocaleString('de-DE', { maximumFractionDigits: 3 })} TW`;
  if (abs >= 1000) return `${(value / 1000).toLocaleString('de-DE', { maximumFractionDigits: 3 })} GW`;
  return `${value.toLocaleString('de-DE', { maximumFractionDigits: 2 })} MW`;
}
function ensureBatteryStorageData(id = state.selected) {
  if (!state.batteryStorageData || typeof state.batteryStorageData !== 'object') state.batteryStorageData = {};
  if (!state.batteryStorageData[id] || typeof state.batteryStorageData[id] !== 'object') {
    state.batteryStorageData[id] = { chargeMWh: 0, mode: 'hybrid', reservePercent: 30, manualAction: 'auto' };
  }
  const d = state.batteryStorageData[id];
  d.chargeMWh = Math.max(0, Number(d.chargeMWh) || 0);
  d.mode = ['automatic','hybrid','manual'].includes(d.mode) ? d.mode : 'hybrid';
  d.reservePercent = Math.max(0, Math.min(90, Number(d.reservePercent ?? 30) || 0));
  d.manualAction = ['auto','charge','discharge','hold'].includes(d.manualAction) ? d.manualAction : 'auto';
  const count = Math.max(0, Number(getBuildingsOnPlanet(id).batteryStorage) || 0);
  d.chargeMWh = Math.min(d.chargeMWh, count * Number(window.SF_ENERGY_STORAGE?.capacityMWhPerBuilding || 100));
  return d;
}
function updateBatteryStorage(id, deltaSeconds) {
  const count = Math.max(0, Number(getBuildingsOnPlanet(id).batteryStorage) || 0);
  if (!count || !(deltaSeconds > 0)) return;
  const d = ensureBatteryStorageData(id);
  const capacity = count * Number(window.SF_ENERGY_STORAGE?.capacityMWhPerBuilding || 100);
  const reserve = capacity * d.reservePercent / 100;
  const balance = baseElectricityProduction(id) - electricityConsumption(id);
  const maxChargeMW = count * Number(window.SF_ENERGY_STORAGE?.maxChargeMWPerBuilding || 10);
  const maxDischargeMW = count * Number(window.SF_ENERGY_STORAGE?.maxDischargeMWPerBuilding || 10);
  const canAutoCharge = d.mode !== 'manual' || ['auto','charge'].includes(d.manualAction);
  const canAutoDischarge = d.mode !== 'manual' || ['auto','discharge'].includes(d.manualAction);
  if ((d.mode === 'manual' && d.manualAction === 'hold') || balance === 0) return;
  if (balance > 0 && canAutoCharge && d.chargeMWh < capacity) {
    const inputMW = Math.min(balance, maxChargeMW);
    const inputMWh = inputMW * deltaSeconds / 3600;
    d.chargeMWh = Math.min(capacity, d.chargeMWh + inputMWh * 0.9);
  } else if (balance < 0 && canAutoDischarge && d.chargeMWh > reserve) {
    const outputMW = Math.min(-balance, maxDischargeMW);
    const outputMWh = outputMW * deltaSeconds / 3600;
    const availableMWh = Math.max(0, d.chargeMWh - reserve);
    const energyUsed = Math.min(availableMWh, outputMWh / 0.9);
    d.chargeMWh = Math.max(reserve, d.chargeMWh - energyUsed);
  }
}
function batteryStorageControlsHtml(id) {
  const count = Math.max(0, Number(getBuildingsOnPlanet(id).batteryStorage) || 0);
  if (!count) return '';
  const d = ensureBatteryStorageData(id);
  const capacity = count * Number(window.SF_ENERGY_STORAGE?.capacityMWhPerBuilding || 100);
  const charge = Math.min(capacity, d.chargeMWh);
  const pct = capacity ? charge / capacity * 100 : 0;
  const modeLabels = { automatic: 'Automatisch', hybrid: 'Hybrid', manual: 'Manuell' };
  return `<h4>🔋 Batteriespeicher</h4>
    <div class="battery-storage-controls">
      <div class="stat"><span>Gespeicherte Energie</span><strong>${charge.toLocaleString('de-DE',{maximumFractionDigits:2})} / ${capacity} MWh (${pct.toFixed(1)} %)</strong></div>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <div class="stat"><span>Reserve</span><strong>${d.reservePercent} % · ${(capacity*d.reservePercent/100).toLocaleString('de-DE')} MWh</strong></div>
      <div class="stat"><span>Max. Lade-/Entladeleistung</span><strong>${count * Number(window.SF_ENERGY_STORAGE?.maxChargeMWPerBuilding || 10)} MW / ${count * Number(window.SF_ENERGY_STORAGE?.maxDischargeMWPerBuilding || 10)} MW</strong></div>
      <label class="battery-control-label">Betriebsmodus
        <select data-battery-setting="mode" data-planet="${id}">
          <option value="automatic" ${d.mode==='automatic'?'selected':''}>Automatisch</option>
          <option value="hybrid" ${d.mode==='hybrid'?'selected':''}>Hybrid</option>
          <option value="manual" ${d.mode==='manual'?'selected':''}>Manuell</option>
        </select>
      </label>
      <label class="battery-control-label">Mindestladung
        <select data-battery-setting="reservePercent" data-planet="${id}">
          ${[0,10,20,30,40,50,60,70,80,90].map(v=>`<option value="${v}" ${d.reservePercent===v?'selected':''}>${v} %</option>`).join('')}
        </select>
      </label>
      ${d.mode==='manual'?`<label class="battery-control-label">Manuelle Steuerung
        <select data-battery-setting="manualAction" data-planet="${id}">
          <option value="auto" ${d.manualAction==='auto'?'selected':''}>Automatisch nach Strombilanz</option>
          <option value="charge" ${d.manualAction==='charge'?'selected':''}>Nur laden</option>
          <option value="discharge" ${d.manualAction==='discharge'?'selected':''}>Nur entladen</option>
          <option value="hold" ${d.manualAction==='hold'?'selected':''}>Anhalten</option>
        </select>
      </label>`:''}
    </div>`;
}
document.addEventListener('change', event => {
  const control = event.target.closest('[data-battery-setting]');
  if (!control) return;
  const id = control.dataset.planet;
  const d = ensureBatteryStorageData(id);
  const setting = control.dataset.batterySetting;
  if (setting === 'reservePercent') d.reservePercent = Math.max(0, Math.min(90, Number(control.value) || 0));
  else if (setting === 'mode' && ['automatic','hybrid','manual'].includes(control.value)) d.mode = control.value;
  else if (setting === 'manualAction' && ['auto','charge','discharge','hold'].includes(control.value)) d.manualAction = control.value;
  saveGame(false);
  renderInfo();
});
function renderElectricityTile(id = state.selected) {
  const balance = electricityProduction(id) - electricityConsumption(id);
  const status = balance < 0 ? 'bad' : 'good';
  return `<button type="button" class="orbit-power-pill" id="orbit-power-tile" aria-expanded="false" aria-controls="orbit-power-window" title="Stromversorgung öffnen">
    <span>⚡ Strom</span><strong class="${status}">${formatElectricPower(balance)}</strong>
  </button>`;
}

function renderElectricityPanel(id = state.selected) {
  const production = electricityProduction(id);
  const consumption = electricityConsumption(id);
  const balance = production - consumption;
  const sources = electricityProductionBreakdown(id);
  const consumers = electricityConsumptionBreakdown(id);
  const sourceRows = sources.length
    ? sources.map(item => `<div class="stat"><span>${item.icon} ${item.name}</span><strong>${formatElectricPower(item.mw)}</strong></div>`).join('')
    : '<p class="hint">Noch keine Stromerzeugung auf diesem Planeten.</p>';
  const consumerRows = consumers.length
    ? consumers.map(item => `<div class="electricity-consumer-row"><div class="stat"><span>${item.name} · ${item.count} Gebäude</span><strong>${formatElectricPower(item.mw)}</strong></div>${electricityPriorityControlsHtml(id,item)}</div>`).join('')
    : '<p class="hint">Aktuell kein erfasster Stromverbrauch.</p>';
  const status = balance < 0 ? 'bad' : 'good';
  const statusText = balance < 0 ? 'Strommangel' : balance === 0 ? 'Ausgeglichen' : 'Überschuss';
  return `<div class="orbit-power-window" id="orbit-power-window" hidden>
    <div class="orbit-power-window-header">
      <div><strong>⚡ Stromversorgung</strong><small>${bodies[id]?.name || id} · Energieübersicht</small></div>
      <button type="button" class="planet-resources-window-close" id="orbit-power-window-close" aria-label="Stromversorgungsfenster schließen">✕</button>
    </div>
    <div class="orbit-power-window-content">
      <div class="electricity-summary-grid">
        <div class="electricity-summary-card"><span>Erzeugung</span><strong class="good">${formatElectricPower(production)}</strong></div>
        <div class="electricity-summary-card"><span>Verbrauch</span><strong>${formatElectricPower(consumption)}</strong></div>
        <div class="electricity-summary-card"><span>Bilanz</span><strong class="${status}">${balance > 0 ? '+' : ''}${formatElectricPower(balance)}</strong></div>
        <div class="electricity-summary-card"><span>Status</span><strong class="${status}">${statusText}</strong></div>
      </div>
      <h4>⚡ Stromerzeugung nach Quelle</h4>${sourceRows}
      <h4>🔌 Stromverbrauch & Prioritäten</h4>${electricityPrioritySettingsHtml(id)}${consumerRows}
      ${batteryStorageControlsHtml(id)}
      <p class="hint electricity-note">Eigenes Stromnetz für ${bodies[id]?.name || id}. Strom anderer Planeten wird nicht eingerechnet.</p>
    </div>
  </div>`;
}

function bindOrbitElectricityWindow() {
  const tile = infoPanel.querySelector('#orbit-power-tile');
  document.querySelectorAll('#orbit-power-window').forEach(node => {
    if (!infoPanel.contains(node)) node.remove();
  });
  const panel = infoPanel.querySelector('#orbit-power-window');
  if (panel) document.body.appendChild(panel);
  const close = panel?.querySelector('#orbit-power-window-close');
  const closePanel = () => {
    if (!panel) return;
    panel.classList.remove('orbit-power-window-open');
    tile?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    window.setTimeout(() => { panel.hidden = true; }, 250);
  };
  tile?.addEventListener('click', () => {
    if (!panel) return;
    panel.hidden = false;
    panel.classList.remove('orbit-power-window-open');
    tile.setAttribute('aria-expanded', 'true');
    panel.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => panel.classList.add('orbit-power-window-open'));
  });
  panel?.addEventListener('click', event => {
    if (event.target === panel) closePanel();
  });
  close?.addEventListener('click', closePanel);
}

function coalPowerUse(id = state.selected) { return getOperationalBuildingsOnPlanet(id).coalPowerPlant * 0.0002; }
function crudeOilProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).crudeOilPump || 0) * 0.01; }
function crudeOilElectricityUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).crudeOilPump || 0) * 2; }
function polymerProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).polymerFactory || 0) * 0.0005; }
function polymerOilUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).polymerFactory || 0) * 0.001; }
function rubberProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).rubberFactory || 0) * 0.1; }
function rubberOilUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).rubberFactory || 0) * 0.1; }
function syntheticGraphiteOilUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).syntheticGraphitePlant || 0) * 0.7; }
function plasticProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).plasticFactory || 0) * 0.05; }
function plasticRubberUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).plasticFactory || 0) * 0.1; }
function luxuryFurnitureFactoryCount(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).luxuryFurnitureFactory || 0); }
function luxuryFurnitureFactoryProduction(id = state.selected) { return luxuryFurnitureFactoryCount(id) * 0.02; }
function luxuryFurnitureFactoryPlasticUse(id = state.selected) { return luxuryFurnitureFactoryCount(id) * 0.03; }
function luxuryFurnitureFactoryWoodUse(id = state.selected) { return luxuryFurnitureFactoryCount(id) * 0.006; }
function luxuryFurnitureFactoryElectricityUse(id = state.selected) { return luxuryFurnitureFactoryCount(id) * 5; }
function vehicleFactoryCount(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).vehicleFactory || 0); }
function vehicleFactorySteelUse(id = state.selected) { return vehicleFactoryCount(id) * 0.1; }
function vehicleFactoryPlasticUse(id = state.selected) { return vehicleFactoryCount(id) * 0.1; }
function vehicleFactoryRubberUse(id = state.selected) { return vehicleFactoryCount(id) * 0.05; }
function vehicleFactoryGlassUse(id = state.selected) { return vehicleFactoryCount(id) * 0.3; }
function vehicleFactoryChipUse(id = state.selected) { return vehicleFactoryCount(id) * 0.2; }
function vehicleFactoryProduction(id = state.selected) { return vehicleFactoryCount(id) * 0.003; }
function vehicleFactoryElectricityUse(id = state.selected) { return vehicleFactoryCount(id) * 4; }
function electronicsFactoryCopperUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).electronicsFactory || 0) * 0.05; }
function electronicsFactoryChipUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).electronicsFactory || 0) * 0.07; }
function electronicsFactoryLithiumUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).electronicsFactory || 0) * 0.02; }
function electronicsProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).electronicsFactory || 0) * 0.03; }
function uraniumProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).uraniumMine || 0) * 0.01; }
function processedUraniumProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).uraniumProcessingPlant || 0) * 0.015; }
function processedUraniumUraniumUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).uraniumProcessingPlant || 0) * 0.02; }
function nuclearFuelProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).nuclearFuelPlant || 0) * 0.008; }
function nuclearFuelProcessedUraniumUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).nuclearFuelPlant || 0) * 0.01; }
function nuclearReactorNuclearFuelUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).nuclearReactor || 0) * 0.01; }
function nuclearReactorElectricityProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).nuclearReactor || 0) * 1000; }
function chipFactoryLithiumUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).chipFactory || 0) * 0.1; }
function chipFactoryCopperUse(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).chipFactory || 0) * 0.3; }
function chipProduction(id = state.selected) { return Number(getOperationalBuildingsOnPlanet(id).chipFactory || 0) * 0.015; }

function orbitalSolarSailCount(planetId) {
  const body = bodies[planetId];
  if (!body) return 0;
  if (!body.orbitBuildings || typeof body.orbitBuildings !== 'object') body.orbitBuildings = {};
  body.orbitBuildings.solarSail = Math.max(0, Number(body.orbitBuildings.solarSail) || 0);
  return body.orbitBuildings.solarSail;
}
function orbitalWarmingSailCount(planetId) {
  const body = bodies[planetId];
  if (!body) return 0;
  if (!body.orbitBuildings || typeof body.orbitBuildings !== 'object') body.orbitBuildings = {};
  body.orbitBuildings.warmingSail = Math.max(0, Number(body.orbitBuildings.warmingSail) || 0);
  return body.orbitBuildings.warmingSail;
}
function mercuryTemperature() { return planetTemperatureCelsius('mercury'); }
function venusTemperature() { return planetTemperatureCelsius('venus'); }

function totalBuildingsOnPlanet(id) { return Object.values(getBuildingsOnPlanet(id)).reduce((a, b) => a + b, 0); }






function closeIntroductionCompletePopup() {
  const popup = document.querySelector('#introduction-complete-popup');
  if (popup) { popup.hidden = true; popup.setAttribute('aria-hidden', 'true'); }
}
function closeColonistsCompletePopup() {
  const popup = document.querySelector('#colonists-complete-popup');
  if (popup) { popup.hidden = true; popup.setAttribute('aria-hidden', 'true'); }
}





function notifyAsteroidEvent(message) {
  let toast = document.getElementById('asteroid-notification');
  if (!toast) {
    toast = document.createElement('div'); toast.id = 'asteroid-notification'; toast.className = 'asteroid-notification';
    document.body.appendChild(toast);
  }
  toast.textContent = message; toast.hidden = false;
  clearTimeout(notifyAsteroidEvent.timer);
  notifyAsteroidEvent.timer = setTimeout(() => { toast.hidden = true; }, 6500);
}
function asteroidResourceKeys(asteroid) { return asteroidTypeByKey(asteroid.typeKey).resources.map(r => r.key).filter(key => Number(asteroid.resources?.[key] || 0) > 0); }
function beginMinerReturn(miner, now = gameNow(), reason = 'Rückruf') {
  if (!miner || ['returning','unloading','waiting'].includes(miner.status)) return;
  miner.status = 'returning'; miner.statusStarted = now; miner.duration = flightDurationSeconds(miner.destination, miner.destinationMode || 'surface') * 1000; miner.returnReason = reason; miner.paused = false;
}
function updateMobileMiners(now) {
  const orders = ensureResearchOrders();
  if (!state.research?.completed?.mobileMiner) return;
  let changed = false;
  for (const miner of orders.mobileMiners) {
    const asteroid = orders.discoveredAsteroids.find(a => a.id === miner.asteroidId);
    if (asteroid?.vanished && !['returning','unloading','waiting'].includes(miner.status)) beginMinerReturn(miner, now, 'Asteroid verschwunden');
    if (miner.status === 'approach' && now - Number(miner.statusStarted || now) >= Number(miner.duration || MOBILE_MINER_TRAVEL_SECONDS * 1000)) {
      if (!asteroid || asteroid.vanished) beginMinerReturn(miner, now, 'Asteroid nicht mehr verfügbar');
      else { miner.status = miner.paused ? 'paused' : 'mining'; miner.statusStarted = now; }
      changed = true;
    } else if (miner.status === 'returning' && now - Number(miner.statusStarted || now) >= Number(miner.duration || 1000)) {
      miner.status = 'unloading'; miner.statusStarted = now; miner.duration = 1000; changed = true;
    } else if (miner.status === 'unloading' && now - Number(miner.statusStarted || now) >= Number(miner.duration || 1000)) {
      const storage = getLocationStorage(miner.destination, miner.destinationMode || 'surface');
      Object.entries(miner.cargo || {}).forEach(([key, amount]) => { if (Number(amount) > 0) storage[key] = Number(storage[key] || 0) + Number(amount); });
      const returnedAsteroid = orders.discoveredAsteroids.find(a => a.id === miner.asteroidId);
      const canResumeMining = miner.returnReason === 'Frachtraum voll' && returnedAsteroid && !returnedAsteroid.vanished && Number(returnedAsteroid.expiresAt) > now && (miner.resourcesSelected || []).some(key => Number(returnedAsteroid.resources?.[key] || 0) > 0);
      miner.cargo = {};
      if (canResumeMining) {
        miner.status = 'approach'; miner.statusStarted = now; miner.duration = MOBILE_MINER_TRAVEL_SECONDS * 1000; miner.lastMineAt = now; miner.paused = false;
        notifyAsteroidEvent(`🚀 ${miner.name} hat entladen und fliegt zum Asteroiden zurück.`);
      } else {
        miner.status = 'waiting'; miner.statusStarted = now; miner.duration = 0; miner.asteroidId = null; miner.source = miner.destination;
        notifyAsteroidEvent(`📦 ${miner.name} hat entladen und wartet auf eine neue Asteroidenzuweisung.`);
      }
      miner.returnReason = ''; changed = true;
    } else if (miner.status === 'mining' && !miner.paused) {
      if (!asteroid || asteroid.vanished) { beginMinerReturn(miner, now, 'Asteroid verschwunden'); changed = true; continue; }
      const selected = (miner.resourcesSelected || []).filter(key => (key !== 'nickelOre' || state.research?.completed?.nickelMining) && Number(asteroid.resources?.[key] || 0) > 0);
      if (!selected.length) { beginMinerReturn(miner, now, 'Alle ausgewählten Rohstoffe erschöpft'); changed = true; continue; }
      const elapsed = Math.max(0, Math.min(1000, now - Number(miner.lastMineAt || now))) / 1000;
      miner.lastMineAt = now;
      const cargo = miner.cargo || (miner.cargo = {});
      let total = Object.values(cargo).reduce((sum, amount) => sum + Number(amount || 0), 0);
      const free = Math.max(0, MOBILE_MINER_CAPACITY - total);
      const share = selected.length ? free / selected.length : 0;
      for (const key of selected) {
        if (total >= MOBILE_MINER_CAPACITY - 0.000001) break;
        const amount = Math.min(Number(asteroid.resources[key] || 0), MOBILE_MINER_RATE * elapsed, share, MOBILE_MINER_CAPACITY - total);
        if (amount > 0) { asteroid.resources[key] = Math.max(0, Number(asteroid.resources[key]) - amount); cargo[key] = Number(cargo[key] || 0) + amount; total += amount; }
      }
      if (total >= MOBILE_MINER_CAPACITY - 0.001) { beginMinerReturn(miner, now, 'Frachtraum voll'); changed = true; }
      if (!selected.some(key => Number(asteroid.resources?.[key] || 0) > 0)) { beginMinerReturn(miner, now, 'Alle ausgewählten Rohstoffe erschöpft'); changed = true; }
    }
  }
  if (changed) { saveGame(false); if (!document.querySelector('#asteroids-panel')?.hidden) renderAsteroidsPanel(); }
}
function launchMobileMiners(asteroidId, source, quantity, selectedResources, destination, destinationMode) {
  const orders = ensureResearchOrders();
  if (!state.research?.completed?.mobileMiner) return;
  const asteroid = orders.discoveredAsteroids.find(a => a.id === asteroidId && !a.vanished && Number(a.expiresAt) > gameNow());
  quantity = Math.max(1, Math.min(100, Math.floor(Number(quantity) || 1)));
  if (!asteroid || !bodies[source] || source === 'sun' || !bodies[destination] || destination === 'sun') return;
  const stockAvailable = Number(rocketStockMobileMiner[source] || 0);
  const waitingMiners = orders.mobileMiners.filter(miner => miner.status === 'waiting' && miner.source === source);
  const available = stockAvailable + waitingMiners.length;
  const resources = [...new Set(selectedResources)].filter(key => (key !== 'nickelOre' || state.research?.completed?.nickelMining) && asteroidResourceKeys(asteroid).includes(key));
  if (!available || !resources.length) return;
  quantity = Math.min(quantity, available);
  const fromStock = Math.min(quantity, stockAvailable);
  rocketStockMobileMiner[source] = stockAvailable - fromStock;
  const now = gameNow();
  for (let i=0;i<quantity;i++) {
    const miner = i >= fromStock ? waitingMiners[i - fromStock] : null;
    if (miner) {
      Object.assign(miner, { source, asteroidId, destination, destinationMode: (destinationMode === 'orbit' || ['jupiter','neptune'].includes(destination)) ? 'orbit' : 'surface', resourcesSelected: resources.slice(), cargo: {}, status: 'approach', statusStarted: now, lastMineAt: now, duration: MOBILE_MINER_TRAVEL_SECONDS * 1000, paused: false, returnReason: '' });
    } else {
      orders.mobileMiners.push({ id: `mobile-miner-${Date.now()}-${Math.random().toString(36).slice(2,8)}`, name: `Mobile Minerrakete ${String(orders.mobileMiners.length + 1).padStart(2,'0')}`, source, asteroidId, destination, destinationMode: (destinationMode === 'orbit' || ['jupiter','neptune'].includes(destination)) ? 'orbit' : 'surface', resourcesSelected: resources.slice(), cargo: {}, status: 'approach', statusStarted: now, lastMineAt: now, duration: MOBILE_MINER_TRAVEL_SECONDS * 1000, paused: false });
    }
  }
  saveGame(false); renderAsteroidsPanel(); renderInfo();
}
function controlMobileMiner(id, action) {
  const orders = ensureResearchOrders(); const miner = orders.mobileMiners.find(m => m.id === id); if (!miner) return;
  const now = gameNow();
  if (action === 'stop') { if (miner.status === 'mining') { miner.status = 'paused'; miner.paused = true; miner.statusStarted = now; } }
  if (action === 'resume') { if (miner.status === 'paused') { miner.status = 'mining'; miner.paused = false; miner.lastMineAt = now; } }
  if (action === 'return') beginMinerReturn(miner, now, 'Manueller Rückruf');
  if (action === 'start') { const asteroid = orders.discoveredAsteroids.find(a => a.id === miner.asteroidId && !a.vanished); if (miner.status === 'paused' && asteroid) { miner.status = 'mining'; miner.paused = false; miner.lastMineAt = now; } }
  saveGame(false); renderAsteroidsPanel();
}
function updateMobileMinerSettings(id, destination, destinationMode, resourcesSelected) {
  const miner = ensureResearchOrders().mobileMiners.find(m => m.id === id); if (!miner) return;
  if (bodies[destination] && destination !== 'sun') { miner.destination = destination; miner.destinationMode = (destinationMode === 'orbit' || ['jupiter','neptune'].includes(destination)) ? 'orbit' : 'surface'; if (miner.status === 'returning') { miner.statusStarted = gameNow(); miner.duration = flightDurationSeconds(miner.destination, miner.destinationMode) * 1000; } }
  const asteroid = ensureResearchOrders().discoveredAsteroids.find(a => a.id === miner.asteroidId && !a.vanished);
  if (asteroid && Array.isArray(resourcesSelected)) {
    miner.resourcesSelected = [...new Set(resourcesSelected)].filter(key => (key !== 'nickelOre' || state.research?.completed?.nickelMining) && asteroidResourceKeys(asteroid).includes(key));
    if (!miner.resourcesSelected.length && miner.status === 'mining') { miner.status = 'paused'; miner.paused = true; }
    else if (miner.resourcesSelected.length && miner.status === 'paused' && miner.paused && !asteroid.vanished) { miner.status = 'mining'; miner.paused = false; miner.lastMineAt = gameNow(); }
  }
  saveGame(false); renderAsteroidsPanel();
}
function updateAsteroidPanelLive() {
  const panel = document.querySelector('#asteroids-content'); if (!panel) return;
  const orders = ensureResearchOrders(); const fmt = n => Number(n || 0).toLocaleString('de-DE',{maximumFractionDigits:2});
  panel.querySelectorAll('[data-asteroid-resource]').forEach(node => {
    const [asteroidId, key] = node.dataset.asteroidResource.split(':'); const asteroid = orders.discoveredAsteroids.find(a => a.id === asteroidId); if (!asteroid) return;
    const amount = Math.max(0, Number(asteroid.resources?.[key] || 0)); node.textContent = `${fmt(amount)} t`;
    const type = asteroidTypeByKey(asteroid.typeKey); const max = Number(type.resources.find(r=>r.key===key)?.max || 1);
    const bar = panel.querySelector(`[data-asteroid-bar="${asteroidId}:${key}"]`); if (bar) bar.style.width = `${Math.max(0,Math.min(100,amount/max*100))}%`;
  });
  orders.mobileMiners.forEach(miner => {
    const total = Object.values(miner.cargo || {}).reduce((sum,n)=>sum+Number(n||0),0);
    const cargo = panel.querySelector(`[data-miner-cargo="${miner.id}"]`); if (cargo) cargo.textContent = `${fmt(total)} / ${fmt(MOBILE_MINER_CAPACITY)} t`;
    const free = panel.querySelector(`[data-miner-free="${miner.id}"]`); if (free) free.textContent = `${fmt(MOBILE_MINER_CAPACITY-total)} t frei`;
    const fill = panel.querySelector(`[data-miner-fill="${miner.id}"]`); if (fill) fill.style.width = `${Math.min(100,total/MOBILE_MINER_CAPACITY*100)}%`;
    const status = panel.querySelector(`[data-miner-status="${miner.id}"]`); if (status) status.textContent = ({approach:'Anflug',mining:'Abbau',paused:'Abbau gestoppt',returning:'Rückflug',unloading:'Entladen',waiting:'Wartet'}[miner.status] || miner.status);
  });
}

function renderAsteroidsPanel() {
  const panel = document.querySelector('#asteroids-content'); if (!panel) return;
  const orders = ensureResearchOrders(); const now = gameNow();
  const unlocked = !!state.research?.completed?.mobileMiner;
  const activeAsteroids = orders.discoveredAsteroids.filter(a => !a.vanished && Number(a.expiresAt) > now);
  const planetOptions = Object.keys(bodies).filter(id => id !== 'sun').map(id => `<option value="${id}">${bodies[id].name}</option>`).join('');
  const statusNames = {approach:'Anflug',mining:'Abbau',paused:'Abbau gestoppt',returning:'Rückflug',unloading:'Entladen',waiting:'Wartet'};
  const fmt = n => Number(n || 0).toLocaleString('de-DE',{maximumFractionDigits:2});
  const asteroidRows = activeAsteroids.map(asteroid => {
    const type = asteroidTypeByKey(asteroid.typeKey); const keys = asteroidResourceKeys(asteroid);
    const miners = orders.mobileMiners.filter(m => m.asteroidId === asteroid.id && m.status !== 'waiting');
    const resourceRows = type.resources.map(r => { const amount=Math.max(0,Number(asteroid.resources?.[r.key]||0)); const original=Number(r.max||1); return `<div class="asteroid-resource-row"><span>${resourceIcons[r.key]||'📦'} ${resourceNames[r.key]||r.key}</span><strong data-asteroid-resource="${asteroid.id}:${r.key}">${fmt(amount)} t</strong><div class="asteroid-resource-track"><i data-asteroid-bar="${asteroid.id}:${r.key}" style="width:${Math.max(0,Math.min(100,amount/original*100))}%"></i></div></div>`; }).join('');
    const resourceChecks = keys.map(key => { const locked = key === 'nickelOre' && !state.research?.completed?.nickelMining; return `<label class="asteroid-check"><input type="checkbox" class="miner-resource-choice" value="${key}" ${locked ? 'disabled' : 'checked'}> ${resourceIcons[key]||'📦'} ${resourceNames[key]||key}${locked ? ' 🔒 Forschung erforderlich' : ''}</label>`; }).join('');
    const stockOptions = Object.keys(bodies).filter(id => id !== 'sun' && (Number(rocketStockMobileMiner[id]||0) + orders.mobileMiners.filter(miner => miner.status === 'waiting' && miner.source === id).length)>0).map(id => { const count=Number(rocketStockMobileMiner[id]||0)+orders.mobileMiners.filter(miner=>miner.status==='waiting'&&miner.source===id).length; return `<option value="${id}">${bodies[id].name} (${count} verfügbar)</option>`; }).join('');
    const nukeAvailable = window.SolarFrontierUniqueBuildings?.hasNuclearRocket?.() === true;
    return `<article class="asteroid-management-card"><div class="asteroid-management-head"><div><strong>${type.icon} ${asteroid.name} · ${type.name}</strong><small>Verbleibende Zeit: ${formatResearchTime(Math.max(0,(asteroid.expiresAt-now)/1000))}</small></div><span class="research-order-status">${miners.length} Raketen</span></div><div class="asteroid-resource-grid">${resourceRows}</div>${nukeAvailable ? `<button type="button" class="secondary-button" data-nuclear-asteroid="${asteroid.id}">☢️ Atomrakete einsetzen · Asteroid zerstören</button>` : ''}<details class="asteroid-dispatch"><summary>⛏️ Minerraketen zuweisen und starten</summary>${unlocked ? (stockOptions ? `<div class="asteroid-form-row"><label>Raketenbestand<select class="miner-source">${stockOptions}</select></label><label>Anzahl<input class="miner-quantity" type="number" min="1" max="100" value="1"></label></div><div class="asteroid-form-label">Abzubauende Rohstoffe</div><div class="asteroid-checks">${resourceChecks}</div><div class="asteroid-form-row"><label>Entladeplanet<select class="miner-destination">${planetOptions}</select></label><label>Entladeort<select class="miner-mode"><option value="surface">Oberfläche</option><option value="orbit">Orbit</option></select></label></div><button class="miner-launch" data-asteroid-id="${asteroid.id}">🚀 Ausgewählte Raketen starten</button>` : '<p class="hint">Keine verfügbaren Mobile Minerraketen im Bestand.</p>') : '<p class="hint">🔒 Forschung fehlt: Schließe den Forschungsauftrag ab und erforsche anschließend die Mobile Minerrakete unter Raketentechnik. Danach kannst du Mobile Minerraketen bauen und einsetzen.</p>'}</details><div class="asteroid-assigned-list">${miners.length ? miners.map(miner => { const total=Object.values(miner.cargo||{}).reduce((sum,n)=>sum+Number(n||0),0); const percent=Math.min(100,total/MOBILE_MINER_CAPACITY*100); const currentAsteroid=orders.discoveredAsteroids.find(a=>a.id===miner.asteroidId); const choices=(currentAsteroid ? asteroidResourceKeys(currentAsteroid) : (miner.resourcesSelected||[])).map(key=>{const locked=key==='nickelOre'&&!state.research?.completed?.nickelMining;return `<label class="asteroid-check"><input type="checkbox" class="miner-setting-resource" data-miner-id="${miner.id}" value="${key}" ${locked?'disabled':((miner.resourcesSelected||[]).includes(key)?'checked':'')}>${resourceNames[key]||key}${locked?' 🔒 Forschung erforderlich':''}</label>`;}).join(''); return `<div class="mobile-miner-row"><div class="mobile-miner-row-head"><strong>⛏️ ${miner.name}</strong><span class="miner-status" data-miner-status="${miner.id}">${statusNames[miner.status]||miner.status}</span></div><div class="mobile-miner-fill-label"><span>Frachtraum</span><strong data-miner-cargo="${miner.id}">${fmt(total)} / ${fmt(MOBILE_MINER_CAPACITY)} t</strong><span data-miner-free="${miner.id}">${fmt(MOBILE_MINER_CAPACITY-total)} t frei</span></div><div class="asteroid-resource-track miner-fill"><i data-miner-fill="${miner.id}" style="width:${percent}%"></i></div><small>Rohstoffe: ${(miner.resourcesSelected||[]).map(key=>resourceNames[key]||key).join(', ')||'Keine'} · Ziel: ${bodies[miner.destination]?.name||miner.destination}, ${miner.destinationMode==='orbit'?'Orbit':'Oberfläche'}</small><details class="miner-controls"><summary>Steuerung</summary><div class="asteroid-form-row"><label>Entladeplanet<select class="miner-setting-destination" data-miner-id="${miner.id}">${Object.keys(bodies).filter(id=>id!=='sun').map(id=>`<option value="${id}" ${id===miner.destination?'selected':''}>${bodies[id].name}</option>`).join('')}</select></label><label>Entladeort<select class="miner-setting-mode" data-miner-id="${miner.id}"><option value="surface" ${miner.destinationMode!=='orbit'?'selected':''}>Oberfläche</option><option value="orbit" ${miner.destinationMode==='orbit'?'selected':''}>Orbit</option></select></label></div><div class="asteroid-checks">${choices}</div><div class="miner-control-buttons">${miner.status==='paused'?`<button data-miner-action="resume" data-miner-id="${miner.id}">▶ Abbau fortsetzen</button>`:miner.status==='mining'?`<button data-miner-action="stop" data-miner-id="${miner.id}">⏸ Abbau stoppen</button>`:''}<button data-miner-action="return" data-miner-id="${miner.id}">↩ Rakete zurückrufen</button><button data-miner-action="apply" data-miner-id="${miner.id}">Einstellungen übernehmen</button></div></details></div>`; }).join('') : '<p class="hint">Noch keine Minerraketen diesem Asteroiden zugewiesen.</p>'}</div></article>`;
  }).join('');
  const fleet = orders.mobileMiners.filter(m => m.status === 'waiting' || !activeAsteroids.some(a=>a.id===m.asteroidId));
  panel.innerHTML = `${!unlocked ? '<div class="research-order-prereq warn">🔒 Asteroidenabbau wird nach dem Forschungsvertrag „Ah… Asteroiden sind nicht unerreichbar“ freigeschaltet.</div>' : '<p class="hint">Dynamischer Abbau: Du kannst beliebig viele verfügbare Raketen auf mehrere Asteroiden verteilen. Alle Abbauvorgänge laufen gleichzeitig. Frachtraum je Rakete: 10.000 t · Förderrate: 0,2 t/s je ausgewähltem Rohstoff.</p>'}<div class="asteroid-management-list">${asteroidRows || '<p class="hint">Aktuell keine Asteroiden verfügbar. Neue Entdeckungen erscheinen automatisch.</p>'}</div><section class="asteroid-fleet-waiting"><h3>🚀 Flotte unterwegs oder wartet</h3>${orders.mobileMiners.filter(m=>['returning','waiting','approach','unloading'].includes(m.status)).map(miner=>{const total=Object.values(miner.cargo||{}).reduce((sum,n)=>sum+Number(n||0),0);return `<div class="mobile-miner-row"><div class="mobile-miner-row-head"><strong>${miner.name}</strong><span class="miner-status" data-miner-status="${miner.id}">${statusNames[miner.status]||miner.status}</span></div><div class="mobile-miner-fill-label"><span>Frachtraum</span><strong>${fmt(total)} / 10.000 t</strong><span>${fmt(MOBILE_MINER_CAPACITY-total)} t frei</span></div><div class="asteroid-resource-track miner-fill"><i style="width:${Math.min(100,total/MOBILE_MINER_CAPACITY*100)}%"></i></div><details class="miner-controls fleet-miner-controls"><summary>Steuerung / Entladeziel ändern</summary><div class="asteroid-form-row"><label>Entladeplanet<select class="miner-setting-destination" data-miner-id="${miner.id}">${Object.keys(bodies).filter(id=>id!=='sun').map(id=>`<option value="${id}" ${id===miner.destination?'selected':''}>${bodies[id].name}</option>`).join('')}</select></label><label>Entladeort<select class="miner-setting-mode" data-miner-id="${miner.id}"><option value="surface" ${miner.destinationMode!=='orbit'?'selected':''}>Oberfläche</option><option value="orbit" ${miner.destinationMode==='orbit'?'selected':''}>Orbit</option></select></label></div><div class="miner-control-buttons"><button data-miner-action="apply" data-miner-id="${miner.id}">Entladeziel übernehmen</button>${miner.status!=='waiting' ? `<button data-miner-action="return" data-miner-id="${miner.id}">↩ Rakete zurückrufen</button>` : '<small>Wartet auf deine nächste Asteroiden-Zuweisung.</small>'}</div></details></div>`;}).join('')||'<p class="hint">Keine weiteren Raketen.</p>'}</section>`;
  panel.querySelectorAll('[data-nuclear-asteroid]').forEach(button=>button.addEventListener('click',()=>{
    const asteroidId=button.dataset.nuclearAsteroid;
    const asteroid=orders.discoveredAsteroids.find(a=>a.id===asteroidId&&!a.vanished);
    if (!asteroid || !confirm(`Atomrakete einsetzen und Asteroid „${asteroid.name}“ vollständig zerstören?`)) return;
    const result=window.SolarFrontierUniqueBuildings?.consumeNuclearRocketForAsteroid?.(asteroidId);
    if (!result?.ok) { notifyAsteroidEvent(result?.message||'Atomrakete nicht verfügbar.'); return; }
    asteroid.vanished=true; asteroid.resources={};
    orders.mobileMiners.filter(m=>m.asteroidId===asteroidId&&!['returning','unloading','waiting'].includes(m.status)).forEach(m=>beginMinerReturn(m,gameNow(),'Asteroid durch Atomrakete zerstört'));
    saveGame(false); renderAsteroidsPanel(); renderAsteroidVisuals();
    notifyAsteroidEvent(`Asteroid „${asteroid.name}“ wurde durch eine Atomrakete zerstört.`);
  }));
  panel.querySelectorAll('.miner-launch').forEach(button=>button.addEventListener('click',()=>{const card=button.closest('.asteroid-management-card');const resources=[...card.querySelectorAll('.miner-resource-choice:checked')].map(input=>input.value);launchMobileMiners(button.dataset.asteroidId,card.querySelector('.miner-source')?.value,card.querySelector('.miner-quantity')?.value,resources,card.querySelector('.miner-destination')?.value,card.querySelector('.miner-mode')?.value);}));
  panel.querySelectorAll('[data-miner-action]').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.minerId;const action=button.dataset.minerAction;if(action!=='apply'){controlMobileMiner(id,action);return;}const card=button.closest('.mobile-miner-row');const dest=card.querySelector('.miner-setting-destination')?.value;const mode=card.querySelector('.miner-setting-mode')?.value;const resourceInputs=[...card.querySelectorAll('.miner-setting-resource')];const resources=resourceInputs.length?[...card.querySelectorAll('.miner-setting-resource:checked')].map(input=>input.value):undefined;updateMobileMinerSettings(id,dest,mode,resources);}));
}

let restartingGame = false;

function getSaveSlotSummary(slot) {
  const keys = getSaveSlotKeys(slot);
  let raw = null;
  try { raw = localStorage.getItem(keys.save); } catch (_) {}
  if (!raw && slot === 1) {
    try { raw = localStorage.getItem(LEGACY_SAVE_KEY_V2) || localStorage.getItem(LEGACY_SAVE_KEY) || localStorage.getItem(LEGACY_BACKUP_SAVE_KEY); } catch (_) {}
  }
  if (!raw) return 'Noch nicht begonnen';
  try {
    const data = JSON.parse(raw);
    const date = data.savedAt ? new Date(data.savedAt) : null;
    return date && !Number.isNaN(date.getTime())
      ? `Gespeichert: ${date.toLocaleString('de-DE')}`
      : 'Spielstand vorhanden';
  } catch (_) { return 'Spielstand vorhanden'; }
}

function refreshSaveSlotMenu() {
  document.querySelectorAll('[data-save-slot]').forEach(button => {
    const slot = Number(button.dataset.saveSlot);
    const active = slot === activeSaveSlot;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
    const status = button.querySelector('.save-slot-status');
    if (status) status.textContent = getSaveSlotSummary(slot);
    const current = button.querySelector('.save-slot-current');
    if (current) current.hidden = !active;
  });
  const title = document.querySelector('#active-save-slot-title');
  if (title) title.textContent = `Aktiver Speicherplatz: ${activeSaveSlot}`;
}

function selectSaveSlot(slot) {
  const next = Number(slot) === 2 ? 2 : 1;
  if (next === activeSaveSlot) {
    showSaveStatus(`Speicherplatz ${next} ist bereits aktiv.`);
    return;
  }
  // Vor dem Wechsel den bisherigen Slot sichern. Der andere Slot wird erst
  // nach dem Neuladen geladen und kann daher keine Daten überschreiben.
  if (saveGame(false) === false) return;
  try {
    localStorage.setItem(ACTIVE_SAVE_SLOT_KEY, String(next));
    location.reload();
  } catch (error) {
    console.error('Speicherplatzwechsel fehlgeschlagen:', error);
    showSaveStatus('Speicherplatz konnte nicht gewechselt werden.', false);
  }
}

function restartGame() {
  // Nur den aktuell ausgewählten Slot löschen; der andere bleibt unangetastet.
  restartingGame = true;
  const keys = getSaveSlotKeys();
  try {
    localStorage.removeItem(keys.save);
    localStorage.removeItem(keys.backup);
    // Alte Einzel-Speicher nur dann entfernen, wenn Slot 1 zurückgesetzt wird.
    if (activeSaveSlot === 1) {
      localStorage.removeItem(LEGACY_SAVE_KEY_V2);
      localStorage.removeItem(LEGACY_SAVE_KEY);
      localStorage.removeItem(LEGACY_BACKUP_SAVE_KEY);
    }
  } catch (error) {
    console.error('Spielstand konnte nicht vollständig gelöscht werden:', error);
  }
  location.reload();
}

function setupSaveMenu() {
  const toggle = document.querySelector('#save-menu-button');
  const close = document.querySelector('#save-menu-close');
  const restart = document.querySelector('#restart-game');
  if (!toggle) return;

  toggle.addEventListener('click', () => {
    saveMenu.hidden = !saveMenu.hidden;
    const mainMenu=document.querySelector('#main-menu'); if(!saveMenu.hidden && mainMenu) mainMenu.hidden=true;
    if (!saveMenu.hidden) {
      showSaveStatus('');
      refreshSaveSlotMenu();
    }
  });
  close.addEventListener('click', () => { saveMenu.hidden = true; });
  document.querySelectorAll('[data-save-slot]').forEach(button => {
    button.addEventListener('click', () => selectSaveSlot(button.dataset.saveSlot));
  });
  restart.addEventListener('click', () => {
    if (confirm(`Spielstand ${activeSaveSlot} wirklich neu starten? Nur dieser Speicherplatz wird gelöscht.`)) restartGame();
  });
}

function rocketBodyPoint(id) {
  // Asteroiden werden ausschließlich durch renderAsteroidVisuals()
  // im festgelegten Gürtel (420–640 px ab Sonnenmitte) dargestellt.
  const angles = { sun: 0, mercury: 25, venus: 150, earth: 250, mars: 70, ceres: 90, jupiter: 145, saturn: 200, uranus: 35, neptune: 275, pluto: 230, nivaris: 320, io: 315, europa: 235 };
  if (id === 'sun') return { x: 530, y: 530 };
  if (id === 'luna') {
    const earth = rocketBodyPoint('earth');
    const a = 225 * Math.PI / 180;
    return {
      x: earth.x + Math.cos(a) * Number(bodies.luna.moonOrbit || 55),
      y: earth.y + Math.sin(a) * Number(bodies.luna.moonOrbit || 55)
    };
  }
  const radius = Number(bodies[id]?.orbit || 0) / 2;
  const a = (angles[id] || 0) * Math.PI / 180;
  return { x: 530 + Math.cos(a) * radius, y: 530 + Math.sin(a) * radius };
}

function rocketOrbitPoint(id) {
  const p = rocketBodyPoint(id);
  if (id === 'sun') return p;
  const a = id === 'luna' ? 225 * Math.PI / 180 : (({ mercury:25, venus:150, earth:250, mars:70, jupiter:145, europa:235, neptune:210, pluto:230, ceres:90 }[id] || 0) * Math.PI / 180);
  const offset = id === 'luna' ? 28 : Math.max(34, Number(bodies[id]?.className === 'jupiter' ? 42 : 30));
  return { x: p.x + Math.cos(a) * offset, y: p.y + Math.sin(a) * offset };
}

function updateRocketVisuals(now = gameNow()) {
  // Keine Fluglinien oder beweglichen Raketenmarker mehr zeichnen.
  // Stattdessen zeigen kleine Symbole direkt an den Planeten den Raketenstatus.
  const statusByBody = new Map();
  const missionsByBody = new Map();
  const addRocket = (bodyId, rocket) => {
    if (!bodies[bodyId] || bodyId === 'sun') return;
    if (!statusByBody.has(bodyId)) statusByBody.set(bodyId, []);
    statusByBody.get(bodyId).push(rocket);
  };
  for (const rocket of rockets) {
    if (!rocket || rocket.status === 'returned') continue;
    if (rocket.status === 'returning') {
      addRocket(rocket.fromReturn || rocket.to, rocket);
      addRocket(rocket.to, rocket);
    } else {
      // Auch gelandete Raketen und Raketen, die im Orbit warten, bleiben sichtbar.
      addRocket(rocket.from, rocket);
      addRocket(rocket.to, rocket);
    }
  }
  for (const mission of orbitMissions) {
    if (!mission || mission.status === 'paused') continue;
    for (const bodyId of [mission.source, mission.destination]) {
      if (!bodies[bodyId] || bodyId === 'sun') continue;
      if (!missionsByBody.has(bodyId)) missionsByBody.set(bodyId, []);
      missionsByBody.get(bodyId).push(mission);
    }
  }
  for (const [bodyId, body] of Object.entries(bodies)) {
    if (bodyId === 'sun') continue;
    const element = document.querySelector(`[data-body-id="${bodyId}"]`);
    if (!element) continue;
    let rocketBadge = element.querySelector(':scope > .rocket-status-indicator');
    const activeRockets = statusByBody.get(bodyId) || [];
    if (activeRockets.length) {
      if (!rocketBadge) {
        rocketBadge = document.createElement('span');
        rocketBadge.className = 'rocket-status-indicator';
        rocketBadge.setAttribute('aria-hidden', 'true');
        element.appendChild(rocketBadge);
      }
      rocketBadge.textContent = activeRockets.length > 1 ? `🚀${activeRockets.length}` : '🚀';
      rocketBadge.title = `${activeRockets.length} aktive ${activeRockets.length === 1 ? 'Rakete' : 'Raketen'} an ${body.name} (Flug, Oberfläche oder Orbit)`;
      rocketBadge.setAttribute('aria-label', rocketBadge.title);
    } else if (rocketBadge) rocketBadge.remove();
    let missionBadge = element.querySelector(':scope > .cyclic-mission-indicator');
    const activeMissions = missionsByBody.get(bodyId) || [];
    if (activeMissions.length) {
      if (!missionBadge) {
        missionBadge = document.createElement('span');
        missionBadge.className = 'cyclic-mission-indicator';
        missionBadge.setAttribute('aria-hidden', 'true');
        element.appendChild(missionBadge);
      }
      missionBadge.textContent = '∞';
      missionBadge.title = `${activeMissions.length} aktive zyklische ${activeMissions.length === 1 ? 'Mission' : 'Missionen'} mit ${body.name}`;
      missionBadge.setAttribute('aria-label', missionBadge.title);
    } else if (missionBadge) missionBadge.remove();
  }
}

function hasSurfaceBuildings(bodyId) {
  // Erde: state.buildings; andere Himmelskörper: bodies[id].buildings.
  const buildings = bodyId === 'earth' ? state.buildings : bodies[bodyId]?.buildings;
  if (!buildings || typeof buildings !== 'object') return false;
  return Object.values(buildings).some(count => Number(count) > 0);
}

function renderAsteroidVisuals() {
  if (!solarSystem || activeSolarSystemId !== 'system1') return;
  solarSystem.querySelectorAll('.solar-asteroid').forEach(node => node.remove());
  const orders = ensureResearchOrders();
  if (!orders.completed.skyObservation) return;
  const now = gameNow();
  const active = orders.discoveredAsteroids.filter(a => !a.vanished && Number(a.expiresAt) > now);
  const center = 1050;
  // Jeder Asteroid erhält seine feste Position ausschließlich aus seiner Nummer.
  // Dadurch bleibt er auch nach einem Neuaufbau der Ansicht am selben Ort.
  // Die Position liegt immer zwischen 420 und 640 px von der Sonnenmitte entfernt.
  active.forEach(asteroid => {
    const asteroidNumber = Math.max(1, Math.floor(Number(asteroid.number) || 1));
    const angle = ((asteroidNumber * 137.508) % 360) * Math.PI / 180;
    const radius = 420 + ((asteroidNumber * 37) % 221);
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = 'solar-asteroid';
    marker.style.left = `${center + Math.cos(angle) * radius}px`;
    marker.style.top = `${center + Math.sin(angle) * radius}px`;
    marker.textContent = asteroidTypeByKey(asteroid.typeKey).icon || '☄️';
    marker.title = `${asteroid.name} · ${asteroidTypeByKey(asteroid.typeKey).name}`;
    marker.setAttribute('aria-label', marker.title);
    marker.addEventListener('click', event => {
      event.stopPropagation();
      const type = asteroidTypeByKey(asteroid.typeKey);
      infoPanel.innerHTML = `<h2>☄️ ${asteroid.name}</h2><div class="stat"><span>Typ</span><strong>${type.name}</strong></div><div class="stat"><span>Verbleibende Zeit</span><strong>${formatResearchTime(Math.max(0, Math.ceil((Number(asteroid.expiresAt) - gameNow()) / 1000)))}</strong></div><p>${formatAsteroidResources(asteroid)}</p><p class="hint">Der Asteroid befindet sich im äußeren Asteroidengürtel. Details und Minerraketen findest du unter „Asteroidenabbau“.</p>`;
    });
    solarSystem.appendChild(marker);
  });
}

// Umlaufwinkel bleiben bei jedem Neuaufbau der Ansicht erhalten.
let solarOrbitAngles = null;
// Umlaufwinkel von Sonnensystem 2 bleiben auch bei einem Neuaufbau der
// Planetenansicht erhalten (z. B. nach dem Anklicken eines Planeten).
let system2OrbitAngles = null;
// Umlaufwinkel des nicht anklickbaren Sterns HD-OLIK in Sonnensystem 3.
let system3HdOlikAngle = -Math.PI / 2;
let system3MelMirAngle = -Math.PI / 2;
let system3FeurethoxAngle = 0;
let system3IretopinAngle = Math.PI / 2;
let system3HdMicKar78Angle = Math.PI / 4;

function renderSystem() {
  // Scrollpositionen vor dem DOM-Neuaufbau sichern. Auf Mobilgeräten kann
  // sonst beim Bauen sowohl das Gebäudemenü als auch die Seite nach oben springen.
  const previousPageScrollX = window.scrollX || 0;
  const previousPageScrollY = window.scrollY || 0;
  const previousBuildMenu = document.querySelector('.planet-build-menu');
  if (previousBuildMenu) {
    const openCategory = previousBuildMenu.querySelector('.building-category-toggle[aria-expanded="true"]');
    if (openCategory) activeBuildingCategoryTitle = openCategory.querySelector('span')?.textContent || activeBuildingCategoryTitle;
  }
  // Zustand VOR dem Entfernen sichern. Die globale Sicherung dient als Fallback,
  // falls ein anderer UI-Refresh das Menü bereits aus dem DOM genommen hat.
  const liveBuildMenuState = previousBuildMenu ? rememberBuildMenuUiState(previousBuildMenu) : persistentBuildMenuUiState;
  const previousBuildMenuScrollTop = Number(liveBuildMenuState?.scrollTop ?? previousBuildMenu?.scrollTop ?? 0);
  const previousBuildMenuScrollLeft = Number(liveBuildMenuState?.scrollLeft ?? previousBuildMenu?.scrollLeft ?? 0);
  const previousBuildMenuState = liveBuildMenuState ? { ...liveBuildMenuState } : null;
  // Das Menü aus dem gezoomten Sonnensystem herauslösen, damit es im Bildschirm zentriert bleibt.
  if (previousBuildMenu) previousBuildMenu.remove();
  // Im Baumenü die Planeten, ihre Beschriftungen und Umlaufbahnen ausblenden.
  solarSystem.classList.toggle('system2-expanded', activeSolarSystemId === 'system2');
  solarSystem.classList.toggle('system3-expanded', activeSolarSystemId === 'system3');
  // Das Baumenü ist ein eigenständiges Fenster im Dokument und darf das Sonnensystem nicht ausblenden.
  solarSystem.classList.remove('building-menu-open');
  solarSystem.innerHTML = '';
  if (activeSolarSystemId === 'system3') {
    // Sonnensystem 3: schwarze Sternenkarte mit 20 festen Neonsternen und Nox.
    // Die Koordinaten sind deterministisch und ändern sich bei einem Neuaufbau nicht.
    const neonStarPositions = thirdSolarSystem.neonStarPositions;
    neonStarPositions.forEach(([x, y], index) => {
      const star = document.createElement('div');
      star.className = 'system3-neon-star';
      star.setAttribute('aria-hidden', 'true');
      star.style.left = `${x}px`;
      star.style.top = `${y}px`;
      star.style.setProperty('--star-size', `${[3, 4, 5, 3, 6][index % 5]}px`);
      solarSystem.appendChild(star);
    });

    // Asteroidengürtel von 850 bis 980 px Abstand zum Systemzentrum.
    const asteroidBelt = document.createElement('div');
    asteroidBelt.className = 'system3-asteroid-belt';
    asteroidBelt.setAttribute('aria-hidden', 'true');
    solarSystem.appendChild(asteroidBelt);
    for (let i = 0; i < 150; i++) {
      const angle = i * 2.399963229728653;
      const radius = 850 + ((i * 47) % 130);
      const asteroid = document.createElement('i');
      asteroid.className = 'system3-asteroid';
      asteroid.style.left = `calc(50% + ${Math.cos(angle) * radius}px)`;
      asteroid.style.top = `calc(50% + ${Math.sin(angle) * radius}px)`;
      asteroid.style.setProperty('--rock-size', `${1 + (i % 4)}px`);
      asteroid.style.setProperty('--rock-alpha', `${0.35 + (i % 6) * 0.1}`);
      asteroidBelt.appendChild(asteroid);
    }
    [850, 980].forEach((radius, index) => {
      const boundary = document.createElement('div');
      boundary.className = `system3-belt-boundary${index === 0 ? ' system3-belt-boundary-inner' : ' system3-belt-boundary-outer'}`;
      boundary.style.width = `${radius * 2}px`;
      boundary.style.height = `${radius * 2}px`;
      boundary.setAttribute('aria-hidden', 'true');
      solarSystem.appendChild(boundary);
    });

    // Feurethox und Iretopin: eigene Umlaufbahnen und dieselbe Entdeckungslogik
    // wie die übrigen unentdeckten Planeten. Die Größen auf der Karte sind 35 bzw. 40 px.
    const system3NewPlanets = [
      { id: 'feurethox', radius: 15, speed: 10, angleKey: 'feurethox', size: 35 },
      { id: 'iretopin', radius: 90, speed: 15, angleKey: 'iretopin', size: 40 },
      { id: 'hd-mic-kar-78', radius: 310, speed: 95, angleKey: 'hd-mic-kar-78', size: 46 }
    ];
    const system3PlanetAnimations = [];
    system3NewPlanets.forEach(config => {
      const body = bodies[config.id];
      const orbit = document.createElement('div');
      orbit.className = `system3-planet-orbit system3-${config.id}-orbit`;
      orbit.style.width = `${config.radius * 2}px`;
      orbit.style.height = `${config.radius * 2}px`;
      solarSystem.appendChild(orbit);
      const planet = document.createElement('button');
      planet.type = 'button';
      const discovered = isPlanetDiscovered(body.id);
      planet.className = `body ${body.className}${discovered ? '' : ' planet-undiscovered'}`;
      planet.style.width = `${config.size}px`;
      planet.style.height = `${config.size}px`;
      planet.setAttribute('aria-label', body.name);
      planet.title = discovered ? body.name : `${body.name} · noch nicht entdeckt (${Math.max(0, Number(body.explorationProgress) || 0).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %)`;
      const label = document.createElement('span');
      label.className = 'body-label';
      label.textContent = body.name;
      planet.appendChild(label);
      planet.addEventListener('click', () => {
        state.selected = body.id;
        state.viewMode = 'orbit';
        state.buildMenuOpen = false;
        renderSystem();
        renderInfo();
      });
      solarSystem.appendChild(planet);
      system3PlanetAnimations.push({ config, planet, previous: null });
    });
    const animateSystem3NewPlanets = timestamp => {
      if (!solarSystem.isConnected) return;
      system3PlanetAnimations.forEach(item => {
        if (item.previous !== null) {
          const dt = Math.min(0.1, (timestamp - item.previous) / 1000);
          const angleKey = item.config.angleKey;
          if (angleKey === 'feurethox') system3FeurethoxAngle += (item.config.speed / item.config.radius) * dt;
          else if (angleKey === 'iretopin') system3IretopinAngle += (item.config.speed / item.config.radius) * dt;
          else system3HdMicKar78Angle += (item.config.speed / item.config.radius) * dt;
        }
        const angle = item.config.angleKey === 'feurethox' ? system3FeurethoxAngle : item.config.angleKey === 'iretopin' ? system3IretopinAngle : system3HdMicKar78Angle;
        item.planet.style.left = `calc(50% + ${Math.cos(angle) * item.config.radius}px)`;
        item.planet.style.top = `calc(50% + ${Math.sin(angle) * item.config.radius}px)`;
        item.previous = timestamp;
      });
      requestAnimationFrame(animateSystem3NewPlanets);
    };
    requestAnimationFrame(animateSystem3NewPlanets);

    // Nox liegt exakt 1.000 px vom Mittelpunkt entfernt. Der Ring markiert
    // seine Umlaufbahn; der Planet selbst trägt zusätzlich seinen Neonring.
    const noxOrbit = document.createElement('div');
    noxOrbit.className = 'system3-nox-orbit';
    noxOrbit.setAttribute('aria-hidden', 'true');
    solarSystem.appendChild(noxOrbit);

    // HD-OLIK: nicht anklickbarer Leuchtstern auf einer Umlaufbahn mit 820 px Radius.
    const hdOlikOrbit = document.createElement('div');
    hdOlikOrbit.className = 'system3-hd-olik-orbit';
    hdOlikOrbit.setAttribute('aria-hidden', 'true');
    solarSystem.appendChild(hdOlikOrbit);

    const hdOlikLight = document.createElement('div');
    hdOlikLight.className = 'system3-hd-olik-light';
    hdOlikLight.setAttribute('aria-hidden', 'true');
    solarSystem.appendChild(hdOlikLight);

    const hdOlik = document.createElement('div');
    hdOlik.className = 'system3-hd-olik-star';
    hdOlik.setAttribute('aria-hidden', 'true');
    hdOlik.title = 'HD-OLIK';
    const hdOlikLabel = document.createElement('span');
    hdOlikLabel.className = 'system3-hd-olik-label';
    hdOlikLabel.textContent = 'HD-OLIK';
    hdOlik.appendChild(hdOlikLabel);
    solarSystem.appendChild(hdOlik);

    // 85 px/s tangentiale Geschwindigkeit auf der 820-px-Bahn.
    let previousHdOlikFrameTime = null;
    const animateHdOlik = (timestamp) => {
      if (!solarSystem.isConnected || !hdOlik.isConnected || !hdOlikLight.isConnected) return;
      if (previousHdOlikFrameTime !== null) {
        const deltaSeconds = Math.min(0.1, (timestamp - previousHdOlikFrameTime) / 1000);
        system3HdOlikAngle += (85 / 820) * deltaSeconds;
      }
      const x = Math.cos(system3HdOlikAngle) * 820;
      const y = Math.sin(system3HdOlikAngle) * 820;
      hdOlik.style.left = `calc(50% + ${x}px)`;
      hdOlik.style.top = `calc(50% + ${y}px)`;
      hdOlikLight.style.left = `calc(50% + ${x}px)`;
      hdOlikLight.style.top = `calc(50% + ${y}px)`;
      previousHdOlikFrameTime = timestamp;
      requestAnimationFrame(animateHdOlik);
    };
    requestAnimationFrame(animateHdOlik);

    // Mel-Mir: mystischer Alienplanet auf 540 px Umlaufbahn, 60 px/s.
    const melMirOrbit = document.createElement('div');
    melMirOrbit.className = 'system3-mel-mir-orbit';
    melMirOrbit.setAttribute('aria-hidden', 'true');
    solarSystem.appendChild(melMirOrbit);

    const melMir = bodies['mel-mir'];
    const melMirPlanet = document.createElement('button');
    melMirPlanet.type = 'button';
    const melMirDiscovered = isPlanetDiscovered('mel-mir');
    melMirPlanet.className = `body mel-mir${melMirDiscovered ? '' : ' planet-undiscovered'}`;
    melMirPlanet.setAttribute('aria-label', 'Mel-Mir');
    melMirPlanet.title = melMirDiscovered ? 'Mel-Mir' : `Mel-Mir · noch nicht entdeckt (${Math.max(0, Number(melMir.explorationProgress) || 0).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %)`;
    const melMirLabel = document.createElement('span');
    melMirLabel.className = 'body-label';
    melMirLabel.textContent = 'Mel-Mir';
    melMirPlanet.appendChild(melMirLabel);
    melMirPlanet.addEventListener('click', () => {
      state.selected = 'mel-mir';
      state.viewMode = 'orbit';
      state.buildMenuOpen = false;
      renderSystem();
      renderInfo();
    });
    solarSystem.appendChild(melMirPlanet);

    let previousMelMirFrameTime = null;
    const animateMelMir = (timestamp) => {
      if (!solarSystem.isConnected || !melMirPlanet.isConnected) return;
      if (previousMelMirFrameTime !== null) {
        const deltaSeconds = Math.min(0.1, (timestamp - previousMelMirFrameTime) / 1000);
        system3MelMirAngle += (60 / 540) * deltaSeconds;
      }
      const x = Math.cos(system3MelMirAngle) * 540;
      const y = Math.sin(system3MelMirAngle) * 540;
      melMirPlanet.style.left = `calc(50% + ${x}px)`;
      melMirPlanet.style.top = `calc(50% + ${y}px)`;
      previousMelMirFrameTime = timestamp;
      requestAnimationFrame(animateMelMir);
    };
    requestAnimationFrame(animateMelMir);

    const nox = bodies.nox;
    const noxPlanet = document.createElement('button');
    noxPlanet.type = 'button';
    const noxDiscovered = isPlanetDiscovered('nox');
    noxPlanet.className = `body nox${noxDiscovered ? '' : ' planet-undiscovered'}`;
    noxPlanet.setAttribute('aria-label', 'Nox');
    noxPlanet.title = noxDiscovered ? 'Nox' : `Nox · noch nicht entdeckt (${Math.max(0, Number(nox.explorationProgress) || 0).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %)`;
    noxPlanet.style.left = 'calc(50% + 1000px)';
    noxPlanet.style.top = '50%';
    const noxPlanetRing = document.createElement('span');
    noxPlanetRing.className = 'nox-planet-ring';
    noxPlanetRing.setAttribute('aria-hidden', 'true');
    noxPlanet.appendChild(noxPlanetRing);
    const noxLabel = document.createElement('span');
    noxLabel.className = 'body-label';
    noxLabel.textContent = 'Nox';
    noxPlanet.appendChild(noxLabel);
    noxPlanet.addEventListener('click', () => {
      state.selected = 'nox';
      state.viewMode = 'orbit';
      state.buildMenuOpen = false;
      renderSystem();
      renderInfo();
    });
    solarSystem.appendChild(noxPlanet);

    const buildMenuTriggerButton = document.querySelector('#open-build-menu-button');
    if (buildMenuTriggerButton) {
      const selectedPlanetId = thirdSolarSystem.bodies.some(body => body.id === state.selected) ? state.selected : 'nox';
      const selectedPlanetDiscovered = isPlanetDiscovered(selectedPlanetId);
      buildMenuTriggerButton.disabled = !selectedPlanetDiscovered;
      buildMenuTriggerButton.textContent = selectedPlanetDiscovered ? '🏗️ Gebäudeübersicht öffnen' : `🔒 ${bodies[selectedPlanetId].name} muss zuerst entdeckt werden`;
    }
    infoPanel.innerHTML = '<h2>🌌 Sonnensystem 3</h2><p class="hint">Ein bislang unerforschtes Sternensystem. Feurethox, Iretopin, Nox und Mel-Mir sind bislang unerforscht. Stationiere Erkundungssatelliten, um die Planeten freizuschalten.</p>';
    updateSolarSystemSelector();
    return;
  }
  if (activeSolarSystemId === 'system2') {
    solarSystem.classList.remove('building-menu-open');
    // Der äußere statische Asteroidengürtel bleibt in Sonnensystem 2 erhalten.
    // Der innere Gürtel von 350 bis 450 px wurde gemäß Vorgabe entfernt.
    const system2BeltDefinitions = [
      { inner: 700, outer: 850, name: 'Äußerer Asteroidengürtel' }
    ];
    system2BeltDefinitions.forEach((definition, beltIndex) => {
      const belt = document.createElement('div');
      belt.className = 'system2-asteroid-belt';
      belt.setAttribute('aria-label', definition.name);
      belt.setAttribute('aria-hidden', 'true');
      belt.style.setProperty('--belt-inner', `${definition.inner}px`);
      belt.style.setProperty('--belt-outer', `${definition.outer}px`);
      for (let i = 0; i < 50; i++) {
        const star = document.createElement('span');
        star.className = 'system2-asteroid-star';
        const angle = ((i * 137.507764) + beltIndex * 19) * Math.PI / 180;
        const fraction = ((i * 37 + beltIndex * 13) % 100) / 100;
        const radius = definition.inner + fraction * (definition.outer - definition.inner);
        const size = [2, 2.5, 3, 4, 5][(i * 7 + beltIndex * 3) % 5];
        star.style.left = `calc(50% + ${Math.cos(angle) * radius}px)`;
        star.style.top = `calc(50% + ${Math.sin(angle) * radius}px)`;
        star.style.width = `${size}px`;
        star.style.height = `${size}px`;
        belt.appendChild(star);
      }
      solarSystem.appendChild(belt);
    });

    // Elyndra ersetzt den bisherigen Mittelpunkt-Stern und bleibt fest im Zentrum.
    const renderedSystem2OrbitRadii = new Set();
    // Alle beweglichen Planeten in Sonnensystem 2 werden in einer gemeinsamen
    // Animationsschleife aktualisiert. Die Geschwindigkeiten sind tangentiale
    // Geschwindigkeiten in Pixeln pro Sekunde, exakt nach der Nutzertabelle.
    const system2AnimatedBodies = [];
    // Organbisa: zusätzlicher Stern auf einer kreisförmigen Bahn (ohne sichtbare Orbitlinie).
    // Die Beleuchtung reicht 300 px um den Sternmittelpunkt.
    const organbisa = document.createElement('div');
    organbisa.className = 'organbisa-star';
    organbisa.setAttribute('aria-label', 'Organbisa');
    organbisa.title = 'Organbisa';
    const organbisaLabel = document.createElement('span');
    organbisaLabel.className = 'organbisa-label';
    organbisaLabel.textContent = 'Organbisa';
    organbisa.appendChild(organbisaLabel);
    const organbisaInitialAngle = 0;
    const organbisaOrbitRadius = 500;
    organbisa.style.left = `calc(50% + ${Math.cos(organbisaInitialAngle) * organbisaOrbitRadius}px)`;
    organbisa.style.top = `calc(50% + ${Math.sin(organbisaInitialAngle) * organbisaOrbitRadius}px)`;
    solarSystem.appendChild(organbisa);
    system2AnimatedBodies.push({
      id: 'organbisa',
      element: organbisa,
      orbitRadius: organbisaOrbitRadius,
      speed: 55,
      angle: organbisaInitialAngle
    });

    const system2OrbitSpeeds = {
      noxaris: 40,
      pyrophor: 40,
      themepatin: 35,
      rethroxid: 35,
      verdantia: 25,
      terogoda: 10,
      terragosil: 10,
      'hd-bdr-048': 70
    };
    const system2InitialAngles = {
      themepatin: 145,
      rethroxid: 325,
      noxaris: 230,
      pyrophor: 50,
      verdantia: 50,
      terogoda: 230,
      terragosil: 328,
      'hd-bdr-048': 18
    };
    if (!system2OrbitAngles) {
      system2OrbitAngles = Object.fromEntries(
        Object.entries(system2InitialAngles).map(([id, degrees]) => [id, degrees * Math.PI / 180])
      );
    }
    futureSolarSystem.bodies.forEach((body, index) => {
      if (body.id === 'elyndra') {
        const planet = document.createElement('button');
        planet.type = 'button';
        const discovered = isPlanetDiscovered(body.id);
        planet.className = `body ${body.className}${discovered ? '' : ' planet-undiscovered'}`;
        planet.setAttribute('aria-label', body.name);
        planet.title = discovered ? `${body.name} · langsame Eigenrotation` : `${body.name} · noch nicht entdeckt (${Math.max(0, Number(body.explorationProgress) || 0).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %)`;
        planet.style.left = '50%';
        planet.style.top = '50%';
        const label = document.createElement('span');
        label.className = 'body-label';
        label.textContent = body.name;
        planet.appendChild(label);
        planet.addEventListener('click', () => {
          state.selected = body.id;
          state.viewMode = 'surface';
          state.buildMenuOpen = false;
          renderSystem();
          renderInfo();
        });
        solarSystem.appendChild(planet);
        return;
      }
      const radiusKey = String(body.orbit);
      if (body.orbit > 0 && !renderedSystem2OrbitRadii.has(radiusKey)) {
        renderedSystem2OrbitRadii.add(radiusKey);
        const orbit = document.createElement('div');
        orbit.className = `orbit ${body.className}-orbit`;
        orbit.dataset.orbitFor = body.id;
        // orbit ist der echte Abstand vom Mittelpunkt (Radius), nicht der Durchmesser.
        orbit.style.width = `${body.orbit * 2}px`;
        orbit.style.height = `${body.orbit * 2}px`;
        solarSystem.appendChild(orbit);
      }

      // Rethroxid teilt sich Themepatins Umlaufbahn, liegt aber genau auf der Gegenseite.
      const angle = system2OrbitAngles[body.id] ??
        ((system2InitialAngles[body.id] ?? 230) * Math.PI / 180);
      const planet = document.createElement('button');
      planet.type = 'button';
      const discovered = isPlanetDiscovered(body.id);
      planet.className = `body ${body.className}${discovered ? '' : ' planet-undiscovered'}`;
      planet.setAttribute('aria-label', body.name);
      planet.title = discovered ? body.name : `${body.name} · noch nicht entdeckt (${Math.max(0, Number(body.explorationProgress) || 0).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %)`;
      // Planetenposition exakt auf dem vorgegebenen Radius platzieren.
      planet.style.left = `calc(50% + ${Math.cos(angle) * body.orbit}px)`;
      planet.style.top = `calc(50% + ${Math.sin(angle) * body.orbit}px)`;
      const label = document.createElement('span');
      label.className = 'body-label';
      label.textContent = body.name;
      planet.appendChild(label);
      planet.addEventListener('click', () => {
        state.selected = body.id;
        state.viewMode = body.hasSurface === false ? (body.hasOrbitView === false ? 'surface' : 'orbit') : 'surface';
        state.buildMenuOpen = false;
        renderSystem();
        renderInfo();
      });
      solarSystem.appendChild(planet);
      if (system2OrbitSpeeds[body.id]) {
        system2AnimatedBodies.push({
          id: body.id,
          element: planet,
          orbitRadius: Number(body.orbit),
          speed: system2OrbitSpeeds[body.id],
          angle
        });
      }
    });

    // Eine gemeinsame requestAnimationFrame-Schleife für alle Planeten in System 2.
    // Elyndra bleibt fest im Zentrum; die Planeten behalten ihre vorgegebenen Radien.
    let previousSystem2FrameTime = null;
    const animateSystem2 = (timestamp) => {
      if (!solarSystem.isConnected || !system2AnimatedBodies.some(item => item.element.isConnected)) return;

      // Während Pinch-Zoom oder Kartenverschieben pausieren die Planeten.
      // Die Zeitbasis wird laufend nachgeführt, damit es danach keinen Sprung gibt.
      const isInteracting = solarSystem.classList.contains('is-zooming') ||
        solarSystem.classList.contains('is-panning');
      if (previousSystem2FrameTime !== null && !isInteracting) {
        const deltaSeconds = (timestamp - previousSystem2FrameTime) / 1000;
        for (const item of system2AnimatedBodies) {
          if (!item.element.isConnected) continue;
          item.angle += (item.speed / item.orbitRadius) * deltaSeconds;
          system2OrbitAngles[item.id] = item.angle;
          item.element.style.left = `calc(50% + ${Math.cos(item.angle) * item.orbitRadius}px)`;
          item.element.style.top = `calc(50% + ${Math.sin(item.angle) * item.orbitRadius}px)`;
        }
      }

      previousSystem2FrameTime = timestamp;
      requestAnimationFrame(animateSystem2);
    };
    if (system2AnimatedBodies.length) requestAnimationFrame(animateSystem2);

    const buildMenuTriggerButton = document.querySelector('#open-build-menu-button');
    if (buildMenuTriggerButton) { buildMenuTriggerButton.disabled = true; buildMenuTriggerButton.textContent = '🔒 Sonnensystem 2 ist noch nicht erschlossen'; }
    infoPanel.innerHTML = `<h2>🌌 Sonnensystem 2</h2><p class="hint">Ein bislang unerforschtes System mit acht Himmelskörpern. Wähle einen Himmelskörper aus, um seine Planetenkarte und Rohstoffe zu sehen.</p><p>Wähle einen Planeten aus, um mehr über seine Rohstoffe zu erfahren.</p>`;
  updateSolarSystemSelector();
    return;
  }
  updateSolarSystemSelector();
  const buildMenuTriggerButton = document.querySelector('#open-build-menu-button');
  if (buildButton && state.selected !== 'sun') { buildMenuTriggerButton.disabled = false; buildMenuTriggerButton.textContent = '🏗️ Gebäudeübersicht öffnen'; }
  // Jeder Planet erhält genau eine eigene Sonnenumlaufbahn.
  // Der Bahndurchmesser entspricht dem orbit-Wert; die Planetenposition
  // liegt auf dem dazugehörigen Radius orbit / 2.
  // Ausschließlich die Umlaufbahnen der tatsächlich vorhandenen Planeten anzeigen.
  // Luna hat keine zusätzliche Bahn: Sie nutzt exakt die Umlaufbahn der Erde.
  // Asteroidengürtel zwischen Jupiter und Saturn: 90 px breite Zone mit roten Innen- und Außenkanten.
  const asteroidBelt = document.createElement('div');
  asteroidBelt.className = 'asteroid-belt';
  asteroidBelt.setAttribute('aria-label', 'Asteroidengürtel');

  // Gasnebel bleiben als statische Dekoration erhalten. Sie laufen nicht mehr
  // permanent in CSS-Animationen und verursachen dadurch weniger Compositing-Arbeit.
  const nebulaGreen = document.createElement('div');
  nebulaGreen.className = 'asteroid-nebula asteroid-nebula-green';
  nebulaGreen.setAttribute('aria-hidden', 'true');
  asteroidBelt.appendChild(nebulaGreen);

  const nebulaViolet = document.createElement('div');
  nebulaViolet.className = 'asteroid-nebula asteroid-nebula-violet';
  nebulaViolet.setAttribute('aria-hidden', 'true');
  asteroidBelt.appendChild(nebulaViolet);

  // Die 360 Asteroiden werden einmalig in eine Canvas-Fläche gezeichnet,
  // statt 360 einzelne DOM-Elemente zu erzeugen. Positionen, Größen und
  // Verteilung entsprechen weiterhin dem bisherigen Ring (Radius 420–640 px).
  const beltCanvas = document.createElement('canvas');
  beltCanvas.className = 'asteroid-belt-canvas';
  beltCanvas.width = 1280;
  beltCanvas.height = 1280;
  beltCanvas.setAttribute('aria-hidden', 'true');
  const beltContext = beltCanvas.getContext('2d');
  if (beltContext) {
    const beltCenter = 640;
    const beltInnerRadius = 420;
    const beltOuterRadius = 640;
    for (let i = 0; i < 360; i++) {
      const angle = (i * 137.507764) * Math.PI / 180;
      const radius = beltInnerRadius + ((i * 137) % (beltOuterRadius - beltInnerRadius + 1));
      const size = 1 + ((i * 7) % 4) * 0.55;
      const opacity = 0.38 + ((i * 13) % 60) / 100;
      const x = beltCenter + Math.cos(angle) * radius;
      const y = beltCenter + Math.sin(angle) * radius;
      const gradient = beltContext.createRadialGradient(x, y, 0, x, y, size / 2);
      gradient.addColorStop(0, `rgba(255,176,154,${opacity})`);
      gradient.addColorStop(0.38, `rgba(217,75,53,${opacity * 0.95})`);
      gradient.addColorStop(0.72, `rgba(143,36,29,${opacity * 0.8})`);
      gradient.addColorStop(1, 'rgba(110,24,20,0)');
      beltContext.fillStyle = gradient;
      beltContext.shadowColor = `rgba(255,75,48,${opacity * 0.75})`;
      beltContext.shadowBlur = 4;
      beltContext.beginPath();
      beltContext.arc(x, y, size / 2, 0, Math.PI * 2);
      beltContext.fill();
    }
  }
  asteroidBelt.appendChild(beltCanvas);
  solarSystem.appendChild(asteroidBelt);

  const system2BodyIds = new Set(futureSolarSystem.bodies.map(body => body.id));
  Object.entries(bodies).forEach(([id, body]) => {
    if (system2BodyIds.has(id) || id === 'nox' || id === 'sun' || id === 'luna' || body.sharedOrbitWith || !(body.orbit > 0)) return;
    const orbitRadius = Number(body.orbit) / 2;
    // Alle Planetenbahnen werden exakt nach dem Radius der Abstandstabelle gezeichnet.
    // Jupiter liegt bei 410 px knapp innerhalb des Gürtels; Saturn bei 670 px außerhalb.
    const orbit = document.createElement('div');
    orbit.className = 'orbit';
    orbit.dataset.orbitFor = id;
    orbit.style.width = `${body.orbit}px`;
    orbit.style.height = `${body.orbit}px`;
    solarSystem.appendChild(orbit);
  });

  const initialAngles = { sun: 0, mercury: 25, venus: 150, earth: 250, mars: 70, ceres: 90, jupiter: 145, saturn: 200, uranus: 35, neptune: 275, pluto: 230, nivaris: 320, io: 315, europa: 235 };
  if (!solarOrbitAngles) {
    solarOrbitAngles = Object.fromEntries(Object.entries(initialAngles).map(([id, degrees]) => [id, degrees * Math.PI / 180]));
  }
  const angles = solarOrbitAngles;

  // Luna wird als Planetenkörper auf der Erdbahn dargestellt; es gibt keine zusätzliche Mondbahn.
  const earthAngle = angles.earth;
  const earthRadius = bodies.earth.orbit / 2;
  const moon = document.createElement('button');
  moon.className = `body luna${state.selected === 'luna' ? ' selected' : ''}`;
  moon.type = 'button';
  moon.setAttribute('aria-label', 'Luna');
  moon.dataset.bodyId = 'luna';
  moon.title = 'Luna';
  const moonAngle = earthAngle + Math.PI / 2;
  const moonRadius = earthRadius;
  moon.innerHTML = '<span class="body-label">Luna</span>';
  if (hasSurfaceBuildings('luna')) {
    const badge = document.createElement('span');
    badge.className = 'colonized-indicator';
    badge.textContent = '✓';
    badge.setAttribute('aria-label', 'Oberfläche bebaut');
    badge.title = 'Oberfläche bebaut';
    moon.appendChild(badge);
  }
  moon.addEventListener('click', (event) => {
    event.stopPropagation();
    state.selected = 'luna';
    state.buildMenuOpen = false;
    renderSystem();
    renderInfo();
  });
  moon.style.left = `calc(50% + ${Math.cos(moonAngle) * moonRadius}px)`;
  moon.style.top = `calc(50% + ${Math.sin(moonAngle) * moonRadius}px)`;
  solarSystem.appendChild(moon);

  // Alle bewegten Himmelskörper von Sonnensystem 1 werden unten
  // in einer gemeinsamen requestAnimationFrame-Schleife aktualisiert.
  const animatedBodies = [{
    id: 'luna',
    element: moon,
    orbitRadius: moonRadius,
    speed: 7,
    angle: angles.earth + Math.PI / 2
  }];

  const orbitSpeeds = { mercury: 12, venus: 9, earth: 7, mars: 15, ceres: 11, jupiter: 10, europa: 10, saturn: 10, io: 11, uranus: 10, neptune: 12, pluto: 15, nivaris: 19 };

  Object.entries(bodies).forEach(([id, body]) => {
    if (system2BodyIds.has(id) || id === 'nox' || id === 'luna') return;
    const element = document.createElement('button');
    const discovered = isPlanetDiscovered(id);
    element.className = `body ${body.className}${state.selected === id ? ' selected' : ''}${discovered ? '' : ' planet-undiscovered'}${id === 'nivaris' && !state.research?.completed?.nivarisDiscovery ? ' nivaris-black-hole' : ''}`;
    element.dataset.bodyId = id;
    element.type = 'button';
    element.setAttribute('aria-label', body.name);
    element.title = discovered ? body.name : `${body.name} · noch nicht entdeckt (${Math.max(0, Number(body.explorationProgress) || 0).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %) `;
    if (id === 'sun') {
      element.style.left = '50%'; element.style.top = '50%';
    } else {
      const radius = body.orbit / 2;
      const rad = angles[id];
      element.style.left = `calc(50% + ${Math.cos(rad) * radius}px)`;
      element.style.top = `calc(50% + ${Math.sin(rad) * radius}px)`;
    }

    const label = document.createElement('span');
    label.className = 'body-label';
    label.textContent = body.name;
    element.appendChild(label);
    if (id === 'nivaris') element.style.setProperty('--nivaris-reveal', String(nivarisDiscoveryProgress()));
    if (id !== 'sun' && hasSurfaceBuildings(id)) {
      const badge = document.createElement('span');
      badge.className = 'colonized-indicator';
      badge.textContent = '✓';
      badge.setAttribute('aria-label', 'Oberfläche bebaut');
      badge.title = 'Oberfläche bebaut';
      element.appendChild(badge);
    }

    element.addEventListener('click', () => {
      if (id === 'nivaris' && !state.research?.completed?.nivarisDiscovery) return;
      state.selected = id;
      state.buildMenuOpen = false;
      renderSystem();
      renderInfo();
    });
    solarSystem.appendChild(element);

    // Umlaufgeschwindigkeiten gemäß bisheriger Abstandstabelle.
    // Die Elemente werden gesammelt und anschließend gemeinsam animiert.
    if (orbitSpeeds[id]) {
      animatedBodies.push({
        id,
        element,
        orbitRadius: Math.max(1, Number(body.orbit) / 2),
        speed: orbitSpeeds[id],
        angle: angles[id]
      });
    }
  });

  // Eine einzige Animationsschleife für alle Planeten und Luna in Sonnensystem 1.
  // Die bisherige Geschwindigkeit, Startposition und Zoom-Pause bleiben erhalten.
  let previousSolarFrameTime = null;
  const animateSolarSystem = (timestamp) => {
    if (!solarSystem.isConnected || !animatedBodies.some(item => item.element.isConnected)) return;

    const isZooming = solarSystem.classList.contains('is-zooming');
    if (previousSolarFrameTime !== null && !isZooming) {
      const deltaSeconds = (timestamp - previousSolarFrameTime) / 1000;

      // Erst die regulären Planeten bewegen, danach Luna exakt 90 Grad vor der Erde halten.
      for (const item of animatedBodies) {
        if (item.id === 'luna' || !item.element.isConnected) continue;
        item.angle += (item.speed / item.orbitRadius) * deltaSeconds;
        angles[item.id] = item.angle;
        item.element.style.left = `calc(50% + ${Math.cos(item.angle) * item.orbitRadius}px)`;
        item.element.style.top = `calc(50% + ${Math.sin(item.angle) * item.orbitRadius}px)`;
      }

      const earth = animatedBodies.find(item => item.id === 'earth');
      const luna = animatedBodies.find(item => item.id === 'luna');
      if (earth && luna && luna.element.isConnected) {
        luna.angle = earth.angle + Math.PI / 2;
        luna.element.style.left = `calc(50% + ${Math.cos(luna.angle) * luna.orbitRadius}px)`;
        luna.element.style.top = `calc(50% + ${Math.sin(luna.angle) * luna.orbitRadius}px)`;
      }
    }

    previousSolarFrameTime = timestamp;
    requestAnimationFrame(animateSolarSystem);
  };
  requestAnimationFrame(animateSolarSystem);

  renderAsteroidVisuals();

  updateRocketVisuals();

  // Das Baumenü wird über den separaten Button unter der Sonnensystemansicht geöffnet.
  if (state.selected !== 'sun') {
    const menu = document.createElement('div');
    menu.className = 'planet-build-menu';
    // Das Baumenü bleibt als separates Fenster im DOM erhalten. Öffnen und
    // Schließen löst dadurch keinen erneuten Aufbau des Sonnensystems aus.
    menu.hidden = !state.buildMenuOpen;
    // Sofort an den Dokumentkörper hängen: Wenn beim Erzeugen einer Gebäudekarte
    // ein einzelner Datenfehler auftritt, bleibt wenigstens ein sichtbares Fenster
    // statt eines scheinbar wirkungslosen Klicks zurück.
    menu.style.display = 'block';
    menu.style.visibility = 'visible';
    menu.style.opacity = '1';
    menu.innerHTML = `<div class="planet-build-header"><div class="planet-build-title">🏗️ Gebäudeübersicht</div><div class="planet-build-header-actions"><button type="button" class="build-menu-close" aria-label="Gebäudemenü schließen">✕</button></div></div><p class="hint">Gebäudeübersicht wird geladen …</p>`;
    document.body.appendChild(menu);
    try {
    menu.innerHTML = `<div class="planet-build-header"><div class="planet-build-title">🏗️ Gebäude auf ${bodies[state.selected].name}</div><div class="planet-build-header-actions"><button type="button" class="demolition-admin-open">Abrissverwaltung</button><button type="button" class="build-menu-close" id="close-build-menu" aria-label="Gebäudemenü schließen">✕</button></div></div>
      <div class="build-view-switch" role="group" aria-label="Bauort auswählen">
        <div class="build-view-switch-label">📍 WO MÖCHTEST DU BAUEN?</div>
        <div class="build-view-switch-buttons">
          ${hasPlanetSurface(state.selected) ? `<button type="button" class="build-view-btn ${state.viewMode === 'surface' ? 'active' : ''}" data-build-view="surface">🌍 OBERFLÄCHE</button>` : ''}
          <button type="button" class="build-view-btn ${state.viewMode === 'orbit' ? 'active' : ''}" data-build-view="orbit">🛰️ ORBIT</button>
        </div>
        <div class="build-view-switch-hint">${state.viewMode === 'orbit' ? 'Orbit-Gebäude werden unten angezeigt.' : 'Oberflächengebäude werden unten angezeigt. Für Orbit-Extraktoren auf ORBIT wechseln.'}</div>
      </div>
      <div class="build-card steelworks-card"><div><strong>🏭 Stahlwerk</strong><small>0,2 t Stahl/s · verbraucht 0,2 t Eisen/s · ${state.selected === 'earth' ? '1. kostenlos · 2. und 3. je 4 t Stahl · ab dem 4. je 20 t Stahl' : 'erstes kostenlos · weitere 20 t Stahl'}</small></div><button class="build-resource" id="build-steelworks-floating" ${(Number(getPlanetStorage(state.selected).steel || 0) >= (state.selected === 'earth' ? (getBuildingsOnPlanet(state.selected).steelworks === 0 ? 0 : getBuildingsOnPlanet(state.selected).steelworks < 3 ? 4 : 20) : (getBuildingsOnPlanet(state.selected).steelworks === 0 ? 0 : 20))) ? '' : 'disabled'}>Bauen (${getBuildingsOnPlanet(state.selected).steelworks})</button></div>
      ${state.selected === 'earth' && state.viewMode === 'surface' && buildButton('companyHeadquarters')}
      ${buildButton('residentialHouse')}
      ${buildButton('mediumResidentialHouse')}
      ${buildButton('residentialComplex')}
      ${buildButton('habitat')}
      ${state.viewMode === 'surface' ? buildButton('gasCarbonStorage') : ''}
      ${buildButton('stoneQuarry')}
      ${buildButton('buildingMaterialsFactory')}
      ${buildButton('coalMine')}
      ${buildButton('gasPlant')}
      ${buildButton('co2Extraction')}
      ${buildButton('co2ProcessingPlant')}
      ${buildButton('orbitalCo2Extractor')}
      ${buildButton('ironMine')}
      ${buildButton('goldMine')}
      ${buildButton('goldRefinery')}
      ${buildButton('nickelMine')}
      ${buildButton('graphiteMine')}
      ${buildButton('bauxiteMine')}
      ${buildButton('aluminiumOxideRefinery')}
      ${buildButton('aluminiumSmelter')}
      ${buildButton('siliconMine')}
      ${buildButton('germaniumMineI')}
      ${buildButton('lithiumMine')}
      ${buildButton('copperMine')}
      ${buildButton('copperSmelter')}
      ${buildButton('lithiumRefinery')}
      ${buildButton('machineFactory')}
      ${buildButton('glassFactory')}
      ${buildButton('heliumExtractor')}
      ${buildButton('fusionReactor')}
      ${buildButton('gasPowerPlant')}
      ${buildButton('solarPlant')}
      ${buildButton('hydroelectricPlant')}
      ${buildButton('greenhouse')}
      ${buildButton('grainFarmI')}
      ${buildButton('grainFarmII')}
      ${buildButton('domeFarmII')}
      ${buildButton('domeFarm')}
      ${buildButton('industrialBakery')}
      ${buildButton('electronicsWorks')}
      ${buildButton('vineyard')}
      ${buildButton('domeVineyard')}
      ${buildButton('wineFactory')}
      ${buildButton('woodcutter')}
      ${buildButton('forester')}
      ${buildButton('treeNursery')}
      ${buildButton('treeNurseryII')}
      ${buildButton('domeTreeNurseryI')}
      ${buildButton('atmosphereRegulator')}
      ${buildButton('waterElectrolysis')}
      ${buildButton('gasRemoval')}
      ${buildButton('iceMine')}
      ${buildButton('iceProcessingPlant')}
      
      ${buildButton('luxuryFurnitureFactory')}
      ${buildButton('moonBase')}
      ${buildButton('crudeOilPump')}
      ${buildButton('refinery')}
      ${buildButton('uraniumMine')}
      ${state.selected === 'io' && state.viewMode === 'surface' ? buildButton('ioniumMine') : ''}
      ${buildButton('uraniumProcessingPlant')}
      ${buildButton('nuclearFuelPlant')}
      ${buildButton('nuclearReactor')}
      ${buildButton('nuclearReactorII')}
      ${state.viewMode === 'surface' ? buildButton('radioactiveStorageSurface') : ''}
      ${buildButton('megaChipFactory')}
      ${buildButton('megaNanoChipFactory')}
      ${buildButton('chipFactory')}
      ${buildButton('electronicsFactory')}
      ${buildButton('polymerFactory')}
      ${buildButton('rubberFactory')}
      ${buildButton('plasticFactory')}
      ${buildButton('syntheticGraphitePlant')}
      ${buildButton('vehicleFactory')}
      ${buildButton('solarSail')}
      ${state.viewMode === 'orbit' ? buildButton('warmingSail') : ''}
      ${state.selected === 'earth' ? `<div class="build-card research-lab-card"><div><strong>🔬 Forschungslabor</strong><small>Nur auf der Erde · benötigt Baustoffe, Glas und Elektronik · Kostenmengen werden noch festgelegt</small></div><button class="build-resource" id="build-research-lab" ${getBuildingsOnPlanet('earth').researchLab ? 'disabled' : ''}>${getBuildingsOnPlanet('earth').researchLab ? 'Gebaut' : 'Bauen'}</button></div>` : ''}
      ${state.selected === 'earth' && state.viewMode === 'surface' ? buildButton('observatory') : ''}
      <div class="build-card"><div><strong>⚡ Kohlekraftwerk</strong><small>Verbraucht 0,0002 t Kohle/s · 90 t Stahl</small></div><button class="build-resource" id="build-coal-power" ${Number(getPlanetStorage(state.selected).steel || 0) >= 90 ? '' : 'disabled'}>Bauen (${getBuildingsOnPlanet(state.selected).coalPowerPlant})</button></div>
      ${(() => { const mode=state.viewMode==='orbit'?'orbit':'surface'; const body=ensureLiquidTankData(state.selected); const key=liquidTankLocationKey(state.selected,mode); const capacity=liquidTankCapacity(state.selected,mode); const fuel=liquidFuelAmount(state.selected,mode); const pct=capacity>0?Math.min(100,fuel/capacity*100):0; const queued=Number(liquidTankBuildQueue[key]||0)>0; const remaining=queued?Math.max(0,30-(gameNow()-Number(liquidTankBuildStarted[key]||gameNow()))/1000):0; const storage=getLocationStorage(state.selected,mode); const affordable=Number(storage.buildingMaterials||0)>=500&&Number(storage.steel||0)>=500; return `<div class="build-card liquid-tank-card"><div><strong>🛢️ Flüssiglager</strong><small>10.000 Liter Kapazität je Tank · 500 t Baustoffe · 500 t Stahl · 30 Sekunden Bauzeit · keine Forschung · unbegrenzt baubar · ${mode==='orbit'?'Orbit':'Oberfläche'}</small><div class="liquid-tank-summary"><span>${fuel.toLocaleString('de-DE',{maximumFractionDigits:2})} / ${capacity.toLocaleString('de-DE')} L</span><strong>${pct.toFixed(1)} %</strong></div><div class="liquid-tank-progress"><i style="width:${pct}%"></i></div>${queued?`<small>Tank im Bau · noch ${remaining.toFixed(1)} Sekunden</small>`:''}</div><button class="build-resource" data-building="liquidStorage" ${queued||!affordable?'disabled':''}>${queued?'Im Bau':'Tank bauen'}</button></div>`; })()}
      <div class="build-card rocket-factory-card"><div><strong>🏭 Raketenfabrik</strong><small>500 t Stahl · 500 t Baustoffe · 60 Sekunden Bauzeit · Voraussetzung für alle Raketen · Produktionswarteschlange</small>${rocketFactoryBuildQueue[state.selected] ? `<div class="rocket-progress"><i style="width:${Math.min(100,(gameNow()-(rocketFactoryBuildStarted[state.selected]||gameNow()))/60000*100)}%"></i></div><small>Fertigstellung: ${Math.max(0,60-(gameNow()-(rocketFactoryBuildStarted[state.selected]||gameNow()))/1000).toFixed(1)} s</small>` : ''}</div><button class="build-resource" id="build-rocket-factory" ${getBuildingsOnPlanet(state.selected).rocketFactory || rocketFactoryBuildQueue[state.selected] || !isBuildingAllowed('rocketFactory', state.selected) || Number(getPlanetStorage(state.selected).steel || 0) < 500 || Number(getPlanetStorage(state.selected).buildingMaterials || 0) < 500 ? 'disabled' : ''}>${getBuildingsOnPlanet(state.selected).rocketFactory ? 'Gebaut' : rocketFactoryBuildQueue[state.selected] ? 'Im Bau' : 'Bauen'}</button></div>
      ${state.viewMode === 'orbit' ? (() => { const orbitStore=getOrbitStorage(state.selected); const padCount=getOrbitLandingPadCount(state.selected); const used=getOrbitRocketSlotsUsed(state.selected); const costs={steel:2000,buildingMaterials:3000,machines:500,batteries:300}; const affordable=Object.entries(costs).every(([r,n])=>Number(orbitStore[r]||0)>=n); return `<div class="build-card orbit-landing-pad-card"><div><strong>🛰️ Orbit-Start- und Landevorrichtung</strong><small>1 Stellplatz für eine Rakete in einer zyklischen Orbitmission · Betankung aus dem Orbit-Flüssiglager · Baukosten: 2.000 t Stahl, 3.000 t Baustoffe, 500 t Maschinen, 300 t Batterien</small><small>Stellplätze belegt: ${used} / ${padCount}</small></div><button class="build-resource" id="build-orbit-landing-pad" ${!isBuildingAllowed('orbitLandingPad', state.selected) || !affordable ? 'disabled' : ''}>Bauen (${padCount})</button></div>`; })() : ''}
       <div class="build-card landing-pad-card"><div><strong>🛬 Start- & Landerampe</strong><small>500 t Stahl · 500 t Baustoffe · eine Rampe pro gleichzeitig möglichem Start/Landung · auf allen Planeten</small></div><button class="build-resource" id="build-landing-pad" ${!isBuildingAllowed('landingPad', state.selected) || Number(getPlanetStorage(state.selected).steel || 0) < 500 || Number(getPlanetStorage(state.selected).buildingMaterials || 0) < 500 ? 'disabled' : ''}>Bauen (${getBuildingsOnPlanet(state.selected).landingPad || 0})</button></div>
      <div class="build-card outpost-card"><div><strong>🛰️ Außenposten</strong><small>100 t Stahl · 60 Sekunden Bauzeit · maximal 1 pro Planet · Voraussetzung für weitere Gebäude auf allen Außenplaneten</small></div><button class="build-resource" id="build-outpost" ${getBuildingsOnPlanet(state.selected).outpost || outpostBuildQueue[state.selected] || Number(getPlanetStorage(state.selected).steel || 0) < 100 ? 'disabled' : ''}>Bauen (${getBuildingsOnPlanet(state.selected).outpost ? 'Gebaut' : 'Bauen'})</button></div>
      `;
    } catch (buildMenuError) {
      console.error("Gebäudeübersicht konnte nicht aufgebaut werden:", buildMenuError);
      menu.innerHTML = `<div class="planet-build-header"><div class="planet-build-title">🏗️ Gebäudeübersicht</div><button type="button" class="build-menu-close" aria-label="Gebäudemenü schließen" onclick="document.querySelector('.planet-build-menu')?.remove()">✕</button></div><p class="bad">Fehler beim Laden der Gebäude: ${String(buildMenuError?.message || buildMenuError)}</p><p class="hint">Bitte sende diesen Fehlertext, falls er erneut erscheint.</p>`;
      menu.style.left = "50%"; menu.style.top = "calc(50% - 150px)";
      return;
    }

    // Gebäudeübersicht Konzept 1.1: planetenabhängige, durchsuchbare Kategorien.
    const buildCategories = [
      { title: '🏢 Unternehmensverwaltung', keys: ['companyHeadquarters'] },
      { title: '🌍 Terraforming', keys: ['gasRemoval','treeNursery','treeNurseryII','domeTreeNurseryI'] },
      { title: '🌫️ Atmosphäre & Umwelt', keys: ['waterElectrolysis','atmosphereRegulator'] },
      { title: '🌲 Forstwirtschaft', keys: ['forester'] },
      { title: '🛢️ Verbrauch', keys: ['refinery'] },

      { title: '⛏️ Rohstoffgewinnung', keys: ['iceMine','titanMine','nickelMine','germaniumMineI','graphiteMine','ironMine','goldMine','stoneQuarry','coalMine','gasPlant','siliconMine','lithiumMine','copperMine','heliumExtractor','crudeOilPump','uraniumMine','ioniumMine','bauxiteMine'] },
      { title: '🏠 Wohnraum & Kolonisten', keys: ['residentialHouse','mediumResidentialHouse','residentialComplex','habitat'] },
      { title: '🌱 Landwirtschaft & Versorgung', keys: ['greenhouse','domeFarm','industrialBakery','grainFarmI','grainFarmII','domeFarmII','electronicsWorks','vineyard','domeVineyard','wineFactory','hydroelectricPlant','woodcutter'] },
      { title: '🛋️ Kolonistenversorgung', keys: ['luxuryFurnitureFactory'] },
      { title: '🏭 Verarbeitung & Industrie', keys: ['lithiumBatteryFactory','syntheticGraphitePlant','titanProcessing','titanRefinery','goldRefinery','megaChipFactory','megaNanoChipFactory','steelworks','buildingMaterialsFactory','co2ProcessingPlant','aluminiumOxideRefinery','aluminiumSmelter','copperSmelter','lithiumRefinery','machineFactory','glassFactory','electronicsFactory','chipFactory','polymerFactory','rubberFactory','plasticFactory','vehicleFactory','foodFactory','iceProcessingPlant','algaeFarm','algaeFoodProcessor','uraniumProcessingPlant','nuclearFuelPlant','radioactiveStorageSurface','radioactiveStorageOrbit'] },
      { title: '⚡ Energie & Forschung', keys: ['batteryStorage','coalPowerPlant','gasPowerPlant','solarPlant','fusionReactor','nuclearReactor','nuclearReactorII','researchLab','observatory'] },
      { title: '📦 Lager', keys: state.viewMode === 'surface' ? ['gasCarbonStorage','liquidStorage'] : [] },
      { title: '🚀 Raumfahrt & Infrastruktur', keys: ['co2Extraction','moonBase','solarSail','warmingSail','outpost','rocketFactory','landingPad'] },
      { title: '🛰️ Orbit-Gebäude', keys: ['orbitLandingPad','orbitalCo2Extractor'] }
    ];
    const specialKeys = {
      'build-steelworks-floating':'steelworks', 'build-coal-power':'coalPowerPlant',
      'build-research-lab':'researchLab', 'build-rocket-factory':'rocketFactory',
      'build-landing-pad':'landingPad', 'build-orbit-landing-pad':'orbitLandingPad', 'build-outpost':'outpost'
    };
    const cards = [...menu.querySelectorAll('.build-card')];
    const keyForCard = card => {
      const button = card.querySelector('[data-building],button[id^="build-"]');
      return button ? (button.dataset.building || specialKeys[button.id] || null) : null;
    };
    const unavailable = [];
    const categorized = new Map(buildCategories.map(c => [c.title, []]));
    const unknown = [];
    for (const card of cards) {
      const key = keyForCard(card);
      // Orbitale Lager werden nicht mehr angeboten; bestehende Speicherwerte
      // bleiben zur Save-Kompatibilität unangetastet.
      if (state.viewMode === 'orbit' && ['gasCarbonStorage','liquidStorage','radioactiveStorageOrbit'].includes(key)) {
        card.remove();
        continue;
      }
      const foresterResearchLocked = key === 'forester' && (
        !ensureResearchOrders().completed.regenerativeChange || !state.research?.completed?.forester
      );
      if (key && (!isBuildingAllowed(key, state.selected) || foresterResearchLocked)) {
        card.classList.add('build-unavailable');
        card.dataset.unavailable = 'true';
        const small = card.querySelector('small');
        if (small && foresterResearchLocked && !small.textContent.includes('Nicht verfügbar: Forschung')) {
          small.textContent += ' · Nicht verfügbar: Forschungsvertrag „Regenerative Veränderung“ und Forschung Förster erforderlich';
        } else if (small && !small.textContent.includes('Auf diesem Planeten nicht verfügbar')) {
          small.textContent += ' · Auf diesem Planeten nicht verfügbar';
        }
        const button = card.querySelector('button');
        if (button) button.disabled = true;
        unavailable.push(card);
      }
      const category = buildCategories.find(c => c.keys.includes(key));
      if (category) categorized.get(category.title).push(card);
      else unknown.push(card);
    }

    const tools = document.createElement('div');
    tools.className = 'building-overview-tools';
    tools.innerHTML = `<input class="building-search" type="search" placeholder="🔎 Gebäude, Rohstoff oder Beschreibung suchen…" aria-label="Gebäude suchen"><div class="building-filter-row"><label><input type="checkbox" class="building-filter-production"> Produktion</label><label><input type="checkbox" class="building-filter-consumption"> Verbrauch</label><label><input type="checkbox" class="building-show-unavailable"> Nicht verfügbare anzeigen</label></div><div class="building-result-count" aria-live="polite"></div>`;
    menu.appendChild(tools);
    const groups = [];
    for (const category of buildCategories) {
      const entries = categorized.get(category.title);
      if (!entries.length) continue;
      const section = document.createElement('section');
      section.className = 'building-category';
      const heading = document.createElement('button');
      heading.type = 'button'; heading.className = 'building-category-toggle'; heading.setAttribute('aria-expanded', 'false');
      heading.innerHTML = `<span>${category.title}</span><span class="building-category-count">${entries.filter(c => !c.dataset.unavailable).length}</span><span class="building-category-arrow">▸</span>`;
      const content = document.createElement('div'); content.className = 'building-category-content'; content.hidden = true;
      entries.forEach(card => {
        const key = keyForCard(card);
        const small = card.querySelector('small');
        const desc = small ? small.textContent : '';
        const fullDesc = key === 'vehicleFactory' ? `${buildingTypes.vehicleFactory.text} · Baukosten: 500 t Stahl, 250 t Baustoffe, 100 t Elektronik und 200 t Chips` : key === 'habitat' ? `${buildingTypes.habitat.text} · Kapazität: 150 Kolonisten · Baukosten: 200 t Stahl und 250 t Baustoffe · Unterhalt: 88 GünniDollar pro Ingame-Stunde` : desc;
        // Antippbare Kosten-, Verbrauchs- und Produktionskacheln. Die Werte
        // werden aus der vorhandenen Beschreibung gelesen; Mechaniken bleiben unberührt.
        const getInfoText = (kind) => {
          const parts = String(desc || '').split(/\s*[·•]\s*/).map(x => x.trim()).filter(Boolean);
          // Baukosten dieser Gebäude werden immer aus den aktiven Gebäudedaten gelesen.
          // So bleiben die Karten aktuell, wenn buildingTypes[key].cost geändert wird.
          if (key === 'habitat' && kind === 'cost') {
            return 'Baukosten: 200 t Stahl · 250 t Baustoffe · Laufender Unterhalt: 88 GD pro Ingame-Stunde je Habitat';
          }
          if (BUILDING_CARD_COST_KEYS.has(key)) {
            if (kind === 'cost') return buildingCardCostText(key, state.selected);
            if (kind === 'consumption') {
              if (key === 'graphiteMine') return 'Stromverbrauch: 5 MW pro Gebäude';
              const found = parts.filter(x => /verbraucht|verbrauch|stromverbrauch/i.test(x));
              return found.length ? found.join(' · ') : 'Kein laufender Rohstoff- oder Stromverbrauch hinterlegt.';
            }
            const building = buildingTypes[key];
            if (building?.resource && Number(building.rate) > 0) {
              const unit = building.resource === 'crudeOil' ? 'L' : 't';
              const rate = Number(building.rate).toLocaleString('de-DE', { maximumFractionDigits: 4 });
              return `Produktion: ${rate} ${unit} ${resourceNames[building.resource] || building.resource}/s pro Gebäude`;
            }
            return 'Keine Produktionsrate in den Gebäudedaten hinterlegt.';
          }
          if (kind === 'cost') {
            const found = parts.filter(x => /baukosten|kosten:/i.test(x));
            if (found.length) return found.join(' · ');
            if (key === 'steelworks') return state.selected === 'earth' ? '1. Gebäude kostenlos; 2. und 3. je 4 t Stahl; ab dem 4. je 20 t Stahl.' : 'Erstes Gebäude kostenlos; weitere je 20 t Stahl.';
            return 'Keine separat ausgewiesenen Baukosten in der Gebäudebeschreibung gefunden.';
          }
          if (kind === 'consumption') {
            const found = parts.filter(x => /verbraucht|verbrauch|benötigt [\d,.]+\s*MW|stromverbrauch/i.test(x));
            return found.length ? found.join(' · ') : 'Kein Verbrauch in der Gebäudebeschreibung angegeben.';
          }
          const found = parts.filter(x => /produziert|produktion|\/s\b/i.test(x) && !/verbraucht|verbrauch/i.test(x));
          return found.length ? found.join(' · ') : 'Keine Produktionsrate in der Gebäudebeschreibung angegeben.';
        };
        const infoTiles = document.createElement('div'); infoTiles.className = 'building-info-tiles';
        const infoPanels = document.createElement('div'); infoPanels.className = 'building-info-panels';
        [
          {kind:'cost', label:'Kosten', icon:'🟣', cls:'cost'},
          {kind:'consumption', label:'Verbrauch', icon:'🔴', cls:'consumption'},
          {kind:'production', label:'Produktion', icon:'🟢', cls:'production'}
        ].forEach(item => {
          const panel = document.createElement('div'); panel.className = `building-info-panel ${item.cls}`; panel.hidden = true;
          panel.textContent = getInfoText(item.kind);
          const tile = document.createElement('button'); tile.type = 'button'; tile.className = `building-info-tile ${item.cls}`;
          tile.setAttribute('aria-expanded', 'false'); tile.textContent = `${item.icon} ${item.label} ▾`;
          tile.addEventListener('click', () => {
            const opening = panel.hidden;
            panel.hidden = !opening; tile.setAttribute('aria-expanded', String(opening));
            tile.textContent = `${item.icon} ${item.label} ${opening ? '▴' : '▾'}`;
          });
          infoTiles.appendChild(tile); infoPanels.appendChild(panel);
        });
        card.appendChild(infoTiles); card.appendChild(infoPanels);

        const performanceCount = key && PERFORMANCE_CONTROLLED_BUILDINGS.has(key)
          ? Number(getBuildingsOnPlanet(state.selected)[key] || 0) : 0;
        if (performanceCount > 0 && !card.dataset.unavailable) {
          const performanceWrap = document.createElement('div');
          performanceWrap.className = 'building-performance-wrap';
          const currentPerformance = getBuildingPerformancePercent(state.selected, key);
          const performanceToggle = document.createElement('button');
          performanceToggle.type = 'button';
          performanceToggle.className = 'building-performance-toggle';
          performanceToggle.setAttribute('aria-expanded', 'false');
          performanceToggle.innerHTML = `<span>⚙️ Leistung einstellen</span><strong>${currentPerformance} %</strong><span class="performance-chevron">▾</span>`;

          const performance = document.createElement('div');
          performance.className = 'building-performance-control';
          performance.hidden = true;
          performance.innerHTML = `<label><span>Gewünschte Leistung</span><strong data-performance-value>${currentPerformance} %</strong></label><input type="range" min="0" max="100" step="5" value="${currentPerformance}" data-building-performance="${key}" data-planet="${state.selected}" aria-label="Leistung ${key} auf ${bodies[state.selected].name}"><div class="performance-presets"><button type="button" data-performance-preset="0">0 %</button><button type="button" data-performance-preset="25">25 %</button><button type="button" data-performance-preset="50">50 %</button><button type="button" data-performance-preset="75">75 %</button><button type="button" data-performance-preset="100">100 %</button></div><small>Produktion, Rohstoffverbrauch und Stromverbrauch werden proportional angepasst.</small>`;

          const range = performance.querySelector('input');
          const valueLabel = performance.querySelector('[data-performance-value]');
          const updatePerformancePreview = (value) => {
            valueLabel.textContent = `${value} %`;
            performanceToggle.querySelector('strong').textContent = `${value} %`;
            setBuildingPerformancePercent(range.dataset.planet, range.dataset.buildingPerformance, value);
            performance.querySelectorAll('[data-performance-preset]').forEach(button => {
              button.classList.toggle('active', Number(button.dataset.performancePreset) === Number(value));
            });
          };
          performanceToggle.addEventListener('click', () => {
            const opening = performance.hidden;
            performance.hidden = !opening;
            performanceToggle.setAttribute('aria-expanded', String(opening));
            performanceToggle.querySelector('.performance-chevron').textContent = opening ? '▴' : '▾';
          });
          range.addEventListener('input', () => updatePerformancePreview(range.value));
          performance.querySelectorAll('[data-performance-preset]').forEach(button => {
            button.addEventListener('click', () => {
              range.value = button.dataset.performancePreset;
              updatePerformancePreview(range.value);
              saveGame(false);
              renderInfo();
              renderTopResources();
            });
          });
          range.addEventListener('change', () => {
            saveGame(false);
            renderInfo();
            renderTopResources();
          });
          performance.querySelectorAll('[data-performance-preset]').forEach(button => {
            button.classList.toggle('active', Number(button.dataset.performancePreset) === currentPerformance);
          });
          performanceWrap.appendChild(performanceToggle);
          performanceWrap.appendChild(performance);
          card.appendChild(performanceWrap);
        }

        const detail = document.createElement('div'); detail.className = 'building-details'; detail.hidden = true;
        const timeMatch = desc.match(/(?:Bauzeit|Bauzeit:?)\s*([^·]+)/i);
        const reqMatch = desc.match(/(?:Voraussetzung|benötigt|nur auf|nur Erde|nur Venus|nur Merkur|nur auf der Erde)[^·]*/i);
        const orbitalEffect = key === 'solarSail' ? 'Senkt im Orbit die Temperatur des zugehörigen Planeten um 10 °C pro Sonnensegel.' : key === 'warmingSail' ? 'Erhöht im Orbit die Temperatur des zugehörigen Planeten um 10 °C pro Wärmesegel.' : '';
        detail.innerHTML = `${orbitalEffect ? `<div><strong>Wirkung:</strong> ${orbitalEffect}</div>` : ''}<div><strong>Bauzeit:</strong> ${timeMatch ? timeMatch[1].trim() : 'Keine separate Bauzeit in den Gebäudedaten hinterlegt.'}</div><div><strong>Voraussetzungen:</strong> ${reqMatch ? reqMatch[0].trim() : (card.dataset.unavailable ? 'Auf diesem Planeten nicht verfügbar.' : 'Keine zusätzliche Voraussetzung in der Gebäudebeschreibung angegeben.')}</div><div><strong>Beschreibung:</strong> ${fullDesc || 'Keine Beschreibung hinterlegt.'}</div><div><strong>Ausbau & Skalierung:</strong> Bestehende Produktions- und Verbrauchsregeln bleiben unverändert; weitere Angaben werden nur angezeigt, wenn sie in den vorhandenen Gebäudedaten hinterlegt sind.</div>`;
        const infoDetail = document.createElement('div'); infoDetail.className = 'building-details building-information'; infoDetail.hidden = true;
        infoDetail.innerHTML = `<div><strong>Benötigte Forschung / Voraussetzungen:</strong> ${reqMatch ? reqMatch[0].trim() : (card.dataset.unavailable ? 'Auf diesem Planeten nicht verfügbar.' : 'Keine zusätzliche Forschungsanforderung in der Gebäudebeschreibung hinterlegt.')}</div><div><strong>Bauzeit:</strong> ${timeMatch ? timeMatch[1].trim() : 'Keine separate Bauzeit in den Gebäudedaten hinterlegt.'}</div><div><strong>Weitere Informationen:</strong> ${fullDesc || 'Keine Beschreibung hinterlegt.'}</div>`;
        const actions = document.createElement('div'); actions.className = 'building-card-actions';
        const buildBtn = card.querySelector('.build-resource');
        const detailsBtn = document.createElement('button'); detailsBtn.type = 'button'; detailsBtn.className = 'building-details-toggle'; detailsBtn.textContent = 'Details';
        detailsBtn.addEventListener('click', () => { detail.hidden = !detail.hidden; detailsBtn.textContent = detail.hidden ? 'Details' : 'Details schließen'; });
        const infoBtn = document.createElement('button'); infoBtn.type = 'button'; infoBtn.className = 'building-information-toggle'; infoBtn.textContent = 'Informationen';
        infoBtn.addEventListener('click', () => { infoDetail.hidden = !infoDetail.hidden; infoBtn.textContent = infoDetail.hidden ? 'Informationen' : 'Informationen schließen'; });
        if (buildBtn) { buildBtn.classList.add('building-build-action'); actions.appendChild(buildBtn); }
        actions.appendChild(detailsBtn); actions.appendChild(infoBtn);
        const demolishBtn = document.createElement('button');
        demolishBtn.type = 'button'; demolishBtn.className = 'building-demolish-action'; demolishBtn.textContent = 'Abriss (50 %)';
        demolishBtn.disabled = !key || Number(getBuildingsOnPlanet(state.selected)[key] || 0) < 1;
        demolishBtn.title = 'Gebäude abreißen; 50 % der hinterlegten Baukosten gehen zurück ins Lager dieses Planeten.';
        demolishBtn.addEventListener('click', () => {
          if (!key) { alert('Für dieses Gebäude ist kein Abriss hinterlegt.'); return; }
          demolishBuilding(key, state.selected);
        });
        actions.appendChild(demolishBtn);
        card.appendChild(actions); card.appendChild(detail); card.appendChild(infoDetail); content.appendChild(card);
      });
      heading.addEventListener('click', () => {
        const opening = content.hidden;
        groups.forEach(g => { g.content.hidden = true; g.heading.setAttribute('aria-expanded','false'); g.heading.querySelector('.building-category-arrow').textContent = '▸'; });
        content.hidden = !opening; heading.setAttribute('aria-expanded', String(opening)); heading.querySelector('.building-category-arrow').textContent = opening ? '▾' : '▸';
        activeBuildingCategoryTitle = opening ? category.title : null;
        rememberBuildMenuUiState(menu);
      });
      section.append(heading, content); menu.appendChild(section); groups.push({section,heading,content});
    }
    unknown.forEach(card => menu.appendChild(card));
    const search = tools.querySelector('.building-search');
    const production = tools.querySelector('.building-filter-production');
    const consumption = tools.querySelector('.building-filter-consumption');
    const showUnavailable = tools.querySelector('.building-show-unavailable');
    const allCards = [...menu.querySelectorAll('.build-card')];
    const updateBuildingFilters = () => {
      const term = search.value.trim().toLocaleLowerCase(); let visible = 0;
      allCards.forEach(card => {
        const text = card.textContent.toLocaleLowerCase();
        const unavailableCard = card.dataset.unavailable === 'true';
        const hasProduction = /produziert|produktion|\+\s*[\d,.]+\s*(t|mw|l|punkte)/i.test(text);
        const hasConsumption = /verbraucht|verbrauch|−|nimmt/i.test(text);
        const match = (!term || text.includes(term)) && (!production.checked || hasProduction) && (!consumption.checked || hasConsumption) && (showUnavailable.checked || !unavailableCard);
        card.hidden = !match; if (match) visible++;
      });
      groups.forEach(g => {
        const count = [...g.content.querySelectorAll('.build-card')].filter(c => !c.hidden).length;
        g.section.hidden = count === 0;
        if (term) { g.content.hidden = false; g.heading.setAttribute('aria-expanded','true'); g.heading.querySelector('.building-category-arrow').textContent = '▾'; }
      });
      tools.querySelector('.building-result-count').textContent = `${visible} Gebäude${visible === 1 ? '' : ''} angezeigt`;
      // Während des Neuaufbaus ist das neue Menü zunächst noch nicht im DOM.
      // In diesem Zustand darf seine Scrollposition (0) den gespeicherten
      // Zustand des zuvor geöffneten, fixierten Menüs nicht überschreiben.
      if (menu.isConnected) rememberBuildMenuUiState(menu);
    };
    // Filtereinstellungen bleiben nach jedem Bau erhalten, statt auf die
    // Standardansicht zurückzuspringen.
    if (previousBuildMenuState) {
      search.value = previousBuildMenuState.search;
      production.checked = previousBuildMenuState.production;
      consumption.checked = previousBuildMenuState.consumption;
      showUnavailable.checked = previousBuildMenuState.showUnavailable;
      activeBuildingCategoryTitle = previousBuildMenuState.category || activeBuildingCategoryTitle;
    }
    [search, production, consumption, showUnavailable].forEach(el => el.addEventListener('input', updateBuildingFilters));
    [production, consumption, showUnavailable].forEach(el => el.addEventListener('change', updateBuildingFilters));
    updateBuildingFilters();
    const orbitCategoryTitle = '🛰️ Orbit-Gebäude';
    const categoryToRestore = state.viewMode === 'orbit'
      ? (groups.find(g => g.heading.querySelector('span')?.textContent === orbitCategoryTitle) || groups.find(g => g.heading.querySelector('span')?.textContent === activeBuildingCategoryTitle) || groups[0])
      : (groups.find(g => g.heading.querySelector('span')?.textContent === activeBuildingCategoryTitle) || groups[0]);
    if (categoryToRestore) {
      categoryToRestore.content.hidden = false;
      categoryToRestore.heading.setAttribute('aria-expanded','true');
      categoryToRestore.heading.querySelector('.building-category-arrow').textContent = '▾';
      activeBuildingCategoryTitle = categoryToRestore.heading.querySelector('span')?.textContent || null;
    }

    menu.style.position = 'fixed';
    menu.style.display = state.buildMenuOpen ? 'block' : 'none';
    menu.style.left = '50%';
    menu.style.top = '50%';
    menu.style.right = 'auto';
    menu.style.bottom = 'auto';
    menu.style.transform = 'translate(-50%, -50%)';
    menu.style.overflowAnchor = 'none';
    document.body.appendChild(menu);
    // Das Menü liegt direkt im Dokument, damit Zoom/Scrollen des Sonnensystems seine Position nicht verschiebt.
    // Absichtlich keine building-menu-open-Klasse am Sonnensystem setzen: Das Menü liegt separat auf dem Dokument.
    // Nach dem Bauen vertikale und horizontale Scrollposition wiederherstellen.
    menu.scrollTop = previousBuildMenuScrollTop;
    menu.scrollLeft = previousBuildMenuScrollLeft;
    menu.addEventListener('scroll', () => rememberBuildMenuUiState(menu), { passive: true });
    const restoreBuildMenuScroll = () => {
      if (menu.isConnected) {
        menu.scrollTop = previousBuildMenuScrollTop;
        menu.scrollLeft = previousBuildMenuScrollLeft;
        rememberBuildMenuUiState(menu);
      }
      // Der Browser darf beim erneuten Einfügen des Menüs nicht die Seite
      // oder den sichtbaren Bereich zum Dokumentanfang verschieben.
      window.scrollTo(previousPageScrollX, previousPageScrollY);
    };
    restoreBuildMenuScroll();
    requestAnimationFrame(() => {
      restoreBuildMenuScroll();
      requestAnimationFrame(restoreBuildMenuScroll);
    });
    // Mobile-Browser korrigieren den Scrollbereich nach DOM-Updates teils
    // verzögert; nochmals nach Layout und Touch-Scroll-Anpassung fixieren.
    setTimeout(restoreBuildMenuScroll, 80);
    setTimeout(restoreBuildMenuScroll, 220);

    menu.querySelectorAll('[data-build-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.buildView === 'orbit' ? 'orbit' : 'surface';
        activeBuildingCategoryTitle = state.viewMode === 'orbit' ? '🛰️ Orbit-Gebäude' : '⛏️ Rohstoffgewinnung';
        renderSystem();
        renderInfo();
        saveGame(false);
      });
    });
    menu.querySelector('.demolition-admin-open').addEventListener('click', () => demolishBuilding(null, state.selected));
    menu.querySelector('#close-build-menu').addEventListener('click', () => {
      state.buildMenuOpen = false;
      menu.hidden = true;
      menu.style.display = 'none';
    });
    menu.querySelectorAll('.build-resource[data-building]').forEach(btn =>
      btn.addEventListener('click', () => runBuildAction(() => buildResourceBuilding(btn.dataset.building)))
    );
    menu.querySelector('#build-coal-power').addEventListener('click', () => runBuildAction(buildCoalPowerPlant));
    menu.querySelector('#build-steelworks-floating').addEventListener('click', () => runBuildAction(buildSteelworks));
    menu.querySelector('#build-rocket-factory').addEventListener('click', () => runBuildAction(buildRocketFactory));
    menu.querySelector('#build-landing-pad').addEventListener('click', () => runBuildAction(buildLandingPad));
    const orbitPadBtn = menu.querySelector('#build-orbit-landing-pad');
    if (orbitPadBtn) orbitPadBtn.addEventListener('click', () => runBuildAction(buildOrbitLandingPad));
    const researchLabBtn = menu.querySelector('#build-research-lab');
    if (researchLabBtn) researchLabBtn.addEventListener('click', () => runBuildAction(buildResearchLab));
    menu.querySelector('#build-outpost').addEventListener('click', () => runBuildAction(buildOutpost));
  }
  const buildMenuTrigger = document.querySelector('#open-build-menu-button');
  if (buildMenuTrigger) {
    buildMenuTrigger.disabled = state.selected === 'sun';
    buildMenuTrigger.textContent = state.selected === 'sun'
      ? '🏗️ Erst einen Planeten auswählen'
      : `🏗️ Baumenü öffnen · ${bodies[state.selected].name}`;
    buildMenuTrigger.onclick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (state.selected === 'sun') return;
      // Vor dem Öffnen das Baumenü mit dem aktuellen Lagerbestand neu aufbauen.
      // Das zuvor gespeicherte Menü kann veraltete disabled-Zustände enthalten,
      // weil es beim bloßen Ein-/Ausblenden nicht erneut berechnet wird.
      // renderSystem erhält den gespeicherten Menü-/Scrollzustand und erstellt
      // die Gebäudekarten mit den aktuellen Lagerwerten neu.
      state.buildMenuOpen = true;
      renderSystem();
    };
  }
  applyLanguage();
}

function renderTopResources() {
  // Diese Funktion wird während des Spiels regelmäßig aufgerufen.
  // Deshalb darf der Klick auf "Rohstofflager anzeigen" nicht durch
  // einen kompletten DOM-Neuaufbau verloren gehen.
  const miningBuildingKeys = ['ironMine','siliconMine','lithiumMine','copperMine','stoneQuarry','coalMine','gasPlant','iceMine','co2Extraction','orbitalCo2Extractor','crudeOilPump','uraniumMine','ioniumMine','bauxiteMine','titanMine','goldMine','germaniumMineI','goldRefinery','megaChipFactory','megaNanoChipFactory','graphiteMine','heliumExtractor','woodcutter'];
  const summaryResourceKeys = [
    'stone','ice','coal','gas','crudeOil','polymers','rubber','plastics','wood','biomass','co2','carbon','oxygen','iron','goldOre','gold','steel','silicon','lithium',
    'copperOre','copper','batteries','buildingMaterials','machines','glass','electronics','chips','microchip','nanochips',
    'hydrogen','helium','helium3','uranium','processedUranium','nuclearFuel','ionium','plutonium','bauxite','aluminiumOxide',
    'aluminium','titanOre','processedTitan','titanium','nickelOre','graphite','water','grain','grapes','wine','vegetables','bread',
    'vehicles','luxuryFurniture'
  ];
  const planetRows = Object.entries(bodies)
    .filter(([id]) => id !== 'sun')
    .map(([id, body]) => ({ id, body, miningCount: miningBuildingKeys.reduce((sum, key) => sum + Math.max(0, Number(getBuildingsOnPlanet(id)[key] || 0)), 0) }))
    // Auch Planeten ohne Minen anzeigen, sobald dort Rohstoffe gelagert sind.
    .filter(({ id }) => {
      const surface = getPlanetStorage(id);
      const orbit = getOrbitStorage(id);
      return summaryResourceKeys.some(key => Number(surface[key] || 0) > 0.000001 || Number(orbit[key] || 0) > 0.000001)
        || liquidFuelAmount(id, 'surface') > 0.000001
        || liquidFuelAmount(id, 'orbit') > 0.000001;
    })
    .sort((a, b) => b.miningCount - a.miningCount || a.body.name.localeCompare(b.body.name, 'de'))
    .map(({ id, body }) => {
      const storage = getPlanetStorage(id);
      // Das Erd-Lager ist gleichzeitig `state`. Daher nur echte Rohstoffe
      // anzeigen und interne Spielvariablen wie lastUpdate/buildMenuOpen ausblenden.
      const resourceKeys = summaryResourceKeys;
      const makeEntries = (store, isOrbit) => resourceKeys
        .filter(key => Number(store[key] || 0) > 0.000001)
        .map(key => {
          const amount = store[key];
          const isLiquid = key === 'crudeOil' || key === 'water' || key === 'liquidFuel';
          const value = isLiquid
            ? Number(amount).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' L'
            : formatTons(Number(amount));
          const category = ['vehicles','luxuryFurniture'].includes(key) ? 'luxury' : ['rubber','plastics','polymers','wood','biomass','processedTitan','processedUranium','aluminiumOxide'].includes(key) ? 'intermediate' : ['stone','ice','coal','gas','crudeOil','iron','goldOre','silicon','lithium','copperOre','uranium','helium3','bauxite','titanOre','nickelOre','graphite','water','grain','vegetables'].includes(key) ? 'ore' : 'finished';
          return `<span class="planet-resource-value resource-${category}" data-resource-key="${key}">${resourceIcons[key] || ''} ${resourceNames[key] || key}: <strong>${value}</strong></span>`;
        }).join('');
      const entries = makeEntries(storage, false);
      const orbitStorage = getOrbitStorage(id);
      const orbitEntries = makeEntries(orbitStorage, true);
      const surfaceRadioactiveCapacity = radioactiveStorageCapacity(id, 'surface');
      const surfaceRadioactiveUsed = radioactiveStoredAmount(storage);
      const surfaceRadioactiveEntry = `<div class="planet-resource-section radioactive-storage-section"><div class="luxury-storage-title">☢️ Radioaktivlager · ${formatTons(surfaceRadioactiveUsed)} / ${formatTons(surfaceRadioactiveCapacity)}</div><div class="planet-resource-list">${['uranium','processedUranium','nuclearFuel','ionium','plutonium'].map(k => `<span class="planet-resource-value" data-resource-key="${k}">${resourceIcons[k] || '☢️'} ${resourceNames[k] || k}: <strong>${formatTons(Number(storage[k] || 0))}</strong></span>`).join('')}</div></div>`;
      const orbitRadioactiveCapacity = radioactiveStorageCapacity(id, 'orbit');
      const orbitRadioactiveUsed = radioactiveStoredAmount(orbitStorage);
      const orbitRadioactiveEntry = `<div class="planet-resource-section radioactive-storage-section"><div class="luxury-storage-title">☢️ Radioaktivlager · ${formatTons(orbitRadioactiveUsed)} / ${formatTons(orbitRadioactiveCapacity)}</div><div class="planet-resource-list">${['uranium','processedUranium','nuclearFuel','ionium','plutonium'].map(k => `<span class="planet-resource-value" data-resource-key="${k}">${resourceIcons[k] || '☢️'} ${resourceNames[k] || k}: <strong>${formatTons(Number(orbitStorage[k] || 0))}</strong></span>`).join('')}</div></div>`;
      const hasSurfaceRadioactive = surfaceRadioactiveCapacity > 0 || surfaceRadioactiveUsed > 0.000001;
      const hasOrbitRadioactive = orbitRadioactiveCapacity > 0 || orbitRadioactiveUsed > 0.000001;
      const surfaceFuel = liquidFuelAmount(id, 'surface');
      const orbitFuel = liquidFuelAmount(id, 'orbit');
      const surfaceFuelCapacity = liquidTankCapacity(id, 'surface');
      const surfaceFuelPct = surfaceFuelCapacity > 0 ? Math.min(100, surfaceFuel / surfaceFuelCapacity * 100) : 0;
      const surfaceLiquidEntry = `<details class="planet-resource-section liquid-storage-section"><summary>🛢️ Flüssiglager <strong>${surfaceFuel.toLocaleString('de-DE',{maximumFractionDigits:2})} / ${surfaceFuelCapacity.toLocaleString('de-DE')} L</strong></summary><div class="planet-resource-list"><div class="liquid-storage-meter"><div class="liquid-storage-meter-label"><span>Füllstand</span><strong>${surfaceFuelPct.toFixed(1)} %</strong></div><div class="liquid-storage-progress"><i style="width:${surfaceFuelPct}%"></i></div></div><span class="planet-resource-value">⛽ Treibstoff: <strong>${surfaceFuel.toLocaleString('de-DE',{maximumFractionDigits:2})} L</strong></span><span class="planet-resource-value">Tankkapazität: <strong>${surfaceFuelCapacity.toLocaleString('de-DE')} L</strong></span>${surfaceFuelCapacity <= 0 ? '<small class="hint">Noch kein Flüssiglager an der Oberfläche gebaut.</small>' : ''}</div></details>`;
      const orbitFuelCapacity = liquidTankCapacity(id, 'orbit');
      const orbitFuelPct = orbitFuelCapacity > 0 ? Math.min(100, orbitFuel / orbitFuelCapacity * 100) : 0;
      const orbitLiquidEntry = `<details class="planet-resource-section liquid-storage-section"><summary>🛢️ Orbit-Flüssiglager <strong>${orbitFuel.toLocaleString('de-DE',{maximumFractionDigits:2})} / ${orbitFuelCapacity.toLocaleString('de-DE')} L</strong></summary><div class="planet-resource-list"><div class="liquid-storage-meter"><div class="liquid-storage-meter-label"><span>Füllstand</span><strong>${orbitFuelPct.toFixed(1)} %</strong></div><div class="liquid-storage-progress"><i style="width:${orbitFuelPct}%"></i></div></div><span class="planet-resource-value">⛽ Treibstoff: <strong>${orbitFuel.toLocaleString('de-DE',{maximumFractionDigits:2})} L</strong></span><span class="planet-resource-value">Tankkapazität: <strong>${orbitFuelCapacity.toLocaleString('de-DE')} L</strong></span>${orbitFuelCapacity <= 0 ? '<small class="hint">Noch kein Flüssiglager in diesem Orbit gebaut.</small>' : ''}</div></details>`;
      // Flüssiglager werden ausschließlich im normalen Lagerbereich angezeigt, nicht in der oberen Rohstoffübersicht.
      return `<div class="planet-resource-line" data-planet-id="${id}"><strong class="planet-resource-name">🪐 ${body.name} · Planetlager</strong><div class="planet-resource-values resource-tile-grid">${entries}</div>${hasSurfaceRadioactive ? surfaceRadioactiveEntry : ''}</div>
      <div class="planet-resource-line" data-planet-id="${id}" data-orbit-storage="true"><strong class="planet-resource-name">🛰️ ${body.name} · Orbit-Lager</strong><div class="planet-resource-values resource-tile-grid">${orbitEntries}</div>${hasOrbitRadioactive ? orbitRadioactiveEntry : ''}</div>`;
    }).join('');

  let toggle = document.querySelector('#toggle-planet-resources');
  let dropdown = document.querySelector('#planet-resources-dropdown');

  // Nur beim ersten Aufbau die DOM-Struktur erzeugen.
  if (!toggle || !dropdown) {
    topResources.innerHTML = `
      <button type="button" id="toggle-planet-resources" class="top-resource-toggle"
              aria-expanded="${planetResourcesOpen}">
        📦 ${planetResourcesOpen ? 'Rohstofflager ausblenden' : 'Rohstofflager anzeigen'}
      </button>
      <div id="planet-resources-dropdown" class="planet-resources-dropdown" ${planetResourcesOpen ? '' : 'hidden'}>
        <div class="planet-resources-title">
          <strong>📦 Aktuelle Rohstoffe in den Planetlagern</strong>
          <span class="hint">Nur vorhandene Lagerbestände</span>
        </div>
        <div class="planet-resource-table"></div>
      </div>`;

    toggle = document.querySelector('#toggle-planet-resources');
    dropdown = document.querySelector('#planet-resources-dropdown');

    if (toggle && dropdown) {
      toggle.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        planetResourcesOpen = !planetResourcesOpen;
        dropdown.hidden = !planetResourcesOpen;
        toggle.setAttribute('aria-expanded', String(planetResourcesOpen));
        toggle.textContent = planetResourcesOpen
          ? '📦 Rohstofflager ausblenden'
          : '📦 Rohstofflager anzeigen';
      });
    }
  }

  // Nur die aktuellen Mengen ersetzen. Der Button und das Dropdown
  // bleiben dasselbe DOM und können daher nicht durch den Refresh schließen.
  const table = dropdown?.querySelector('.planet-resource-table');
  if (table) {
    const openDetails = captureDetailsOpenState(table);
    table.innerHTML = planetRows ||
      '<p class="hint">Aktuell befinden sich keine Rohstoffe in Planetlagern.</p>';
    restoreDetailsOpenState(table, openDetails);
  }

  if (toggle && dropdown) {
    dropdown.hidden = !planetResourcesOpen;
    toggle.setAttribute('aria-expanded', String(planetResourcesOpen));
    toggle.textContent = planetResourcesOpen
      ? '📦 Rohstofflager ausblenden'
      : '📦 Rohstofflager anzeigen';
  }

  applyLanguage();
}

function refreshTopResourceValues() {
  let table = document.querySelector('#planet-resources-dropdown .planet-resource-table');

  // Neue Rohstoffe (z. B. Stahl aus einem gerade gebauten Stahlwerk) können
  // erst nach dem letzten Aufbau erstmals im Lager auftauchen. In diesem Fall
  // muss die Übersicht ihre fehlenden Zeilen/Einträge ergänzen, statt bis zum
  // nächsten manuellen Neuladen veraltet zu bleiben.
  const overviewKeys = [
    'stone','ice','coal','gas','crudeOil','polymers','rubber','plastics','wood','biomass','co2','carbon','oxygen','iron','goldOre','gold','steel','silicon','lithium',
    'copperOre','copper','batteries','buildingMaterials','machines','glass','electronics','chips','microchip','nanochips',
    'hydrogen','helium','helium3','uranium','processedUranium','nuclearFuel','ionium','plutonium','bauxite','aluminiumOxide',
    'aluminium','titanOre','processedTitan','titanium','nickelOre','graphite','water','grain','grapes','wine','vegetables','bread',
    'vehicles','luxuryFurniture'
  ];
  let needsRebuild = !table;
  if (!needsRebuild) {
    for (const [id] of Object.entries(bodies)) {
      if (id === 'sun') continue;
      for (const [storage, isOrbit] of [[getPlanetStorage(id), false], [getOrbitStorage(id), true]]) {
        const line = table.querySelector(`.planet-resource-line[data-planet-id="${id}"]${isOrbit ? '[data-orbit-storage="true"]' : ':not([data-orbit-storage="true"])'}`);
        const hasListedResource = overviewKeys.some(key => Number(storage[key] || 0) > 0.000001);
        if (hasListedResource && !line) { needsRebuild = true; break; }
        if (line && overviewKeys.some(key => Number(storage[key] || 0) > 0.000001 && !line.querySelector(`[data-resource-key="${key}"]`))) {
          needsRebuild = true; break;
        }
      }
      if (needsRebuild) break;
    }
  }
  if (needsRebuild) {
    renderTopResources();
    table = document.querySelector('#planet-resources-dropdown .planet-resource-table');
  }
  if (!table) return;

  table.querySelectorAll('.planet-resource-line').forEach(line => {
    const id = line.dataset.planetId;
    if (!id || !bodies[id]) return;
    const storage = line.dataset.orbitStorage === 'true' ? getOrbitStorage(id) : getPlanetStorage(id);
    line.querySelectorAll('[data-resource-key]').forEach(el => {
      const key = el.dataset.resourceKey;
      const amount = key === 'liquidFuel' ? liquidFuelAmount(id, line.dataset.orbitStorage === 'true' ? 'orbit' : 'surface') : Number(storage[key] || 0);
      if (key !== 'vehicles' && amount <= 0.000001) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      const isLiquid = key === 'crudeOil' || key === 'water' || key === 'liquidFuel';
      const value = isLiquid
        ? amount.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' L'
        : formatTons(amount);
      const strongs = el.querySelectorAll('strong');
      const strong = strongs[strongs.length - 1];
      if (strong) strong.textContent = value;
    });
  });
}

function refreshPlanetDepositValues() {
  infoPanel.querySelectorAll('[data-deposit-resource]').forEach(el => {
    const key = el.dataset.depositResource;
    const amount = Number(bodies[state.selected]?.resources?.[key] || 0);
    const strong = el.querySelector('strong');
    if (!strong) return;
    const unit = key === 'crudeOil' || key === 'water' ? 'L' : 't';
    const locked = key === 'nickelOre' && !state.research?.completed?.nickelMining;
    const nextText = locked ? 'Global gesperrt – Forschung „Grabung nach Nickelerz“ erforderlich' : `${amount.toLocaleString('de-DE', { maximumFractionDigits: 2 })} ${unit}`;
    // Nur aktualisieren, wenn sich die sichtbare Zahl wirklich geändert hat.
    if (strong.textContent !== nextText) strong.textContent = nextText;
  });
}

function resourceRows(body) {
  const entries = Object.entries(body.resources);
  if (!entries.length) return '<p class="hint">Keine abbaubaren Rohstoffe.</p>';
  return entries.map(([key, amount]) => {
    const locked = key === 'nickelOre' && !state.research?.completed?.nickelMining;
    return `<div class="stat" data-deposit-resource="${key}"><span>${resourceIcons[key] || ''} ${resourceNames[key] || key}${locked ? ' 🔒' : ''}</span><strong>${locked ? 'Global gesperrt – Forschung „Grabung nach Nickelerz“ erforderlich' : (key === 'crudeOil' || key === 'water') ? amount.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' L' : amount.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' t'}</strong></div>`;
  }).join('');
}

function buildingCost(key, planetId = state.selected) {
  const b = buildingTypes[key];
  const count = Number(getBuildingsOnPlanet(planetId)[key] || 0);
  // Erde: Die ersten zwei Eisenminen sind kostenlos; ab der dritten gilt der hinterlegte Stahlpreis.
  if (key === 'ironMine' && planetId === 'earth') return count < 2 ? 0 : Number(b?.cost || 0);
  return Number(b?.cost || 0);
}

// Gebäudekarten dieser Rohstoffgebäude greifen auf dieselbe Kostenquelle wie der Bauvorgang zu.
// Neue/angepasste Preise müssen dadurch nicht noch einmal in einer Karten-Texttabelle gepflegt werden.
const BUILDING_CARD_COST_KEYS = new Set([
  'stoneQuarry', 'coalMine', 'gasPlant', 'ironMine', 'nickelMine', 'graphiteMine', 'bauxiteMine',
  'siliconMine', 'lithiumMine', 'copperMine', 'crudeOilPump', 'uraniumMine', 'germaniumMineI'
]);

function buildingCardCostText(key, planetId = state.selected) {
  const steelCost = Math.max(0, Number(buildingCost(key, planetId)) || 0);
  const costs = {};
  if (steelCost > 0) costs.steel = steelCost;
  // Zusatzkosten werden direkt aus dieser Kostenfunktion in der Gebäudekarte angezeigt.
  if (key === 'uraniumMine') costs.buildingMaterials = 200;
  if (key === 'germaniumMineI') { costs.buildingMaterials = 3000; costs.chips = 150; costs.microchip = 100; }
  if (key === 'crudeOilPump') costs.buildingMaterials = 40;
  if (key === 'graphiteMine') { costs.buildingMaterials = 1100; costs.glass = 100; }
  if (key === 'habitat') costs.buildingMaterials = 250;

  if (!Object.keys(costs).length) {
    if (key === 'ironMine' && planetId === 'earth') return 'Baukosten: kostenlos (erste zwei Eisenminen auf der Erde)';
    return 'Baukosten: kostenlos';
  }

  const labels = { steel: 'Stahl', buildingMaterials: 'Baustoffe', glass: 'Glas', chips: 'Chips', microchip: 'MicroChips' };
  const list = Object.entries(costs)
    .filter(([, amount]) => Number(amount) > 0)
    .map(([resource, amount]) => `${Number(amount).toLocaleString('de-DE')} t ${labels[resource] || resource}`)
    .join(', ');
  return `Baukosten: ${list}${key === 'ironMine' ? '' : ' pro Gebäude'}${key === 'habitat' ? ' · Laufender Unterhalt: 88 GD pro Ingame-Stunde' : ''}`;
}

function planetTemperatureCelsius(planetId) {
  if (planetId === 'nivaris') return -500;
  // Alle Planeten verwenden dieselbe Berechnung: Nur Segel im Orbit verändern
  // die Temperatur. Eventuelle alte Oberflächen-Einträge werden ignoriert.
  let baseTemperature;
  if (planetId === 'mercury') baseTemperature = 430;
  else if (planetId === 'venus') baseTemperature = 490;
  else {
    const raw = String(bodies[planetId]?.temperature || '');
    const match = raw.match(/-?\d+(?:[.,]\d+)?/);
    baseTemperature = match ? Number(match[0].replace(',', '.')) : Infinity;
  }
  if (!Number.isFinite(baseTemperature)) return baseTemperature;
  return Math.max(
    -273,
    baseTemperature
      - orbitalSolarSailCount(planetId) * 10
      + orbitalWarmingSailCount(planetId) * 10
  );
}

function isBuildingAllowed(key, planetId = state.selected) {
  if (key === 'gasPlant') {
    return state.viewMode === 'surface' &&
      planetId !== 'sun' &&
      !!bodies[planetId] &&
      Number(bodies[planetId]?.resources?.gas || 0) > 0;
  }
  if (key === 'gasPowerPlant') return state.viewMode === 'surface' && planetId !== 'sun' && !!bodies[planetId] && hasPlanetSurface(planetId);
  if (key === 'lithiumBatteryFactory') return state.viewMode === 'surface' && planetId !== 'sun' && !!bodies[planetId];
  if (key === 'batteryStorage') return state.viewMode === 'surface' && planetId !== 'sun' && !!bodies[planetId];
  if (key === 'gasCarbonStorage') return state.viewMode === 'surface' && planetId !== 'sun' && !!bodies[planetId];
  // Orbit-Bauten werden unabhängig von Temperatur und Atmosphärendruck geprüft.
  // Die 50-°C- und 1-bar-Grenzen gelten ausschließlich für die Oberfläche.
  // Der orbitale CO₂-Extraktor braucht nur Orbit-Ansicht, einen Planeten (nicht die Sonne)
  // und die passende Forschung – niemals Oberflächenbedingungen.
  if (key === 'goldMine' || key === 'goldRefinery' || key === 'megaChipFactory' || key === 'megaNanoChipFactory') {
    return state.viewMode === 'surface' && planetId !== 'sun' && !!bodies[planetId] && hasPlanetSurface(planetId);
  }
  if (key === 'orbitalCo2Extractor') {
    return state.viewMode === 'orbit' &&
      planetId !== 'sun' &&
      !!state.research?.completed?.orbitalCo2Extractor;
  }

  // Gebäude mit Produktionsketten werden auf Oberflächen gebaut, niemals direkt im Orbit.
  if (key === 'nickelMine') return state.viewMode === 'surface' && planetId !== 'sun' && !!state.research?.completed?.nickelMining && Number(bodies[planetId]?.resources?.nickelOre || 0) > 0;
  if (key === 'graphiteMine') return state.viewMode === 'surface' && ['earth','luna','mars','io'].includes(planetId) && Number(bodies[planetId]?.resources?.graphite || 0) > 0;
  if (key === 'syntheticGraphitePlant' && (state.viewMode !== 'surface' || planetId === 'sun' || !hasPlanetSurface(planetId))) return false;
  if (key === 'companyHeadquarters') return planetId === 'earth' && state.viewMode === 'surface' && Number(getBuildingsOnPlanet('earth').companyHeadquarters || 0) < 1;
  if (key === 'atmosphereRegulator' || key === 'waterElectrolysis' || key === 'gasRemoval') return state.viewMode === 'surface' && planetId !== 'sun' && !!bodies[planetId] && hasPlanetSurface(planetId);
  if (key === 'liquidStorage') return state.viewMode === 'surface' && planetId !== 'sun';
  if (key === 'refinery') return state.viewMode === 'surface' && planetId !== 'sun' && hasPlanetSurface(planetId) && planetTemperatureCelsius(planetId) < 50;
  if (key === 'orbitLandingPad') return state.viewMode === 'orbit' && planetId !== 'sun';
  if (key === 'woodcutter' && (state.viewMode === 'orbit' || planetId === 'sun' || !hasPlanetSurface(planetId) || planetTemperatureCelsius(planetId) >= 50)) return false;
  if (key === 'treeNursery' && (state.viewMode !== 'surface' || planetId === 'sun' || !hasPlanetSurface(planetId))) return false;
  if (['treeNurseryII','domeTreeNurseryI'].includes(key) && (state.viewMode !== 'surface' || planetId === 'sun' || !hasPlanetSurface(planetId))) return false;
  if (key === 'vineyard') return state.viewMode === 'surface' && planetId === 'earth' && !!bodies.earth && hasPlanetSurface('earth');
  if (key === 'domeVineyard' || key === 'wineFactory') return state.viewMode === 'surface' && planetId !== 'sun' && !!bodies[planetId] && hasPlanetSurface(planetId);
  if (key === 'electronicsWorks') return state.viewMode === 'surface' && planetId !== 'sun' && !!bodies[planetId] && hasPlanetSurface(planetId);
  if (['grainFarmI','grainFarmII','domeFarmII','domeFarm','industrialBakery'].includes(key)) return state.viewMode === 'surface' && planetId !== 'sun' && !!bodies[planetId] && hasPlanetSurface(planetId);
  if (key === 'radioactiveStorageSurface' && (state.viewMode !== 'surface' || planetId === 'sun')) return false;
  if (key === 'radioactiveStorageOrbit') return false;
  if (key === 'radioactiveStorageOrbit' && (state.viewMode !== 'orbit' || planetId === 'sun')) return false;
  if (key === 'chipFactory' && state.viewMode === 'orbit') return false;
  if (key === 'forester' && (state.viewMode === 'orbit' || planetId === 'sun' || planetTemperatureCelsius(planetId) >= 50)) return false;
  if (key === 'vehicleFactory') return planetId !== 'sun' && state.viewMode !== 'orbit' && !!state.research?.completed?.vehicleFactory;
  if (key === 'luxuryFurnitureFactory') return planetId !== 'sun' && state.viewMode !== 'orbit' && !!state.research?.completed?.luxuryFurnitureFactory && !!ensureResearchOrders().completed.kolonistenversorgung;
  if (key === 'ioniumMine' && (planetId !== 'io' || state.viewMode !== 'surface' || Number(getBuildingsOnPlanet(planetId).radioactiveStorageSurface || 0) < 1)) return false;
  if (key === 'observatory' && (planetId !== 'earth' || state.viewMode !== 'surface')) return false;
  if (housingBuildingKeys.includes(key)) {
    // Wohngebäude dürfen auf allen geeigneten Planetenoberflächen gebaut werden.
    // Die Atmosphärenregel entscheidet separat, ob Kolonisten darin wohnen dürfen.
    if (planetId === 'sun' || !hasPlanetSurface(planetId)) return false;
    // Normale Wohngebäude benötigen an der Oberfläche milde Temperaturen.
    // Habitate sind durch ihre Spezialisolierung davon ausgenommen.
    if (state.viewMode === 'surface' && key !== 'habitat') {
      const temperature = planetTemperatureCelsius(planetId);
      if (temperature < -10 || temperature > 50) return false;
    }
    // Normale Wohngebäude können nur innerhalb des Atmosphärenbereichs gebaut werden.
    // Habitate bleiben unabhängig von Außendruck und Sauerstoffmischung verfügbar.
    if (key !== 'habitat' && !getColonistAtmosphereStatus(planetId).normalHousingAllowed) return false;
  }
  // Temperaturgrenze gilt ausschließlich für die Planetenoberfläche, niemals für den Orbit.
  if (state.viewMode === 'surface' && planetId === 'mercury' && mercuryTemperature() > 50 && key !== 'habitat' && key !== 'solarSail' && key !== 'iceMine' && key !== 'co2ProcessingPlant' && key !== 'iceProcessingPlant' && key !== 'algaeFoodProcessor' && key !== 'radioactiveStorageSurface' && key !== 'woodcutter' && key !== 'treeNursery' && key !== 'domeFarm' && key !== 'domeFarmII' && !['titanMine','titanProcessing','titanRefinery'].includes(key)) return false;
  if (state.viewMode === 'surface' && planetId === 'venus' && venusTemperature() > 50 && key !== 'habitat' && key !== 'solarSail' && key !== 'iceMine' && key !== 'co2Extraction' && key !== 'co2ProcessingPlant' && key !== 'iceProcessingPlant' && key !== 'algaeFoodProcessor' && key !== 'radioactiveStorageSurface' && key !== 'woodcutter' && key !== 'treeNursery' && key !== 'domeFarm' && key !== 'domeFarmII' && !['titanMine','titanProcessing','titanRefinery'].includes(key)) return false;
  // Die allgemeine Venus-Bausperre bei hohem Druck gilt nicht für Wohngebäude:
  // deren Freigabe wird wie auf allen anderen Planeten über 0,8–2,0 bar und 15–25 % O₂ geprüft.
  if (state.viewMode === 'surface' && planetId === 'venus' && venusAtmosphericPressure() >= 1 && ![...housingBuildingKeys,'solarSail','co2Extraction','radioactiveStorageSurface','habitat','treeNursery','domeFarm','domeFarmII'].includes(key)) return false;
  // Sonnensegel dürfen – wie planetare Wärmesegel – ausschließlich im Orbit eines Planeten gebaut werden.
  if (key === 'solarSail' && (state.viewMode !== 'orbit' || planetId === 'sun')) return false;
  if (key === 'warmingSail' && (state.viewMode !== 'orbit' || planetId === 'sun')) return false;
  if (key === 'co2Extraction' && planetId !== 'venus') return false;
  if (key === 'iceMine' && (state.viewMode === 'orbit' || Number(bodies[planetId]?.resources?.ice || 0) <= 0)) return false;
  if (key === 'iceProcessingPlant' && (planetId === 'sun' || !state.research?.completed?.iceProcessingPlant)) return false;
  if (key === 'bauxiteMine' && !['earth','luna','mars'].includes(planetId)) return false;
  if (['aluminiumOxideRefinery','aluminiumSmelter'].includes(key) && planetId === 'sun') return false;
  // CO₂-Verarbeitung kann auf allen Planeten außer der Sonne gebaut werden.
  if (key === 'co2ProcessingPlant' && planetId === 'sun') return false;
  if (key === 'co2ProcessingPlant' && !state.research?.completed?.co2ProcessingPlant) return false;
  if (key === 'polymerFactory' && !state.research?.completed?.polymerFactory) return false;
  // Die Gummifabrik ist ohne Forschung auf allen Planeten außer der Sonne baubar. Der Rohölimport erfolgt über Raketen.
  // Die Mondbasis darf auf allen Planeten außer Sonne und Erde gebaut werden.
  if (key === 'moonBase' && ['sun', 'earth'].includes(planetId)) return false;
  if (planetId === 'sun') return false;
  if (key === 'landingPad') return state.viewMode !== 'orbit' && planetId !== 'sun';
  // Baumschule I und II benötigen keinen Außenposten; beide dürfen direkt auf geeigneten Oberflächen gebaut werden.
  if (key !== 'nuclearReactor' && key !== 'nuclearReactorII' && key !== 'radioactiveStorageSurface' && key !== 'radioactiveStorageOrbit' && key !== 'orbitalCo2Extractor' && key !== 'iceMine' && key !== 'iceProcessingPlant' && key !== 'algaeFoodProcessor' && key !== 'treeNursery' && key !== 'treeNurseryII' && key !== 'refinery' && key !== 'radioactiveStorageSurface' && key !== 'radioactiveStorageOrbit' && planetId !== 'earth' && key !== 'outpost' && key !== 'domeFarm' && key !== 'domeFarmII' && key !== 'solarSail' && key !== 'warmingSail' && Number(getBuildingsOnPlanet(planetId).outpost || 0) < 1) return false;
  if (key === 'heliumExtractor' && !['luna','venus','jupiter'].includes(planetId)) return false;
   if (key === 'crudeOilPump' && planetId !== 'earth') return false;
  if (key === 'hydroelectricPlant' && planetId !== 'earth') return false;
  if (key === 'greenhouse' && !state.research?.completed?.greenhouse) return false;
  if ((key === 'uraniumMine' || key === 'uraniumProcessingPlant') && !['earth','luna','mars','mercury'].includes(planetId)) return false;
  if (key === 'uraniumProcessingPlant' && Number(bodies[planetId]?.resources?.uranium || 0) <= 0 && Number(getPlanetStorage(planetId).uranium || 0) <= 0) return false;
  return true;
}

function setGasRemovalGas(gasKey) {
  const allowed = new Set(['co2','oxygen','nitrogen','hydrogen','helium','methane','argon']);
  if (!allowed.has(gasKey) || !bodies[state.selected]) return;
  bodies[state.selected].gasRemovalGas = gasKey;
  saveGame(false);
}

function buildButton(key) {
  // Ein fehlerhafter Gebäudedatensatz darf nicht den gesamten Bau-Dialog blockieren.
  try {
    return buildButtonUnsafe(key);
  } catch (error) {
    console.error(`Fehler beim Erzeugen der Gebäudekarte "${key}":`, error);
    return `<div class="build-card build-card-error"><div><strong>⚠️ ${String(key)}</strong><small>Diese Gebäudekarte konnte nicht geladen werden. Die übrige Gebäudeübersicht bleibt verfügbar.</small></div></div>`;
  }
}

function buildButtonUnsafe(key) {
  if (key === 'germaniumMineI') {
    const b = buildingTypes[key], count = Number(getBuildingsOnPlanet(state.selected).germaniumMineI || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = { steel: 3000, buildingMaterials: 3000, chips: 150, microchip: 100 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>Aktuell gebaut: ${count}</small></div><button class="build-resource" data-building="germaniumMineI" ${affordable ? '' : 'disabled'}>Bauen</button></div>`;
  }
  if (key === 'electronicsWorks') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected).electronicsWorks || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = { steel: 1300, buildingMaterials: 1400, glass: 200, electronics: 100, chips: 50 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card electronics-works-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>Aktueller Stromverbrauch: 0 MW · Aktueller CO₂-Ausstoß: 0 · Arbeiter aktuell benötigt: 0</small></div><button class="build-resource" data-building="electronicsWorks" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'industrialBakery') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected).industrialBakery || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = { steel: 1200, buildingMaterials: 1500, glass: 200, chips: 200 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card industrial-bakery-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>Aktueller Stromverbrauch: 0 MW · Aktueller CO₂-Ausstoß: 0 · Arbeiter aktuell benötigt: 0</small></div><button class="build-resource" data-building="industrialBakery" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  if (['vineyard','domeVineyard','wineFactory'].includes(key)) {
    const b = buildingTypes[key], count = Number(getBuildingsOnPlanet(state.selected)[key] || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = key === 'vineyard' ? { steel: 400, buildingMaterials: 900 } : key === 'domeVineyard' ? { steel: 400, buildingMaterials: 900, glass: 400 } : { steel: 500, buildingMaterials: 800 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card wine-production-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>Aktueller Stromverbrauch: 0 MW · Aktueller CO₂-Ausstoß: 0 · Arbeiter aktuell benötigt: 0</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  if (key === 'domeFarm') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected).domeFarm || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = { steel: 400, buildingMaterials: 300, glass: 800 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card dome-farm-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>Aktueller Stromverbrauch: 0 MW · Arbeiter aktuell benötigt: 0</small></div><button class="build-resource" data-building="domeFarm" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  if (['grainFarmI','grainFarmII','domeFarmII'].includes(key)) {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected)[key] || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = key === 'grainFarmI'
      ? { steel: 500, buildingMaterials: 500 }
      : key === 'grainFarmII'
        ? { steel: 1200, buildingMaterials: 1300, glass: 100 }
        : { steel: 2100, buildingMaterials: 2200, glass: 1000, chips: 300, microchip: 50 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const power = key === 'grainFarmI' ? 0 : 5;
    const workers = key === 'grainFarmI' ? 0 : 25;
    return `<div class="build-card grain-farm-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>Aktueller Stromverbrauch: ${power} MW · CO₂-Ausstoß: 0 · Arbeitskräfte: ${workers}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  if (key === 'gasPowerPlant') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected).gasPowerPlant || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = { steel: 400, buildingMaterials: 900 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="gasPowerPlant" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  if (key === 'goldMine' || key === 'goldRefinery' || key === 'megaChipFactory' || key === 'megaNanoChipFactory') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected)[key] || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = key === 'goldMine' ? { steel: 300, buildingMaterials: 400, chips: 40 } : key === 'megaChipFactory' ? { steel: 300, buildingMaterials: 300, machines: 200 } : key === 'megaNanoChipFactory' ? { steel: 2000, buildingMaterials: 2500, electronics: 500, chips: 300, gold: 100 } : {};
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const costText = key === 'goldMine' ? 'Baukosten: 300 t Stahl · 400 t Baustoffe · 40 t Chips' : key === 'megaChipFactory' ? 'Baukosten: 300 t Stahl · 300 t Baustoffe · 200 t Maschinen' : key === 'megaNanoChipFactory' ? 'Baukosten: 2.000 t Stahl · 2.500 t Baustoffe · 500 t Elektronik · 300 t Chips · 100 t Gold' : 'Keine Baukosten angegeben – derzeit ohne Materialkosten';
    return `<div class="build-card gold-industry-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>${costText}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  if (key === 'gasRemoval') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected).gasRemoval || 0);
    const selected = String(bodies[state.selected]?.gasRemovalGas || 'co2');
    const gasOptions = [['co2','Kohlendioxid (CO₂)'],['oxygen','Sauerstoff'],['nitrogen','Stickstoff'],['hydrogen','Wasserstoff'],['helium','Helium'],['methane','Methan'],['argon','Argon']];
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><label>Zu entfernendes Gas <select data-gas-removal-select onchange="setGasRemovalGas(this.value)">${gasOptions.map(([key,label]) => `<option value="${key}" ${selected===key?'selected':''}>${label}</option>`).join('')}</select></label></div><button class="build-resource" data-building="gasRemoval">Bauen (${count})</button></div>`;
  }
  if (key === 'gasCarbonStorage') {
    const b = buildingTypes[key];
    const mode = state.viewMode === 'orbit' ? 'orbit' : 'surface';
    const buildings = getBuildingsOnPlanet(state.selected);
    const count = gasCarbonStorageCount(state.selected, mode);
    const storage = mode === 'orbit' ? getOrbitStorage(state.selected) : getPlanetStorage(state.selected);
    const costs = { steel: 200, buildingMaterials: 200 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const capacity = count * 100000;
    return `<div class="build-card gas-carbon-storage-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>Standort: ${mode === 'orbit' ? 'Orbit' : 'Planetenoberfläche'} · Aktuelle Kapazität je Rohstoff: ${capacity.toLocaleString('de-DE')} t</small><small>Baukosten: 200 t Stahl · 200 t Baustoffe</small></div><button class="build-resource" data-building="gasCarbonStorage" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  if (key === 'batteryStorage') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected).batteryStorage || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = { steel: 250, buildingMaterials: 300, batteries: 120, electronics: 80, graphite: 50 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const costText = `${costs.steel} t Stahl · ${costs.buildingMaterials} t Baustoffe · ${costs.batteries} t Batterien · ${costs.electronics} t Elektronik · ${costs.graphite} t Graphit`;
    return `<div class="build-card battery-storage-card"><div><strong>${b.icon} ${b.name}</strong><small>100 MWh je Speicher · 30 % Mindestreserve · keine Forschung · unbegrenzt baubar</small><small>Baukosten: ${costText}</small><small>Vorhanden: ${count} · Gesamtkapazität: ${count * 100} MWh</small></div><button class="build-resource" data-building="batteryStorage" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  const b = buildingTypes[key];
  const count = key === 'solarSail' && state.viewMode === 'orbit' ? orbitalSolarSailCount(state.selected) : getBuildingsOnPlanet(state.selected)[key];
  const storage = (['gasCarbonStorage','solarSail','warmingSail','orbitalCo2Extractor','radioactiveStorageOrbit'].includes(key) && state.viewMode === 'orbit') ? getOrbitStorage(state.selected) : getPlanetStorage(state.selected);

  if (key === 'lithiumBatteryFactory') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected).lithiumBatteryFactory || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = { steel: 400, buildingMaterials: 500, copper: 100, electronics: 200, chips: 150 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card lithium-battery-factory-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>Baukosten: 400 t Stahl · 500 t Baustoffe · 100 t Kupfer · 200 t Elektronik · 150 t Chips</small></div><button class="build-resource" data-building="lithiumBatteryFactory" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'syntheticGraphitePlant') {
    const costs = { steel: 1400, buildingMaterials: 1600, glass: 200, graphite: 159 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="syntheticGraphitePlant" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'graphiteMine') {
    const costs = { steel: 800, buildingMaterials: 1100, glass: 100 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card graphite-mine-card"><div><strong>${b.icon} ${b.name}</strong></div><button class="build-resource" data-building="graphiteMine" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  // Flüssiglager ist ein Sondergebäude ohne regulären buildingTypes-Datensatz.
  // Eigenständige Karte in der Kategorie „Flüssiglager“ auf Oberfläche und Orbit.
  if (key === 'liquidStorage') {
    const mode = state.viewMode === 'orbit' ? 'orbit' : 'surface';
    const tankKey = liquidTankLocationKey(state.selected, mode);
    const capacity = liquidTankCapacity(state.selected, mode);
    const fuel = liquidFuelAmount(state.selected, mode);
    const queued = Number(liquidTankBuildQueue[tankKey] || 0) > 0;
    const remaining = queued ? Math.max(0, 30 - (gameNow() - Number(liquidTankBuildStarted[tankKey] || gameNow())) / 1000) : 0;
    const affordable = Number(storage.buildingMaterials || 0) >= 500 && Number(storage.steel || 0) >= 500;
    const allowed = isBuildingAllowed(key, state.selected);
    const pct = capacity > 0 ? Math.min(100, fuel / capacity * 100) : 0;
    return `<div class="build-card liquid-tank-card"><div><strong>🛢️ Flüssiglager</strong><small>50.000 L Kapazität je Tank · Kosten: 500 t Baustoffe und 500 t Stahl · Bauzeit: 30 Sekunden · keine Forschung · ${mode === 'orbit' ? 'Orbit' : 'Planetenoberfläche'}</small><div class="liquid-tank-summary"><span>${fuel.toLocaleString('de-DE', { maximumFractionDigits: 2 })} / ${capacity.toLocaleString('de-DE')} L</span><strong>${pct.toFixed(1)} %</strong></div><div class="liquid-tank-progress"><i style="width:${pct}%"></i></div>${queued ? `<small>Tank im Bau · noch ${remaining.toFixed(1)} Sekunden</small>` : ''}${!capacity && !queued ? '<small>Noch kein Tank an diesem Standort gebaut.</small>' : ''}</div><button class="build-resource" data-building="liquidStorage" ${queued || !affordable || !allowed ? 'disabled' : ''}>${queued ? 'Im Bau' : 'Tank bauen'}</button></div>`;
  }

  if (key === 'syntheticGraphitePlant') {
    const costs = { steel: 1400, buildingMaterials: 1600, glass: 200, graphite: 159 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld.syntheticGraphitePlant = Number(bld.syntheticGraphitePlant || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }

  if (key === 'graphiteMine') {
    const costs = { steel: 800, buildingMaterials: 1100, glass: 100 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) {
      storage[r] = Math.max(0, Number(storage[r] || 0) - amount);
    }
    bld.graphiteMine = Number(bld.graphiteMine || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }

  if (key === 'gasCarbonStorage') {
    const costs = { steel: 200, buildingMaterials: 200 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    const countKey = state.viewMode === 'orbit' ? 'gasCarbonStorageOrbit' : 'gasCarbonStorage';
    bld[countKey] = Number(bld[countKey] || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }

  if (key === 'companyHeadquarters') {
    const costs = { steel: 2000, buildingMaterials: 1000, glass: 250 };
    const affordable = Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const allowed = isBuildingAllowed(key, state.selected);
    const built = Number(count || 0) > 0;
    return `<div class="build-card company-headquarters-build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Nur einmal baubar</small></div><button class="build-resource" data-building="${key}" ${!allowed || !affordable || built ? 'disabled' : ''}>${built ? 'Gebaut' : 'Zentrale bauen'}</button></div>`;
  }

  if (key === 'atmosphereRegulator') {
    const costs = { steel: 200, buildingMaterials: 200 };
    const queue = ensureAtmosphereRegulatorBuildQueue(state.selected);
    const affordable = isBuildingAllowed(key, state.selected) &&
      Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const queuedText = queue.length
      ? `<small class="vehicle-factory-queue">${queue.length} Atmosphären-Regulator(en) im Bau · Bauzeit je Gebäude: 10 Ingame-Sekunden</small>`
      : '';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small>${queuedText}</div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'waterElectrolysis') {
    const costs = { steel: 200, buildingMaterials: 200 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'treeNurseryII' || key === 'domeTreeNurseryI') {
    const costs = key === 'treeNurseryII'
      ? { steel: 500, buildingMaterials: 500 }
      : { steel: 1800, buildingMaterials: 2200, glass: 900 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'treeNursery') {
    const costs = { steel: 150, glass: 100, buildingMaterials: 200 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'radioactiveStorageSurface' || key === 'radioactiveStorageOrbit') {
    const costs = { steel: 500, buildingMaterials: 500, glass: 200, electronics: 100 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const cap = Number(count || 0) * 10000;
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Aktuelle Kapazität an diesem Standort: ${cap.toLocaleString('de-DE')} t</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (housingBuildingKeys.includes(key)) {
    const costs = housingCosts[key];
    const affordable = isBuildingAllowed(key) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const costText = Object.entries(costs).map(([r, amount]) => `${amount.toLocaleString('de-DE')} t ${({steel:'Stahl',buildingMaterials:'Baustoffe',glass:'Glas'})[r] || r}`).join(' · ');
    const allowedText = isBuildingAllowed(key) ? '' : (key === 'habitat' ? ' · auf allen Planetenoberflächen außer der Sonne' : ' · nur auf der Erde');
    const upkeepText = key === 'habitat' ? ' · Unterhalt: 88 GünniDollar pro Ingame-Stunde' : '';
    const habitatDetails = key === 'habitat' ? ' · Auf allen Planetenoberflächen außer der Sonne baubar · Spezialisolierung: unabhängig von der Planetentemperatur · bei 0–30 bar Außendruck und unabhängig von der äußeren Sauerstoffmischung bewohnbar · Kapazität: 150 Kolonisten' : '';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Baukosten: ${costText}${upkeepText}${habitatDetails}${allowedText}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count || 0})</button></div>`;
  }

  if (key === 'woodcutter') {
    const costs = { steel: 380, glass: 200, buildingMaterials: 900 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>🪵 Sägewerk</strong><small>Verbraucht 0,01 t Bäume/s · produziert 0,009 t Biomasse/s und 0,009 t Bretter/s · ohne Forschung · auf allen Planetenoberflächen baubar · Baukosten: 380 t Stahl · 200 t Glas · 900 t Baustoffe</small></div><button class="build-resource" data-building="woodcutter" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'forester') {
    const costs = { steel: 290, polymers: 100, chips: 150, glass: 100 };
    const researched = !!state.research?.completed?.forester;
    const contractDone = !!ensureResearchOrders().completed.regenerativeChange;
    const queue = ensureForesterBuildQueue(state.selected);
    const affordable = researched && contractDone && isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const status = !contractDone ? ' · Voraussetzung: Forschungsvertrag „Regenerative Veränderung"' : !researched ? ' · Voraussetzung: Forschung Förster (16.000 FP)' : !isBuildingAllowed(key, state.selected) ? ' · Nur auf Planeten unter 50 °C und auf der Oberfläche baubar' : '';
    const queueText = queue.length ? `<small class="vehicle-factory-queue">${queue.length} Förster im Bau · Bauzeit je Gebäude: 2 Ingame-Minuten</small>` : '';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${status} · Baukosten: 290 t Stahl · 100 t Polymere · 150 t Chips · 100 t Glas</small>${queueText}</div><button class="build-resource" data-building="forester" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'observatory') {
    const costs = { steel: 1000, buildingMaterials: 800, electronics: 250, glass: 200 };
    const affordable = Number(count || 0) < 1 && isBuildingAllowed(key) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>${Number(count || 0) ? 'Gebaut' : 'Bauen'}</button></div>`;
  }

  if (key === 'polymerFactory') {
    const researched = !!state.research?.completed?.polymerFactory;
    const affordable = researched && Number(storage.steel || 0) >= 500 && Number(storage.buildingMaterials || 0) >= 500 && Number(storage.electronics || 0) >= 200 && isBuildingAllowed(key);
    const status = researched ? '' : ' · Voraussetzung: Forschung „Polymerfabrik“';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'rubberFactory') {
    const costs = { steel: 500, chips: 50, glass: 100, buildingMaterials: 800 };
    const affordable = isBuildingAllowed(key) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Baukosten: 500 t Stahl · 50 t Chips · 100 t Glas · 800 t Baustoffe</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count || 0})</button></div>`;
  }

  if (key === 'plasticFactory') {
    const costs = { steel: 400, chips: 40, glass: 80, buildingMaterials: 600 };
    const affordable = isBuildingAllowed(key) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Baukosten: 400 t Stahl · 40 t Chips · 80 t Glas · 600 t Baustoffe</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count || 0})</button></div>`;
  }

  if (key === 'luxuryFurnitureFactory') {
    const costs = { steel: 1200, buildingMaterials: 800, glass: 250, chips: 100, electronics: 150 };
    const researched = !!ensureResearchOrders().completed.kolonistenversorgung && !!state.research?.completed?.luxuryFurnitureFactory;
    const affordable = researched && isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const status = researched ? '' : ' · Voraussetzung: Vertrag „Kolonistenversorgung“ und Forschung (6.000 FP, 12 Ingame-Stunden)';
    return `<div class="build-card"><div><strong>🛋️ Luxusmöbelfabrik</strong><small>${b.text}${status} · Baukosten: 1.200 t Stahl, 800 t Baustoffe, 250 t Glas, 100 t Chips, 150 t Elektronik</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count || 0})</button></div>`;
  }

  if (key === 'lithiumBatteryFactory') {
    const costs = { steel: 400, buildingMaterials: 500, copper: 100, electronics: 200, chips: 150 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card lithium-battery-factory-card"><div><strong>🔋 Lithium-Batteriefabrik</strong><small>Produktion 0,005 t/s · 30 Arbeiter · Verbrauch: 0,08 t Lithium, 0,04 t Kupfer, 0,02 t Kunststoff, 0,01 t Elektronik und 0,01 t Graphit je Sekunde</small></div><button class="build-resource" data-building="lithiumBatteryFactory" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'vehicleFactory') {
    const costs = { steel: 500, buildingMaterials: 250, electronics: 100, chips: 200 };
    const queue = ensureVehicleFactoryQueue(state.selected);
    const researched = !!state.research?.completed?.vehicleFactory;
    const affordable = researched && isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const queueText = queue.length ? `<small class="vehicle-factory-queue">${queue.length} Fahrzeugfabrik(en) im Bau · Bauzeit je Fabrik: 120 Sekunden</small>` : '';
    const status = researched ? '' : ' · Voraussetzung: Forschung Fahrzeugfabrik (1.500 FP, 5 Minuten)';
    return `<div class="build-card vehicle-factory-card"><div><strong>${b.icon} ${b.name}</strong><small>Produziert Fahrzeuge · Bauzeit: 120 Sekunden${status}</small>${queueText}</div><button class="build-resource" data-building="vehicleFactory" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }


  if (key === 'crudeOilPump') {
    if (key === 'gasRemoval') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected).gasRemoval || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = { steel: 200, buildingMaterials: 200 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small><small>Baukosten: 200 t Stahl · 200 t Baustoffe</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  const cost = buildingCost(key, state.selected);
    const affordable = isBuildingAllowed(key, state.selected) && Number(storage.steel || 0) >= cost && Number(storage.buildingMaterials || 0) >= 40;
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · ${buildingCardCostText(key, state.selected).replace(/^Baukosten:\s*/i, '')}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (['titanMine','titanProcessing','titanRefinery'].includes(key)) {
    const costs = key === 'titanMine' ? {steel:150,machines:50,electronics:30} : key === 'titanProcessing' ? {steel:250,machines:100,electronics:50} : {steel:400,machines:150,electronics:100};
    const affordable = Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount) && isBuildingAllowed(key);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'uraniumMine') {
    const costs = { steel: buildingCost(key, state.selected), buildingMaterials: 200 };
    const affordable = Object.entries(costs).every(([resource, amount]) => Number(storage[resource] || 0) >= amount) && isBuildingAllowed(key, state.selected);
    const allowedText = isBuildingAllowed(key) ? '' : ' · nur Erde/Luna/Mars/Merkur';
    const costText = Object.entries(costs).filter(([, amount]) => Number(amount) > 0).map(([resource, amount]) => `${Number(amount).toLocaleString('de-DE')} t ${{steel:'Stahl',buildingMaterials:'Baustoffe'}[resource]}`).join(', ');
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Baukosten: ${costText}${allowedText}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  if (key === 'ioniumMine') {
    const hasSafeStorage = Number(getBuildingsOnPlanet(state.selected).radioactiveStorageSurface || 0) > 0;
    const affordable = Number(storage.steel || 0) >= 300 && Number(storage.buildingMaterials || 0) >= 200 && isBuildingAllowed(key) && hasSafeStorage;
    const status = !hasSafeStorage ? ' · zuerst ein Radioaktivstofflager auf Io bauen' : (!isBuildingAllowed(key) ? ' · nur auf Io und nur an der Oberfläche' : '');
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count || 0})</button></div>`;
  }
  if (key === 'uraniumProcessingPlant') {
    const affordable = Number(storage.steel || 0) >= 500 && Number(storage.buildingMaterials || 0) >= 300 && isBuildingAllowed(key);
    const allowedText = isBuildingAllowed(key) ? '' : ' · nur auf Planeten mit Uranvorkommen';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${allowedText}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }
  if (key === 'nuclearFuelPlant') {
    const affordable = Number(storage.steel || 0) >= 1000 && Number(storage.buildingMaterials || 0) >= 600 && Number(storage.electronics || 0) >= 100 && isBuildingAllowed(key);
    const allowedText = isBuildingAllowed(key) ? '' : ' · benötigt Uranaufbereitungsanlage oder aufbereitetes Uran';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${allowedText}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'nuclearReactorII') {
    const b = buildingTypes[key];
    const count = Number(getBuildingsOnPlanet(state.selected).nuclearReactorII || 0);
    const storage = getPlanetStorage(state.selected);
    const costs = { steel: 3000, buildingMaterials: 5900 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'nuclearReactor') {
    const researched = !!state.research?.completed?.nuclearReactor;
    const affordable = Number(storage.steel || 0) >= 5000 &&
      Number(storage.buildingMaterials || 0) >= 7000 &&
      Number(storage.electronics || 0) >= 2000 &&
      isBuildingAllowed(key) && researched;
    const status = researched ? '' : ' · Voraussetzung: Forschung „Kernreaktor“';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'electronicsFactory') {
    const affordable = Number(storage.steel || 0) >= 500 &&
      Number(storage.buildingMaterials || 0) >= 300 && isBuildingAllowed(key);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'chipFactory') {
    const costs = { buildingMaterials: 2000 };
    const allowed = isBuildingAllowed(key, state.selected);
    const affordable = allowed && Object.entries(costs).every(([resource, amount]) => Number(storage[resource] || 0) >= amount);
    const missing = Object.entries(costs)
      .filter(([resource, amount]) => Number(storage[resource] || 0) < amount)
      .map(([resource, amount]) => `${Math.max(0, amount - Number(storage[resource] || 0)).toLocaleString('de-DE')} t ${({ buildingMaterials: 'Baustoffe', electronics: 'Elektronik' })[resource]}`)
      .join(', ');
    const status = !allowed
      ? (state.viewMode === 'orbit' ? ' · Bau nur auf der Planetenoberfläche möglich' : ' · Auf diesem Planeten derzeit nicht baubar')
      : (missing ? ` · Es fehlen: ${missing}` : '');
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count || 0})</button></div>`;
  }

  if (key === 'solarSail') {
    const count = orbitalSolarSailCount(state.selected);
    const temperature = planetTemperatureCelsius(state.selected);
    const affordable = Number(storage.steel || 0) >= 100 &&
      Number(storage.buildingMaterials || 0) >= 100 &&
      isBuildingAllowed(key);
    const projected = Math.max(-273, temperature - 10);
    const locationText = state.viewMode === 'orbit' ? ` · Standort: ${bodies[state.selected].name}-Orbit` : ' · ausschließlich im Orbit baubar';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${locationText}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'warmingSail') {
    const count = orbitalWarmingSailCount(state.selected);
    const temperature = planetTemperatureCelsius(state.selected);
    const costs = { steel: 100, buildingMaterials: 100 };
    const affordable = state.viewMode === 'orbit' && state.selected !== 'sun' && Object.entries(costs).every(([resource, amount]) => Number(storage[resource] || 0) >= amount) && isBuildingAllowed(key);
    const projected = temperature + 10;
    const locationText = ' · nur im Orbit baubar';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${locationText}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'iceMine') {
    const costs = { steel: 100, buildingMaterials: 50 };
    const affordable = isBuildingAllowed(key) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Baukosten: 100 t Stahl, 50 t Baustoffe</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'iceProcessingPlant') {
    const researched = !!state.research?.completed?.iceProcessingPlant;
    const costs = { steel: 100, buildingMaterials: 50, electronics: 20 };
    const affordable = researched && isBuildingAllowed(key) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const status = researched ? '' : ' · Voraussetzung: Forschung „Eisverarbeitungsanlage“';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Baukosten: 100 t Stahl, 50 t Baustoffe, 20 t Elektronik${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count || 0})</button></div>`;
  }


  if (key === 'hydroelectricPlant' || key === 'greenhouse') {
    const researched = !!state.research?.completed?.[key];
    const costs = key === 'hydroelectricPlant' ? { steel: 700, machines: 100, electronics: 50 } : { steel: 500, polymers: 20, buildingMaterials: 300 };
    const affordable = researched && isBuildingAllowed(key) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const status = researched ? '' : ` · Voraussetzung: Forschung „${b.name}“`;
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'orbitalCo2Extractor') {
    const researched = !!state.research?.completed?.orbitalCo2Extractor;
    const storage = getOrbitStorage(state.selected);
    const costs = { aluminium: 50, polymers: 40, chips: 20, steel: 190 };
    const allowed = isBuildingAllowed(key, state.selected);
    const missing = Object.entries(costs)
      .filter(([resource, amount]) => Number(storage[resource] || 0) < amount)
      .map(([resource, amount]) => `${Math.max(0, amount - Number(storage[resource] || 0)).toLocaleString('de-DE')} t ${resourceNames[resource] || resource}`);
    const affordable = researched && allowed && missing.length === 0;
    const status = !researched
      ? ' · Voraussetzung: Forschung „Orbitaler CO₂-Extraktor“'
      : state.viewMode !== 'orbit'
        ? ' · Nur in der Orbit-Ansicht baubar'
        : state.selected === 'sun'
          ? ' · Im Sonnenorbit nicht baubar'
          : missing.length
            ? ` · Fehlende Materialien im Orbit-Lager: ${missing.join(', ')}`
            : ' · Forschung abgeschlossen und Materialien vorhanden';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Kosten aus dem Orbit-Lager: 50 t Aluminium, 40 t Polymere, 20 t Chips, 190 t Stahl${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count || 0})</button></div>`;
  }


  if (key === 'solarPlant') {
    const researched = !!state.research?.completed?.solarPlant;
    const affordable = Number(storage.steel || 0) >= 30 &&
      Number(storage.buildingMaterials || 0) >= 10 &&
      Number(storage.electronics || 0) >= 20 &&
      isBuildingAllowed(key) && researched;
    const status = researched ? '' : ' · Voraussetzung: Forschung „Solaranlage“';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>30 t Stahl · 10 t Baustoffe · 20 t Elektronik${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'moonBase') {
    const researched = !!state.research?.completed?.moonBase;
    const affordable = Number(storage.steel || 0) >= 300 && Number(storage.buildingMaterials || 0) >= 100 && isBuildingAllowed(key) && researched;
    const status = researched ? '' : ' · Voraussetzung: Forschung „Mondbasis“';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  if (key === 'refinery') {
    const costs = { steel: 200, buildingMaterials: 200 };
    const allowed = isBuildingAllowed(key, state.selected);
    const affordable = allowed && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    const status = allowed ? '' : (state.viewMode !== 'surface' ? ' · nur auf der Oberfläche baubar' : ` · nur auf Planeten unter 50 °C (aktuell ${planetTemperatureCelsius(state.selected).toFixed(0)} °C)`);
    const tankCapacity = liquidTankCapacity(state.selected, 'surface');
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · Baukosten: 200 t Stahl, 200 t Baustoffe · Flüssiglagerkapazität: ${tankCapacity.toLocaleString('de-DE')} L${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'fusionReactor') {
    const researched = !!state.research?.completed?.fusionReactor;
    const affordable = Number(storage.steel || 0) >= b.cost && isBuildingAllowed(key) && researched;
    const status = researched ? '' : ' · Voraussetzung: Forschung „Fusionsreaktor“';
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · ${b.cost} t Stahl${status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
  }

  const cost = buildingCost(key, state.selected);
  const affordable = Number(storage.steel || 0) >= cost && isBuildingAllowed(key, state.selected);
  const costText = BUILDING_CARD_COST_KEYS.has(key)
    ? buildingCardCostText(key, state.selected).replace(/^Baukosten:\s*/i, '')
    : (cost === 0 ? 'kostenlos' : `${cost} t Stahl`);
  const extraText = key === 'ironMine' && state.selected !== 'earth' ? ' · nicht kostenlos' : '';
  const unavailableText = key === 'heliumExtractor' && !isBuildingAllowed(key) ? ' · nur Luna/Venus/Jupiter' : '';
  const co2Status = key === 'co2ProcessingPlant' && !isBuildingAllowed(key) ? ' · nur auf Venus' : '';
  return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text} · ${costText}${extraText}${unavailableText}${co2Status}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${count})</button></div>`;
}

function setPlanetView(mode) {
  if (state.selected === 'sun' || !hasPlanetSurface(state.selected)) return;
  state.viewMode = mode === 'orbit' ? 'orbit' : 'surface';
  renderInfo();
}

function bindPlanetViewControls() {
  infoPanel.querySelectorAll('[data-planet-view]').forEach(btn => {
    btn.addEventListener('click', () => setPlanetView(btn.dataset.planetView));
  });
}

function renderPlanetViewSwitch() {
  if (!hasPlanetSurface(state.selected)) return `<div class="planet-view-switch"><button type="button" class="view-switch-btn active" disabled>🛰️ Nur Orbit – keine Oberfläche</button></div>`;
  return `<div class="planet-view-switch" role="group" aria-label="Ansicht wechseln">
    <button type="button" class="view-switch-btn ${state.viewMode === 'surface' ? 'active' : ''}" data-planet-view="surface">🌍 Oberfläche</button>
    <button type="button" class="view-switch-btn ${state.viewMode === 'orbit' ? 'active' : ''}" data-planet-view="orbit">🛰️ Orbit</button>
  </div>`;
}

function renderOrbitInfo(body) {
  if (!isPlanetDiscovered(state.selected)) {
    return `<h2>🪐 ${body.name}</h2><p class="hint">Dieser Planet ist noch nicht freigeschaltet. Stationiere Entdeckungssatelliten, um ihn vollständig zu entdecken.</p>${renderPlanetExplorationPanel(state.selected, body)}${renderSystem2OrbitSatellitePanel(body)}`;
  }
  const orbitalRockets = rockets.filter(r => r.status !== 'returned' && (r.to === state.selected || r.from === state.selected));
  const orbitalLanded = orbitalRockets.filter(r => r.status === 'orbit');
  const landed = orbitalRockets.filter(r => r.status === 'landed');
  const rocketList = orbitalRockets.length
    ? orbitalRockets.map(r => {
        const phase = r.status === 'orbit' ? '🛰️ Im Orbit' : r.status === 'landed' ? '🛬 Oberfläche' : r.status === 'returning' ? '↩️ Rückflug' : '🚀 Anflug';
        return `<div class="stat"><span>🚀 ${r.name}</span><strong>${phase}</strong></div>`;
      }).join('')
    : '<p class="hint">Keine Raketen in diesem Orbit.</p>';
  return `<header class="planet-header"><div class="planet-info"><span class="planet-icon">${state.selected === 'earth' ? '🌍' : state.selected === 'nivaris' ? '🌌' : '🪐'}</span><div class="planet-heading-text"><div class="planet-title">${body.name}</div><div class="planet-sub">${body.type} · Orbit</div></div></div>${renderPlanetViewSwitch()}<button id="planet-build-menu-button" class="build-btn" type="button" ${state.selected === 'sun' ? 'disabled' : ''}>🏗️ Baumenü</button></header>
    <div class="planet-detail-content">
    ${body.atmosphere?.pressure ? `<div class="stat"><span>Atmosphärendruck</span><strong>${body.atmosphere.pressure} bar</strong></div>` : ''}
    ${renderPlanetExplorationPanel(state.selected, body)}
    <div class="orbit-pill-container" aria-label="Orbit-Kacheln">
      ${renderSystem2OrbitSatellitePanel(body)}
      ${renderElectricityTile(state.selected)}
    </div>
    ${renderElectricityPanel(state.selected)}
    <h3>🛰️ Orbitalstatus</h3>
    <div class="stat"><span>Raketen im Orbit</span><strong>${orbitalLanded.length}</strong></div>
    <div class="stat"><span>Raketen auf Oberfläche</span><strong>${landed.length}</strong></div>
    <div class="stat"><span>Gesamt im Raumverkehr</span><strong>${orbitalRockets.length}</strong></div>
    <hr><h3>🚀 Raumverkehr</h3>${rocketList}
    <hr></div>`;
}

function captureDetailsOpenState(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll('details')).map((details, index) => ({
    index,
    signature: `${details.className || ''}|${(details.querySelector('summary')?.textContent || '').trim().replace(/\s+/g, ' ')}`,
    open: details.open
  }));
}
function restoreDetailsOpenState(container, snapshot) {
  if (!container || !Array.isArray(snapshot)) return;
  const detailsList = Array.from(container.querySelectorAll('details'));
  const used = new Set();
  snapshot.forEach(saved => {
    let target = detailsList.find((details, index) => !used.has(index) &&
      `${details.className || ''}|${(details.querySelector('summary')?.textContent || '').trim().replace(/\s+/g, ' ')}` === saved.signature);
    if (target) {
      const index = detailsList.indexOf(target);
      used.add(index);
      target.open = saved.open;
    }
  });
}

const PLANET_RESOURCE_DETAILS_KEY = 'solarFrontierPlanetResourceDetails_v2';
function getPlanetResourceDetailsState() {
  try {
    const value = JSON.parse(localStorage.getItem(PLANET_RESOURCE_DETAILS_KEY) || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch { return {}; }
}
function bindPlanetResourceDetails() {
  const saved = getPlanetResourceDetailsState();
  const planetId = state.selected;
  const mode = state.viewMode === 'orbit' ? 'orbit' : 'surface';
  const sections = [
    { selector: '.planet-resources-details', id: 'planet-resources', legacy: true },
    { selector: '.radioactive-storage-section', id: 'radioactive-storage' },
    { selector: '.luxury-storage-section', id: 'luxury-storage' }
  ];
  sections.forEach(({ selector, id, legacy }) => {
    document.querySelectorAll(selector).forEach(details => {
      const key = `${planetId}:${mode}:${id}`;
      // Die Rohstoffliste war bereits separat gespeichert; vorhandene Einstellungen bleiben erhalten.
      const initial = Object.prototype.hasOwnProperty.call(saved, key)
        ? saved[key] === true
        : (legacy && Object.prototype.hasOwnProperty.call(saved, planetId) ? saved[planetId] === true : false);
      details.open = initial;
      details.addEventListener('toggle', () => {
        const current = getPlanetResourceDetailsState();
        current[key] = details.open;
        try { localStorage.setItem(PLANET_RESOURCE_DETAILS_KEY, JSON.stringify(current)); } catch {}
      });
    });
  });
}

function renderInfo() {
  const openDetails = captureDetailsOpenState(infoPanel);
  // Werte und Fokus von Eingabefeldern bei Live-Updates (z. B. Raketenlieferungen)
  // erhalten. Ohne Fokus-Wiederherstellung verliert das ersetzte Eingabefeld
  // auf Mobilgeräten den Tastaturfokus und die Eingabe springt weg.
  const active = document.activeElement;
  const activeId = active && infoPanel.contains(active) ? active.id : '';
  const activeValue = activeId ? active.value : undefined;
  let selectionStart = null, selectionEnd = null, selectionDirection = 'none';
  if (activeId && typeof active.selectionStart === 'number') {
    selectionStart = active.selectionStart;
    selectionEnd = active.selectionEnd;
    selectionDirection = active.selectionDirection || 'none';
  }
  const atmosphereGas = infoPanel.querySelector('#planet-atmosphere-gas')?.value;
  const atmosphereAmount = infoPanel.querySelector('#planet-atmosphere-amount')?.value;
  renderInfoInternal();
  restoreDetailsOpenState(infoPanel, openDetails);
  const nextGas = infoPanel.querySelector('#planet-atmosphere-gas');
  const nextAmount = infoPanel.querySelector('#planet-atmosphere-amount');
  if (nextGas && atmosphereGas && [...nextGas.options].some(option => option.value === atmosphereGas)) {
    nextGas.value = atmosphereGas;
  }
  if (nextAmount && atmosphereAmount !== undefined) nextAmount.value = atmosphereAmount;
  if (activeId) {
    const nextActive = document.getElementById(activeId);
    if (nextActive && infoPanel.contains(nextActive)) {
      if (activeValue !== undefined) nextActive.value = activeValue;
      nextActive.focus({ preventScroll: true });
      if (selectionStart !== null && typeof nextActive.setSelectionRange === 'function') {
        try { nextActive.setSelectionRange(selectionStart, selectionEnd, selectionDirection); } catch {}
      }
    }
  }
}

function freightResourceLabel(key) {
  const labels = { iron:'Eisen', ironOre:'Eisenerz', steel:'Stahl', stone:'Stein', silicon:'Silizium', lithium:'Lithium', copper:'Kupfer', copperOre:'Kupfererz', uranium:'Uran', helium3:'Helium-3', water:'Wasser', ice:'Eis', glass:'Glas', chips:'Chips', electronics:'Elektronik', computers:'Computer', plastic:'Kunststoff', polymers:'Polymere', rubber:'Gummi', wood:'Holz', biomass:'Biomasse', food:'Nahrung', oxygen:'Sauerstoff', hydrogen:'Wasserstoff', nitrogen:'Stickstoff', co2:'CO₂', fuel:'Treibstoff', ionium:'Ionium', luxuryFurniture:'Luxusmöbel', vehicles:'Fahrzeuge', crudeOil:'Rohöl', gas:'Gas' };
  return labels[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());
}
function freightResourceKeys(id) {
  const a = getPlanetStorage(id), b = getOrbitStorage(id);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => typeof a[k] === 'number' || typeof b[k] === 'number').filter(k => !['money','günnidollar','colonists'].includes(k.toLowerCase())).sort();
}
function freightTransfer(id, direction, resource, amount) {
  const surface = getPlanetStorage(id), orbit = getOrbitStorage(id);
  const source = direction === 'surface-orbit' ? surface : orbit;
  const destination = direction === 'surface-orbit' ? orbit : surface;
  const requested = Math.max(0, Number(amount) || 0);
  const available = Math.max(0, Number(source[resource]) || 0);
  const moved = Math.min(requested, available);
  if (!moved) return 0;
  source[resource] = available - moved;
  destination[resource] = Math.max(0, Number(destination[resource]) || 0) + moved;
  return moved;
}
function renderFreightPanel(id) {
  const rules = bodies[id].freightAutomation || (bodies[id].freightAutomation = { enabled:false, direction:'surface-orbit', resource:'iron', target:0, reserve:0 });
  const keys = freightResourceKeys(id);
  if (!keys.includes(rules.resource)) rules.resource = keys[0] || '';
  const options = keys.map(k => `<option value="${k}" ${k === rules.resource ? 'selected' : ''}>${freightResourceLabel(k)}</option>`).join('');
  return `<details class="freight-transport-details"><summary>📦 Frachttransport Oberfläche ↔ Orbit</summary>
    <div class="planet-storage-content">
      <label for="freight-direction">Transportrichtung</label>
      <select id="freight-direction"><option value="surface-orbit" ${rules.direction === 'surface-orbit' ? 'selected' : ''}>Oberfläche → Orbit</option><option value="orbit-surface" ${rules.direction === 'orbit-surface' ? 'selected' : ''}>Orbit → Oberfläche</option></select>
      <label for="freight-resource">Rohstoff</label><select id="freight-resource">${options}</select>
      <label for="freight-amount">Manuelle Menge</label><input id="freight-amount" type="number" min="0" step="any" value="1">
      <button type="button" id="freight-transfer">Sofort transportieren</button>
      <hr><label><input type="checkbox" id="freight-auto" ${rules.enabled ? 'checked' : ''}> Automatisch bis zum Zielbestand auffüllen</label>
      <label for="freight-target">Zielbestand am Zielort</label><input id="freight-target" type="number" min="0" step="any" value="${Number(rules.target)||0}">
      <label for="freight-reserve">Mindestbestand am Ausgangsort</label><input id="freight-reserve" type="number" min="0" step="any" value="${Number(rules.reserve)||0}">
      <button type="button" id="freight-save-rule">Automatik speichern</button>
      <p class="hint" id="freight-status">Automatik wird sofort bis zum Zielbestand ausgeführt, der Mindestbestand bleibt am Ausgangsort.</p>
    </div></details>`;
}
function bindFreightPanel(id) {
  const panel = infoPanel.querySelector('.freight-transport-details');
  if (!panel) return;
  const $ = sel => panel.querySelector(sel);
  const direction = $('#freight-direction'), resource = $('#freight-resource');
  const amount = $('#freight-amount'), enabled = $('#freight-auto'), target = $('#freight-target'), reserve = $('#freight-reserve');
  const status = $('#freight-status');
  const rules = bodies[id].freightAutomation || (bodies[id].freightAutomation = {});
  const saveRule = () => {
    rules.enabled = !!enabled.checked;
    rules.direction = direction.value;
    rules.resource = resource.value;
    rules.target = Math.max(0, Number(target.value)||0);
    rules.reserve = Math.max(0, Number(reserve.value)||0);
  };
  $('#freight-transfer').addEventListener('click', () => {
    const moved = freightTransfer(id, direction.value, resource.value, amount.value);
    status.textContent = moved > 0 ? `${moved.toLocaleString('de-DE')} t sofort transportiert.` : 'Kein Bestand für den Transport verfügbar.';
    renderInfo();
  });
  $('#freight-save-rule').addEventListener('click', () => {
    saveRule();
    const source = direction.value === 'surface-orbit' ? getPlanetStorage(id) : getOrbitStorage(id);
    const destination = direction.value === 'surface-orbit' ? getOrbitStorage(id) : getPlanetStorage(id);
    const key = resource.value;
    const gap = Math.max(0, rules.target - (Number(destination[key])||0));
    const movable = Math.max(0, (Number(source[key])||0) - rules.reserve);
    const moved = rules.enabled ? freightTransfer(id, rules.direction, key, Math.min(gap, movable)) : 0;
    status.textContent = rules.enabled ? (moved > 0 ? `${moved.toLocaleString('de-DE')} t automatisch transportiert.` : 'Zielbestand erreicht oder Mindestbestand schützt den Ausgangsort.') : 'Automatik deaktiviert.';
    renderInfo();
  });
  // Bestehende aktive Regel wird beim Öffnen der Ansicht sofort ausgeführt.
  if (rules.enabled && rules.resource) {
    const source = rules.direction === 'surface-orbit' ? getPlanetStorage(id) : getOrbitStorage(id);
    const destination = rules.direction === 'surface-orbit' ? getOrbitStorage(id) : getPlanetStorage(id);
    const gap = Math.max(0, (Number(rules.target)||0) - (Number(destination[rules.resource])||0));
    const movable = Math.max(0, (Number(source[rules.resource])||0) - (Number(rules.reserve)||0));
    freightTransfer(id, rules.direction, rules.resource, Math.min(gap, movable));
  }
}

function showNivarisMessage() {
  if (state.selected !== 'nivaris') return;
  alert('Ein mystisch kalter Planet, die Oberfläche wirkt tot. Alles ist überzogen mit einer Schicht Eis. In seiner Dunkelheit ertönt eine leise Nachricht.\n\n„Hallo, ist hier jemand? Wir leben auf Xyhbel Ffkf.“\n\nDie Nachricht wird nicht verstanden.');
}

function renderPlanetBuildingSummary(planetId) {
  const counts = getBuildingsOnPlanet(planetId) || {};
  const rows = Object.entries(counts)
    .filter(([key, value]) => Object.prototype.hasOwnProperty.call(buildingTypes, key) && Number(value) > 0)
    .map(([key, value]) => {
      const building = buildingTypes[key] || {};
      const count = Math.floor(Number(value) || 0);
      return `<div class="stat planet-building-summary-row"><span>${building.icon || '🏗️'} ${building.name || key}</span><strong>× ${count.toLocaleString('de-DE')}</strong></div>`;
    });
  const total = rows.length
    ? Object.entries(counts).reduce((sum, [key, value]) => sum + (Object.prototype.hasOwnProperty.call(buildingTypes, key) ? Math.max(0, Math.floor(Number(value) || 0)) : 0), 0)
    : 0;
  return `<div class="planet-building-summary"><div class="stat"><span>Gebäude gesamt</span><strong>${total.toLocaleString('de-DE')}</strong></div>${rows.length ? rows.join('') : '<p class="hint">Noch keine Gebäude gebaut.</p>'}</div>`;
}

function getSatelliteOrbitKey(body) {
  if (!body) return '';
  // Monde mit eigener Mondumlaufbahn erhalten eine separate Satellitenverwaltung.
  if (body.moonOf && Number(body.moonOrbit) > 0) return `moon:${body.moonOf}:${Number(body.moonOrbit)}`;
  return Number(body.orbit) > 0 ? `orbit:${Number(body.orbit)}` : '';
}

function getActiveSatelliteSystemBodies() {
  if (activeSolarSystemId === 'system2') return futureSolarSystem.bodies;
  if (activeSolarSystemId === 'system3') return thirdSolarSystem.bodies || [];
  const system2Ids = new Set(futureSolarSystem.bodies.map(item => item.id));
  return Object.entries(bodies)
    .filter(([id]) => !system2Ids.has(id) && id !== 'nox')
    .map(([id, body]) => Object.assign(body, { id }));
}

function getSystem2SatelliteOrbitOwner(body) {
  // Jeder Planet besitzt seine eigene Satellitenliste – auch bei gemeinsamer Umlaufbahn.
  return body || null;
}

function stationSystem2Satellite(bodyId, satellite) {
  const body = getActiveSatelliteSystemBodies().find(item => item.id === bodyId);
  if (!body || !satellite || typeof satellite !== 'object') return false;
  if (!Array.isArray(body.orbitSatellites)) body.orbitSatellites = [];
  if (body.orbitSatellites.length >= Math.max(0, Number(body.orbitSlots) || 40)) return false;
  body.orbitSatellites.push({
    id: String(satellite.id || `sat-${Date.now()}-${body.orbitSatellites.length}`),
    orbitId: String(satellite.orbitId || `ORB-${String(bodyId).toUpperCase()}`),
    name: String(satellite.name || 'Satellit'),
    type: String(satellite.type || 'Satellit')
  });
  saveGame(false);
  if (state.selected === bodyId && state.viewMode === 'orbit') renderInfo();
  return true;
}

function renderSystem2OrbitSatellitePanel(body) {
  if (state.viewMode !== 'orbit' || !getSatelliteOrbitKey(body)) return '';
  if (!Array.isArray(body.orbitSatellites)) body.orbitSatellites = [];
  const satellites = body.orbitSatellites;
  const researchCount = satellites.filter(satellite => satellite?.type === 'researchSatellite').length;
  const rows = satellites.map((satellite, index) => `
    <div class="stat system2-satellite-row">
      <span>🛰️ ${String(satellite.name || `Satellit ${index + 1}`)}</span>
      <strong>${satellite.type === 'researchSatellite' ? 'Forschung' : 'Stationiert'}</strong>
    </div>`).join('') || '<p class="hint">In diesem Orbit sind derzeit keine Satelliten stationiert.</p>';
  return `<div class="orbit-pill-container" aria-label="Orbit-Übersicht">
    <div class="orbit-satellite-pill">
      <button type="button" class="orbit-satellite-toggle" aria-expanded="false" aria-controls="orbit-satellite-list">
        <span>🛰️ Satellit</span><strong>${satellites.length}/40</strong>
      </button>
      <div class="orbit-satellite-list" id="orbit-satellite-list" hidden>
        <div class="stat"><span>Forschungssatelliten</span><strong>${researchCount}</strong></div>
        <div class="stat"><span>Forschungsertrag</span><strong>${(researchCount * 0.05).toFixed(2).replace('.', ',')} FP/s</strong></div>
        ${rows}
        <p class="hint">Satelliten werden zentral über das Satellitenzentrum verwaltet.</p>
      </div>
    </div>
  </div>`;
}

function bindSystem2OrbitSatelliteControls(body) {
  const toggle = infoPanel.querySelector('.orbit-satellite-toggle');
  const list = infoPanel.querySelector('.orbit-satellite-list');
  if (!toggle || !list) return;
  toggle.addEventListener('click', () => {
    const isOpen = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
    list.hidden = isOpen;
  });
}

function renderSystem2PlanetInfo(body) {
  if (!isPlanetDiscovered(body.id)) {
    infoPanel.innerHTML = `<h2>🪐 ${body.name}</h2><p class="hint">${body.type}</p><p class="planet-locked-message">🔒 Dieser Planet ist noch nicht freigeschaltet. Seine Planetendaten, Rohstoffe und die Oberfläche werden bei 100 % Entdeckungsfortschritt zugänglich.</p>${renderPlanetExplorationPanel(body.id, body)}${renderSystem2OrbitSatellitePanel(body)}`;
    infoPanel.querySelectorAll('[data-destroy-exploration-satellite]').forEach(button => button.addEventListener('click', () => window.destroyExplorationSatellite?.(button.dataset.destroyExplorationSatellite)));
    applyLanguage();
    return;
  }
  const diameter = Number(body.diameterKm || 0);
  const surface = Math.round(4 * Math.PI * (diameter / 2) ** 2);
  const atmosphere = body.atmosphere || (body.atmosphere = {
    gases: { helium3: 0, oxygen: 0, hydrogen: 0, co2: 0, nitrogen: 0, gas: 0 },
    totalGas: 0, oxygen: 0, ruleVersion: '4t-km2-v1'
  });
  const pressure = Number(atmosphere.totalGas || 0) / Math.max(1, surface * 4);
  const colonists = Number(body.colonists || 0);
  const housing = Number(body.housingCapacity || 0);
  const storage = state.viewMode === 'orbit' ? (body.orbitStorage || {}) : (body.storage || {});
  const storageRows = Object.entries(storage)
    .filter(([, amount]) => Number(amount) > 0)
    .map(([key, amount]) => `<div class="stat resource-tile"><span>${resourceIcons[key] || ''} ${resourceNames[key] || key}</span><strong>${Number(amount).toLocaleString('de-DE')} t</strong></div>`)
    .join('') || '<p class="hint">Das Lager ist derzeit leer.</p>';
  const gasLabels = [
    ['helium3', '🧪 Helium-3'], ['oxygen', '🫧 Sauerstoff'],
    ['hydrogen', '💨 Wasserstoff'], ['co2', '🌫️ CO₂'],
    ['nitrogen', '🌬️ Stickstoff'], ['gas', '💨 Gas']
  ];
  const totalGas = Math.max(0, Number(atmosphere.totalGas) || 0);
  const atmosphereRows = gasLabels
    .filter(([key]) => Number(atmosphere.gases?.[key] || 0) > 0)
    .map(([key, label]) => {
      const amount = Math.max(0, Number(atmosphere.gases?.[key]) || 0);
      const share = totalGas > 0 ? amount / totalGas * 100 : 0;
      return `<div class="stat atmosphere-gas-row"><span>${label}</span><strong>${amount.toLocaleString('de-DE', { maximumFractionDigits: 0 })} t · ${share.toLocaleString('de-DE', { maximumFractionDigits: 2 })} %</strong></div>`;
    }).join('') || '<p class="hint">Keine Atmosphäre vorhanden.</p>';
  const viewSwitch = body.hasOrbitView === false
    ? ''
    : body.hasSurface === false
      ? `<div class="planet-view-switch" role="group" aria-label="Ansicht wechseln"><button type="button" class="view-switch-btn active" data-planet-view="orbit">🛰️ Orbit</button></div>`
      : `<div class="planet-view-switch" role="group" aria-label="Ansicht wechseln">
          <button type="button" class="view-switch-btn ${state.viewMode === 'surface' ? 'active' : ''}" data-planet-view="surface">🌍 Oberfläche</button>
          <button type="button" class="view-switch-btn ${state.viewMode === 'orbit' ? 'active' : ''}" data-planet-view="orbit">🛰️ Orbit</button>
        </div>`;
  infoPanel.innerHTML = `<h2>${body.type === 'Sonnenplanet' ? '☀️' : '🪐'} ${body.name}</h2>
    <p class="hint">${body.type}</p>
    <div class="stat"><span>Durchmesser</span><strong>${diameter.toLocaleString('de-DE')} km</strong></div>
    <div class="stat"><span>Oberfläche</span><strong>${body.hasSurface === false ? 'Keine feste Oberfläche' : `${surface.toLocaleString('de-DE')} km²`}</strong></div>
    ${body.orbit > 0 ? `<div class="stat"><span>${activeSolarSystemId === 'system3' ? 'Abstand zum Mittelpunkt' : 'Umlaufbahn um Elyndra'}</span><strong>${Number(body.orbit).toLocaleString('de-DE')} px</strong></div>` : ''}
    ${body.orbitalAngleOffset ? `<div class="stat"><span>Winkelabstand zu Terogoda</span><strong>${body.orbitalAngleOffset}°</strong></div>` : ''}
    ${body.description ? `<p class="hint">${body.description}</p>` : ''}
    ${viewSwitch}
    ${renderPlanetExplorationPanel(body.id, body)}
    <div class="stat"><span>Temperatur</span><strong>${body.temperature || 'Unbekannt'}</strong></div>
    <details class="planet-atmosphere-details">
      <summary>🌫️ Atmosphäre · ${pressure.toFixed(3)} bar</summary>
      <div class="planet-atmosphere-content">
        <div class="stat"><span>Atmosphärendruck</span><strong>${pressure.toFixed(3)} bar</strong></div>
        <div class="stat"><span>Gasmenge gesamt</span><strong>${totalGas.toLocaleString('de-DE', { maximumFractionDigits: 0 })} t</strong></div>
        ${atmosphereRows}
        <p class="hint">Atmosphärenregel: 4 t Gas je km² Oberfläche entsprechen 1 bar.</p>
      </div>
    </details>
    <details class="planet-resources-details" data-planet-resources="${body.id}"><summary><span>🌐 Rohstoffe auf dem Planeten</span></summary><div class="planet-resources-content">${resourceRows(body)}</div></details>
    <details class="planet-storage-details"><summary>📦 Lager auf ${body.name}</summary><div class="planet-storage-content">${storageRows}</div></details>
    ${renderSystem2OrbitSatellitePanel(body)}
    <hr><details class="planet-economy-details"><summary><span>🏭 Gebäude auf ${body.name}</span><strong>0 Gebäude</strong></summary><p class="hint">Auf diesem Planeten wurden noch keine Gebäude errichtet.</p></details><hr>`;
  bindPlanetViewControls();
  bindPlanetResourceDetails();
  bindSystem2OrbitSatelliteControls(body);
  applyLanguage();
}

function nivarisDiscoveryProgress() {
  if (state.research?.completed?.nivarisDiscovery) return 1;
  const active = state.research?.active;
  if (active?.key !== 'nivarisDiscovery') return 0;
  return Math.max(0, Math.min(1, (gameNow() - Number(active.started || gameNow())) / (3 * 24 * 60 * 60 * 1000)));
}
function applyNivarisRevealProgress(progress = nivarisDiscoveryProgress()) {
  const node = document.querySelector('[data-body-id="nivaris"]');
  if (!node) return;
  const value = Math.max(0, Math.min(1, Number(progress) || 0));
  node.classList.toggle('nivaris-black-hole', value < 1);
  node.style.setProperty('--nivaris-reveal', String(value));
  node.title = value >= 1 ? 'Nivaris' : `Unbekanntes Objekt · Analyse ${Math.round(value * 100)} %` ;
}
function completeNivarisReveal() {
  if (bodies.nivaris) {
    bodies.nivaris.explorationProgress = 0;
    bodies.nivaris.explorationUnlocked = false;
    if (!Array.isArray(bodies.nivaris.orbitSatellites)) bodies.nivaris.orbitSatellites = [];
  }
  renderSystem();
  if (state.selected === 'nivaris') renderInfo();
}

function isPlanetDiscovered(planetId) {
  if (!planetId || planetId === 'earth' || planetId === 'sun') return true;
  const body = bodies[planetId];
  if (!body) return true;
  if (planetId === 'nivaris' && !state.research?.completed?.nivarisDiscovery) return false;
  const progress = Math.max(0, Math.min(100, Number(body.explorationProgress) || 0));
  return Boolean(body.explorationUnlocked || progress >= 100);
}

function renderPlanetExplorationPanel(planetId, body) {
  if (!body || planetId === 'earth' || planetId === 'sun') return '';
  const orbitSatellites = Array.isArray(body.orbitSatellites) ? body.orbitSatellites : [];
  const totalSatellites = orbitSatellites.length;
  const satellites = orbitSatellites.filter(s => s?.type === 'explorationSatellite').length;
  const progress = Math.max(0, Math.min(100, Number(body.explorationProgress) || 0));
  const unlocked = Boolean(body.explorationUnlocked || progress >= 100);
  // Die Entdeckungskachel wird nur während der laufenden Erkundung angezeigt.
  // Vollständig erforschte Planeten bleiben freigeschaltet, benötigen aber keine Kachel mehr.
  if (unlocked || progress >= 100) return '';
  return `<section class="planet-exploration-panel">
    <div class="planet-exploration-heading"><strong>🛰️ Planetenentdeckung</strong><span data-exploration-value>${progress.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %</span></div>
    <div class="planet-exploration-track"><span data-exploration-bar style="width:${progress}%"></span></div>
    <p class="hint">🛰️ ${totalSatellites} Satellit${totalSatellites === 1 ? '' : 'en'} insgesamt im Orbit · davon ${satellites} Erkundungssatellit${satellites === 1 ? '' : 'en'} · 1 % je Erkundungssatellit / 30 Ingame-Minuten</p>
    <strong class="planet-exploration-status" data-exploration-status>${unlocked ? 'Planet vollständig erforscht · freigeschaltet' : 'Planet noch nicht freigeschaltet'}</strong>
    ${satellites ? `<button type="button" class="secondary-button" data-destroy-exploration-satellite="${planetId}">Erkundungssatellit zerstören</button>` : ''}
  </section>`;
}

function renderInfoInternal() {
  // Live-Aktualisierung der Kolonisten-Kachel, ohne das Planetenfenster neu zu rendern.
  if (!window.__planetColonistLiveRefresh) {
    window.__planetColonistLiveRefresh = window.setInterval(() => {
      const tile = infoPanel?.querySelector('#planet-colonist-tile');
      if (!tile || !state?.selected || state.viewMode === 'orbit') return;
      const count = colonistsOnPlanet(state.selected);
      const capacity = housingCapacity(state.selected);
      const free = Math.max(0, capacity - count);
      const values = infoPanel.querySelectorAll('#planet-colonist-popover > div > span');
      const label = tile.querySelector('strong');
      if (label) label.textContent = `Kol. ${count.toLocaleString('de-DE')}`;
      if (values[0]) values[0].textContent = count.toLocaleString('de-DE');
      if (values[1]) values[1].textContent = `${count.toLocaleString('de-DE')} / ${capacity.toLocaleString('de-DE')}`;
      if (values[2]) values[2].textContent = free.toLocaleString('de-DE');
    }, 1000);
  }
  if (activeSolarSystemId === 'system3') {
    const system3Body = thirdSolarSystem.bodies.find(item => item.id === state.selected) || null;
    if (system3Body) renderSystem2PlanetInfo(system3Body);
    return;
  }
  if (activeSolarSystemId === 'system2') {
    const system2Body = futureSolarSystem.bodies.find(item => item.id === state.selected);
    if (system2Body) renderSystem2PlanetInfo(system2Body);
    return;
  }
  const body = bodies[state.selected];
  if (!hasPlanetSurface(state.selected)) state.viewMode = 'orbit';
  if (state.selected === 'sun') {
    infoPanel.innerHTML = `<h2>☀️ Sonne</h2><p class="hint">${body.type}</p><div class="stat"><span>Temperatur</span><strong>${body.temperature}</strong></div><h3>🌐 Rohstoffe</h3><p class="hint">Keine abbaubaren Rohstoffe.</p>`;
    applyLanguage();
    return;
  }
  if (!isPlanetDiscovered(state.selected)) {
    infoPanel.innerHTML = `<h2>🪐 ${body.name}</h2><p class="hint">${body.type}</p><p class="planet-locked-message">🔒 Dieser Planet ist noch nicht freigeschaltet. Die Planetendaten, Rohstoffe und die Oberfläche werden bei 100 % Entdeckungsfortschritt zugänglich.</p>${renderPlanetExplorationPanel(state.selected, body)}`;
    infoPanel.querySelectorAll('[data-destroy-exploration-satellite]').forEach(button => button.addEventListener('click', () => window.destroyExplorationSatellite?.(button.dataset.destroyExplorationSatellite)));
    applyLanguage();
    return;
  }
  const bld = getBuildingsOnPlanet(state.selected);
  const localStorage = getPlanetStorage(state.selected);
  if (state.viewMode === 'orbit') {
    infoPanel.innerHTML = renderOrbitInfo(body) + renderFreightPanel(state.selected);
    bindFreightPanel(state.selected);
    infoPanel.querySelector("#planet-build-menu-button")?.addEventListener("click", () => document.querySelector("#open-build-menu-button")?.click());
    bindPlanetViewControls();
    bindPlanetResourceDetails();
    bindSystem2OrbitSatelliteControls(body);
    bindOrbitElectricityWindow();
    const atmosphereReleaseButton = document.querySelector('#planet-atmosphere-release');
    if (atmosphereReleaseButton) atmosphereReleaseButton.addEventListener('click', releasePlanetAtmosphereGas);
    applyLanguage();
    if (!document.querySelector("#flight-center-panel")?.hidden) renderFlightCenter();
    return;
  }
  const currentColonists = colonistsOnPlanet(state.selected);
  const currentHousingCapacity = housingCapacity(state.selected);
  const currentHousingFree = Math.max(0, currentHousingCapacity - currentColonists);
  infoPanel.innerHTML = `<header class="planet-header"><div class="planet-info"><span class="planet-icon">${state.selected === 'earth' ? '🌍' : state.selected === 'nivaris' ? '🌌' : '🪐'}</span><div class="planet-heading-text"><div class="planet-title">${body.name}</div><div class="planet-sub">${body.type}</div></div></div>${renderPlanetViewSwitch()}<button id="planet-build-menu-button" class="build-btn" type="button" ${state.selected === 'sun' ? 'disabled' : ''}>🏗️ Baumenü</button></header><div class="planet-detail-content"><div class="planet-metric-strip" aria-label="Planetendaten"><div class="planet-metric-tile" title="Durchmesser" aria-label="Durchmesser: ${Number(body.diameterKm || PLANET_DIAMETERS_KM[state.selected] || 0).toLocaleString('de-DE')} Kilometer"><span class="planet-metric-icon" aria-hidden="true">🌍↔</span><strong>${Number(body.diameterKm || PLANET_DIAMETERS_KM[state.selected] || 0).toLocaleString('de-DE')} km</strong></div><button type="button" class="planet-metric-tile planet-temperature-tile" id="planet-temperature-tile" aria-expanded="false" aria-controls="planet-temperature-window" title="Temperaturdetails öffnen"><span class="planet-metric-icon" aria-hidden="true">🌡️</span><strong>${planetTemperatureCelsius(state.selected).toFixed(0)} °C</strong></button><button type="button" class="planet-metric-tile planet-colonist-tile" id="planet-colonist-tile" aria-expanded="false" aria-controls="planet-colonist-popover" title="Kolonisten und Wohnraum"><span class="planet-metric-icon" aria-hidden="true">👥</span><strong>Kol. ${currentColonists.toLocaleString('de-DE')}</strong></button><button type="button" class="planet-metric-tile planet-atmosphere-tile" id="planet-atmosphere-tile" aria-expanded="false" aria-controls="planet-atmosphere-window" title="Atmosphäre öffnen"><span class="planet-metric-icon" aria-hidden="true">🌫️</span><strong>${(typeof atmosphericPressureFromMass === 'function' ? atmosphericPressureFromMass(state.selected, ensurePlanetAtmosphere(state.selected)?.totalGas || 0) : 0).toFixed(3)} bar</strong></button><button type="button" class="planet-metric-tile planet-resources-tile" id="planet-resources-tile" aria-expanded="false" aria-controls="planet-resources-window" title="Rohstoffe auf dem Planeten anzeigen"><span class="planet-metric-icon" aria-hidden="true">🌐</span><strong>Auf dem Planeten</strong></button><button type="button" class="planet-metric-tile planet-storage-tile" id="planet-storage-tile" aria-expanded="false" aria-controls="planet-storage-window" title="Planetenlager öffnen"><span class="planet-metric-icon" aria-hidden="true">📦</span><strong>Lager</strong></button><button type="button" class="planet-metric-tile planet-buildings-tile" id="planet-buildings-tile" aria-expanded="false" aria-controls="planet-buildings-window" title="Gebäude auf dem Planeten öffnen"><span class="planet-metric-icon" aria-hidden="true">🏭</span><strong>Gebäude</strong></button></div><div class="planet-storage-window" id="planet-storage-window" hidden><div class="planet-resources-window-header"><div><strong>📦 Lager auf ${body.name}</strong><small>${body.name} · Eingelagerte Ressourcen</small></div><button type="button" class="planet-resources-window-close" id="planet-storage-window-close" aria-label="Lagerfenster schließen">✕</button></div><div class="planet-resources-window-content">${formatStorage(state.selected)}</div></div><div class="planet-buildings-window" id="planet-buildings-window" hidden><div class="planet-resources-window-header"><div><strong>🏭 Gebäude auf ${body.name}</strong><small>${body.name} · Gebäudeübersicht</small></div><button type="button" class="planet-resources-window-close" id="planet-buildings-window-close" aria-label="Gebäudefenster schließen">✕</button></div><div class="planet-resources-window-content">${renderPlanetBuildingSummary(state.selected)}</div></div><div class="planet-resources-window" id="planet-resources-window" hidden><div class="planet-resources-window-header"><div><strong>🌐 Auf dem Planeten</strong><small>${body.name} · Rohstoffvorkommen</small></div><button type="button" class="planet-resources-window-close" id="planet-resources-window-close" aria-label="Zurück zum Planeten">✕</button></div><div class="planet-resources-window-content">${resourceRows(body)}</div></div><div class="planet-resources-window planet-temperature-window" id="planet-temperature-window" hidden><div class="planet-resources-window-header"><div><strong>🌡️ Temperaturübersicht</strong><small>${body.name} · Oberflächentemperatur und Orbitalsegel</small></div><button type="button" class="planet-resources-window-close" id="planet-temperature-window-close" aria-label="Temperaturfenster schließen">✕</button></div><div class="planet-resources-window-content"><div class="stat"><span>🌡️ Aktuelle Planetentemperatur</span><strong>${planetTemperatureCelsius(state.selected).toFixed(0)} °C</strong></div><div class="stat"><span>🌍 Temperatur ohne Segel</span><strong>${(planetTemperatureCelsius(state.selected) + orbitalSolarSailCount(state.selected) * 10 - orbitalWarmingSailCount(state.selected) * 10).toFixed(0)} °C</strong></div><div class="stat"><span>☀️ Sonnensegel in diesem Orbit</span><strong>${orbitalSolarSailCount(state.selected)}</strong></div><div class="stat"><span>❄️ Kühlung durch Sonnensegel</span><strong>-${orbitalSolarSailCount(state.selected) * 10} °C</strong></div><div class="stat"><span>🌞 Planetare Wärmesegel</span><strong>${orbitalWarmingSailCount(state.selected)}</strong></div><div class="stat"><span>🔥 Erwärmung durch Wärmesegel</span><strong>+${orbitalWarmingSailCount(state.selected) * 10} °C</strong></div></div></div><div class="planet-atmosphere-window" id="planet-atmosphere-window" hidden><div class="planet-atmosphere-window-header"><div><strong>🌫️ Atmosphäre</strong><small>${body.name}</small></div><button type="button" class="planet-atmosphere-window-close" id="planet-atmosphere-window-close" aria-label="Zurück zum Planeten">✕</button></div>${renderAtmospherePanel(state.selected).replace(/^<details class="planet-atmosphere-details">\s*<summary>.*?<\/summary>/s, '').replace(/<\/details>\s*$/, '')}</div><div class="planet-colonist-popover" id="planet-colonist-popover" hidden><div><strong>👥 Kolonisten</strong><span>${currentColonists.toLocaleString('de-DE')}</span></div><div><strong>🏠 Wohnraum</strong><span>${currentColonists.toLocaleString('de-DE')} / ${currentHousingCapacity.toLocaleString('de-DE')}</span></div><div><strong>Freier Wohnraum</strong><span>${currentHousingFree.toLocaleString('de-DE')}</span></div></div>${['jupiter','saturn','uranus','neptune'].includes(state.selected) ? `<div class="stat"><span>Oberfläche</span><strong>${typeof planetSurfaceAreaKm2 === 'function' ? planetSurfaceAreaKm2(state.selected).toLocaleString('de-DE', { maximumFractionDigits: 0 }) : '–'} km²</strong></div>` : ''}${body.description ? `<p class="hint">${body.description}</p><p class="hint"><strong>Der Beginn einer mystischen Reise …</strong></p>` : ''}${state.selected === 'nivaris' ? '<button type="button" id="nivaris-message-btn">Nachricht</button>' : ''}${renderPlanetExplorationPanel(state.selected, body)}<hr></div>`;
  infoPanel.querySelector("#planet-build-menu-button")?.addEventListener("click", () => document.querySelector("#open-build-menu-button")?.click());
  const colonistTile = infoPanel.querySelector("#planet-colonist-tile");
  const colonistPopover = infoPanel.querySelector("#planet-colonist-popover");
  colonistTile?.addEventListener("click", () => {
    const isOpen = colonistTile.getAttribute("aria-expanded") === "true";
    colonistTile.setAttribute("aria-expanded", String(!isOpen));
    if (colonistPopover) colonistPopover.hidden = isOpen;
  });
  const resourcesTile = infoPanel.querySelector('#planet-resources-tile');
  document.querySelectorAll('#planet-resources-window').forEach(node => {
    if (!infoPanel.contains(node)) node.remove();
  });
  const resourcesWindow = infoPanel.querySelector('#planet-resources-window');
  if (resourcesWindow) document.body.appendChild(resourcesWindow);
  const resourcesClose = resourcesWindow?.querySelector('#planet-resources-window-close');
  const closeResourcesWindow = () => {
    if (resourcesWindow) resourcesWindow.hidden = true;
    resourcesTile?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  };
  resourcesTile?.addEventListener('click', () => {
    if (!resourcesWindow) return;
    resourcesWindow.hidden = false;
    resourcesTile.setAttribute('aria-expanded', 'true');
    resourcesWindow.scrollTop = 0;
    document.body.style.overflow = 'hidden';
  });
  resourcesClose?.addEventListener('click', closeResourcesWindow);

  const bindPlanetOverlay = (tileId, windowId, closeId) => {
    const tile = infoPanel.querySelector(`#${tileId}`);
    document.querySelectorAll(`#${windowId}`).forEach(node => {
      if (!infoPanel.contains(node)) node.remove();
    });
    const panel = infoPanel.querySelector(`#${windowId}`);
    if (panel) document.body.appendChild(panel);
    const close = panel?.querySelector(`#${closeId}`);
    const closePanel = () => {
      if (panel) panel.hidden = true;
      tile?.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    };
    tile?.addEventListener('click', () => {
      if (!panel) return;
      panel.hidden = false;
      tile.setAttribute('aria-expanded', 'true');
      panel.scrollTop = 0;
      document.body.style.overflow = 'hidden';
    });
    close?.addEventListener('click', closePanel);
  };
  bindPlanetOverlay('planet-storage-tile', 'planet-storage-window', 'planet-storage-window-close');
  bindPlanetOverlay('planet-buildings-tile', 'planet-buildings-window', 'planet-buildings-window-close');

  const temperatureTile = infoPanel.querySelector('#planet-temperature-tile');
  document.querySelectorAll('#planet-temperature-window').forEach(node => {
    if (!infoPanel.contains(node)) node.remove();
  });
  const temperatureWindow = infoPanel.querySelector('#planet-temperature-window');
  if (temperatureWindow) document.body.appendChild(temperatureWindow);
  const temperatureClose = temperatureWindow?.querySelector('#planet-temperature-window-close');
  let temperatureCloseTimer = 0;
  const closeTemperatureWindow = () => {
    if (!temperatureWindow) return;
    temperatureWindow.classList.remove('temperature-window-open');
    temperatureTile?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    window.clearTimeout(temperatureCloseTimer);
    temperatureCloseTimer = window.setTimeout(() => {
      temperatureWindow.hidden = true;
    }, 450);
  };
  temperatureTile?.addEventListener('click', () => {
    if (!temperatureWindow) return;
    window.clearTimeout(temperatureCloseTimer);
    temperatureWindow.hidden = false;
    temperatureWindow.classList.remove('temperature-window-open');
    temperatureTile.setAttribute('aria-expanded', 'true');
    temperatureWindow.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => temperatureWindow.classList.add('temperature-window-open'));
  });
  temperatureWindow?.addEventListener('click', event => {
    if (event.target === temperatureWindow) closeTemperatureWindow();
  });
  temperatureClose?.addEventListener('click', closeTemperatureWindow);

  const atmosphereTile = infoPanel.querySelector('#planet-atmosphere-tile');
  // Remove a stale overlay from a previous planet render, then portal this one to body.
  document.querySelectorAll('#planet-atmosphere-window').forEach(node => {
    if (!infoPanel.contains(node)) node.remove();
  });
  const atmosphereWindow = infoPanel.querySelector('#planet-atmosphere-window');
  if (atmosphereWindow) document.body.appendChild(atmosphereWindow);
  const atmosphereClose = atmosphereWindow?.querySelector('#planet-atmosphere-window-close');
  const closeAtmosphereWindow = () => {
    if (atmosphereWindow) atmosphereWindow.hidden = true;
    atmosphereTile?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  };
  atmosphereTile?.addEventListener('click', () => {
    if (!atmosphereWindow) return;
    atmosphereWindow.hidden = false;
    atmosphereTile.setAttribute('aria-expanded', 'true');
    atmosphereWindow.scrollTop = 0;
    document.body.style.overflow = 'hidden';

    // Aufgabe „Die Einführung“ wird beim Öffnen der neuen Atmosphären-Kachel
    // auf der Erde abgeschlossen – nicht erst durch ein altes Details-Element.
    if (state.selected === 'earth' && !state.tasks?.completed?.lesson1_atmosphere_intro) {
      state.tasks = state.tasks || {};
      state.tasks.completed = state.tasks.completed || {};
      state.tasks.completed.lesson1_atmosphere_intro = true;
      saveGame(false);
      if (typeof taskProgressUpdate === 'function') taskProgressUpdate();
      if (typeof renderTasks === 'function') renderTasks();
    }
  });
  atmosphereClose?.addEventListener('click', closeAtmosphereWindow);
  const atmosphereDetails = atmosphereWindow?.querySelector('.planet-atmosphere-details');
  if (state.selected === 'earth' && atmosphereDetails) {
    atmosphereDetails.addEventListener('toggle', () => {
      if (!atmosphereDetails.open) return;
      state.tasks = state.tasks || {};
      state.tasks.completed = state.tasks.completed || {};
      if (state.tasks.completed.lesson1_atmosphere_intro) return;
      state.tasks.completed.lesson1_atmosphere_intro = true;
      saveGame(false);
      if (typeof taskProgressUpdate === 'function') taskProgressUpdate();
      if (typeof renderTasks === 'function') renderTasks();
    });
  }
  const atmosphereReleaseButton = atmosphereWindow?.querySelector('#planet-atmosphere-release');
  if (atmosphereReleaseButton) atmosphereReleaseButton.addEventListener('click', releasePlanetAtmosphereGas);
  bindPlanetViewControls();
  bindPlanetResourceDetails();
  infoPanel.querySelectorAll('[data-destroy-exploration-satellite]').forEach(button => {
    button.addEventListener('click', () => window.destroyExplorationSatellite?.(button.dataset.destroyExplorationSatellite));
  });
  const nivarisMessageButton = document.querySelector('#nivaris-message-btn');
  if (nivarisMessageButton) nivarisMessageButton.addEventListener('click', showNivarisMessage);
  applyLanguage();
  if (!document.querySelector("#flight-center-panel")?.hidden) renderFlightCenter();
}


function saveAfterBuild() {
  saveGame(false);
}

function demolitionCostMap(key, planetId, currentCount) {
  const costs = {
    gasCarbonStorage: { steel: 200, buildingMaterials: 200 },
    companyHeadquarters: { steel: 2000, buildingMaterials: 1000, glass: 250 },
    residentialHouse: { steel: 1900, buildingMaterials: 900 },
    mediumResidentialHouse: { steel: 180, buildingMaterials: 250, glass: 40 },
    residentialComplex: { steel: 600, buildingMaterials: 800, glass: 150 },
    habitat: { steel: 200, buildingMaterials: 250 },
    orbitalCo2Extractor: { aluminium: 50, polymers: 40, chips: 20, steel: 190 },
    iceMine: { steel: 100, buildingMaterials: 50 },
    iceProcessingPlant: { steel: 100, buildingMaterials: 50, electronics: 20 },
    polymerFactory: { steel: 500, buildingMaterials: 500, electronics: 200 },
    refinery: { steel: 200, buildingMaterials: 200 },
    rubberFactory: { steel: 500, chips: 50, glass: 100, buildingMaterials: 800 },
    plasticFactory: { steel: 400, chips: 40, glass: 80, buildingMaterials: 600 },
    vehicleFactory: { steel: 500, buildingMaterials: 250, electronics: 100, chips: 200 },
    lithiumBatteryFactory: { steel: 400, buildingMaterials: 500, copper: 100, electronics: 200, chips: 150 },
    luxuryFurnitureFactory: { steel: 1200, buildingMaterials: 800, glass: 250, chips: 100, electronics: 150 },
    moonBase: { steel: 300, buildingMaterials: 100 },
    uraniumMine: { steel: Number(buildingTypes.uraniumMine?.cost || 0), buildingMaterials: 200 },
    ioniumMine: { steel: 300, buildingMaterials: 200 },
    radioactiveStorageSurface: { steel: 500, buildingMaterials: 500, glass: 200, electronics: 100 },
    radioactiveStorageOrbit: { steel: 500, buildingMaterials: 500, glass: 200, electronics: 100 },
    uraniumProcessingPlant: { steel: 500, buildingMaterials: 300 },
    nuclearFuelPlant: { steel: 1000, buildingMaterials: 600, electronics: 100 },
    electronicsFactory: { steel: 500, buildingMaterials: 300 },
    chipFactory: { buildingMaterials: 2000 },
    solarSail: { steel: 100, buildingMaterials: 100 },
    warmingSail: { steel: 100, buildingMaterials: 100 },
    nuclearReactor: { steel: 5000, buildingMaterials: 7000, electronics: 2000 },
    nuclearReactorII: { steel: 3000, buildingMaterials: 5900 },
    solarPlant: { steel: 30, buildingMaterials: 10, electronics: 20 },
    hydroelectricPlant: { steel: 700, machines: 100, electronics: 50 },
    greenhouse: { steel: 500, polymers: 20, buildingMaterials: 300 },
    industrialBakery: { steel: 1200, buildingMaterials: 1500, glass: 200, chips: 200 },
    vineyard: { steel: 400, buildingMaterials: 900 },
    domeVineyard: { steel: 400, buildingMaterials: 900, glass: 400 },
    wineFactory: { steel: 500, buildingMaterials: 800 },
    coalPowerPlant: { steel: 90 },
    rocketFactory: { steel: 500, buildingMaterials: 500 },
    landingPad: { steel: 500, buildingMaterials: 500 },
    outpost: { steel: 100 },
    researchLab: {},
    observatory: { steel: 1000, buildingMaterials: 800, electronics: 250, glass: 200 },
    steelworks: { steel: planetId === 'earth' ? (currentCount <= 1 ? 0 : currentCount <= 3 ? 4 : 20) : (currentCount > 1 ? 20 : 0) },
    ironMine: { steel: planetId === 'earth' ? (currentCount <= 2 ? 0 : Number(buildingTypes.ironMine?.cost || 0)) : Number(buildingTypes.ironMine?.cost || 0) },
    goldMine: { steel: 300, buildingMaterials: 400, chips: 40 },
    goldRefinery: {},
    megaChipFactory: { steel: 300, buildingMaterials: 300, machines: 200 },
    megaNanoChipFactory: { steel: 2000, buildingMaterials: 2500, electronics: 500, chips: 300, gold: 100 },
    graphiteMine: { steel: 800, buildingMaterials: 1100, glass: 100 },
    syntheticGraphitePlant: { steel: 1400, buildingMaterials: 1600, glass: 200, graphite: 159 },
    stoneQuarry: { steel: Number(buildingTypes.stoneQuarry?.cost || 0) },
    coalMine: { steel: Number(buildingTypes.coalMine?.cost || 0) },
    gasPlant: { steel: Number(buildingTypes.gasPlant?.cost || 0) },
    co2Extraction: { steel: 25 }, co2ProcessingPlant: { steel: 50 },
    siliconMine: { steel: Number(buildingTypes.siliconMine?.cost || 0) },
    lithiumMine: { steel: Number(buildingTypes.lithiumMine?.cost || 0) },
    copperMine: { steel: Number(buildingTypes.copperMine?.cost || 0) },
    crudeOilPump: { steel: Number(buildingTypes.crudeOilPump?.cost || 0), buildingMaterials: 40 },
    copperSmelter: { steel: 50 }, lithiumRefinery: { steel: 80 }, machineFactory: { steel: 100 },
    glassFactory: { steel: 60 }, heliumExtractor: { steel: 120 }, fusionReactor: { steel: 250 },
    bauxiteMine: { steel: Number(buildingTypes.bauxiteMine?.cost || 0) }, aluminiumOxideRefinery: { steel: 100 },
    aluminiumSmelter: { steel: 200 }, titanMine: { steel: 150, machines: 50, electronics: 30 },
    titanProcessing: { steel: 250, machines: 100, electronics: 50 }, titanRefinery: { steel: 400, machines: 150, electronics: 100 }
  };
  return costs[key] || (buildingTypes[key]?.cost ? { steel: Number(buildingTypes[key].cost) } : {});
}

function demolitionRefundFor(key, planetId, amount, buildings = getBuildingsOnPlanet(planetId)) {
  const perBuildingCosts = demolitionCostMap(key, planetId, Number(buildings[key] || 0));
  const refunds = {};
  for (const [resource, cost] of Object.entries(perBuildingCosts)) {
    // Gesamtkosten der gewählten Menge berechnen, danach einmal 50 % und abrunden.
    const refund = Math.floor((Number(cost) * amount) / 2);
    if (refund > 0) refunds[resource] = refund;
  }
  return refunds;
}

function demolishBuilding(key = null, planetId = state.selected) {
  if (!bodies[planetId] || planetId === 'sun') return;
  const modalId = 'demolition-dialog';
  document.getElementById(modalId)?.remove();
  const overlay = document.createElement('div');
  overlay.id = modalId;
  overlay.className = 'demolition-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'demolition-title');

  const orbitDemolition = state.viewMode === 'orbit';
  const buildings = orbitDemolition ? getOrbitBuildings(planetId) : getBuildingsOnPlanet(planetId);
  const available = [...new Set([...Object.keys(buildingTypes), ...Object.keys(buildings)])]
    .filter(k => Number(buildings[k] || 0) > 0 && k !== 'liquidStorage')
    .sort((a,b) => (buildingTypes[a]?.name || (a === 'steelworks' ? 'Stahlwerk' : a)).localeCompare(buildingTypes[b]?.name || (b === 'steelworks' ? 'Stahlwerk' : b), 'de'));
  if (!available.length) { alert('Auf diesem Planeten gibt es keine Gebäude zum Abriss.'); return; }
  if (key && !available.includes(key)) key = available[0];

  overlay.innerHTML = `
    <section class="demolition-dialog">
      <div class="demolition-head">
        <div><h2 id="demolition-title">🏗️ Gebäudeabriss</h2><p>Planet: ${bodies[planetId].name}</p></div>
        <button type="button" class="icon-button" data-demolition-close aria-label="Schließen">✕</button>
      </div>
      <label for="demolition-building">Gebäude auswählen</label>
      <select id="demolition-building" class="demolition-select">${available.map(k => `<option value="${k}" ${k===key?'selected':''}>${buildingTypes[k]?.icon || '🏭'} ${buildingTypes[k]?.name || (k === 'steelworks' ? 'Stahlwerk' : k)} (${Number(buildings[k] || 0)})</option>`).join('')}</select>
      <div class="demolition-count-row"><label for="demolition-quantity">Anzahl zum Abriss</label><input id="demolition-quantity" type="number" min="1" step="1" value="1" inputmode="numeric"></div>
      <input id="demolition-slider" type="range" min="1" max="1" value="1" step="1" aria-label="Abrissmenge">
      <div class="demolition-count-row"><span>Vorhanden: <strong id="demolition-owned">0</strong></span><span>Danach: <strong id="demolition-remaining">0</strong></span></div>
      <div class="demolition-refund"><strong>Voraussichtliche Rückerstattung (50 %)</strong><div id="demolition-refund-list"></div><small>Materialien werden ins Lager dieses Planeten gelegt. Mengen werden je Material abgerundet.</small></div>
      <div id="demolition-colonist-choice" class="demolition-colonist-choice" hidden><label for="demolition-colonist-action">Bewohner der Wohngebäude</label><select id="demolition-colonist-action" class="demolition-select"><option value="relocate">Umsiedeln in übrigen Wohnraum</option><option value="remove">Kolonisten entfernen</option></select><small id="demolition-colonist-note"></small></div>
      <p id="demolition-warning" class="demolition-warning" hidden></p>
      <div class="demolition-actions"><button type="button" data-demolition-close class="secondary-action">Abbrechen</button><button type="button" id="demolition-confirm" class="danger">Abriss bestätigen</button></div>
    </section>`;
  document.body.appendChild(overlay);

  const select = overlay.querySelector('#demolition-building');
  const quantity = overlay.querySelector('#demolition-quantity');
  const slider = overlay.querySelector('#demolition-slider');
  const ownedLabel = overlay.querySelector('#demolition-owned');
  const remainingLabel = overlay.querySelector('#demolition-remaining');
  const refundList = overlay.querySelector('#demolition-refund-list');
  const warning = overlay.querySelector('#demolition-warning');
  const colonistChoice = overlay.querySelector('#demolition-colonist-choice');
  const colonistAction = overlay.querySelector('#demolition-colonist-action');
  const colonistNote = overlay.querySelector('#demolition-colonist-note');
  const confirmButton = overlay.querySelector('#demolition-confirm');

  const refresh = (fromSlider = false) => {
    const selectedKey = select.value;
    const owned = Number((orbitDemolition ? getOrbitBuildings(planetId) : getBuildingsOnPlanet(planetId))[selectedKey] || 0);
    slider.max = String(Math.max(1, owned));
    quantity.max = String(Math.max(1, owned));
    let amount = Number(fromSlider ? slider.value : quantity.value);
    if (!Number.isFinite(amount)) amount = 1;
    amount = Math.max(1, Math.min(owned, Math.floor(amount)));
    quantity.value = String(amount);
    slider.value = String(amount);
    ownedLabel.textContent = String(owned);
    remainingLabel.textContent = String(owned - amount);
    const refunds = demolitionRefundFor(selectedKey, planetId, amount, buildings);
    const resourceLabels = {steel:'Stahl',buildingMaterials:'Baustoffe',electronics:'Elektronik',chips:'Chips',glass:'Glas',machines:'Maschinen',batteries:'Batterien',polymers:'Polymere',aluminium:'Aluminium'};
    const rows = Object.entries(refunds).filter(([,v]) => v > 0).map(([r,v]) => `<div><span>${resourceLabels[r] || resourceNames[r] || r}</span><strong>${v.toLocaleString('de-DE')} t</strong></div>`);
    refundList.innerHTML = rows.length ? rows.join('') : '<span>Keine Materialrückerstattung für dieses Gebäude hinterlegt.</span>';
    const isHousing = housingBuildingKeys.includes(selectedKey);
    colonistChoice.hidden = !isHousing;
    if (isHousing) {
      const pop = colonistsOnPlanet(planetId);
      const capacityAfter = Math.max(0, housingCapacity(planetId) - amount * housingCapacities[selectedKey]);
      const residentsInRemoved = housingResidentsInDemolishedBuildings(planetId, selectedKey, amount);
      const relocateOption = colonistAction.querySelector('option[value="relocate"]');
      relocateOption.disabled = capacityAfter < pop;
      if (relocateOption.disabled && colonistAction.value === 'relocate') colonistAction.value = 'remove';
      const effectiveRemoval = Math.max(residentsInRemoved, Math.max(0, pop - capacityAfter));
      colonistNote.textContent = `Im ausgewählten Gebäudeteil wohnen derzeit ${residentsInRemoved} Kolonisten. ${capacityAfter < pop ? `Bei „Kolonisten entfernen“ werden mindestens ${effectiveRemoval} Kolonisten entfernt; eine vollständige Umsiedlung ist nicht möglich.` : `Verbleibender Wohnraum: ${capacityAfter} Plätze.`}`;
    }
    warning.hidden = true;
    confirmButton.disabled = owned < 1 || amount < 1;
  };
  select.addEventListener('change', () => { quantity.value = '1'; slider.value = '1'; refresh(); });
  quantity.addEventListener('input', () => refresh(false));
  slider.addEventListener('input', () => refresh(true));
  colonistAction.addEventListener('change', () => refresh());
  overlay.querySelectorAll('[data-demolition-close]').forEach(btn => btn.addEventListener('click', () => overlay.remove()));
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
  overlay.querySelector('#demolition-confirm').addEventListener('click', () => {
    const selectedKey = select.value;
    const current = orbitDemolition ? getOrbitBuildings(planetId) : getBuildingsOnPlanet(planetId);
    const owned = Number(current[selectedKey] || 0);
    const amount = Math.floor(Number(quantity.value));
    if (!Number.isFinite(amount) || amount < 1 || amount > owned) {
      warning.textContent = 'Bitte eine gültige Abrissmenge auswählen.';
      warning.hidden = false;
      return;
    }
    const name = buildingTypes[selectedKey]?.name || selectedKey;
    const refunds = demolitionRefundFor(selectedKey, planetId, amount, buildings);
    const refundText = Object.entries(refunds).map(([r,v]) => `${v} ${resourceNames[r] || r}`).join(', ') || 'keine Materialien';
    const isHousing = housingBuildingKeys.includes(selectedKey);
    const colonistActionValue = isHousing ? colonistAction.value : null;
    const affectedResidents = isHousing ? housingResidentsInDemolishedBuildings(planetId, selectedKey, amount) : 0;
    const capacityAfter = isHousing ? Math.max(0, housingCapacity(planetId) - amount * housingCapacities[selectedKey]) : 0;
    if (isHousing && colonistActionValue === 'relocate' && capacityAfter < colonistsOnPlanet(planetId)) {
      warning.textContent = 'Nicht genügend freie Wohnplätze für die Umsiedlung. Wähle „Kolonisten entfernen“ oder brich den Abriss ab.';
      warning.hidden = false;
      return;
    }
    const effectiveRemoval = isHousing ? Math.max(affectedResidents, Math.max(0, colonistsOnPlanet(planetId) - capacityAfter)) : 0;
    const residentDecision = isHousing
      ? `\nKolonisten in den ausgewählten Gebäuden: ${affectedResidents}.\nVoraussichtlich entfernt: ${colonistActionValue === 'remove' ? effectiveRemoval : 0}.\nAktion: ${colonistActionValue === 'relocate' ? 'Umsiedeln' : 'Kolonisten entfernen'}.`
      : '';
    if (!confirm(`${amount} × ${name} auf ${bodies[planetId].name} sofort abreißen?${residentDecision}\nRückerstattung: ${refundText}.\nLaufende Raketenbau-Warteschlangen dieser Fabrik werden abgebrochen.`)) return;
    const storage = getPlanetStorage(planetId);
    if (isHousing) {
      const body = ensureColonistData(planetId);
      if (colonistActionValue === 'remove') body.colonists = Math.max(0, body.colonists - affectedResidents);
      body.colonistHousing[selectedKey] = (body.colonistHousing[selectedKey] || []).slice(0, Math.max(0, owned - amount));
    }
    for (const [resource, value] of Object.entries(refunds)) storage[resource] = Number(storage[resource] || 0) + value;
    current[selectedKey] = Math.max(0, owned - amount);
    if (isHousing) ensureColonistData(planetId);
    if (selectedKey === 'rocketFactory') {
      delete rocketFactoryQueue[planetId]; delete rocketFactoryStarted[planetId];
      delete rocketFactoryBuildQueue[planetId]; delete rocketFactoryBuildStarted[planetId];
      delete rocketBuildQueue[planetId]; delete rocketBuildStarted[planetId];
      delete rocketBuildQueue2[planetId]; delete rocketBuildStarted2[planetId];
      delete rocketBuildQueueAtlas1[planetId]; delete rocketBuildStartedAtlas1[planetId];
      delete rocketFactoryQueue[planetId];
    }
    if (selectedKey === 'outpost') { delete outpostBuildQueue[planetId]; delete outpostBuildStarted[planetId]; }
    overlay.remove();
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    if (!document.querySelector('#colonists-panel')?.hidden) renderColonistsPanel();
  });
  refresh();
}

function buildResourceBuilding(key) {
  const planetId = state.selected;
  if (key === 'germaniumMineI') {
    const bld = getBuildingsOnPlanet(planetId), storage = getPlanetStorage(planetId);
    const costs = { steel: 3000, buildingMaterials: 3000, chips: 150, microchip: 100 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Math.max(0, Number(storage[r] || 0) - amount);
    bld.germaniumMineI = Number(bld.germaniumMineI || 0) + 1;
    playUiSound('build'); renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }

  if (key === 'electronicsWorks') {
    const bld = getBuildingsOnPlanet(planetId);
    const storage = getPlanetStorage(planetId);
    const costs = { steel: 1300, buildingMaterials: 1400, glass: 200, electronics: 100, chips: 50 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Math.max(0, Number(storage[r] || 0) - amount);
    bld.electronicsWorks = Number(bld.electronicsWorks || 0) + 1;
    playUiSound('build'); renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }
  if (['vineyard','domeVineyard','wineFactory'].includes(key)) {
    const bld = getBuildingsOnPlanet(planetId), storage = getPlanetStorage(planetId);
    const costs = key === 'vineyard' ? { steel: 400, buildingMaterials: 900 } : key === 'domeVineyard' ? { steel: 400, buildingMaterials: 900, glass: 400 } : { steel: 500, buildingMaterials: 800 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Math.max(0, Number(storage[r] || 0) - amount);
    bld[key] = Number(bld[key] || 0) + 1;
    playUiSound('build'); renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }
  if (key === 'industrialBakery') {
    const bld = getBuildingsOnPlanet(planetId);
    const storage = getPlanetStorage(planetId);
    const costs = { steel: 1200, buildingMaterials: 1500, glass: 200, chips: 200 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Math.max(0, Number(storage[r] || 0) - amount);
    bld.industrialBakery = Number(bld.industrialBakery || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }
  if (key === 'domeFarm') {
    const bld = getBuildingsOnPlanet(planetId);
    const storage = getPlanetStorage(planetId);
    const costs = { steel: 400, buildingMaterials: 300, glass: 800 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Math.max(0, Number(storage[r] || 0) - amount);
    bld.domeFarm = Number(bld.domeFarm || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }
  if (['grainFarmI','grainFarmII','domeFarmII'].includes(key)) {
    const bld = getBuildingsOnPlanet(planetId);
    const storage = getPlanetStorage(planetId);
    const costs = key === 'grainFarmI'
      ? { steel: 500, buildingMaterials: 500 }
      : key === 'grainFarmII'
        ? { steel: 1200, buildingMaterials: 1300, glass: 100 }
        : { steel: 2100, buildingMaterials: 2200, glass: 1000, chips: 300, microchip: 50 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Math.max(0, Number(storage[r] || 0) - amount);
    bld[key] = Number(bld[key] || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }
  if (key === 'gasPowerPlant') {
    const bld = getBuildingsOnPlanet(planetId);
    const storage = getPlanetStorage(planetId);
    const costs = { steel: 400, buildingMaterials: 900 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld.gasPowerPlant = Number(bld.gasPowerPlant || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }
  if (key === 'goldMine' || key === 'goldRefinery' || key === 'megaChipFactory' || key === 'megaNanoChipFactory') {
    const bld = getBuildingsOnPlanet(planetId);
    const storage = getPlanetStorage(planetId);
    const costs = key === 'goldMine' ? { steel: 300, buildingMaterials: 400, chips: 40 } : key === 'megaChipFactory' ? { steel: 300, buildingMaterials: 300, machines: 200 } : key === 'megaNanoChipFactory' ? { steel: 2000, buildingMaterials: 2500, electronics: 500, chips: 300, gold: 100 } : {};
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Math.max(0, Number(storage[r] || 0) - amount);
    bld[key] = Number(bld[key] || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }
  if (key === 'batteryStorage') {
    const bld = getBuildingsOnPlanet(planetId);
    const storage = getPlanetStorage(planetId);
    const costs = { steel: 250, buildingMaterials: 300, batteries: 120, electronics: 80, graphite: 50 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld.batteryStorage = Number(bld.batteryStorage || 0) + 1;
    ensureBatteryStorageData(planetId);
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }
  if (key === 'lithiumBatteryFactory') {
    const costs = { steel: 400, buildingMaterials: 500, copper: 100, electronics: 200, chips: 150 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Math.max(0, Number(storage[r] || 0) - amount);
    bld.lithiumBatteryFactory = Number(bld.lithiumBatteryFactory || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }
  if (key === 'liquidStorage') { startLiquidTankBuild(planetId, state.viewMode === 'orbit' ? 'orbit' : 'surface'); return; }
  const bld = getBuildingsOnPlanet(planetId);
  const storage = (state.viewMode === 'orbit' && ['gasCarbonStorage','orbitalCo2Extractor','radioactiveStorageOrbit'].includes(key)) ? getOrbitStorage(planetId) : getPlanetStorage(planetId);
  if (!isBuildingAllowed(key, planetId)) return;

  if (key === 'companyHeadquarters') {
    const costs = { steel: 2000, buildingMaterials: 1000, glass: 250 };
    if (planetId !== 'earth' || state.viewMode !== 'surface' || Number(bld.companyHeadquarters || 0) >= 1 || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld.companyHeadquarters = 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    updateCompanyHeadquartersMenu();
    return;
  }

  if (key === 'atmosphereRegulator') {
    const costs = { steel: 200, buildingMaterials: 200 };
    if (!isBuildingAllowed(key, planetId) ||
        !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    ensureAtmosphereRegulatorBuildQueue(planetId).push({
      id: `atmosphere-regulator-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
      started: gameNow()
    });
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); renderConstructionQueue(); saveAfterBuild();
    return;
  }

  if (key === 'gasRemoval') {
    const costs = { steel: 200, buildingMaterials: 200 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld.gasRemoval = Number(bld.gasRemoval || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }

  if (key === 'waterElectrolysis') {
    const costs = { steel: 200, buildingMaterials: 200 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld.waterElectrolysis = Number(bld.waterElectrolysis || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }

  if (key === 'treeNurseryII' || key === 'domeTreeNurseryI') {
    const costs = key === 'treeNurseryII'
      ? { steel: 500, buildingMaterials: 500 }
      : { steel: 1800, buildingMaterials: 2200, glass: 900 };
    const affordable = isBuildingAllowed(key, state.selected) && Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount);
    return `<div class="build-card"><div><strong>${b.icon} ${b.name}</strong><small>${b.text}</small></div><button class="build-resource" data-building="${key}" ${affordable ? '' : 'disabled'}>Bauen (${Number(count || 0)})</button></div>`;
  }

  if (key === 'treeNurseryII' || key === 'domeTreeNurseryI') {
    const costs = key === 'treeNurseryII'
      ? { steel: 500, buildingMaterials: 500 }
      : { steel: 1800, buildingMaterials: 2200, glass: 900 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld[key] = Number(bld[key] || 0) + 1;
    if (!Number.isFinite(Number(bodies[planetId].resources?.trees))) bodies[planetId].resources.trees = 0;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }

  if (key === 'treeNursery') {
    const costs = { steel: 150, glass: 100, buildingMaterials: 200 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld.treeNursery = Number(bld.treeNursery || 0) + 1;
    if (!Number.isFinite(Number(bodies[planetId].resources?.trees))) bodies[planetId].resources.trees = 0;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }

  if (key === 'radioactiveStorageSurface' || key === 'radioactiveStorageOrbit') {
    const costs = { steel: 500, buildingMaterials: 500, glass: 200, electronics: 100 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld[key] = Number(bld[key] || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  }

  if (key === 'woodcutter') {
    const costs = { steel: 380, glass: 200, buildingMaterials: 900 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld.woodcutter = Number(bld.woodcutter || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); renderConstructionQueue(); saveAfterBuild();
    return;
  }

  if (key === 'forester') {
    const costs = { steel: 290, polymers: 100, chips: 150, glass: 100 };
    if (!state.research?.completed?.forester || !ensureResearchOrders().completed.regenerativeChange || !isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    ensureForesterBuildQueue(planetId).push({ id: `forester-${Date.now()}-${Math.floor(Math.random() * 1000000)}`, started: gameNow() });
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); renderConstructionQueue(); saveAfterBuild();
    return;
  }

  if (key === 'observatory') {
    const costs = { steel: 1000, buildingMaterials: 800, electronics: 250, glass: 200 };
    if (Number(bld.observatory || 0) >= 1 || planetId !== 'earth' || state.viewMode !== 'surface' || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld.observatory = Number(bld.observatory || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); renderResearch(); saveAfterBuild();
    return;
  }

  if (housingBuildingKeys.includes(key)) {
    const costs = housingCosts[key];
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
    bld[key] = Number(bld[key] || 0) + 1;
    ensureColonistData(planetId);
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    if (!document.querySelector('#colonists-panel')?.hidden) renderColonistsPanel();
    return;
  }

  if (key === 'refinery') {
    const costs = { steel: 200, buildingMaterials: 200 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] = Number(storage[r] || 0) - amount;
  } else if (key === 'iceMine') {
    const costs = { steel: 100, buildingMaterials: 50 };

    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] -= amount;
    bld.iceMine = Number(bld.iceMine || 0) + 1;
  } else if (key === 'iceProcessingPlant') {
    if (!state.research?.completed?.iceProcessingPlant || planetId === 'sun') return;
    const costs = { steel: 100, buildingMaterials: 50, electronics: 20 };
    if (!Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] -= amount;
    bld.iceProcessingPlant = Number(bld.iceProcessingPlant || 0) + 1;
  } else if (key === 'orbitalCo2Extractor') {
    if (!state.research?.completed?.orbitalCo2Extractor) return;
    const costs = { aluminium: 50, polymers: 40, chips: 20, steel: 190 };
    if (!Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] -= amount;
    bld.orbitalCo2Extractor = Number(bld.orbitalCo2Extractor || 0) + 1;
  } else if (key === 'rubberFactory') {
    const costs = { steel: 500, chips: 50, glass: 100, buildingMaterials: 800 };
    if (!isBuildingAllowed(key) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] -= amount;
  } else if (key === 'plasticFactory') {
    const costs = { steel: 400, chips: 40, glass: 80, buildingMaterials: 600 };
    if (!isBuildingAllowed(key) || !Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] -= amount;
  } else if (key === 'polymerFactory') {
    if (!state.research?.completed?.polymerFactory) return;
    if (Number(storage.steel || 0) < 500 || Number(storage.buildingMaterials || 0) < 500 || Number(storage.electronics || 0) < 200) return;
    storage.steel -= 500; storage.buildingMaterials -= 500; storage.electronics -= 200;
  } else if (key === 'moonBase') {
    if (!state.research?.completed?.moonBase) return;
    if (Number(storage.steel || 0) < 300 || Number(storage.buildingMaterials || 0) < 100) return;
    storage.steel -= 300;
    storage.buildingMaterials -= 100;
  } else   if (key === 'fusionReactor') {
    if (!state.research?.completed?.fusionReactor) return;
    const cost = buildingCost(key, planetId);
    if (Number(storage.steel || 0) < cost) return;
    storage.steel -= cost;
  } else if (['titanMine','titanProcessing','titanRefinery'].includes(key)) {
    const costs = key === 'titanMine' ? {steel:150, machines:50, electronics:30} : key === 'titanProcessing' ? {steel:250, machines:100, electronics:50} : {steel:400, machines:150, electronics:100};
    if (!Object.entries(costs).every(([r, amount]) => Number(storage[r] || 0) >= amount)) return;
    for (const [r, amount] of Object.entries(costs)) storage[r] -= amount;
  } else if (key === 'crudeOilPump') {
    const costs = { steel: buildingCost(key, planetId), buildingMaterials: 40 };
    if (!Object.entries(costs).every(([resource, amount]) => Number(storage[resource] || 0) >= amount)) return;
    for (const [resource, amount] of Object.entries(costs)) storage[resource] = Number(storage[resource] || 0) - amount;
  } else if (key === 'uraniumMine' || key === 'ioniumMine') {
    if (key === 'ioniumMine' && (!isBuildingAllowed(key, planetId) || Number(getBuildingsOnPlanet(planetId).radioactiveStorageSurface || 0) < 1)) return;
    const steelCost = buildingCost(key, planetId);
    const materialCost = 200;
    if (Number(storage.steel || 0) < steelCost || Number(storage.buildingMaterials || 0) < materialCost) return;
    storage.steel -= steelCost;
    storage.buildingMaterials -= materialCost;
  } else if (key === 'uraniumProcessingPlant') {
    if (Number(storage.steel || 0) < 500 || Number(storage.buildingMaterials || 0) < 300) return;
    storage.steel -= 500;
    storage.buildingMaterials -= 300;
  } else if (key === 'nuclearFuelPlant') {
    if (Number(storage.steel || 0) < 1000 || Number(storage.buildingMaterials || 0) < 600 || Number(storage.electronics || 0) < 100) return;
    storage.steel -= 1000;
    storage.buildingMaterials -= 600;
    storage.electronics -= 100;
  } else if (key === 'electronicsFactory') {
    if (Number(storage.steel || 0) < 500 || Number(storage.buildingMaterials || 0) < 300) return;
    storage.steel -= 500;
    storage.buildingMaterials -= 300;
  } else if (key === 'chipFactory') {
    const costs = { buildingMaterials: 2000 };
    if (!isBuildingAllowed(key, planetId) || !Object.entries(costs).every(([resource, amount]) => Number(storage[resource] || 0) >= amount)) return;
    for (const [resource, amount] of Object.entries(costs)) storage[resource] = Number(storage[resource] || 0) - amount;
  } else if (key === 'warmingSail') {
    if (state.viewMode !== 'orbit' || planetId === 'sun') return;
    const orbitStorage = getOrbitStorage(planetId);
    const costs = { steel: 100, buildingMaterials: 100 };
    if (!Object.entries(costs).every(([resource, amount]) => Number(orbitStorage[resource] || 0) >= amount)) return;
    for (const [resource, amount] of Object.entries(costs)) orbitStorage[resource] = Number(orbitStorage[resource] || 0) - amount;
    const body = bodies[planetId];
    if (!body.orbitBuildings || typeof body.orbitBuildings !== 'object') body.orbitBuildings = {};
    body.orbitBuildings.warmingSail = Number(body.orbitBuildings.warmingSail || 0) + 1;
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
    return;
  } else if (key === 'solarSail') {
    if (state.viewMode !== 'orbit' || planetId === 'sun') return;
    {
      if (planetId === 'sun') return;
      const orbitStorage = getOrbitStorage(planetId);
      if (Number(orbitStorage.steel || 0) < 100 || Number(orbitStorage.buildingMaterials || 0) < 100) return;
      orbitStorage.steel -= 100;
      orbitStorage.buildingMaterials -= 100;
      const body = bodies[planetId];
      if (!body.orbitBuildings || typeof body.orbitBuildings !== 'object') body.orbitBuildings = {};
      body.orbitBuildings.solarSail = Number(body.orbitBuildings.solarSail || 0) + 1;
      playUiSound('build');
      renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
      return;
    }
  } else if (key === 'nuclearReactorII') {
    if (Number(storage.steel || 0) < 3000 || Number(storage.buildingMaterials || 0) < 5900) return;
    if (!isBuildingAllowed(key, planetId)) return;
    storage.steel -= 3000;
    storage.buildingMaterials -= 5900;
  } else if (key === 'nuclearReactor') {
    if (!state.research?.completed?.nuclearReactor) return;
    if (Number(storage.steel || 0) < 5000 || Number(storage.buildingMaterials || 0) < 7000 || Number(storage.electronics || 0) < 2000) return;
    storage.steel -= 5000;
    storage.buildingMaterials -= 7000;
    storage.electronics -= 2000;
  } else if (key === 'hydroelectricPlant') {
    if (!state.research?.completed?.hydroelectricPlant || planetId !== 'earth') return;
    if (Number(storage.steel || 0) < 700 || Number(storage.machines || 0) < 100 || Number(storage.electronics || 0) < 50) return;
    storage.steel -= 700; storage.machines -= 100; storage.electronics -= 50;
  } else if (key === 'greenhouse') {
    if (!state.research?.completed?.greenhouse) return;
    if (Number(storage.steel || 0) < 500 || Number(storage.polymers || 0) < 20 || Number(storage.buildingMaterials || 0) < 300) return;
    storage.steel -= 500; storage.polymers -= 20; storage.buildingMaterials -= 300;
  } else if (key === 'solarPlant') {
    if (!state.research?.completed?.solarPlant) return;
    if (Number(storage.steel || 0) < 30 ||
        Number(storage.buildingMaterials || 0) < 10 ||
        Number(storage.electronics || 0) < 20) return;
    storage.steel -= 30;
    storage.buildingMaterials -= 10;
    storage.electronics -= 20;
  } else {
    const cost = buildingCost(key, planetId);
    if (Number(storage.steel || 0) < cost) return;
    storage.steel -= cost;
  }

  bld[key]++;
  playUiSound('build');
  taskProgressUpdate();
  renderSystem(); renderInfo(); renderTopResources();
  saveAfterBuild();
}

function buildSteelworks() {
  const planetId = state.selected;
  const bld = getBuildingsOnPlanet(planetId);
  const storage = getPlanetStorage(planetId);
  const count = Number(bld.steelworks || 0);
  const cost = planetId === 'earth'
    ? (count === 0 ? 0 : count < 3 ? 4 : 20)
    : (count === 0 ? 0 : 20);
  if (Number(storage.steel || 0) < cost) return;
  storage.steel -= cost;
  bld.steelworks = count + 1;
  taskProgressUpdate();
  renderSystem(); renderInfo(); renderTopResources();
  saveAfterBuild();
}

function buildCoalPowerPlant() {
  const storage = getPlanetStorage(state.selected);
  if (Number(storage.steel || 0) < 90) return;
  storage.steel -= 90;
  getBuildingsOnPlanet(state.selected).coalPowerPlant++;
  renderSystem(); renderInfo(); renderTopResources();
  saveAfterBuild();
}

function buildRocketFactory() {
  const id = state.selected;
  const bld = getBuildingsOnPlanet(id);
  const storage = getPlanetStorage(id);
  if (!isBuildingAllowed('rocketFactory', id) || bld.rocketFactory > 0 || rocketFactoryBuildQueue[id]) return;
  if (Number(storage.steel || 0) < 500 || Number(storage.buildingMaterials || 0) < 500) return;
  storage.steel -= 500;
  storage.buildingMaterials -= 500;
  rocketFactoryBuildQueue[id] = 1;
  rocketFactoryBuildStarted[id] = gameNow();
  renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
}

function buildLandingPad() {
  const id = state.selected;
  const bld = getBuildingsOnPlanet(id);
  const storage = getPlanetStorage(id);
  if (state.viewMode === 'orbit' || !isBuildingAllowed('landingPad', id)) return;
  if (Number(storage.steel || 0) < 500 || Number(storage.buildingMaterials || 0) < 500) return;
  storage.steel -= 500; storage.buildingMaterials -= 500;
  bld.landingPad = Number(bld.landingPad || 0) + 1;
  playUiSound('build');
  renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
}

function buildOrbitLandingPad() {
  const id = state.selected;
  if (!isBuildingAllowed('orbitLandingPad', id)) return;
  const storage = getOrbitStorage(id);
  const costs = { steel: 2000, buildingMaterials: 3000, machines: 500, batteries: 300 };
  if (!Object.entries(costs).every(([r,n]) => Number(storage[r] || 0) >= n)) return rocketLaunchError('Für die Orbit-Start- und Landevorrichtung werden 2.000 t Stahl, 3.000 t Baustoffe, 500 t Maschinen und 300 t Batterien benötigt.');
  Object.entries(costs).forEach(([r,n]) => storage[r] = Number(storage[r] || 0) - n);
  const orbitBuildings = getOrbitBuildings(id);
  orbitBuildings.orbitLandingPad = Number(orbitBuildings.orbitLandingPad || 0) + 1;
  playUiSound('build');
  renderSystem(); renderInfo(); renderTopResources(); saveAfterBuild();
}

function rocketFactoryHasCapacity(id) { return Number(getBuildingsOnPlanet(id).rocketFactory || 0) > 0; }
function queueRocket(type, id = state.selected) {
  if (type === 'tankRocket' && state.viewMode === 'orbit') return rocketLaunchError('Tankraketen werden auf der Planetenoberfläche gebaut.');
  ensureRocketData(id);
  if (!rocketFactoryHasCapacity(id) && type !== 'nexusSpace') return;
  const costs = { hercules1:{steel:45}, hercules2:{steel:300,batteries:50,aluminium:50}, atlas1:{steel:340,chips:150,batteries:200,aluminium:100}, titan1:{steel:2000,aluminium:300,chips:250,batteries:200,titanium:120}, colonistShuttle:{steel:500,electronics:200,chips:150,polymers:100}, mobileMiner:{steel:1900,glass:600,chips:1400,electronics:1100,polymers:300}, tankRocket:{steel:120,batteries:30,electronics:20}, adler1:{steel:2500,glass:250,chips:400,electronics:100}, nexusSpace:{steel:400,graphite:400,microchip:1000} }[type];
  if (type === 'titan1' && !state.research?.completed?.titan1) return;
  if (type === 'mobileMiner' && !ensureResearchOrders().completed.mobileMinerAsteroids) return;
  if (type === 'nexusSpace') {
    const werftBuilt = window.SolarFrontierUniqueBuildings?.isInterstellarWerftBuilt?.() === true;
    if (!werftBuilt) return rocketLaunchError('🔒 Nexus Space ist gesperrt. Baue zuerst die Interstellare Werft auf Nivaris.');
    if (id !== 'nivaris') return rocketLaunchError('Nexus Space kann nur auf Nivaris in der Interstellaren Werft gebaut werden.');
  }
  const storage=getPlanetStorage(id);
  for(const [r,c] of Object.entries(costs)) if(Number(storage[r]||0)<c) return;
  for(const [r,c] of Object.entries(costs)) storage[r]-=c;
  rocketFactoryQueue[id].push(type);
  if (!rocketFactoryStarted[id]) rocketFactoryStarted[id]=gameNow();
  renderInfo(); renderTopResources(); saveAfterBuild();
}


function buildResearchLab() {
  if (state.selected !== 'earth') return;
  const bld = getBuildingsOnPlanet('earth');
  if (bld.researchLab > 0) return;
  // Kostenmengen sind bewusst noch offen; daher wird das Gebäude zunächst ohne Abzug gebaut.
  bld.researchLab = 1;
  renderSystem(); renderInfo(); renderTopResources();
  renderResearch();
  saveAfterBuild();
}

function buildOutpost() {
  const source = state.selected;
  const bld = getBuildingsOnPlanet(source);
  if (source === 'sun' || bld.outpost > 0 || outpostBuildQueue[source]) return;
  const storage = getPlanetStorage(source);
  if (Number(storage.steel || 0) < 100) return;
  storage.steel -= 100;
  outpostBuildQueue[source] = 1;
  outpostBuildStarted[source] = gameNow();
  renderSystem(); renderInfo(); renderTopResources(); renderConstructionQueue();
  saveAfterBuild();
}

function buildHercules1() { queueRocket('hercules1'); }

function buildAtlas1() { if (!state.research?.completed?.atlas1) return; queueRocket('atlas1'); }
function buildTitan1() { if (!state.research?.completed?.titan1) return; queueRocket('titan1'); }
function buildMobileMiner() { if (!ensureResearchOrders().completed.mobileMinerAsteroids) return; queueRocket('mobileMiner'); }
function buildNexusSpace() { queueRocket('nexusSpace'); }

function buildHercules2() { queueRocket('hercules2'); }

function getPlayerResourceAmount(resource, planetId = state.selected) { return Number(getPlanetStorage(planetId)[resource] || 0); }

function ensureRocketData(planetId) {
  if (rocketStock[planetId] === undefined) rocketStock[planetId] = 0;
  if (rocketBuildQueue[planetId] === undefined) rocketBuildQueue[planetId] = 0;
  if (rocketBuildStarted[planetId] === undefined) rocketBuildStarted[planetId] = 0;
  if (rocketStock2[planetId] === undefined) rocketStock2[planetId] = 0;
  if (rocketBuildQueue2[planetId] === undefined) rocketBuildQueue2[planetId] = 0;
  if (rocketBuildStarted2[planetId] === undefined) rocketBuildStarted2[planetId] = 0;
  if (rocketStockAtlas1[planetId] === undefined) rocketStockAtlas1[planetId] = 0;
  if (rocketStockTitan1[planetId] === undefined) rocketStockTitan1[planetId] = 0;
  if (rocketStockColonistShuttle[planetId] === undefined) rocketStockColonistShuttle[planetId] = 0;
  if (rocketStockMobileMiner[planetId] === undefined) rocketStockMobileMiner[planetId] = 0;
  if (rocketStockTankRocket[planetId] === undefined) rocketStockTankRocket[planetId] = 0;
  if (rocketStockAdler1[planetId] === undefined) rocketStockAdler1[planetId] = 0;
  if (rocketStockNexusSpace[planetId] === undefined) rocketStockNexusSpace[planetId] = 0;
  if (rocketBuildQueueAtlas1[planetId] === undefined) rocketBuildQueueAtlas1[planetId] = 0;
  if (rocketBuildStartedAtlas1[planetId] === undefined) rocketBuildStartedAtlas1[planetId] = 0;
  if (!Array.isArray(rocketFactoryQueue[planetId])) rocketFactoryQueue[planetId] = [];
  if (rocketFactoryStarted[planetId] === undefined) rocketFactoryStarted[planetId] = 0;
  if (rocketFactoryBuildQueue[planetId] === undefined) rocketFactoryBuildQueue[planetId] = 0;
  if (rocketFactoryBuildStarted[planetId] === undefined) rocketFactoryBuildStarted[planetId] = 0;
}

function rocketLaunchError(message) {
  if (typeof showSaveStatus === 'function') showSaveStatus('🚀 ' + message, false);
}

function recordLunaFlight(destination) {
  if (destination !== 'luna') return;
  if (!state.tasks) state.tasks = { completed: {}, ironMined: 0, steelProduced: 0, lunaFlights: 0 };
  state.tasks.lunaFlights = Number(state.tasks.lunaFlights || 0) + 1;
  taskProgressUpdate();
}

function launchHercules1(source, destination, quantity) {
  if (state.viewMode === 'orbit') { rocketLaunchError('Raketen können ausschließlich von Planetenoberflächen starten.'); return; }
  ensureRocketData(source);
  quantity = Math.max(1, Math.min(Number(quantity) || 1, getRocketStockCount('hercules1',source,'surface')));
  if (!bodies[destination] || destination === source || destination === 'sun') { rocketLaunchError('Bitte einen anderen Zielplaneten auswählen.'); return; }
  const sourceMode = 'surface';
  if (getRocketStockCount('hercules1',source,sourceMode)<1) { rocketLaunchError('Keine Herkules-1-Rakete an diesem Startort verfügbar.'); return; }
  if (sourceMode === 'surface' && Number(getBuildingsOnPlanet(source).landingPad || 0) < 1) { rocketLaunchError('Für den Start wird eine Start- & Landerampe am Startplaneten benötigt.'); return; }
  if (!checkRocketLimit(quantity)) return;

  if (rocketCargoResource === 'nickelOre' && !state.research?.completed?.nickelMining) { rocketLaunchError('Nickelerz ist global gesperrt. Schließe zuerst „Grabung nach Nickelerz“ ab.'); return; }
  const amountPerRocket = Math.max(0, Math.min(120, Number(rocketCargoAmount) || 0));
  const available = Number(getLocationStorage(source, sourceMode)[rocketCargoResource] || 0);
  const totalCargo = amountPerRocket * quantity;
  if (totalCargo > available + 0.000001) { rocketLaunchError('Nicht genug Fracht im Lager.'); return; }

  const targetMode = 'surface';
  const flightPlan = calculateRocketFlightPlan(source, destination);
  if (!chargeRocketRoundTripFuel('hercules1', source, destination, sourceMode, targetMode, quantity, flightPlan)) return;
  const sourceStorage = getLocationStorage(source, sourceMode);
  sourceStorage[rocketCargoResource] = Number(sourceStorage[rocketCargoResource] || 0) - totalCargo;
  if (Math.abs(sourceStorage[rocketCargoResource]) < 0.000001) sourceStorage[rocketCargoResource] = 0;

  changeRocketStock('hercules1',source,sourceMode,-quantity);
  const duration = flightPlan.flightDurationMs;
  for (let i = 0; i < quantity; i++) {
    rockets.push({
      id: Date.now() + Math.random(),
      name: rocketTypes.hercules1.name,
      type: 'hercules1',
      from: source,
      to: destination,
      fromMode: sourceMode,
      targetMode,
      started: gameNow(),
      duration,
      ...flightPlan,
      autoReturnEarth: !!window.SFO_AUTO_RETURN_EARTH,
      status: 'outbound',
      capacity: 120,
      cargo: { resource: rocketCargoResource, amount: amountPerRocket }
    });
  }
  recordLunaFlight(destination);
  renderInfo(); renderTopResources(); saveGame(false);
}

function launchHercules2(source, destination) {
  if (state.viewMode === 'orbit') { rocketLaunchError('Raketen können ausschließlich von Planetenoberflächen starten.'); return; }
  ensureRocketData(source);
  if (!bodies[destination] || destination === source || destination === 'sun') { rocketLaunchError('Bitte einen anderen Zielplaneten auswählen.'); return; }
  const sourceMode = 'surface';
  if (getRocketStockCount('hercules2',source,sourceMode)<1) { rocketLaunchError('Keine Herkules-2-Rakete an diesem Startort verfügbar.'); return; }
  if (sourceMode === 'surface' && Number(getBuildingsOnPlanet(source).landingPad || 0) < 1) { rocketLaunchError('Für den Start wird eine Start- & Landerrampe benötigt.'); return; }
  if (!checkRocketLimit(1)) return;

  const cargo = (rocketCargoSlots || []).map(slot => ({
    resource: slot.resource,
    amount: Math.max(0, Number(slot.amount) || 0)
  })).filter(slot => slot.resource && slot.amount > 0);

  if (cargo.some(slot => slot.resource === 'nickelOre') && !state.research?.completed?.nickelMining) { rocketLaunchError('Nickelerz ist global gesperrt. Schließe zuerst „Grabung nach Nickelerz“ ab.'); return; }
  const total = cargo.reduce((sum, slot) => sum + slot.amount, 0);
  if (total > 300.000001) { rocketLaunchError('Die Fracht überschreitet 300 t Kapazität.'); return; }

  const targetMode = 'surface';
  const plutoniumLoad = cargo.filter(slot => slot.resource === 'plutonium').reduce((sum, slot) => sum + slot.amount, 0);
  if (plutoniumLoad > 0 && !canReceivePlutonium(destination, targetMode, plutoniumLoad)) return rocketLaunchError('Plutonium kann nur zur Planetenoberfläche eines Zielplaneten mit Radioaktivstofflager transportiert werden; ausreichend freie Lagerkapazität ist erforderlich.');
  const sourceStorage = getLocationStorage(source, sourceMode);
  for (const slot of cargo) {
    if (Number(sourceStorage[slot.resource] || 0) + 0.000001 < slot.amount) return;
  }
  const flightPlan = calculateRocketFlightPlan(source, destination);
  if (!chargeRocketRoundTripFuel('hercules2', source, destination, sourceMode, targetMode, 1, flightPlan)) return;
  for (const slot of cargo) {
    sourceStorage[slot.resource] = Number(sourceStorage[slot.resource] || 0) - slot.amount;
    if (Math.abs(sourceStorage[slot.resource]) < 0.000001) sourceStorage[slot.resource] = 0;
  }

  changeRocketStock('hercules2',source,sourceMode,-1);
  const duration = flightPlan.flightDurationMs;
  rockets.push({
    id: Date.now() + Math.random(),
    ...flightPlan,
    name: rocketTypes.hercules2.name,
    type: 'hercules2',
    from: source,
    to: destination,
    fromMode: sourceMode,
    targetMode,
    started: gameNow(),
    duration,
    autoReturnEarth: !!window.SFO_AUTO_RETURN_EARTH,
      status: 'outbound',
    capacity: 300,
    compartments: 3,
    cargo: cargo
  });
  recordLunaFlight(destination);
  renderInfo(); renderTopResources(); saveGame(false);
}

function launchAtlas1(source, destination) {
  if (state.viewMode === 'orbit') { rocketLaunchError('Raketen können ausschließlich von Planetenoberflächen starten.'); return; }
  ensureRocketData(source);
  if (!bodies[destination] || destination === source || destination === 'sun') { rocketLaunchError('Bitte einen anderen Zielplaneten auswählen.'); return; }
  const sourceMode = 'surface';
  if (getRocketStockCount('atlas1',source,sourceMode)<1) { rocketLaunchError('Keine Atlas-1-Rakete an diesem Startort verfügbar.'); return; }
  if (sourceMode === 'surface' && Number(getBuildingsOnPlanet(source).landingPad || 0) < 1) { rocketLaunchError('Für den Start wird eine Start- & Landerrampe benötigt.'); return; }
  if (!checkRocketLimit(1)) return;
  if (!state.research?.completed?.atlas1) { rocketLaunchError('Atlas 1 ist noch nicht erforscht.'); return; }
  const cargo = (rocketCargoSlots || []).map(slot => ({ resource: slot.resource, amount: Math.max(0, Number(slot.amount) || 0) })).filter(slot => slot.resource && slot.amount > 0);
  if (cargo.some(slot => slot.resource === 'nickelOre') && !state.research?.completed?.nickelMining) { rocketLaunchError('Nickelerz ist global gesperrt. Schließe zuerst „Grabung nach Nickelerz“ ab.'); return; }
   const total = cargo.reduce((sum, slot) => sum + slot.amount, 0);
  if (total > 500.000001) { rocketLaunchError('Die Fracht überschreitet 500 t Kapazität.'); return; }
  const targetMode = 'surface';
  const plutoniumLoad = cargo.filter(slot => slot.resource === 'plutonium').reduce((sum, slot) => sum + slot.amount, 0);
  if (plutoniumLoad > 0 && !canReceivePlutonium(destination, targetMode, plutoniumLoad)) return rocketLaunchError('Plutonium kann nur zur Planetenoberfläche eines Zielplaneten mit Radioaktivstofflager transportiert werden; ausreichend freie Lagerkapazität ist erforderlich.');
  const flightPlan = calculateRocketFlightPlan(source, destination);
  if (!chargeRocketRoundTripFuel('atlas1', source, destination, sourceMode, targetMode, 1, flightPlan)) return;
  const sourceStorage = getLocationStorage(source, sourceMode);
  for (const slot of cargo) if (Number(sourceStorage[slot.resource] || 0) + 0.000001 < slot.amount) return;
  for (const slot of cargo) { sourceStorage[slot.resource] = Number(sourceStorage[slot.resource] || 0) - slot.amount; if (Math.abs(sourceStorage[slot.resource]) < 0.000001) sourceStorage[slot.resource] = 0; }
  changeRocketStock('atlas1',source,sourceMode,-1);
  rockets.push({ id: Date.now() + Math.random(), ...flightPlan, name: rocketTypes.atlas1.name, type: 'atlas1', from: source, to: destination, fromMode: sourceMode, targetMode, started: gameNow(), duration: flightPlan.flightDurationMs, autoReturnEarth: !!window.SFO_AUTO_RETURN_EARTH,
      status: 'outbound', capacity: 500, compartments: 3, cargo: cargo });
  recordLunaFlight(destination);
  renderInfo(); renderTopResources(); saveGame(false);
}

function launchTitan1(source, destination) {
  if (state.viewMode === 'orbit') { rocketLaunchError('Raketen können ausschließlich von Planetenoberflächen starten.'); return; }
  ensureRocketData(source);
  if (!bodies[destination] || destination === source || destination === 'sun') return rocketLaunchError('Bitte einen anderen Zielplaneten auswählen.');
  const sourceMode = 'surface';
  if (getRocketStockCount('titan1',source,sourceMode)<1) return rocketLaunchError('Keine Titan-1-Rakete an diesem Startort verfügbar.');
  if (sourceMode === 'surface' && Number(getBuildingsOnPlanet(source).landingPad || 0) < 1) return rocketLaunchError('Für den Start wird eine Start- & Landerampe benötigt.');
  if (!checkRocketLimit(1)) return;
  if (!state.research?.completed?.titan1) return rocketLaunchError('Schwerlastraketen (Titan 1) sind noch nicht erforscht.');
  const cargo = (rocketCargoSlots || []).map(slot => ({ resource: slot.resource, amount: Math.max(0, Number(slot.amount) || 0) })).filter(slot => slot.resource && slot.amount > 0);
  if (cargo.some(slot => slot.resource === 'nickelOre') && !state.research?.completed?.nickelMining) { rocketLaunchError('Nickelerz ist global gesperrt. Schließe zuerst „Grabung nach Nickelerz“ ab.'); return; }
   const total = cargo.reduce((sum, slot) => sum + slot.amount, 0);
  if (total <= 0 || total > 1500.000001) return rocketLaunchError('Die Fracht muss größer als 0 und darf höchstens 1.500 t/L betragen.');
  const targetMode = 'surface';
  const plutoniumLoad = cargo.filter(slot => slot.resource === 'plutonium').reduce((sum, slot) => sum + slot.amount, 0);
  if (plutoniumLoad > 0 && !canReceivePlutonium(destination, targetMode, plutoniumLoad)) return rocketLaunchError('Plutonium kann nur zur Planetenoberfläche eines Zielplaneten mit Radioaktivstofflager transportiert werden; ausreichend freie Lagerkapazität ist erforderlich.');
  const flightPlan = calculateRocketFlightPlan(source, destination);
  if (!chargeRocketRoundTripFuel('titan1', source, destination, sourceMode, targetMode, 1, flightPlan)) return;
  const sourceStorage = getLocationStorage(source, sourceMode);
  for (const slot of cargo) if (Number(sourceStorage[slot.resource] || 0) + 0.000001 < slot.amount) return rocketLaunchError('Nicht genug Fracht im Lager.');
  for (const slot of cargo) { sourceStorage[slot.resource] = Number(sourceStorage[slot.resource] || 0) - slot.amount; if (Math.abs(sourceStorage[slot.resource]) < 0.000001) sourceStorage[slot.resource] = 0; }
  changeRocketStock('titan1',source,sourceMode,-1);
  const duration = flightPlan.flightDurationMs;
  rockets.push({ id: Date.now() + Math.random(), ...flightPlan, name: rocketTypes.titan1.name, type: 'titan1', from: source, to: destination, fromMode: sourceMode, targetMode, started: gameNow(), duration, autoReturnEarth: !!window.SFO_AUTO_RETURN_EARTH,
      status: 'outbound', capacity: 1500, compartments: 3, cargo });
  recordLunaFlight(destination);
  renderInfo(); renderTopResources(); saveGame(false);
}


function launchAdler1(source, destination) {
  if (state.viewMode === 'orbit') { rocketLaunchError('Raketen können ausschließlich von Planetenoberflächen starten.'); return; }
  ensureRocketData(source);
  if (!bodies[destination] || destination === source || destination === 'sun') return rocketLaunchError('Bitte einen anderen Zielplaneten auswählen.');
  const sourceMode = 'surface';
  if (getRocketStockCount('adler1',source,sourceMode)<1) return rocketLaunchError('Keine Adler-1-Rakete an diesem Startort verfügbar.');
  if (sourceMode === 'surface' && Number(getBuildingsOnPlanet(source).landingPad || 0) < 1) return rocketLaunchError('Für den Start wird eine Start- & Landerampe benötigt.');
  if (!checkRocketLimit(1)) return;
  
  const cargo = (rocketCargoSlots || []).map(slot => ({ resource: slot.resource, amount: Math.max(0, Number(slot.amount) || 0) })).filter(slot => slot.resource && slot.amount > 0);
  if (cargo.some(slot => slot.resource === 'nickelOre') && !state.research?.completed?.nickelMining) { rocketLaunchError('Nickelerz ist global gesperrt. Schließe zuerst „Grabung nach Nickelerz“ ab.'); return; }
   const total = cargo.reduce((sum, slot) => sum + slot.amount, 0);
  if (total <= 0 || total > 10000.000001) return rocketLaunchError('Die Fracht muss größer als 0 und darf höchstens 10.000 t/L betragen.');
  const targetMode = 'surface';
  const plutoniumLoad = cargo.filter(slot => slot.resource === 'plutonium').reduce((sum, slot) => sum + slot.amount, 0);
  if (plutoniumLoad > 0 && !canReceivePlutonium(destination, targetMode, plutoniumLoad)) return rocketLaunchError('Plutonium kann nur zur Planetenoberfläche eines Zielplaneten mit Radioaktivstofflager transportiert werden; ausreichend freie Lagerkapazität ist erforderlich.');
  const flightPlan = calculateRocketFlightPlan(source, destination);
  if (!chargeRocketRoundTripFuel('adler1', source, destination, sourceMode, targetMode, 1, flightPlan)) return;
  const sourceStorage = getLocationStorage(source, sourceMode);
  for (const slot of cargo) if (Number(sourceStorage[slot.resource] || 0) + 0.000001 < slot.amount) return rocketLaunchError('Nicht genug Fracht im Lager.');
  for (const slot of cargo) { sourceStorage[slot.resource] = Number(sourceStorage[slot.resource] || 0) - slot.amount; if (Math.abs(sourceStorage[slot.resource]) < 0.000001) sourceStorage[slot.resource] = 0; }
  changeRocketStock('adler1',source,sourceMode,-1);
  const duration = flightPlan.flightDurationMs;
  rockets.push({ id: Date.now() + Math.random(), ...flightPlan, name: rocketTypes.adler1.name, type: 'adler1', from: source, to: destination, fromMode: sourceMode, targetMode, started: gameNow(), duration, autoReturnEarth: !!window.SFO_AUTO_RETURN_EARTH,
      status: 'outbound', capacity: 10000, compartments: 3, cargo });
  recordLunaFlight(destination);
  renderInfo(); renderTopResources(); saveGame(false);
}

function launchTankRocket() {
  const source = state.selected;
  const destination = rocketDestination;
  const sourceFuel = liquidFuelAmount(source, 'surface');
  const targetCapacity = liquidTankCapacity(destination, 'orbit');
  const targetFuel = liquidFuelAmount(destination, 'orbit');
  const freeCapacity = Math.max(0, targetCapacity - targetFuel - reservedOrbitFuel(destination));
  const amount = Math.max(0, Math.floor(Number(document.querySelector('#tank-rocket-fuel-amount')?.value) || 0));
  const loadAmount = Math.min(10000, sourceFuel, freeCapacity);
  if (state.viewMode === 'orbit') return rocketLaunchError('Tankraketen starten von der Planetenoberfläche.');
  if (!bodies[destination] || destination === source || destination === 'sun') return rocketLaunchError('Bitte einen anderen Zielorbit auswählen.');
  if (Number(rocketStockTankRocket[source] || 0) < 1) return rocketLaunchError('Keine Tankrakete am Startort verfügbar.');
  if (Number(getBuildingsOnPlanet(source).landingPad || 0) < 1) return rocketLaunchError('Für den Tankraketenstart wird eine Oberflächen-Startrampe benötigt.');
  if (amount < 1 || amount > loadAmount) return rocketLaunchError(`Es können höchstens ${loadAmount.toLocaleString('de-DE')} L in den Orbit von ${bodies[destination].name} transportiert werden.`);
  if (!checkRocketLimit(1)) return;
  const flightPlan = calculateRocketFlightPlan(source, destination);
  if (!flightPlan) return rocketLaunchError('Die Flugstrecke konnte nicht berechnet werden.');
  ensureLiquidTankData(source).liquidFuel.surface = Math.max(0, sourceFuel - amount);
  rocketStockTankRocket[source] = Math.max(0, Number(rocketStockTankRocket[source] || 0) - 1);
  rockets.push({ id: Date.now() + Math.random(), ...flightPlan, name: rocketTypes.tankRocket.name, type: 'tankRocket', from: source, to: destination, fromMode: 'surface', targetMode: 'orbit', started: gameNow(), duration: flightPlan.flightDurationMs, autoReturnEarth: !!window.SFO_AUTO_RETURN_EARTH,
      status: 'outbound', capacity: 10000, cargo: [], fuelCargoLiters: amount, fuelDelivered: false });
  renderInfo(); renderTopResources(); saveGame(false);
}
function launchColonistShuttle() {
  const source = state.selected;
  const destination = document.querySelector('#shuttle-destination')?.value;
  const passengers = Math.max(0, Math.min(25, Math.floor(Number(document.querySelector('#shuttle-passengers')?.value) || 0)));
  const bread = Math.max(0, Math.min(5, Number(document.querySelector('#shuttle-bread')?.value) || 0));
  const water = Math.max(0, Math.min(5000, Number(document.querySelector('#shuttle-water')?.value) || 0));
  ensureRocketData(source);
  const sourceStorage = getPlanetStorage(source);
  if (state.viewMode === 'orbit') return rocketLaunchError('Der Kolonisten-Shuttle muss von der Planetenoberfläche starten.');
  if (!bodies[destination] || destination === source || !hasPlanetSurface(destination) || ((futureSolarSystem.bodies.some(item => item.id === destination)) !== futureSolarSystem.bodies.some(item => item.id === source))) return rocketLaunchError('Bitte einen gültigen Zielplaneten mit Oberfläche im selben Sonnensystem auswählen.');
  if (Number(rocketStockColonistShuttle[source] || 0) < 1) return rocketLaunchError('Am Startort ist kein Kolonisten-Shuttle verfügbar.');
  if (Number(getBuildingsOnPlanet(source).landingPad || 0) < 1) return rocketLaunchError('Am Startplaneten wird eine Start- & Landerampe benötigt.');
  if (Number(getBuildingsOnPlanet(destination).landingPad || 0) < 1) return rocketLaunchError('Am Zielplaneten wird eine Start- & Landerampe benötigt.');
  if (passengers < 1) return rocketLaunchError('Bitte mindestens einen Kolonisten für den Shuttleflug auswählen.');
  if (passengers > colonistsOnPlanet(source)) return rocketLaunchError('Am Startplaneten leben nicht genügend Kolonisten.');
  if (passengers > housingFree(destination)) return rocketLaunchError(`Auf ${bodies[destination].name} ist nicht genügend freier Wohnraum vorhanden. Benötigt: ${passengers} Plätze.`);
  if (bread > Number(sourceStorage.bread || 0) + 0.000001) return rocketLaunchError('Nicht genügend Brot im Oberflächenlager.');
  if (water > Number(sourceStorage.water || 0) + 0.000001) return rocketLaunchError('Nicht genügend Wasser im Oberflächenlager.');
  if (!checkRocketLimit(1)) return;
  const flightPlan = calculateRocketFlightPlan(source, destination);
  if (!chargeRocketRoundTripFuel('colonistShuttle', source, destination, 'surface', 'surface', 1, flightPlan)) return;

  const removed = removeColonistsFromHousing(source, passengers);
  if (removed !== passengers) return rocketLaunchError('Die Kolonisten konnten nicht vollständig ausgebucht werden.');
  sourceStorage.bread = Math.max(0, Number(sourceStorage.bread || 0) - bread);
  sourceStorage.water = Math.max(0, Number(sourceStorage.water || 0) - water);
  rocketStockColonistShuttle[source]--;
  rockets.push({
    id: Date.now() + Math.random(), name: rocketTypes.colonistShuttle.name, type: 'colonistShuttle',
    from: source, to: destination, fromMode: 'surface', targetMode: 'surface',
    started: gameNow(), duration: flightPlan.flightDurationMs, ...flightPlan,
    autoReturnEarth: !!window.SFO_AUTO_RETURN_EARTH,
      status: 'outbound', capacity: 25, passengers, cargo: [], supplyCargo: { bread, water }, cargoDelivered: false
  });
  recordLunaFlight(destination);
  renderInfo(); renderTopResources(); saveGame(false);
}

function returnRocket(rocketId, cargoResource = null, cargoAmount = 0) {
  const rocket = rockets.find(r => String(r.id) === String(rocketId));
  if (!rocket || !['orbit','landed'].includes(rocket.status)) return;
  const source = rocket.to;
  const destination = rocket.from;
  const sourceMode = rocket.status === 'landed' ? 'surface' : 'orbit';
  const returnMode = rocket.fromMode === 'orbit' ? 'orbit' : 'surface';
  // Erstlandungs-Fracht darf auch von einer noch unerschlossenen Oberfläche zurückkehren.
  const duration = Math.max(1, Number(rocket.flightDurationMs) || flightDurationSeconds(destination, returnMode) * 1000);
  const storage = getLocationStorage(source, sourceMode);
  const returnCapacity = rocket.type === 'colonistShuttle' ? 0 : rocket.type === 'titan1' ? 1500 : rocket.type === 'atlas1' ? 500 : rocket.type === 'hercules2' ? 300 : 120;
  const amount = Math.max(0, Math.min(returnCapacity, Number(cargoAmount) || 0));
  if (cargoResource && amount > 0) {
    const available = Number(storage[cargoResource] || 0);
    if (amount > available + 0.000001) return;
    storage[cargoResource] = available - amount;
    rocket.returnCargo = { resource: cargoResource, amount };
  } else {
    rocket.returnCargo = { resource: null, amount: 0 };
  }
  rocket.status = 'returning';
  rocket.returnMode = returnMode;
  rocket.returnTo = destination;
  rocket.fromReturn = source;
  rocket.to = destination;
  rocket.started = gameNow();
  rocket.duration = duration;
  renderInfo();
  renderTopResources();
  saveGame(false);
}

function renderRocketWindow(body) {
  // Die Flugzentrale muss auch aus der Orbit-Ansicht vollständig erreichbar sein.
  // Die Raketenverwaltung wird ausschließlich dort gerendert und darf nicht vom Ansichtsmodus abhängen.
  const source = state.selected;
  ensureRocketData(source);
  if (source === 'sun') return '';

  if (!bodies[rocketDestination] || rocketDestination === source || rocketDestination === 'sun') {
    rocketDestination = Object.keys(bodies).find(id => id !== 'sun' && id !== source) || 'earth';
  }

  const sourceModeForStock='surface';
  const stock1 = getRocketStockCount('hercules1',source,sourceModeForStock);
  const stock2 = getRocketStockCount('hercules2',source,sourceModeForStock);
  const buildQueue1 = rocketBuildQueue[source] || 0;
  const buildQueue2 = rocketBuildQueue2[source] || 0;
  const buildStarted1 = rocketBuildStarted[source] || 0;
  const buildStarted2 = rocketBuildStarted2[source] || 0;
  const stockAtlas1 = getRocketStockCount('atlas1',source,sourceModeForStock);
  const stockTitan1 = getRocketStockCount('titan1',source,sourceModeForStock);
  const stockColonistShuttle = state.viewMode==='orbit'?0:getRocketStockCount('colonistShuttle',source,'surface');
  const stockMobileMiner = getRocketStockCount('mobileMiner',source,sourceModeForStock);
  const factoryQueue = Array.isArray(rocketFactoryQueue[source]) ? rocketFactoryQueue[source] : [];
  const activeBuildTime = factoryQueue.length ? (rocketTypes[rocketFactoryQueue[source][0]]?.buildTime || 60) : 60;
  const factoryRemaining = factoryQueue.length && rocketFactoryStarted[source] ? Math.max(0, activeBuildTime - (gameNow()-rocketFactoryStarted[source])/1000) : 0;
  const buildQueueAtlas1 = rocketBuildQueueAtlas1[source] || 0;
  const buildStartedAtlas1 = rocketBuildStartedAtlas1[source] || 0;

  const destinations = Object.entries(bodies)
    .filter(([id]) => id !== 'sun' && id !== source && hasPlanetSurface(id) && (bodySolarSystemId(id) === bodySolarSystemId(source)))
    .map(([id, b]) => `<option value="${id}" ${rocketDestination === id ? 'selected' : ''}>${b.name}</option>`).join('');

  const qty = Math.max(1, Math.min(rocketQuantity, Math.max(1, stock1)));
  rocketQuantity = qty;
  // Zielplanet und Zielort bleiben zentrale Einstellungen für alle Raketen.
  // Falls ein alter Spielstand ein ungültiges Ziel enthält, auf das erste gültige Ziel zurückfallen.
  if (!Object.prototype.hasOwnProperty.call(bodies, rocketDestination) || rocketDestination === 'sun' || !hasPlanetSurface(rocketDestination) || (bodySolarSystemId(rocketDestination) !== bodySolarSystemId(source))) {
    rocketDestination = Object.keys(bodies).find(id => id !== 'sun' && id !== source && hasPlanetSurface(id) && (bodySolarSystemId(id) === bodySolarSystemId(source))) || 'earth';
  }
  const target = rocketDestination;
  if (!hasPlanetSurface(target)) { rocketDestination = Object.keys(bodies).find(id => id !== 'sun' && id !== source && hasPlanetSurface(id)) || 'earth'; rocketDestinationMode = 'surface'; }
  const currentFlightPlan = calculateRocketFlightPlan(source, target);
  const sec = currentFlightPlan ? currentFlightPlan.flightDurationSeconds : 0;
  const estimatedFuelLiters = currentFlightPlan ? currentFlightPlan.fuelCostLiters : 0;

  // Alte Spielstände können einzelne unvollständige Flugdatensätze enthalten.
  // Solche Einträge dürfen die komplette Flugzentrale nicht mehr am Rendern hindern.
  const active = (Array.isArray(rockets) ? rockets : []).filter(r =>
    r && typeof r === 'object' &&
    r.status !== 'returned' &&
    bodies[r.from] && bodies[r.to] &&
    (r.from === source || r.to === source)
  );
  const list = active.length ? active.map((r, rocketIndex) => {
    try {
    const now = gameNow();
    const elapsed = Math.max(0, (now - Number(r.started || now)) / 1000);
    const totalFlight = Math.max(0, Number(r.duration || 0) / 1000);
    const remaining = Math.max(0, totalFlight - elapsed);
    const pct = totalFlight > 0 ? Math.min(100, elapsed / totalFlight * 100) : 100;
    const flightTimeLabel = `Flugzeit: ${totalFlight.toFixed(1)} s · vergangen: ${Math.min(elapsed, totalFlight).toFixed(1)} s · Rest: ${remaining.toFixed(1)} s`;
    const isH2 = r.type === 'hercules2';
    const isAtlas1 = r.type === 'atlas1';
    const isTitan1 = r.type === 'titan1';
    const isShuttle = r.type === 'colonistShuttle';
    const isTankRocket = r.type === 'tankRocket';
    const maxCapacity = isShuttle || isTankRocket ? 0 : r.type === 'adler1' ? 10000 : isTitan1 ? 1500 : isAtlas1 ? 500 : (isH2 ? 300 : 120);
    const cargoRaw = r.deliveredCargo || r.cargo;
    const cargo = Array.isArray(cargoRaw) ? cargoRaw.filter(item => item && typeof item === 'object') : cargoRaw;
    const cargoText = isTankRocket ? `🛢️ ${Number(r.fuelCargoLiters||0).toLocaleString('de-DE')} L Treibstoff${r.fuelDelivered ? ' · geliefert' : ''}` : isShuttle ? `👥 ${Number(r.passengers||0)} Kolonisten · 🍲 ${Number(r.supplyCargo?.food||0).toLocaleString('de-DE')} t Brot · 💧 ${Number(r.supplyCargo?.water||0).toLocaleString('de-DE')} L Wasser` : Array.isArray(cargo)
      ? (cargo.length ? cargo.map(c => `${resourceIcons[c.resource] || ''} ${resourceNames[c.resource] || c.resource}: ${(Number(c.amount) || 0).toFixed(2)} ${['crudeOil','water'].includes(c.resource) ? 'L' : 't'}`).join(' · ') : 'Keine Fracht')
      : (cargo && cargo.amount > 0 ? `${resourceIcons[cargo.resource] || ''} ${resourceNames[cargo.resource] || cargo.resource}: ${(Number(cargo.amount) || 0).toFixed(2)} ${['crudeOil','water'].includes(cargo.resource) ? 'L' : 't'}` : 'Keine Fracht');

    if (r.status === 'orbit' || r.status === 'landed') {
      const returnOptions = (isTankRocket ? [] : ['stone','ice','coal','gas','crudeOil','water','grain','vegetables','bread','polymers','rubber','plastics','wood','biomass','vehicles','co2','carbon','oxygen','iron','goldOre','gold','silicon','lithium','copperOre','copper','batteries','buildingMaterials','machines','glass','electronics','uranium','processedUranium','nuclearFuel','plutonium','steel','germanium','bauxite','aluminiumOxide','aluminium','titanium','nickelOre','graphite','nanochips'])
        .filter(k => Number(getLocationStorage(r.to, r.status === 'landed' ? 'surface' : 'orbit')[k] || 0) > 0.000001)
        .map(k => `<option value="${k}">${resourceIcons[k] || ''} ${resourceNames[k] || k}</option>`).join('');
      const phase = r.status === 'orbit' ? '🛰️ im Orbit' : '🛬 auf der Oberfläche';
      const landButton = r.status === 'orbit' && r.targetMode !== 'orbit' && rocketCanLand(r.to) ? `<button class="rocket-land" data-rocket-id="${r.id}">${isShuttle ? '🛬 Shuttle landen' : `🛬 Auf ${bodies[r.to].name} landen`}</button>` : '';
      const cargoState = isShuttle ? (r.status === 'landed' ? '🧑‍🚀 Passagiere und Versorgung angekommen' : (r.message || '🧑‍🚀 Passagiere und Versorgung an Bord')) : r.status === 'orbit' && r.targetMode !== 'orbit' ? '📦 Fracht an Bord' : '📦 Fracht entladen';
      const returnControls = isShuttle ? '' : `<div class="rocket-return-box"><select class="rocket-return-resource" data-rocket-id="${r.id}"><option value="">Keine Rückfracht</option>${returnOptions}</select><input class="rocket-return-amount" data-rocket-id="${r.id}" type="number" min="0" max="${maxCapacity}" step="0.01" value="0"><button class="rocket-return" data-rocket-id="${r.id}">↩️ Zurück nach ${bodies[r.from].name}</button></div>`;
      const shuttleReturnButton = isShuttle ? `<button class="rocket-return" data-rocket-id="${r.id}">↩️ Shuttle zurück nach ${bodies[r.from].name}</button>` : '';
      return `<div class="rocket-flight arrived"><strong>🚀 ${r.name}</strong><span>📍 ${bodies[r.to].name} (${r.targetMode === 'orbit' ? 'Orbit' : 'Oberfläche erreichbar'}) · ${phase}</span><div class="rocket-cargo">${cargoState}: ${cargoText}</div>${landButton}${returnControls}${shuttleReturnButton}<small class="rocket-flight-time" data-flight-start="${r.started}" data-flight-duration="${r.duration}">${flightTimeLabel}</small><small>Rückflug ${bodies[r.to].name} → ${bodies[r.from].name}: ${(Number(r.flightDurationSeconds) || flightDurationSeconds(r.from, r.fromMode === 'orbit' ? 'orbit' : 'surface')).toLocaleString('de-DE',{maximumFractionDigits:1})} Ingame-Sekunden${isShuttle ? '' : ` · max. ${maxCapacity} t/L`}</small></div>`;
    }
    if (r.status === 'returning') return `<div class="rocket-flight"><strong>🚀 ${r.name}</strong><span>↩️ ${(bodies[r.fromReturn] || bodies[r.from]).name} → ${bodies[r.to].name}</span><div class="rocket-cargo">📦 Rückflug</div><div class="rocket-progress"><i style="width:${pct}%"></i></div><small class="rocket-flight-time" data-flight-start="${r.started}" data-flight-duration="${r.duration}">${flightTimeLabel}</small></div>`;
    return `<div class="rocket-flight"><strong>🚀 ${r.name || r.type || `Rakete ${rocketIndex + 1}`}</strong><span>🚀 ${bodies[r.from].name} → ${bodies[r.to].name}</span><div class="rocket-cargo">📦 ${cargoText}</div><div class="rocket-progress"><i style="width:${pct}%"></i></div><small class="rocket-flight-time" data-flight-start="${r.started}" data-flight-duration="${r.duration}">${flightTimeLabel}</small></div>`;
    } catch (rocketRenderError) {
      console.error(`Rakete ${rocketIndex + 1} konnte in der Flugzentrale nicht angezeigt werden:`, rocketRenderError, r);
      const fromName = bodies[r?.from]?.name || 'Unbekannter Startort';
      const toName = bodies[r?.to]?.name || 'Unbekanntes Ziel';
      return `<div class="rocket-flight"><strong>🚀 ${r?.name || r?.type || `Rakete ${rocketIndex + 1}`}</strong><span>${fromName} → ${toName}</span><div class="rocket-cargo">Flugdaten werden geprüft. Der Flug bleibt gespeichert.</div></div>`;
    }
  }).join('') : '<p class="hint">Keine aktiven Transporte mit diesem Planeten.</p>';

  const buildRemaining1 = buildQueue1 ? Math.max(0, 30 - (gameNow() - buildStarted1)/1000) : 0;
  const buildPct1 = buildQueue1 ? Math.min(100, (gameNow()-buildStarted1)/30000*100) : 0;
  const buildRemaining2 = buildQueue2 ? Math.max(0, 30 - (gameNow() - buildStarted2)/1000) : 0;
  const buildPct2 = buildQueue2 ? Math.min(100, (gameNow()-buildStarted2)/30000*100) : 0;
  const buildRemainingAtlas1 = buildQueueAtlas1 ? Math.max(0, 30 - (gameNow() - buildStartedAtlas1)/1000) : 0;
  const buildPctAtlas1 = buildQueueAtlas1 ? Math.min(100, (gameNow()-buildStartedAtlas1)/30000*100) : 0;
  const localSteel = getPlayerResourceAmount('steel', source);
  const localBatteries = getPlayerResourceAmount('batteries', source);
  const localChips = getPlayerResourceAmount('chips', source);
  const localAluminium = getPlayerResourceAmount('aluminium', source);
  const localGlass = getPlayerResourceAmount('glass', source);
  const localElectronics = getPlayerResourceAmount('electronics', source);
  const localPolymers = getPlayerResourceAmount('polymers', source);
  const localGraphite = getPlayerResourceAmount('graphite', source);
  const localMicrochip = getPlayerResourceAmount('microchip', source);
  const nexusWerftBuilt = window.SolarFrontierUniqueBuildings?.isInterstellarWerftBuilt?.() === true;
  const nexusBuildLocation = source === 'nivaris';
  const mobileMinerResearchDone = !!state.research?.completed?.mobileMiner;

  // Vollständige Frachtliste aus dem zentralen deutschen Rohstoffnamen-Register.
  // Dadurch fehlen keine später ergänzten Rohstoffe mehr und die Anzeige bleibt deutsch.
  const cargoResourceKeys = Object.keys(resourceNames || {});
  const cargoOptions = cargoResourceKeys
    .map(key => `<option value="${key}">${resourceIcons[key] || '📦'} ${resourceNames[key]}</option>`).join('');

  rocketCargoSlots = (Array.isArray(rocketCargoSlots) ? rocketCargoSlots : [])
    .filter(slot => slot && typeof slot === 'object')
    .slice(0, 20)
    .map(slot => ({
      resource: typeof slot.resource === 'string' && slot.resource ? slot.resource : 'stone',
      amount: Number.isFinite(Number(slot.amount)) ? Math.max(0, Number(slot.amount)) : 0
    }));
  if (!rocketCargoSlots.length) rocketCargoSlots.push({ resource: 'stone', amount: 0 });
  rocketCargoSlots.forEach(slot => {
    const available = Number(getLocationStorage(source, 'surface')[slot.resource] || 0);
    slot.amount = Math.max(0, Math.min(Number(slot.amount) || 0, available, 10000));
  });
  const h2Total = rocketCargoSlots.reduce((sum, slot) => sum + Number(slot.amount || 0), 0);
  const h2Possible = h2Total > 0 && h2Total <= 300.000001;
  const h2SlotsHtml = rocketCargoSlots.map((slot, i) => {
    const available = Number(getLocationStorage(source, 'surface')[slot.resource] || 0);
    return `<div class="rocket-compartment dynamic-cargo-row"><div class="cargo-row-heading"><strong>Fracht ${i+1}</strong><button type="button" class="cargo-remove" data-slot="${i}" aria-label="Frachtzeile ${i+1} entfernen">✕</button></div><select class="rocket-h2-resource" data-slot="${i}">${cargoOptions.replace(`value="${slot.resource}"`, `value="${slot.resource}" selected`)}</select><label class="cargo-amount-label">Menge (${['crudeOil','water'].includes(slot.resource) ? 'L' : 't'})<input class="rocket-h2-amount" data-slot="${i}" type="number" min="0" max="${Math.min(10000, available)}" step="0.01" value="${Number(slot.amount || 0).toFixed(2)}"><input class="rocket-h2-range" data-slot="${i}" type="range" min="0" max="${Math.max(0, Math.min(10000, available))}" step="0.01" value="${Math.min(Number(slot.amount || 0), available, 10000)}" aria-label="Frachtmenge ${i+1}"></label><small>Verfügbar: ${formatTons(available)}</small></div>`;
  }).join('');

  const activeRocketCount = getActiveRocketCount();
  const rocketPlatformLimit = getRocketPlatformLimit();
  return `<section class="rocket-window"><h3>🚀 Transportzentrale</h3>
    <p class="hint"><strong>Startort:</strong> ${body.name} (${state.viewMode === 'orbit' ? 'Orbit' : 'Oberfläche'}) · Die Raketenfabrik produziert alle Raketentypen nacheinander.</p>
    <p class="hint">📏 Entfernung: ${currentFlightPlan ? currentFlightPlan.distanceKm.toLocaleString('de-DE',{maximumFractionDigits:0}) + ' km' : 'nicht verfügbar'} · ⏱️ Flugzeit: ${sec.toLocaleString('de-DE',{maximumFractionDigits:1})} Ingame-Sek. · ⛽ Treibstoff inkl. Rückflug: ${estimatedFuelLiters.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1})} L</p>
    <p class="rocket-limit-status"><strong>Systemweites Raketenlimit:</strong> ${activeRocketCount} / ${rocketPlatformLimit} aktiv · Jede Start- & Landeplattform auf einem Planeten mit Oberfläche zählt +1. Zyklische Missionen belegen ebenfalls einen Platz.</p>
    <div class="rocket-factory-queue"><strong>🏭 Produktionswarteschlange:</strong> ${factoryQueue.length ? factoryQueue.map((t,i)=>`${i===0 && factoryRemaining>0?'⚙️ ':''}${rocketTypes[t]?.name || t}`).join(' → ') : 'leer'}${factoryRemaining>0 ? ` · nächste Fertigstellung in ${factoryRemaining.toFixed(1)} s` : ''}</div>

    <details class="rocket-type-card"><summary>🏗️ Herkules 1 · Bau <span>120 t/L · Bestand: ${stock1}</span></summary><div class="rocket-type-content"><div class="rocket-build-box"><strong>🏗️ Herkules 1</strong><small>45 t Stahl · 30 Sekunden Bauzeit · 120 t/L Kapazität</small>${factoryQueue.length && factoryQueue[0]==='hercules1' ? `<div class="rocket-progress"><i style="width:${Math.min(100,(activeBuildTime-factoryRemaining)/activeBuildTime*100)}%"></i></div>` : ''}<button id="build-hercules" ${!rocketFactoryHasCapacity(source) || localSteel < 45 ? 'disabled' : ''}>🚀 Herkules 1 bauen – 45 t Stahl</button></div>
    <div class="rocket-stock">Herkules 1 verfügbar: <strong>${stock1}</strong></div></div></details>

    <details class="rocket-type-card"><summary>🏗️ Herkules 2 · Bau <span>300 t/L · Bestand: ${stock2}</span></summary><div class="rocket-type-content"><div class="rocket-build-box hercules2-box"><strong>🚀 Herkules 2</strong><small>300 t Stahl + 50 t Batterien + 50 t Aluminium · 30 Sekunden Bauzeit · 300 t/L Kapazität · 3 Frachtabteilungen</small><button id="build-hercules2" ${!rocketFactoryHasCapacity(source) || localSteel < 300 || localBatteries < 50 || localAluminium < 50 ? 'disabled' : ''}>🚀 Herkules 2 bauen – 300 t Stahl + 50 t Batterien + 50 t Aluminium</button></div>
    <div class="rocket-stock">Herkules 2 verfügbar: <strong>${stock2}</strong></div></div></details>

    <details class="rocket-type-card"><summary>🏗️ Atlas 1 · Bau <span>500 t/L · Bestand: ${stockAtlas1}</span></summary><div class="rocket-type-content"><div class="rocket-build-box atlas1-box"><strong>🚀 Atlas 1</strong><small>340 t Stahl + 150 t Chips + 200 t Batterien + 100 t Aluminium · 30 Sekunden Bauzeit · 500 t/L Kapazität · 3 Frachtabteilungen · Forschung erforderlich</small><button id="build-atlas1" ${!rocketFactoryHasCapacity(source) || localSteel < 340 || localChips < 150 || localBatteries < 200 || localAluminium < 100 || !state.research?.completed?.atlas1 ? 'disabled' : ''}>🚀 Atlas 1 bauen – 340 t Stahl + 150 t Chips + 200 t Batterien + 100 t Aluminium</button></div>
    <div class="rocket-stock">Atlas 1 verfügbar: <strong>${stockAtlas1}</strong></div></div></details>

    <details class="rocket-type-card"><summary>🏗️ Titan 1 · Bau <span>1.500 t/L · Bestand: ${stockTitan1}</span></summary><div class="rocket-type-content"><div class="rocket-build-box titan1-box"><strong>🚀 Titan 1</strong><small>2.000 t Stahl + 300 t Aluminium + 250 t Chips + 200 t Batterien + 120 t Titan · 120 Sekunden Bauzeit · 1.500 t/L Kapazität · Forschung Schwerlastraketen erforderlich</small><button id="build-titan1" ${!rocketFactoryHasCapacity(source) || localSteel < 2000 || localAluminium < 300 || localChips < 250 || localBatteries < 200 || getPlayerResourceAmount('titanium',source) < 120 || !state.research?.completed?.titan1 ? 'disabled' : ''}>🚀 Titan 1 bauen</button></div>
    <div class="rocket-stock">Titan 1 verfügbar: <strong>${stockTitan1}</strong></div></div></details>
    <details class="rocket-type-card"><summary>🏗️ Adler 1 · Bau <span>10.000 t/L · Bestand: ${getRocketStockCount('adler1',source,sourceModeForStock)}</span></summary><div class="rocket-type-content"><div class="rocket-build-box"><strong>🚀 Adler 1</strong><small>2.500 t Stahl + 250 t Glas + 400 t Chips + 100 t Elektronik · 1 Ingame-Stunde Bauzeit · 10.000 t/L Kapazität</small><button id="build-adler1" ${!rocketFactoryHasCapacity(source) || localSteel < 2500 || localGlass < 250 || localChips < 400 || localElectronics < 100 ? 'disabled' : ''}>🚀 Adler 1 bauen</button></div><div class="rocket-stock">Adler 1 verfügbar: <strong>${getRocketStockCount('adler1',source,sourceModeForStock)}</strong></div></div></details>

    <details class="rocket-type-card nexus-space-card"><summary>🚀 Nexus Space · Interstellare Rakete <span>${nexusWerftBuilt ? 'Freigeschaltet' : '🔒 Gesperrt'} · Bestand: ${getRocketStockCount('nexusSpace',source,sourceModeForStock)}</span></summary><div class="rocket-type-content"><div class="rocket-build-box"><strong>🚀 Nexus Space</strong><small>400 t Stahl · 400 t Graphit · 1.000 t MikroChips · Bauzeit: 60 Sekunden</small>${!nexusWerftBuilt ? '<p class="warn">🔒 Gesperrt – erst nach Fertigstellung der Interstellaren Werft auf Nivaris verfügbar.</p>' : !nexusBuildLocation ? '<p class="hint">Die Interstellare Werft befindet sich auf Nivaris. Nexus Space kann nur dort gebaut werden.</p>' : ''}<button id="build-nexus-space" ${!nexusWerftBuilt || !nexusBuildLocation || localSteel < 400 || localGraphite < 400 || localMicrochip < 1000 ? 'disabled' : ''}>🚀 Nexus Space bauen</button></div><div class="rocket-stock">Nexus Space verfügbar: <strong>${getRocketStockCount('nexusSpace',source,sourceModeForStock)}</strong></div></div></details>

    <details class="rocket-type-card"><summary>🧑‍🚀 Kolonisten-Shuttle · Bau <span>25 Kolonisten · Bestand: ${stockColonistShuttle}</span></summary><div class="rocket-type-content"><div class="rocket-build-box"><strong>🧑‍🚀 Kolonisten-Shuttle</strong><small>500 t Stahl · 200 t Elektronik · 150 t Chips · 100 t Polymere · 60 Sekunden Bauzeit · maximal 25 Kolonisten pro Flug</small>${factoryQueue.length && factoryQueue[0] === 'colonistShuttle' ? `<div class="rocket-progress"><i style="width:${Math.min(100,(activeBuildTime-factoryRemaining)/activeBuildTime*100)}%"></i></div>` : ''}<button id="build-colonist-shuttle" ${!rocketFactoryHasCapacity(source) || localSteel < 500 || localElectronics < 200 || localChips < 150 || localPolymers < 100 ? 'disabled' : ''}>🧑‍🚀 Kolonisten-Shuttle bauen</button></div><div class="rocket-stock">Kolonisten-Shuttles verfügbar: <strong>${stockColonistShuttle}</strong></div></div></details>

    <details class="rocket-type-card"><summary>⛏️ Mobile Minerrakete · Bau <span>Asteroidenbergbau · Bestand: ${stockMobileMiner}</span></summary><div class="rocket-type-content"><div class="rocket-build-box"><strong>⛏️ Mobile Minerrakete</strong><small>1.900 t Stahl · 600 t Glas · 1.400 t Chips · 1.100 t Elektronik · 300 t Polymere · 10 Ingame-Minuten Bauzeit · Forschung „Mobile Minerrakete“ erforderlich</small>${factoryQueue.length && factoryQueue[0] === 'mobileMiner' ? `<div class="rocket-progress"><i style="width:${Math.min(100,(activeBuildTime-factoryRemaining)/activeBuildTime*100)}%"></i></div>` : ''}<button id="build-mobile-miner" ${!rocketFactoryHasCapacity(source) || localSteel < 1900 || localGlass < 600 || localChips < 1400 || localElectronics < 1100 || localPolymers < 300 || !mobileMinerResearchDone ? 'disabled' : ''}>⛏️ Mobile Minerrakete bauen</button>${!mobileMinerResearchDone ? '<small class="warn">🔒 Forschung fehlt: Mobile Minerrakete.</small>' : ''}</div><div class="rocket-stock">Mobile Minerraketen verfügbar: <strong>${stockMobileMiner}</strong></div></div></details>

    <details class="rocket-type-card"><summary>🛢️ Tankrakete · Bau <span>10.000 L Kapazität · Bestand: ${Number(rocketStockTankRocket[source]||0)}</span></summary><div class="rocket-type-content"><div class="rocket-build-box"><strong>🛢️ Tankrakete</strong><small>120 t Stahl · 30 t Batterien · 20 t Elektronik · 60 Sekunden Bauzeit · bis zu 10.000 Liter Treibstoff pro Transport</small><button id="build-tank-rocket" ${state.viewMode==='orbit' || !rocketFactoryHasCapacity(source) || localSteel < 120 || localBatteries < 30 || localElectronics < 20 ? 'disabled' : ''}>🛢️ Tankrakete bauen</button></div><div class="rocket-stock">Tankraketen verfügbar: <strong>${Number(rocketStockTankRocket[source]||0)}</strong></div></div></details>
<section class="transport-route"><h3>🎯 Flugziel für alle Raketen</h3><label for="rocket-destination"><strong>Zielplanet</strong></label><select id="rocket-destination">${destinations}</select>
    <input type="hidden" id="rocket-destination-mode" value="surface"><p class="hint">Ziel: Planetenoberfläche</p>
    <small class="hint">Flugzeit zur Oberfläche: ${sec.toLocaleString('de-DE',{maximumFractionDigits:1})} Ingame-Sekunden · Treibstoff inkl. Rückflug: ${estimatedFuelLiters.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1})} L</small></section>

        <details class="rocket-type-card rocket-cargo-card"><summary>📦 Titan 1 · Fracht <span>1.500 t/L · Beladung: ${h2Total.toFixed(0)} t/L</span></summary><div class="rocket-type-content"><div class="rocket-h2-launch titan1-launch"><strong>🚀 Titan 1 · Mehrere Frachtarten</strong><div class="rocket-capacity">Gesamtkapazität: <strong>1.500 t/L</strong> · Belegung: <strong>${h2Total.toFixed(2)} t/L</strong></div><div class="rocket-compartments">${h2SlotsHtml}</div><button type="button" class="cargo-add" ${rocketCargoSlots.length>=20 || h2Total>=1500 ? "disabled" : ""}>＋ Fracht hinzufügen</button>${h2Total > 1500 ? '<small class="bad">Maximal 1.500 t/L pro Titan 1.</small>' : ''}<label class="rocket-count-label">Anzahl Raketen <input type="number" class="rocket-count" id="rocket-count-titan1" min="1" max="${stockTitan1}" value="1" inputmode="numeric"></label><button class="rocket-launch" id="launch-titan1" ${stockTitan1 < 1 || h2Total <= 0 || h2Total > 1500.000001 || !state.research?.completed?.titan1 ? 'disabled' : ''}>🚀 Titan 1 nach ${bodies[target].name} starten</button><p class="hint">Flugzeit zum Zielort: ${sec} Sekunden · mehrere Frachtarten pro Mission.</p></div></div></details>
    <details class="rocket-type-card rocket-cargo-card"><summary>📦 Adler 1 · Fracht <span>10.000 t/L · Beladung: ${h2Total.toFixed(0)} t/L</span></summary><div class="rocket-type-content"><div class="rocket-h2-launch adler1-launch"><strong>🚀 Adler 1 · Mehrere Frachtarten</strong><div class="rocket-capacity">Gesamtkapazität: <strong>10.000 t/L</strong> · Belegung: <strong>${h2Total.toFixed(2)} t/L</strong></div><div class="rocket-compartments">${h2SlotsHtml}</div><button type="button" class="cargo-add" ${rocketCargoSlots.length>=20 || h2Total>=10000 ? "disabled" : ""}>＋ Fracht hinzufügen</button>${h2Total > 10000 ? '<small class="bad">Maximal 10.000 t/L pro Adler 1.</small>' : ''}<label class="rocket-count-label">Anzahl Raketen <input type="number" class="rocket-count" id="rocket-count-adler1" min="1" max="${getRocketStockCount('adler1',source,sourceModeForStock)}" value="1" inputmode="numeric"></label><button class="rocket-launch" id="launch-adler1" ${getRocketStockCount('adler1',source,sourceModeForStock)<1 || h2Total<=0 || h2Total>10000.000001 ? 'disabled' : ''}>🚀 Adler 1 nach ${bodies[target].name} starten</button><p class="hint">Flugzeit zum Zielort: ${sec} Sekunden · mehrere Frachtarten pro Mission.</p></div></div></details>
    <details class="rocket-type-card rocket-cargo-card nexus-space-cargo-card"><summary>🚀 Nexus Space · Interstellare Fracht <span>${nexusWerftBuilt ? 'Freigeschaltet' : '🔒 Gesperrt'} · 20.000 t · 600 L Treibstoff</span></summary><div class="rocket-type-content"><div class="rocket-h2-launch nexus-space-launch"><strong>🚀 Nexus Space</strong><div class="rocket-capacity">Gesamtkapazität: <strong>20.000 t</strong></div><p class="hint">Treibstoffbedarf: <strong>600 L pro Flug</strong></p>${!nexusWerftBuilt ? '<p class="warn">🔒 Gesperrt – erst nach Fertigstellung der Interstellaren Werft auf Nivaris verfügbar.</p>' : `<p class="hint">Freigeschaltet · Bestand auf Nivaris: <strong>${getRocketStockCount('nexusSpace','nivaris','surface')}</strong></p>`}<p class="hint">Die interstellare Flugsteuerung wird separat ergänzt; Nexus Space ist für Reisen zwischen den Sonnensystemen vorgesehen.</p></div></div></details>

    <details class="rocket-type-card rocket-cargo-card">
      <summary>📦 Atlas 1 · Fracht <span>500 t/L pro Rakete</span></summary><div class="rocket-type-content">
    <div class="rocket-h2-launch atlas1-launch">
      <strong>🚀 Atlas 1 · Mehrere Frachtabteilungen</strong>
      <div class="rocket-capacity">Gesamtkapazität: <strong>500 t/L</strong> · Belegung: <strong>${h2Total.toFixed(2)} t/L</strong></div>
      <div class="rocket-compartments">${h2SlotsHtml}</div><button type="button" class="cargo-add" ${rocketCargoSlots.length>=20 || h2Total>=500 ? "disabled" : ""}>＋ Fracht hinzufügen</button>
      ${h2Total > 500 ? '<small class="bad">Maximal 500 t/L pro Atlas 1.</small>' : ''}
      <label class="rocket-count-label">Anzahl Raketen <input type="number" class="rocket-count" id="rocket-count-atlas1" min="1" max="${stockAtlas1}" value="1" inputmode="numeric"></label><button class="rocket-launch" id="launch-atlas1" ${stockAtlas1 < 1 || h2Total <= 0 || h2Total > 500.000001 || !state.research?.completed?.atlas1 ? 'disabled' : ''}>🚀 Atlas 1 starten → ${bodies[target].name}</button>
      <p class="hint">Alle Planeten erreichbar · 1 Sekunde schneller als Herkules · 3 Frachtabteilungen.</p>
    </div></div></details>



    <details class="rocket-type-card rocket-cargo-card">
      <summary>📦 Herkules 1 · Fracht <span>120 t/L pro Rakete</span></summary><div class="rocket-type-content">
    <div class="rocket-h1-launch">
      <strong>🚀 Herkules 1 · Einzelfracht</strong>
      <div class="rocket-quantity"><strong>Anzahl:</strong><button class="qty-btn" id="rocket-minus">−</button><span>${qty}</span><button class="qty-btn" id="rocket-plus">+</button></div>
      <div class="rocket-capacity">Gesamtkapazität: <strong>${qty*120} t/L</strong></div>
      <div class="rocket-cargo-box"><strong>📦 Fracht pro Rakete</strong><select id="rocket-cargo-resource">${cargoOptions.replace(`value="${rocketCargoResource}"`, `value="${rocketCargoResource}" selected`)}</select><div class="cargo-input-row"><input id="rocket-cargo-number" type="number" min="0" max="${Math.min(120,Number(getLocationStorage(source,state.viewMode === 'orbit' ? 'orbit' : 'surface')[rocketCargoResource] || 0))}" step="0.01" value="${Number(rocketCargoAmount||0).toFixed(2)}"></div></div>
      <button class="rocket-launch" id="launch-hercules" ${stock1 < qty || !(Number(rocketCargoAmount)>0) ? 'disabled' : ''}>🚀 ${qty} Herkules 1 nach ${bodies[target].name} starten</button>
    </div></div></details>

    <details class="rocket-type-card rocket-cargo-card">
      <summary>📦 Herkules 2 · Fracht <span>300 t/L pro Rakete</span></summary><div class="rocket-type-content">
    <div class="rocket-h2-launch">
      <strong>🚀 Herkules 2 · Mehrere Frachtabteilungen</strong>
      <div class="rocket-capacity">Gesamtkapazität: <strong>300 t/L</strong> · Belegung: <strong>${h2Total.toFixed(2)} t/L</strong></div>
      <div class="rocket-compartments">${h2SlotsHtml}</div><button type="button" class="cargo-add" ${rocketCargoSlots.length>=20 || h2Total>=300 ? "disabled" : ""}>＋ Fracht hinzufügen</button>
      ${h2Total > 300 ? '<small class="bad">Maximal 300 t/L pro Herkules 2.</small>' : ''}
      <label class="rocket-count-label">Anzahl Raketen <input type="number" class="rocket-count" id="rocket-count-hercules2" min="1" max="${stock2}" value="1" inputmode="numeric"></label><button class="rocket-launch" id="launch-hercules2" ${stock2 < 1 || !h2Possible ? 'disabled' : ''}>🚀 Herkules 2 nach ${bodies[target].name} starten</button>
      <p class="hint">Gleiche Flugzeit wie Herkules 1 · kann alle erreichbaren Planeten anfliegen.</p>
    </div></div></details>

    <details class="rocket-type-card colonist-shuttle-card"><summary>🧑‍🚀 Kolonisten-Shuttle · Transport <span>25 Passagiere · Bestand: ${stockColonistShuttle}</span></summary><div class="rocket-type-content"><div class="rocket-h2-launch"><strong>🧑‍🚀 Kolonisten und Versorgung transportieren</strong><p class="hint">Startort: ${body.name} · Start nur von der Oberfläche. Das Shuttle landet automatisch, sofern genügend Wohnraum vorhanden ist. Während des Fluges benötigen die Kolonisten keine Nahrung und kein Wasser.</p><label>Zielplanet <select id="shuttle-destination">${Object.entries(bodies).filter(([id]) => id !== 'sun' && id !== source && hasPlanetSurface(id) && flightTimes[id] !== undefined).map(([id,b]) => `<option value="${id}" ${id === target ? 'selected' : ''}>${b.name}${Number(getBuildingsOnPlanet(id).landingPad || 0) > 0 ? '' : ' · keine Landerampe'}</option>`).join('')}</select></label><div class="shuttle-field"><label for="shuttle-passengers">Kolonisten: <strong id="shuttle-passengers-value">0</strong> / 25</label><input id="shuttle-passengers" type="range" min="0" max="${Math.min(25, colonistsOnPlanet(source))}" value="0" step="1"><small>Verfügbar am Startplaneten: ${colonistsOnPlanet(source)} · Freier Wohnraum am Ziel: <span id="shuttle-housing-free">wird bei Auswahl geprüft</span></small></div><div class="shuttle-field"><label for="shuttle-bread">🍲 Brot (t, max. 5)</label><input id="shuttle-bread" type="number" min="0" max="${Math.min(5, Number(getPlanetStorage(source).food || 0))}" step="0.01" value="0"><small>Verfügbar: ${Number(getPlanetStorage(source).food || 0).toLocaleString('de-DE',{maximumFractionDigits:2})} t</small></div><div class="shuttle-field"><label for="shuttle-water">💧 Wasser (L, max. 5.000)</label><input id="shuttle-water" type="number" min="0" max="${Math.min(5000, Number(getPlanetStorage(source).water || 0))}" step="1" value="0"><small>Verfügbar: ${Number(getPlanetStorage(source).water || 0).toLocaleString('de-DE',{maximumFractionDigits:2})} L</small></div><button type="button" id="launch-colonist-shuttle" ${stockColonistShuttle < 1 || colonistsOnPlanet(source) < 1 || Number(getBuildingsOnPlanet(source).landingPad || 0) < 1 || state.viewMode === 'orbit' ? 'disabled' : ''}>🚀 Kolonisten-Shuttle starten</button><small class="hint">Voraussetzung: Start- & Landerampe am Start- und Zielplaneten sowie ausreichend freier Wohnraum am Ziel.</small></div></div></details>

    <p class="hint">Flugzeit zur Planetenoberfläche: ${sec} Sekunden. Raketen landen auf der Zieloberfläche.</p>
    <hr><h3>📡 Aktive Transporte</h3>${list}</section>`;
}

function renderOrbitMissions(planetId = state.selected) {
  const missions = orbitMissions.filter(m => m.source === planetId || m.destination === planetId);
  if (!missions.length) return '<p class="hint">Noch keine zyklischen Missionen für diesen Planeten.</p>';
  return missions.map(m => {
    const phase = m.status === 'paused' ? 'Pausiert – manuelle Fortsetzung erforderlich' : m.status === 'outbound' ? `Hinflug nach ${bodies[m.destination]?.name || m.destination}` : m.status === 'returning' ? 'Rückflug' : (m.message && /^Wartet auf|Orbit-Start- und Landevorrichtung fehlt/.test(m.message) ? m.message : `Wartezeit: ${Math.max(0, Math.ceil((m.nextLaunchAt - gameNow()) / 1000))} s`);
    return `<div class="rocket-flight"><strong>🔁 Mission #${m.id} · ${rocketTypes[m.rocketType]?.name || m.rocketType}</strong><div>${bodies[m.source]?.name || m.source} (${m.sourceMode === 'orbit' ? 'Orbit' : 'Oberfläche'}) → ${bodies[m.destination]?.name || m.destination} (${m.destinationMode === 'orbit' ? 'Orbit' : 'Oberfläche'})</div><div>${resourceNames[m.resource] || m.resource}: ${m.amount} t/L · Wartezeit ${m.waitSeconds} s</div><div class="hint">Status: ${phase}${m.message ? ` · ${m.message}` : ''}</div><div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:7px">${m.status === 'paused' ? `<button class="mission-resume" data-mission-id="${m.id}">▶ Fortsetzen</button>` : (m.status === 'waiting' ? `<button class="mission-pause" data-mission-id="${m.id}">⏸ Pausieren</button>` : '<small>Pause erst nach Rückkehr möglich</small>')}<button class="mission-delete danger" data-mission-id="${m.id}">Mission löschen</button></div></div>`;
  }).join('');
}

function createOrbitMission() {
  const source = document.querySelector('#mission-source')?.value || state.selected;
  const type = document.querySelector('#mission-rocket-type')?.value || 'hercules1';
  const destination = document.querySelector('#mission-destination')?.value;
  const destinationMode = 'surface';
  const sourceMode = 'surface';
  if (state.viewMode === 'orbit') return rocketLaunchError('Raketenmissionen können nur von einer Planetenoberfläche gestartet werden.');
  if (!hasPlanetSurface(destination)) return rocketLaunchError('Raketen können nur auf Planetenoberflächen landen.');
  const resource = document.querySelector('#mission-resource')?.value || 'lithium';
  const amount = Math.max(0, Number(document.querySelector('#mission-amount')?.value) || 0);
  const waitSeconds = Math.max(0, Number(document.querySelector('#mission-wait')?.value) || 0);
  const capacity = type === 'titan1' ? 1500 : type === 'atlas1' ? 500 : type === 'hercules2' ? 300 : 120;
  if (!destination || destination === source || destination === 'sun') return rocketLaunchError('Bitte einen anderen Zielplaneten auswählen.');
  if (amount <= 0 || amount > capacity) return rocketLaunchError(`Frachtmenge muss zwischen 0 und ${capacity} t/L liegen.`);
  if (resource === 'nickelOre' && !state.research?.completed?.nickelMining) return rocketLaunchError('Nickelerz ist global gesperrt. Schließe zuerst „Grabung nach Nickelerz“ ab.');
  if (sourceMode === 'surface' && Number(getBuildingsOnPlanet(source).landingPad || 0) < 1) return rocketLaunchError('Am Startplaneten wird eine Start- & Landerampe benötigt.');
  if (sourceMode === 'orbit' && getOrbitLandingPadCount(source) < 1) return rocketLaunchError('Für eine zyklische Orbitmission wird eine Orbit-Start- und Landevorrichtung am Startorbit benötigt.');
  if (destinationMode === 'surface' && Number(getBuildingsOnPlanet(destination).landingPad || 0) < 1) return rocketLaunchError('Für zyklische Oberflächenlieferungen wird am Ziel eine Start- & Landerampe benötigt.');
  if (!checkRocketLimit(1)) return;
  if (type === 'atlas1' && !state.research?.completed?.atlas1) return rocketLaunchError('Atlas 1 ist noch nicht erforscht.');
  if (type === 'titan1' && !state.research?.completed?.titan1) return rocketLaunchError('Schwerlastraketen (Titan 1) sind noch nicht erforscht.');
  ensureRocketData(source);
  if (getRocketStockCount(type, source, sourceMode) < 1) return rocketLaunchError(`Keine ${rocketTypes[type].name}-Rakete am ${sourceMode === 'orbit' ? 'Orbit' : 'Startplaneten'} verfügbar.`);
  changeRocketStock(type, source, sourceMode, -1);
  const now = gameNow();
  orbitMissions.push({ id: orbitMissionCounter++, source, sourceMode, destination, destinationMode, rocketType: type, resource, amount, waitSeconds, status: 'waiting', createdAt: now, nextLaunchAt: now, message: '', flightCount: 0 });
  recordLunaFlight(destination);
  saveGame(false); renderInfo();
  if (!document.querySelector('#cyclic-missions-panel')?.hidden) renderCyclicMissionsPanel();
  if (!document.querySelector('#flight-center-panel')?.hidden && typeof renderFlightCenter === 'function') renderFlightCenter();
}

let rocketControlRoot = infoPanel;
function bindOrbitMissionControls(root = rocketControlRoot) {
  const create = root.querySelector('#create-orbit-mission');
  if (create) create.addEventListener('click', createOrbitMission);
  root.querySelectorAll('.mission-pause').forEach(btn => btn.addEventListener('click', () => {
    const m = orbitMissions.find(x => String(x.id) === btn.dataset.missionId); if (!m) return;
    m.status = 'paused'; m.message = 'Vom Spieler pausiert'; saveGame(false); renderInfo(); if (!document.querySelector('#cyclic-missions-panel')?.hidden) renderCyclicMissionsPanel();
  }));
  root.querySelectorAll('.mission-resume').forEach(btn => btn.addEventListener('click', () => {
    const m = orbitMissions.find(x => String(x.id) === btn.dataset.missionId); if (!m) return;
    m.status = 'waiting'; m.message = ''; m.nextLaunchAt = gameNow(); saveGame(false); renderInfo(); if (!document.querySelector('#cyclic-missions-panel')?.hidden) renderCyclicMissionsPanel();
  }));
  root.querySelectorAll('.mission-delete').forEach(btn => btn.addEventListener('click', () => {
    const i = orbitMissions.findIndex(x => String(x.id) === btn.dataset.missionId); if (i < 0) return;
    const m = orbitMissions[i];
    // Wenn die Rakete gerade fliegt, lässt die Mission den Flug sicher zu Ende laufen.
    if (m.status === 'outbound' || m.status === 'returning') { m.deleteAfterReturn = true; m.message = 'Wird nach Rückkehr gelöscht'; }
    else { addRocketToStock(m.rocketType, m.source, m.sourceMode || 'surface'); orbitMissions.splice(i,1); }
    saveGame(false); renderInfo(); if (!document.querySelector('#cyclic-missions-panel')?.hidden) renderCyclicMissionsPanel();
  }));
}

function updateOrbitMissions(now = gameNow()) {
  let changed = false;
  for (const m of (Array.isArray(orbitMissions) ? [...orbitMissions] : [])) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) continue;
    if (!bodies[m.source] || !bodies[m.destination] || !rocketTypes[m.rocketType] || typeof m.resource !== 'string') {
      if (m.status !== 'paused' || !m.message) {
        m.status = 'paused';
        m.message = 'Mission pausiert: gespeicherte Missionsdaten sind unvollständig. Bitte Quelle, Ziel, Rakete und Fracht prüfen.';
        changed = true;
      }
      continue;
    }
    if (m.status === 'paused' || !['waiting', 'outbound', 'returning'].includes(m.status)) continue;
    if (m.status === 'waiting' && now >= Number(m.nextLaunchAt || 0)) {
      const storage = getLocationStorage(m.source, m.sourceMode === 'orbit' ? 'orbit' : 'surface');
      const missionFlightPlan = calculateRocketFlightPlan(m.source, m.destination);
      if (!missionFlightPlan) { m.status = 'paused'; m.message = 'Mission pausiert: Quelle und Ziel müssen im selben Sonnensystem liegen.'; changed = true; continue; }
      let fuelCost = missionFlightPlan.fuelCostLiters;
      if (m.sourceMode === 'orbit' && getOrbitLandingPadCount(m.source) < 1) {
        const message = 'Orbit-Start- und Landevorrichtung fehlt';
        if (m.message !== message) { m.message = message; changed = true; }
        continue;
      }
      const fuelAvailable = liquidFuelAmount(m.source, m.sourceMode === 'orbit' ? 'orbit' : 'surface');
      if (fuelAvailable + 0.000001 < fuelCost) {
        const locationLabel = m.sourceMode === 'orbit' ? 'Orbit-Flüssiglager' : 'Oberflächen-Flüssiglager';
        const message = `Wartet auf ${fuelCost.toLocaleString('de-DE')} L Treibstoff im ${locationLabel}`;
        if (m.message !== message) { m.message = message; changed = true; }
        continue;
      }
      const available = Math.max(0, Number(storage[m.resource] || 0));
      const capacity = m.rocketType === 'titan1' ? 1500 : m.rocketType === 'atlas1' ? 500 : m.rocketType === 'hercules2' ? 300 : 120;
      const loaded = Math.min(m.amount, capacity, available);
      // Bei vorübergehend leerem Lager bleibt die Mission aktiv und versucht
      // es beim nächsten Tick erneut, statt sich dauerhaft selbst zu pausieren.
      if (loaded <= 0.000001) {
        const message = `Wartet auf ${resourceNames[m.resource] || m.resource} im ${m.sourceMode === 'orbit' ? 'Orbitlager' : 'Oberflächenlager'}`;
        if (m.message !== message) { m.message = message; changed = true; }
        continue;
      }
      storage[m.resource] = available - loaded;
      if (fuelCost > 0) {
        const fuelMode = m.sourceMode === 'orbit' ? 'orbit' : 'surface';
        const fuelAvailable = liquidFuelAmount(m.source, fuelMode);
        ensureLiquidTankData(m.source).liquidFuel[fuelMode] = Math.max(0, fuelAvailable - fuelCost);
        m.lastFuelCost = fuelCost;
      }
      m.loadedAmount = loaded;
      m.flightPlan = missionFlightPlan;
      m.message = loaded + 0.000001 < m.amount ? `Fracht unvollständig: ${loaded.toFixed(2)} von ${m.amount} geladen` : '';
      m.status = 'outbound'; m.startedAt = now;
      m.durationMs = missionFlightPlan.flightDurationMs;
      changed = true;
    } else if (m.status === 'outbound' && now - m.startedAt >= m.durationMs) {
      const targetStorage = getLocationStorage(m.destination, m.destinationMode === 'orbit' ? 'orbit' : 'surface');
      targetStorage[m.resource] = Number(targetStorage[m.resource] || 0) + Number(m.loadedAmount || 0);
      m.status = 'returning'; m.startedAt = now;
      m.durationMs = Math.max(1, Number(m.flightPlan?.flightDurationMs) || flightDurationSeconds(m.source, m.sourceMode === 'orbit' ? 'orbit' : 'surface') * 1000);
      changed = true;
    } else if (m.status === 'returning' && now - m.startedAt >= m.durationMs) {
      m.status = 'waiting'; m.returnedAt = now; m.nextLaunchAt = now + m.waitSeconds * 1000; m.loadedAmount = 0; m.flightCount = Number(m.flightCount || 0) + 1;
      if (m.deleteAfterReturn) { orbitMissions.splice(orbitMissions.findIndex(x => x.id === m.id), 1); addRocketToStock(m.rocketType, m.source, m.sourceMode || 'surface'); }
      changed = true;
    }
  }
  if (changed) { saveGame(false); renderInfo(); renderTopResources(); if (!document.querySelector('#cyclic-missions-panel')?.hidden) renderCyclicMissionsPanel(); }
}

function bindRocketControls() {
  const root = rocketControlRoot;
  const stationBtn=root.querySelector('#station-rockets-to-orbit'); if(stationBtn) stationBtn.addEventListener('click',()=>{ const type=root.querySelector('#station-rocket-type')?.value; const count=Math.max(1,Math.floor(Number(root.querySelector('#station-rocket-count')?.value)||1)); if(state.viewMode==='orbit')return; if(Number(getBuildingsOnPlanet(state.selected).landingPad||0)<1)return rocketLaunchError('Für die Stationierung wird eine Oberflächen-Startrampe benötigt.'); if(!getOrbitLandingPadCount(state.selected))return rocketLaunchError('Für die Stationierung wird eine Orbit-Start- und Landevorrichtung benötigt.'); const map=getRocketStockMap(type); if(!map)return; const available=Math.max(0,Number(map[state.selected]||0)); if(count>available)return rocketLaunchError(`Nur ${available} passende Raketen an der Oberfläche verfügbar.`); const free=getFreeOrbitRocketSlots(state.selected); if(count>free)return rocketLaunchError(`Nur ${free} freie Orbit-Stellplätze verfügbar. Baue weitere Orbit-Start- und Landevorrichtungen.`); map[state.selected]=available-count; changeRocketStock(type,state.selected,'orbit',count); saveGame(false); renderInfo(); showSaveStatus(`${count} ${rocketTypes[type]?.name||'Rakete'} dem Orbit von ${bodies[state.selected]?.name||state.selected} zugewiesen.`,true); });
  const tankBuild=root.querySelector('#build-tank-rocket'); if(tankBuild) tankBuild.addEventListener('click',()=>queueRocket('tankRocket'));
  const tankLaunch=root.querySelector('#launch-tank-rocket'); if(tankLaunch) tankLaunch.addEventListener('click',launchTankRocket);
  const b=root.querySelector('#build-hercules'); if(b)b.addEventListener('click',buildHercules1);
  const b2=root.querySelector('#build-hercules2'); if(b2)b2.addEventListener('click',buildHercules2);
  const ba=root.querySelector('#build-atlas1'); if(ba)ba.addEventListener('click',buildAtlas1);
  const bt=root.querySelector('#build-titan1'); if(bt)bt.addEventListener('click',buildTitan1);
  const badler=root.querySelector('#build-adler1'); if(badler)badler.addEventListener('click',()=>queueRocket('adler1'));
  const bnexus=root.querySelector('#build-nexus-space'); if(bnexus)bnexus.addEventListener('click',buildNexusSpace);
  const ladler=root.querySelector('#launch-adler1'); if(ladler)ladler.addEventListener('click',()=>launchAdler1(state.selected,rocketDestination));
  const bcs=root.querySelector('#build-colonist-shuttle'); if(bcs)bcs.addEventListener('click',()=>queueRocket('colonistShuttle'));
  const shuttleLaunch=root.querySelector('#launch-colonist-shuttle'); if(shuttleLaunch)shuttleLaunch.addEventListener('click',launchColonistShuttle);
  const shuttlePassengers=root.querySelector('#shuttle-passengers');
  const shuttlePassengersValue=root.querySelector('#shuttle-passengers-value');
  const shuttleDestination=root.querySelector('#shuttle-destination');
  const refreshShuttleAvailability=()=>{
    const destination=shuttleDestination?.value;
    const free=destination ? housingFree(destination) : 0;
    const freeLabel=root.querySelector('#shuttle-housing-free'); if(freeLabel) freeLabel.textContent=`${free} Plätze`;
    if(shuttleLaunch) shuttleLaunch.disabled=state.viewMode==='orbit' || Number(rocketStockColonistShuttle[state.selected]||0)<1 || !destination || Number(getBuildingsOnPlanet(state.selected).landingPad||0)<1 || Number(getBuildingsOnPlanet(destination).landingPad||0)<1 || Number(shuttlePassengers?.value||0)<1 || Number(shuttlePassengers?.value||0)>colonistsOnPlanet(state.selected) || Number(shuttlePassengers?.value||0)>free;
  };
  if(shuttlePassengers) shuttlePassengers.addEventListener('input',()=>{if(shuttlePassengersValue)shuttlePassengersValue.textContent=shuttlePassengers.value;refreshShuttleAvailability();});
  if(shuttleDestination) shuttleDestination.addEventListener('change',refreshShuttleAvailability);
  refreshShuttleAvailability();
  const bmm=root.querySelector('#build-mobile-miner'); if(bmm)bmm.addEventListener('click',buildMobileMiner);
  const d=root.querySelector('#rocket-destination'); if(d)d.addEventListener('change',()=>{rocketDestination=d.value;renderInfo();});
  const dm=root.querySelector('#rocket-destination-mode'); if(dm) rocketDestinationMode = 'surface';
  const m=root.querySelector('#rocket-minus'); if(m)m.addEventListener('click',()=>{rocketQuantity=Math.max(1,rocketQuantity-1);renderInfo();});
  const p=root.querySelector('#rocket-plus'); if(p)p.addEventListener('click',()=>{rocketQuantity=Math.min(Math.max(1,getRocketStockCount('hercules1',state.selected,'surface')),rocketQuantity+1);renderInfo();});
  const resource=root.querySelector('#rocket-cargo-resource');
  if(resource) resource.addEventListener('change',()=>{rocketCargoResource=resource.value;rocketCargoAmount=Math.min(120,Number(getLocationStorage(state.selected,'surface')[rocketCargoResource] || 0));renderInfo();});
  const number=root.querySelector('#rocket-cargo-number');
  if(number) number.addEventListener('input',()=>{rocketCargoAmount=Math.max(0,Math.min(Number(number.max),Number(number.value)||0));});

  root.querySelectorAll('.cargo-add').forEach(el=>el.addEventListener('click',()=>{
    if (rocketCargoSlots.length >= 20) return;
    const capacity = el.closest('.adler1-launch') ? 10000 : el.closest('.titan1-launch') ? 1500 : el.closest('.atlas1-launch') ? 500 : 300;
    const currentTotal = rocketCargoSlots.reduce((sum, slot) => sum + (Number(slot.amount)||0), 0);
    if (currentTotal >= capacity) return;
    rocketCargoSlots.push({resource:'stone',amount:0});
    renderInfo(); saveGame(false);
  }));
  root.querySelectorAll('.cargo-remove').forEach(el=>el.addEventListener('click',()=>{
    const i=Number(el.dataset.slot);
    if (rocketCargoSlots.length <= 1) rocketCargoSlots[0]={resource:'stone',amount:0};
    else rocketCargoSlots.splice(i,1);
    renderInfo(); saveGame(false);
  }));
  root.querySelectorAll('.rocket-h2-resource').forEach(el=>el.addEventListener('change',()=>{
    const i=Number(el.dataset.slot);
    rocketCargoSlots[i].resource=el.value;
    const available=getPlayerResourceAmount(el.value,state.selected);
    rocketCargoSlots[i].amount=Math.min(Number(rocketCargoSlots[i].amount)||0,available,el.closest('.adler1-launch') ? 10000 : 1500);
    renderInfo();
  }));
  root.querySelectorAll('.rocket-h2-amount').forEach(el=>el.addEventListener('input',()=>{
    const i=Number(el.dataset.slot);
    const available=Number(getLocationStorage(state.selected, 'surface')[rocketCargoSlots[i]?.resource] || 0);
    rocketCargoSlots[i].amount=Math.max(0,Math.min(el.closest('.adler1-launch') ? 10000 : 1500,available,Number(el.value)||0));
    const range=root.querySelector(`.rocket-h2-range[data-slot="${i}"]`);
    if(range) range.value=rocketCargoSlots[i].amount;
    const row=el.closest('.dynamic-cargo-row');
    const amountLabel=row?.querySelector('.cargo-amount-label');
    if(amountLabel) amountLabel.firstChild.textContent=`Menge (${['crudeOil','water'].includes(rocketCargoSlots[i].resource) ? 'L' : 't'})`;
  }));
  root.querySelectorAll('.rocket-h2-range').forEach(el=>el.addEventListener('input',()=>{
    const i=Number(el.dataset.slot);
    if(!rocketCargoSlots[i]) return;
    rocketCargoSlots[i].amount=Math.max(0,Math.min(1500,Number(el.max)||1500,Number(el.value)||0));
    const number=root.querySelector(`.rocket-h2-amount[data-slot="${i}"]`);
    if(number) number.value=rocketCargoSlots[i].amount.toFixed(2);
  }));
  const l=root.querySelector('#launch-hercules'); if(l)l.addEventListener('click',()=>launchHercules1(state.selected,rocketDestination,rocketQuantity));
  const launchFleet=(type, countId, launchFn)=>{
    const button=root.querySelector(`#launch-${type}`);
    if(!button) return;
    button.addEventListener('click',()=>{
      const countInput=root.querySelector(`#${countId}`);
      const count=Math.max(1,Math.min(99,Number(countInput?.value)||1));
      const stock=type==='hercules2'?(rocketStock2[state.selected]||0):type==='atlas1'?(rocketStockAtlas1[state.selected]||0):type==='adler1'?getRocketStockCount('adler1',state.selected,'surface'):(rocketStockTitan1[state.selected]||0);
      if(count>stock){rocketLaunchError(`Du hast nur ${stock} Rakete(n) dieses Typs verfügbar.`);return;}
      if(!checkRocketLimit(count)) return;
      const original=rocketCargoSlots.map(slot=>({...slot}));
      const capacity=type==='hercules2'?300:type==='atlas1'?500:type==='adler1'?10000:1500;
      const total=original.reduce((sum,slot)=>sum+Math.max(0,Number(slot.amount)||0),0);
      if(total>capacity*count+0.000001){rocketLaunchError(`Die Gesamtfracht überschreitet die Kapazität von ${count} Rakete(n).`);return;}
      rocketCargoSlots=original.map(slot=>({...slot,amount:(Number(slot.amount)||0)/count}));
      for(let n=0;n<count;n++){
        const before=type==='hercules2'?(rocketStock2[state.selected]||0):type==='atlas1'?(rocketStockAtlas1[state.selected]||0):type==='adler1'?getRocketStockCount('adler1',state.selected,'surface'):(rocketStockTitan1[state.selected]||0);
        if(before<=0) break;
        launchFn(state.selected,rocketDestination);
      }
      rocketCargoSlots=original;
      renderInfo(); saveGame(false);
    });
  };
  launchFleet('hercules2','rocket-count-hercules2',launchHercules2);
  launchFleet('atlas1','rocket-count-atlas1',launchAtlas1);
  launchFleet('titan1','rocket-count-titan1',launchTitan1);
  launchFleet('adler1','rocket-count-adler1',launchAdler1);
  root.querySelectorAll('.rocket-land').forEach(x=>x.addEventListener('click',()=>{
    const r=rockets.find(r=>String(r.id)===String(x.dataset.rocketId));
    if(!r || r.status!=='orbit' || !rocketCanLand(r.to)) return;
    const targetStorage=getPlanetStorage(r.to);
    if (r.type === 'colonistShuttle') {
      const passengerCount = Math.max(0, Number(r.passengers) || 0);
      if (housingCapacity(r.to) - colonistsOnPlanet(r.to) < passengerCount) { rocketLaunchError(`Auf ${bodies[r.to].name} werden noch ${passengerCount} freie Wohnplätze benötigt.`); return; }
      const delivered = addColonistsFromShuttle(r.to, passengerCount);
      if (delivered !== passengerCount) { rocketLaunchError('Die Kolonisten konnten nicht vollständig untergebracht werden.'); return; }
      targetStorage.bread = Number(targetStorage.bread || 0) + Number(r.supplyCargo?.bread || 0);
      targetStorage.water = Number(targetStorage.water || 0) + Number(r.supplyCargo?.water || 0);
      r.passengersDelivered = true; r.supplyCargoDelivered = true; r.message = 'Kolonisten und Versorgung entladen';
    } else if(Array.isArray(r.cargo)){
      r.deliveredCargo=r.cargo.map(c=>({...c}));
      r.cargo.forEach(c=>{ if(c.amount>0) targetStorage[c.resource]=Number(targetStorage[c.resource]||0)+c.amount; c.amount=0; });
    } else if(r.cargo && r.cargo.amount>0){
      targetStorage[r.cargo.resource]=Number(targetStorage[r.cargo.resource]||0)+r.cargo.amount;
      r.deliveredCargo={...r.cargo}; r.cargo.amount=0;
    }
    r.status='landed'; r.landedAt=gameNow(); playUiSound('build'); renderInfo(); renderTopResources(); saveGame(false);
  }));
  root.querySelectorAll('.rocket-return').forEach(x=>x.addEventListener('click',()=>{
    const id=x.dataset.rocketId;
    const resourceEl=root.querySelector(`.rocket-return-resource[data-rocket-id="${id}"]`);
    const amountEl=root.querySelector(`.rocket-return-amount[data-rocket-id="${id}"]`);
    returnRocket(id, resourceEl?.value || null, Number(amountEl?.value) || 0);
  }));
  bindOrbitMissionControls();
  renderConstructionQueue();
}

function ensureForesterBuildQueue(id) {
  if (!bodies[id] || id === 'sun') return [];
  if (!Array.isArray(bodies[id].foresterBuildQueue)) bodies[id].foresterBuildQueue = [];
  bodies[id].foresterBuildQueue = bodies[id].foresterBuildQueue.filter(item => Number.isFinite(Number(item?.started)) && item.id != null);
  return bodies[id].foresterBuildQueue;
}

function ensureAtmosphereRegulatorBuildQueue(id) {
  if (!bodies[id] || id === 'sun') return [];
  if (!Array.isArray(bodies[id].atmosphereRegulatorBuildQueue)) bodies[id].atmosphereRegulatorBuildQueue = [];
  bodies[id].atmosphereRegulatorBuildQueue = bodies[id].atmosphereRegulatorBuildQueue.filter(
    item => Number.isFinite(Number(item?.started)) && item.id != null
  );
  return bodies[id].atmosphereRegulatorBuildQueue;
}

function renderConstructionQueue() {
  const panel = document.querySelector('#construction-queue-panel');
  const content = document.querySelector('#construction-queue-content');
  const planetLabel = document.querySelector('#construction-queue-planet');
  if (!panel || !content || !planetLabel) return;
  const id = state.selected;
  const name = bodies[id]?.name || id;
  planetLabel.textContent = `Bauaufträge auf ${name} · unabhängig pro Planet`;
  const now = gameNow();
  const jobs = [];
  if (Number(outpostBuildQueue[id] || 0) > 0) {
    const elapsed = Math.max(0, now - Number(outpostBuildStarted[id] || now));
    jobs.push({key:'outpost', name:'Außenposten', icon:'🛰️', elapsed, duration:60000, costs:{steel:100}});
  }
  if (Number(rocketFactoryBuildQueue[id] || 0) > 0) {
    const elapsed = Math.max(0, now - Number(rocketFactoryBuildStarted[id] || now));
    jobs.push({key:'rocketFactory', name:'Raketenfabrik', icon:'🚀', elapsed, duration:60000, costs:{steel:500,buildingMaterials:500}});
  }
  ensureAtmosphereRegulatorBuildQueue(id).forEach((item, index) => {
    const elapsed = Math.max(0, now - Number(item.started || now));
    jobs.push({key:`atmosphere-regulator-${index}`, name:'Atmosphären-Regulator', icon:'🌐', elapsed, duration:10000, costs:{steel:200,buildingMaterials:200}});
  });
  ensureForesterBuildQueue(id).forEach((item, index) => {
    const elapsed = Math.max(0, now - Number(item.started || now));
    jobs.push({key:`forester-${index}`, name:'Förster', icon:'🌳', elapsed, duration:120000, costs:{steel:290,polymers:100,chips:150,glass:100}});
  });
  if (!jobs.length) {
    content.innerHTML = '<p class="construction-queue-empty">Keine aktiven Bauaufträge auf diesem Planeten. Gebäude mit Bauzeit erscheinen hier automatisch.</p>';
    return;
  }
  content.innerHTML = `<div class="construction-queue-list">${jobs.map(job => {
    const pct = Math.min(100, Math.max(0, job.elapsed / job.duration * 100));
    const remaining = Math.max(0, Math.ceil((job.duration-job.elapsed)/1000));
    return `<div class="construction-queue-item"><div><strong>${job.icon} ${job.name}</strong><small>${pct.toFixed(0)} % · noch ${remaining} Spielsekunden</small><div class="construction-queue-progress"><i style="width:${pct}%"></i></div></div><button type="button" data-cancel-construction="${job.key}">Abbrechen · Erstattung</button></div>`;
  }).join('')}</div>`;
  content.querySelectorAll('[data-cancel-construction]').forEach(button => button.addEventListener('click', () => cancelTimedConstruction(id, button.dataset.cancelConstruction)));
}
function cancelTimedConstruction(id, key) {
  const storage = getPlanetStorage(id);
  if (key === 'outpost' && Number(outpostBuildQueue[id] || 0) > 0) {
    storage.steel = Number(storage.steel || 0) + 100;
    outpostBuildQueue[id] = 0; outpostBuildStarted[id] = 0;
  } else if (key === 'rocketFactory' && Number(rocketFactoryBuildQueue[id] || 0) > 0) {
    storage.steel = Number(storage.steel || 0) + 1000;
    storage.buildingMaterials = Number(storage.buildingMaterials || 0) + 2000;
    rocketFactoryBuildQueue[id] = 0; rocketFactoryBuildStarted[id] = 0;
  } else if (String(key).startsWith('atmosphere-regulator-')) {
    const index = Number(String(key).slice('atmosphere-regulator-'.length));
    const queue = ensureAtmosphereRegulatorBuildQueue(id);
    if (!Number.isInteger(index) || index < 0 || index >= queue.length) return;
    queue.splice(index, 1);
    storage.steel = Number(storage.steel || 0) + 200;
    storage.buildingMaterials = Number(storage.buildingMaterials || 0) + 200;
  } else if (String(key).startsWith('forester-')) {
    const index = Number(String(key).slice('forester-'.length));
    const queue = ensureForesterBuildQueue(id);
    if (!Number.isInteger(index) || index < 0 || index >= queue.length) return;
    queue.splice(index, 1);
    storage.steel = Number(storage.steel || 0) + 290;
    storage.polymers = Number(storage.polymers || 0) + 100;
    storage.chips = Number(storage.chips || 0) + 150;
    storage.glass = Number(storage.glass || 0) + 100;
  } else return;
  playUiSound('click');
  renderConstructionQueue(); renderTopResources(); renderSystem(); renderInfo(); saveGame(false);
}

function updateOutposts(now) {
  Object.keys(outpostBuildQueue).forEach(id => {
    if (outpostBuildQueue[id] > 0 && now - (outpostBuildStarted[id] || 0) >= 60000) {
      getBuildingsOnPlanet(id).outpost = 1;
      outpostBuildQueue[id] = 0;
      outpostBuildStarted[id] = 0;
      renderSystem(); renderInfo(); renderConstructionQueue();
    }
  });
}

function updateAtmosphereRegulatorConstruction(now) {
  let changed = false;
  Object.keys(bodies).forEach(id => {
    if (id === 'sun') return;
    const queue = ensureAtmosphereRegulatorBuildQueue(id);
    for (let i = queue.length - 1; i >= 0; i--) {
      if (now - Number(queue[i].started || now) < 10000) continue;
      const buildings = getBuildingsOnPlanet(id);
      buildings.atmosphereRegulator = Number(buildings.atmosphereRegulator || 0) + 1;
      queue.splice(i, 1);
      changed = true;
    }
  });
  if (changed) {
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); renderConstructionQueue();
    saveGame(false);
  }
}

function updateForesterConstruction(now) {
  let changed = false;
  Object.keys(bodies).forEach(id => {
    if (id === 'sun') return;
    const queue = ensureForesterBuildQueue(id);
    for (let i = queue.length - 1; i >= 0; i--) {
      if (now - Number(queue[i].started || now) < 120000) continue;
      const bld = getBuildingsOnPlanet(id);
      bld.forester = Number(bld.forester || 0) + 1;
      queue.splice(i, 1);
      changed = true;
    }
  });
  if (changed) {
    playUiSound('build');
    renderSystem(); renderInfo(); renderTopResources(); renderConstructionQueue();
    saveGame(false);
  }
}

function updateRocketFactoryConstruction(now) {
  Object.keys(rocketFactoryBuildQueue).forEach(id => {
    if (rocketFactoryBuildQueue[id] > 0 && now - (rocketFactoryBuildStarted[id] || 0) >= 60000) {
      getBuildingsOnPlanet(id).rocketFactory = 1;
      rocketFactoryBuildQueue[id] = 0;
      rocketFactoryBuildStarted[id] = 0;
      playUiSound('build');
      renderSystem(); renderInfo(); renderConstructionQueue();
    }
  });
}

function updateRockets(now) {
  // Lokaler Marker pro Simulationsschritt: nach Ankunft/Rückkehr nur einmal
  // die Oberfläche aktualisieren und nicht bei jedem Frame erneut rendern.
  let rocketUiChanged = false;
  Object.keys(bodies).forEach(id => {
    if (id === 'sun') return;
    ensureRocketData(id);
    for (const mode of ['surface','orbit']) { const key=liquidTankLocationKey(id,mode); if(Number(liquidTankBuildQueue[key]||0)>0 && now-Number(liquidTankBuildStarted[key]||now)>=30000) { ensureLiquidTankData(id).liquidTanks[mode]+=1; delete liquidTankBuildQueue[key]; delete liquidTankBuildStarted[key]; playUiSound('build'); renderSystem(); renderInfo(); renderTopResources(); saveGame(false); } }
    if (Array.isArray(rocketFactoryQueue[id]) && rocketFactoryQueue[id].length && now - (rocketFactoryStarted[id] || now) >= ((rocketTypes[rocketFactoryQueue[id][0]]?.buildTime || 60) * 1000)) {
      const type = rocketFactoryQueue[id].shift();
      if (type === 'hercules1') rocketStock[id] = (rocketStock[id] || 0) + 1;
      if (type === 'hercules2') rocketStock2[id] = (rocketStock2[id] || 0) + 1;
      if (type === 'atlas1') rocketStockAtlas1[id] = (rocketStockAtlas1[id] || 0) + 1;
      if (type === 'titan1') rocketStockTitan1[id] = (rocketStockTitan1[id] || 0) + 1;
      if (type === 'adler1') changeRocketStock('adler1', id, 'surface', 1);
      if (type === 'nexusSpace') rocketStockNexusSpace[id] = (rocketStockNexusSpace[id] || 0) + 1;
      if (type === 'colonistShuttle') rocketStockColonistShuttle[id] = (rocketStockColonistShuttle[id] || 0) + 1;
      if (type === 'mobileMiner') { rocketStockMobileMiner[id] = (rocketStockMobileMiner[id] || 0) + 1; if (!document.querySelector('#asteroids-panel')?.hidden) renderAsteroidsPanel(); }
      if (type === 'tankRocket') rocketStockTankRocket[id] = (rocketStockTankRocket[id] || 0) + 1;
      rocketFactoryStarted[id] = rocketFactoryQueue[id].length ? now : 0;
      playUiSound('build');
      renderInfo();
      renderTopResources();
      renderConstructionQueue();
      saveGame(false);
    }
    // Legacy-Warteschlangen aus älteren Spielständen noch fertigstellen.
    if (rocketBuildQueue[id] > 0 && now - rocketBuildStarted[id] >= 30000) { rocketStock[id] += rocketBuildQueue[id]; rocketBuildQueue[id]=0; rocketBuildStarted[id]=0; }
    if (rocketBuildQueue2[id] > 0 && now - rocketBuildStarted2[id] >= 30000) { rocketStock2[id] += rocketBuildQueue2[id]; rocketBuildQueue2[id]=0; rocketBuildStarted2[id]=0; }
    if (rocketBuildQueueAtlas1[id] > 0 && now - rocketBuildStartedAtlas1[id] >= 30000) { rocketStockAtlas1[id] += rocketBuildQueueAtlas1[id]; rocketBuildQueueAtlas1[id]=0; rocketBuildStartedAtlas1[id]=0; }
  });
  for (const rocket of (Array.isArray(rockets) ? rockets : [])) {
    if (!rocket || typeof rocket !== 'object' || Array.isArray(rocket)) {
      console.warn('Ungültiger Raketen-Datensatz während updateRockets isoliert.');
      continue;
    }
    if (rocket.status === 'returned' || rocket.status === 'error') continue;
    if (['outbound', 'returning'].includes(rocket.status) && (!bodies[rocket.from] || !bodies[rocket.to])) {
      rocket.status = 'error';
      rocket.message = rocket.message || 'Rakete isoliert: Start- oder Zielplanet ist nicht vorhanden.';
      console.warn('Raketenflug wegen ungültiger Route isoliert:', rocket);
      continue;
    }
    if ((rocket.status === 'outbound' || rocket.status === 'returning') && now - rocket.started >= rocket.duration) {
      if (rocket.status === 'outbound') {
        rocket.arrivedAt = now;
        if (rocket.type === 'colonistShuttle') {
          const targetStorage = getPlanetStorage(rocket.to);
          const passengerCount = Math.max(0, Number(rocket.passengers) || 0);
          if (housingCapacity(rocket.to) - colonistsOnPlanet(rocket.to) < passengerCount) {
            rocket.status = 'orbit';
            rocket.message = `Wartet auf ${passengerCount} freie Wohnplätze`;
          } else {
            const delivered = addColonistsFromShuttle(rocket.to, passengerCount);
            if (delivered !== passengerCount) {
              rocket.status = 'orbit';
              rocket.message = `Wartet auf ${passengerCount} freie Wohnplätze`;
            } else {
              targetStorage.bread = Number(targetStorage.bread || 0) + Number(rocket.supplyCargo?.bread || 0);
              targetStorage.water = Number(targetStorage.water || 0) + Number(rocket.supplyCargo?.water || 0);
              rocket.supplyCargoDelivered = true;
              rocket.passengersDelivered = true;
              rocket.status = 'landed';
              rocket.message = 'Kolonisten und Versorgung entladen';
            }
          }
        } else {
          // Ankunftsort aus der beim Start gespeicherten Zielauswahl übernehmen.
          // Bisher wurden normale Frachtraketen unabhängig von targetMode immer im Orbit abgelegt.
          rocket.status = rocket.targetMode === 'surface' && hasPlanetSurface(rocket.to) ? 'landed' : 'orbit';
        }
        if (rocket.type !== 'colonistShuttle' && rocket.type !== 'tankRocket' && rocket.targetMode !== 'orbit' && rocket.status === 'landed') {
          const targetStorage = getLocationStorage(rocket.to, 'surface');
          if (!rocket.cargoDelivered) {
            if (Array.isArray(rocket.cargo)) {
              rocket.deliveredCargo = rocket.cargo.map(c => ({...c}));
              rocket.cargo.forEach(c => { if (c.amount > 0) targetStorage[c.resource] = Number(targetStorage[c.resource] || 0) + c.amount; c.amount = 0; });
            } else if (rocket.cargo && rocket.cargo.amount > 0) {
              targetStorage[rocket.cargo.resource] = Number(targetStorage[rocket.cargo.resource] || 0) + rocket.cargo.amount;
              rocket.deliveredCargo = {...rocket.cargo}; rocket.cargo.amount = 0;
            }
            rocket.cargoDelivered = true;
          }
        }
        if (rocket.type === 'tankRocket' && rocket.targetMode === 'orbit' && !rocket.fuelDelivered) {
          const tankData = ensureLiquidTankData(rocket.to);
          const fuelAmount = Math.max(0, Number(rocket.fuelCargoLiters) || 0);
          const freeFuelCapacity = Math.max(0, liquidTankCapacity(rocket.to, 'orbit') - liquidFuelAmount(rocket.to, 'orbit'));
          if (fuelAmount > freeFuelCapacity + 0.000001) {
            rocket.status = 'orbit';
            rocket.message = 'Orbit-Flüssiglager hat nicht genügend freien Platz; Treibstoff bleibt an Bord';
          } else {
            tankData.liquidFuel.orbit = Number(tankData.liquidFuel.orbit || 0) + fuelAmount;
            rocket.fuelDelivered = true;
            rocket.message = 'Treibstoff ins Orbitlager geliefert';
          }
        }
        if (rocket.targetMode === 'orbit' && rocket.type !== 'colonistShuttle' && rocket.type !== 'tankRocket') {
          const targetStorage = getLocationStorage(rocket.to, 'orbit');
          if (!rocket.cargoDelivered) {
            if (Array.isArray(rocket.cargo)) {
              rocket.deliveredCargo = rocket.cargo.map(c => ({...c}));
              rocket.cargo.forEach(c => { if (c.amount > 0) targetStorage[c.resource] = Number(targetStorage[c.resource] || 0) + c.amount; c.amount = 0; });
            } else if (rocket.cargo && rocket.cargo.amount > 0) {
              targetStorage[rocket.cargo.resource] = Number(targetStorage[rocket.cargo.resource] || 0) + rocket.cargo.amount;
              rocket.deliveredCargo = {...rocket.cargo}; rocket.cargo.amount = 0;
            }
            rocket.cargoDelivered = true;
          }
        }
        if (rocket.autoReturnEarth && rocket.from === 'earth' && rocket.to === 'luna' && rocket.status === 'landed') {
          // Nach der Landung auf Luna automatisch ohne Rückfracht zur Erde starten.
          returnRocket(rocket.id, null, 0);
          rocket.autoReturnEarth = false;
        }
      } else if (rocket.status === 'returning') {
        // Rückkehr immer vollständig abschließen: Rückfracht verbuchen UND Rakete
        // wieder dem Bestand ihres ursprünglichen Startortes gutschreiben.
        rocket.status = 'returned';
        rocket.returnedAt = now;
        if (rocket.returnCargo && rocket.returnCargo.resource && rocket.returnCargo.amount > 0) {
          const targetStorage = getLocationStorage(rocket.to, rocket.returnMode === 'orbit' ? 'orbit' : 'surface');
          targetStorage[rocket.returnCargo.resource] = Number(targetStorage[rocket.returnCargo.resource] || 0) + rocket.returnCargo.amount;
        }
        if (rocket.type === 'tankRocket' && !rocket.fuelDelivered && Number(rocket.fuelCargoLiters || 0) > 0) {
          const fuelData = ensureLiquidTankData(rocket.to);
          const freeSurfaceCapacity = Math.max(0, liquidTankCapacity(rocket.to, 'surface') - liquidFuelAmount(rocket.to, 'surface'));
          const returnedFuel = Math.min(freeSurfaceCapacity, Number(rocket.fuelCargoLiters) || 0);
          fuelData.liquidFuel.surface = Number(fuelData.liquidFuel.surface || 0) + returnedFuel;
          if (returnedFuel + 0.000001 < Number(rocket.fuelCargoLiters || 0)) rocket.message = 'Nicht der gesamte nicht gelieferte Treibstoff passte zurück ins Oberflächen-Flüssiglager.';
        }
        if (rocket.type === 'colonistShuttle' && !rocket.passengersDelivered) {
          const restored = addColonistsFromShuttle(rocket.to, Number(rocket.passengers) || 0);
          if (restored < Number(rocket.passengers || 0)) rocket.message = `Nicht alle Kolonisten konnten zurückkehren (${restored}/${rocket.passengers}).`;
          const sourceStorage = getPlanetStorage(rocket.to);
          if (!rocket.supplyCargoDelivered) { sourceStorage.bread = Number(sourceStorage.bread || 0) + Number(rocket.supplyCargo?.bread || 0); sourceStorage.water = Number(sourceStorage.water || 0) + Number(rocket.supplyCargo?.water || 0); }
        }
        addRocketToStock(rocket.type, rocket.from, rocket.fromMode || 'surface');
      }
      saveGame(false);
      rocketUiChanged = true;
    }
  }
  document.querySelectorAll('.rocket-flight-time[data-flight-start][data-flight-duration]').forEach(label => {
    const started = Number(label.dataset.flightStart) || now;
    const duration = Math.max(0, Number(label.dataset.flightDuration) || 0);
    const elapsed = Math.max(0, (now - started) / 1000);
    const total = duration / 1000;
    const passed = Math.min(elapsed, total);
    const remaining = Math.max(0, total - elapsed);
    label.textContent = `Flugzeit: ${total.toFixed(1)} s · vergangen: ${passed.toFixed(1)} s · Rest: ${remaining.toFixed(1)} s`;
    // Auch den sichtbaren Balken bei jedem Flugzeit-Tick aktualisieren.
    const progressFill = label.closest('.rocket-flight')?.querySelector('.rocket-progress i');
    if (progressFill) {
      const percent = total > 0 ? Math.min(100, Math.max(0, elapsed / total * 100)) : 100;
      progressFill.style.width = `${percent}%`;
    }
  });
  if (rocketUiChanged) {
    renderInfo();
    renderTopResources();
  }
}

function updateVehicleFactoryConstruction(now = gameNow()) {
  let completedAny = false;
  for (const id of Object.keys(bodies)) {
    if (id === 'sun') continue;
    const queue = ensureVehicleFactoryQueue(id);
    const ready = queue.filter(item => now - Number(item.started) >= 120000);
    if (!ready.length) continue;
    const bld = getBuildingsOnPlanet(id);
    bld.vehicleFactory = Number(bld.vehicleFactory || 0) + ready.length;
    const readySet = new Set(ready);
    bodies[id].vehicleFactoryBuildQueue = queue.filter(item => !readySet.has(item));
    completedAny = true;
  }
  if (completedAny) {
    playUiSound('build');
    const menu = document.querySelector('.planet-build-menu');
    const scrollTop = menu?.scrollTop || 0;
    const scrollLeft = menu?.scrollLeft || 0;
    renderSystem();
    const nextMenu = document.querySelector('.planet-build-menu');
    if (nextMenu) { nextMenu.scrollTop = scrollTop; nextMenu.scrollLeft = scrollLeft; }
    renderInfo(); renderTopResources();
    saveGame(false);
  }
}

function poweredForestersOnPlanet(planetId) {
  const count = Math.max(0, Number(getOperationalBuildingsOnPlanet(planetId).forester) || 0);
  return count * getBuildingPowerFactor(planetId, 'forester');
}

function updateForestRegeneration(delta) {
  if (!(delta > 0)) return;
  Object.keys(bodies).forEach(planetId => {
    if (planetId === 'sun' || !hasPlanetSurface(planetId)) return;
    const temperature = planetTemperatureCelsius(planetId);
    // Natürliche Waldregeneration ist nur zwischen -20 °C und +50 °C möglich.
    if (!Number.isFinite(temperature) || temperature < -20 || temperature > 50) return;
    const resources = bodies[planetId].resources || (bodies[planetId].resources = {});
    if (!Number.isFinite(Number(resources.trees)) || Number(resources.trees) <= 0) return;
    const current = Math.max(0, Number(resources.trees) || 0);
    const hourlyBase = current / 1000;
    const atmosphere = ensurePlanetAtmosphere(planetId);
    const pressure = atmosphere && planetSurfaceAreaKm2(planetId) > 0
      ? atmosphericPressureFromMass(planetId, Number(atmosphere.totalGas) || 0)
      : 0;
    // Druckbonus steigt linear von 0 % auf maximal 100 % bei 1 bar.
    const pressureBonus = Math.min(1, Math.max(0, pressure));
    // Jeder lokal mit Strom versorgte Förster bringt weitere 0,5 %.
    const foresterBonus = poweredForestersOnPlanet(planetId) * 0.005;
    resources.trees = current + hourlyBase * (1 + pressureBonus) * (1 + foresterBonus) * (delta / 3600);

    // Wälder erzeugen zusätzlich Wasser direkt im planetaren Rohstoffbestand:
    // 25 Liter pro Ingame-Tag je 1.000 Bäume. Der Wald darf unbegrenzt wachsen.
    const waterPerGameSecond = (current / 1000) * 25 / 86400;
    resources.water = Math.max(0, Number(resources.water) || 0) + waterPerGameSecond * delta;
  });
}

function updateResources() {
  const now = gameNow();
  updateMarket(now);
  updateCompanyOrders(now);
  updateAICompanies(now);
  runAIExchange(now);
  updateStockMarket(now);
  updateStockDividends(now);
  const delta = Math.max(0, (now - state.lastUpdate) / 1000);
  state.lastUpdate = now;
  updateForestRegeneration(delta);
  updateVehicleFactoryConstruction(now);
  updateForesterConstruction(now);
  updateAtmosphereRegulatorConstruction(now);

  Object.entries(bodies).forEach(([id, planet]) => {
    if (id === 'sun') return;
    // Nur Kolonisten sind Arbeitskräfte; freie Bevölkerung bleibt davon getrennt.
    if (globalThis.SolarFrontierWorkforce) {
      globalThis.SolarFrontierWorkforce.syncColonistPopulation(id, planet);
      if (typeof globalThis.SolarFrontierWorkforce.syncBuildings === 'function') {
        globalThis.SolarFrontierWorkforce.syncBuildings(
          id,
          planet,
          getBuildingsOnPlanet(id),
          planet.buildingPerformance || {},
          electricityPriorityAllocation(id)
        );
        if (typeof globalThis.SolarFrontierWorkforce.syncPowerFactors === 'function') {
          globalThis.SolarFrontierWorkforce.syncPowerFactors(id, planet, electricityPriorityAllocation(id));
        }
      }
    }
    const bld = getOperationalBuildingsOnPlanet(id);
    // CO₂-Ausstoß wird unabhängig von Lagern direkt der lokalen Atmosphäre zugeführt.
    // CO₂-Verwaltung bleibt als leeres Fenster erhalten; Gebäudeemissionen sind deaktiviert.
    enforceCO2StorageCapacity(id);
    const storage = getPlanetStorage(id);
    // Zentrale Wasserzuteilung: Alle wasserverbrauchenden Gebäude dieses
    // Planeten erhalten dieselbe Versorgungsquote, unabhängig von ihrer
    // Position in der Produktionsberechnung.
    const waterAtTickStart = Math.max(0, Number(storage.water || 0));
    const waterDemandPerSecond =
      Math.max(0, Number(bld.waterElectrolysis || 0)) * 0.2 * getBuildingPowerFactor(id, 'waterElectrolysis') +
      greenhouseWaterUse(id) * getBuildingPowerFactor(id, 'greenhouse') +
      (id !== 'sun' && hasPlanetSurface(id) ? Math.max(0, Number(bld.grainFarmI || 0)) * 0.000001 : 0) +
      (id !== 'sun' && hasPlanetSurface(id) ? (Math.max(0, Number(bld.grainFarmII || 0)) + Math.max(0, Number(bld.domeFarmII || 0))) * 0.000003 : 0) +
      (id !== 'sun' && hasPlanetSurface(id) ? Math.max(0, Number(bld.domeFarm || 0)) * 0.0000001 : 0) +
      (id !== 'sun' && hasPlanetSurface(id) ? (Math.max(0, Number(bld.vineyard || 0)) + Math.max(0, Number(bld.domeVineyard || 0))) * 0.00001 : 0) +
      0;
    const totalWaterDemand = waterDemandPerSecond * delta;
    const waterAllocationFactor = totalWaterDemand > 0
      ? Math.min(1, waterAtTickStart / totalWaterDemand)
      : 1;
    // Kraftwerksbrennstoff wird pro Ingame-Sekunde aus dem lokalen Lager entnommen.
    updateGeneratorFuelConsumption(id, bld, storage, delta);
    updateBatteryStorage(id, delta);
    updateAtmosphereRegulators(id, storage, bld, delta);
    // Gasentfernungsanlage: entzieht bis zu 0,7 t/s aus der Atmosphäre,
    // proportional zur jeweils vorhandenen Gaszusammensetzung.
    const gasRemovalCount = Math.max(0, Number(bld.gasRemoval) || 0);
    const atmosphereForRemoval = ensurePlanetAtmosphere(id);
    if (gasRemovalCount > 0 && delta > 0 && atmosphereForRemoval && hasPlanetSurface(id)) {
      const gases = atmosphereForRemoval.gases || (atmosphereForRemoval.gases = {});
      const total = Math.max(0, Number(atmosphereForRemoval.totalGas) || 0);
      const selectedGas = String(planet.gasRemovalGas || 'co2');
      const gasAmount = Math.max(0, Number(gases[selectedGas]) || 0);
      const removed = Math.min(gasAmount, 0.05 * gasRemovalCount * delta);
      if (removed > 0 && total > 0) {
        gases[selectedGas] = Math.max(0, gasAmount - removed);
        atmosphereForRemoval.totalGas = Math.max(0, total - removed);
        atmosphereForRemoval.oxygen = Math.max(0, Number(gases.oxygen) || 0);
        if (id === 'venus') planet.resources.co2 = Math.max(0, Number(planet.resources.co2 || 0) - removed * (Number(gases.co2 || 0) / Math.max(1e-12, atmosphereForRemoval.totalGas)));
      }
    }
    // Wasserelektrolyse: verarbeitet bis zu 0,2 Liter Wasser/s je Anlage.
    // Wasserstoff und Sauerstoff werden im Gaslager der Oberfläche gespeichert.
    // Ohne Gaslager oder bei ausgeschöpfter Lagerkapazität wird kein Wasser verbraucht.
    if (Number(bld.waterElectrolysis || 0) > 0 && delta > 0) {
      const count = Number(bld.waterElectrolysis || 0);
      const powerFactor = getBuildingPowerFactor(id, 'waterElectrolysis');
      const waterAvailable = Math.max(0, Number(storage.water || 0));
      const requestedWater = 0.2 * count * delta * powerFactor * waterAllocationFactor;
      const gasCapacity = gasCarbonStorageCapacity(id, 'surface');
      const hydrogenStored = Math.max(0, Number(storage.hydrogen) || 0);
      const oxygenStored = Math.max(0, Number(storage.oxygen) || 0);
      const hydrogenRoom = Math.max(0, gasCapacity - hydrogenStored);
      const oxygenRoom = Math.max(0, gasCapacity - oxygenStored);

      // Beide Gase müssen vollständig eingelagert werden können.
      // Die Umrechnung entspricht 0,0001119 t H₂ und 0,0008881 t O₂ je Liter Wasser.
      const waterForHydrogenRoom = hydrogenRoom / 0.0001119;
      const waterForOxygenRoom = oxygenRoom / 0.0008881;
      const storableWater = Math.min(waterForHydrogenRoom, waterForOxygenRoom);
      const waterUsed = gasCapacity > 0
        ? Math.min(waterAvailable, requestedWater, storableWater)
        : 0;

      if (waterUsed > 0) {
        const hydrogenProduced = waterUsed * 0.0001119;
        const oxygenProduced = waterUsed * 0.0008881;
        const hydrogenAccepted = addStoredAtmosphericGas(id, 'surface', 'hydrogen', hydrogenProduced);
        const oxygenAccepted = addStoredAtmosphericGas(id, 'surface', 'oxygen', oxygenProduced);

        // Wasser nur dann abbuchen, wenn beide Gase vollständig eingelagert wurden.
        if (Math.abs(hydrogenAccepted - hydrogenProduced) < 1e-12 &&
            Math.abs(oxygenAccepted - oxygenProduced) < 1e-12) {
          storage.water = Math.max(0, waterAvailable - waterUsed);
        }
      }
    }
    // Kupfer wird auf jedem Planeten fair auf alle gleichzeitig kupferverbrauchenden
    // Produktionsgebäude verteilt. Die gleiche Versorgungsquote verhindert, dass
    // die zuerst ausgeführten Produktionsblöcke das Kupfer vollständig aufbrauchen.
    const totalCopperNeed = (
      lithiumRefineryCopperUse(id) +
      machineFactoryCopperUse(id) +
      chipFactoryCopperUse(id) +
      electronicsFactoryCopperUse(id)
    ) * delta;
    const availableCopperAtTickStart = Math.max(0, Number(storage.copper || 0));
    const copperAllocationFactor = totalCopperNeed > 0
      ? Math.min(1, availableCopperAtTickStart / totalCopperNeed)
      : 1;
    // Kupfer wird auf jedem Planeten fair auf alle gleichzeitig kupferverbrauchenden
    // Produktionsgebäude verteilt. Die gleiche Versorgungsquote verhindert, dass
    // die zuerst ausgeführten Produktionsblöcke das Kupfer vollständig aufbrauchen.
    // Neue Baumschulen: feste Baumproduktion je Ingame-Sekunde, ohne Wasser- oder Stromverbrauch.
    const treeNurseryII = Math.max(0, Number(bld.treeNurseryII || 0));
    const domeTreeNurseryI = Math.max(0, Number(bld.domeTreeNurseryI || 0));
    if ((treeNurseryII > 0 || domeTreeNurseryI > 0) && delta > 0) {
      if (!Number.isFinite(Number(planet.resources?.trees))) planet.resources.trees = 0;
      planet.resources.trees = Math.max(0, Number(planet.resources.trees) || 0)
        + (0.0008 * treeNurseryII + 0.0004 * domeTreeNurseryI) * delta;
    }
    // Baumschule I: erzeugt lokale Bäume ohne Wasserverbrauch; Strom bestimmt die Produktionsquote.
    if (Number(bld.treeNursery || 0) > 0 && delta > 0) {
      const powerFactor = getBuildingPowerFactor(id, 'treeNursery');
      if (powerFactor > 0) {
        if (!Number.isFinite(Number(planet.resources?.trees))) planet.resources.trees = 0;
        planet.resources.trees = Math.max(0, Number(planet.resources.trees) || 0) + (1 / 10800) * Number(bld.treeNursery) * delta * powerFactor;
      }
    }
    // Sägewerk: verbraucht lokale Bäume und Strom; Biomasse und Bretter landen im Oberflächenlager.
    if (Number(bld.woodcutter || 0) > 0) {
      const powerFactor = getBuildingPowerFactor(id, 'woodcutter');
      const treesAvailable = Math.max(0, Number(planet.resources?.trees || 0));
      const neededTrees = 0.01 * Number(bld.woodcutter) * delta;
      const treeFactor = neededTrees > 0 ? Math.min(1, treesAvailable / neededTrees) : 0;
      const factor = Math.min(powerFactor, treeFactor);
      if (factor > 0) {
        planet.resources.trees = Math.max(0, treesAvailable - neededTrees * factor);
        storage.biomass = Number(storage.biomass || 0) + 0.009 * Number(bld.woodcutter) * delta * factor;
        storage.wood = Number(storage.wood || 0) + 0.009 * Number(bld.woodcutter) * delta * factor;
      }
    }
    // Luxusmöbelfabrik: verarbeitet Kunststoff und Bretter mit Strom zu Luxusmöbeln.
    if (Number(bld.luxuryFurnitureFactory || 0) > 0) {
      const factories = Number(bld.luxuryFurnitureFactory || 0);
      const powerFactor = getBuildingPowerFactor(id, 'luxuryFurnitureFactory');
      const plasticNeed = 0.03 * factories * delta;
      const woodNeed = 0.006 * factories * delta;
      const plasticAvailable = Math.max(0, Number(storage.plastics || 0));
      const woodAvailable = Math.max(0, Number(storage.wood || 0));
      const inputFactor = Math.min(plasticNeed > 0 ? plasticAvailable / plasticNeed : 1, woodNeed > 0 ? woodAvailable / woodNeed : 1, 1);
      const factor = Math.min(powerFactor, inputFactor);
      if (factor > 0) {
        storage.plastics = Math.max(0, plasticAvailable - plasticNeed * factor);
        storage.wood = Math.max(0, woodAvailable - woodNeed * factor);
        storage.luxuryFurniture = Number(storage.luxuryFurniture || 0) + 0.02 * factories * delta * factor;
      }
    }

    // Graphitmine: fördert Graphit aus den lokalen Vorkommen, sofern sie mit Strom versorgt wird.
    if (Number(bld.graphiteMine || 0) > 0 && ['earth','luna','mars','io'].includes(id)) {
      const powerFactor = getBuildingPowerFactor(id, 'graphiteMine');
      const availableGraphite = Math.max(0, Number(planet.resources.graphite || 0));
      const minedGraphite = Math.min(availableGraphite, 0.05 * Number(bld.graphiteMine) * delta * powerFactor);
      if (minedGraphite > 0) {
        planet.resources.graphite = availableGraphite - minedGraphite;
        storage.graphite = Number(storage.graphite || 0) + minedGraphite;
      }
    }

    // Titanmine: fördert Titanerz aus dem lokalen Vorkommen in das lokale Oberflächenlager.
    // Die Mine ist auf allen Planetenoberflächen baubar; ohne lokales Vorkommen produziert sie nichts.
    if (Number(bld.titanMine || 0) > 0) {
      const availableTitanOre = Math.max(0, Number(planet.resources.titanOre || 0));
      const minedTitanOre = Math.min(availableTitanOre, 0.2 * Number(bld.titanMine) * delta);
      if (minedTitanOre > 0) {
        planet.resources.titanOre = availableTitanOre - minedTitanOre;
        storage.titanOre = Number(storage.titanOre || 0) + minedTitanOre;
      }
    }

    // Ioniumabbau ausschließlich auf Io. Ohne Radioaktivstofflager bleibt die Mine inaktiv;
    // die Förderung stoppt außerdem, sobald die lokale Lagerkapazität erreicht ist.
    if (id === 'io' && Number(bld.ioniumMine || 0) > 0) {
      const capacity = radioactiveStorageCapacity(id, 'surface');
      const used = radioactiveStoredAmount(storage);
      const availableIonium = Math.max(0, Number(planet.resources.ionium || 0));
      const minedIonium = capacity > used ? Math.min(availableIonium, 0.01 * Number(bld.ioniumMine) * delta, capacity - used) : 0;
      if (minedIonium > 0) {
        planet.resources.ionium = availableIonium - minedIonium;
        storage.ionium = Number(storage.ionium || 0) + minedIonium;
      }
    }

    // Eisenabbau auf allen Planetenoberflächen:
    // Das abgebaute Eisen landet immer im lokalen Oberflächenlager des jeweiligen Körpers.
    // Auf der Erde ist dieses Lager `state`; auf allen anderen Körpern `bodies[id].storage`.
    if (Number(bld.ironMine || 0) > 0) {
      const availableIron = Math.max(0, Number(planet.resources.iron || 0));
      const minedIron = Math.min(availableIron, 0.1 * Number(bld.ironMine) * delta);
      if (minedIron > 0) {
        planet.resources.iron = availableIron - minedIron;
        storage.iron = Number(storage.iron || 0) + minedIron;
        state.tasks.ironMined = Number(state.tasks.ironMined || 0) + minedIron;
      }
    }

    // Goldmine: fördert Golderz ausschließlich aus dem lokalen Planetenvorkommen.
    // Die Scheideanstalt verarbeitet anschließend das lokale Lager; beide Gebäude benötigen je 2 MW.
    if (Number(bld.goldMine || 0) > 0 && delta > 0) {
      const powerFactor = getBuildingPowerFactor(id, 'goldMine');
      const availableGoldOre = Math.max(0, Number(planet.resources.goldOre || 0));
      const minedGoldOre = Math.min(availableGoldOre, 0.05 * Number(bld.goldMine) * delta * powerFactor);
      if (minedGoldOre > 0) {
        planet.resources.goldOre = availableGoldOre - minedGoldOre;
        storage.goldOre = Number(storage.goldOre || 0) + minedGoldOre;
      }
    }
    // Scheideanstalt: 0,1 t Golderz -> 0,09 t Gold + 0,1 t Stein je Sekunde.
    // Sie benötigt kein lokales Vorkommen; angeliefertes Golderz genügt.
    if (Number(bld.goldRefinery || 0) > 0 && delta > 0) {
      const powerFactor = getBuildingPowerFactor(id, 'goldRefinery');
      const requestedOre = 0.1 * Number(bld.goldRefinery) * delta * powerFactor;
      const availableOre = Math.max(0, Number(storage.goldOre || 0));
      const processedOre = Math.min(availableOre, requestedOre);
      if (processedOre > 0) {
        const factor = processedOre / Math.max(1e-12, requestedOre);
        storage.goldOre = Math.max(0, availableOre - processedOre);
        storage.gold = Number(storage.gold || 0) + 0.09 * Number(bld.goldRefinery) * delta * powerFactor * factor;
        storage.stone = Number(storage.stone || 0) + 0.1 * Number(bld.goldRefinery) * delta * powerFactor * factor;
      }
    }

    // MegaChipFabrik: Strommangel reduziert Produktion UND Rohstoffverbrauch proportional.
    // Die Produktion wird zusätzlich durch den jeweils knappsten Rohstoff begrenzt.
    if (Number(bld.megaChipFactory || 0) > 0 && delta > 0) {
      const powerFactor = getBuildingPowerFactor(id, 'megaChipFactory');
      const count = Number(bld.megaChipFactory);
      const requested = {
        gold: 0.005 * count * delta * powerFactor,
        copper: 0.025 * count * delta * powerFactor,
        silicon: 0.05 * count * delta * powerFactor
      };
      const inputFactor = Math.min(
        1,
        requested.gold > 0 ? Math.max(0, Number(storage.gold || 0)) / requested.gold : 1,
        requested.copper > 0 ? Math.max(0, Number(storage.copper || 0)) / requested.copper : 1,
        requested.silicon > 0 ? Math.max(0, Number(storage.silicon || 0)) / requested.silicon : 1
      );
      if (inputFactor > 0) {
        storage.gold = Math.max(0, Number(storage.gold || 0) - requested.gold * inputFactor);
        storage.copper = Math.max(0, Number(storage.copper || 0) - requested.copper * inputFactor);
        storage.silicon = Math.max(0, Number(storage.silicon || 0) - requested.silicon * inputFactor);
        storage.microchip = Number(storage.microchip || 0) + 0.01 * count * delta * powerFactor * inputFactor;
      }
    }

    // MegaNanoChipFabrik: verarbeitet Silizium, Graphit und Gold zu Nanochips.
    // Strommangel und fehlende Rohstoffe reduzieren Verbrauch und Produktion proportional.
    if (Number(bld.megaNanoChipFactory || 0) > 0 && delta > 0) {
      const powerFactor = getBuildingPowerFactor(id, 'megaNanoChipFactory');
      const count = Number(bld.megaNanoChipFactory);
      const requested = {
        silicon: 0.05 * count * delta * powerFactor,
        graphite: 0.02 * count * delta * powerFactor,
        gold: 0.005 * count * delta * powerFactor
      };
      const inputFactor = Math.min(
        1,
        requested.silicon > 0 ? Math.max(0, Number(storage.silicon || 0)) / requested.silicon : 1,
        requested.graphite > 0 ? Math.max(0, Number(storage.graphite || 0)) / requested.graphite : 1,
        requested.gold > 0 ? Math.max(0, Number(storage.gold || 0)) / requested.gold : 1
      );
      if (inputFactor > 0) {
        storage.silicon = Math.max(0, Number(storage.silicon || 0) - requested.silicon * inputFactor);
        storage.graphite = Math.max(0, Number(storage.graphite || 0) - requested.graphite * inputFactor);
        storage.gold = Math.max(0, Number(storage.gold || 0) - requested.gold * inputFactor);
        storage.nanochips = Number(storage.nanochips || 0) + 0.025 * count * delta * powerFactor * inputFactor;
      }
    }

    // Germanium-Mine I: produziert 0,00002 t Germanium pro Ingame-Sekunde und Mine.
    if (Number(bld.germaniumMineI || 0) > 0 && delta > 0) {
      const powerFactor = getBuildingPowerFactor(id, 'germaniumMineI');
      storage.germanium = Number(storage.germanium || 0) + 0.00002 * Number(bld.germaniumMineI) * delta * powerFactor;
    }

    // Nickelabbau: 0,1 t/s je Mine, begrenzt durch das lokale Vorkommen und die Stromversorgung.
    if (Number(bld.nickelMine || 0) > 0 && state.research?.completed?.nickelMining && id !== 'sun') {
      const powerFactor = getBuildingPowerFactor(id, 'nickelMine');
      const availableNickel = Math.max(0, Number(planet.resources.nickelOre || 0));
      const minedNickel = Math.min(availableNickel, 0.1 * Number(bld.nickelMine) * delta * powerFactor);
      if (minedNickel > 0) {
        planet.resources.nickelOre = availableNickel - minedNickel;
        storage.nickelOre = Number(storage.nickelOre || 0) + minedNickel;
      }
    }

    Object.entries(buildingTypes).forEach(([key, b]) => {
      // Diese Gebäude werden unten separat verarbeitet.
      if (key === 'ironMine' || key === 'goldMine' || key === 'nickelMine' || key === 'graphiteMine' || key === 'titanMine' || key === 'crudeOilPump' || key === 'lithiumMine' || key === 'copperMine' || key === 'ioniumMine') return;
      if (!b.resource) return;

      const resourceKey = b.resource;
      // Wasser ist auf Merkur wegen der Oberflächentemperatur ab 50 °C nicht abbaubar.
      if (resourceKey === 'water' && id === 'mercury' && mercuryTemperature() >= 50) return;
      const available = Number(planet.resources[resourceKey] || 0);
      let amount = Math.min(available, Number(b.rate || 0) * Number(bld[key] || 0) * delta);
      if (resourceKey === 'co2' || resourceKey === 'gas') {
        const capacity = gasCarbonStorageCapacity(id, 'surface');
        const stored = Math.min(capacity, Math.max(0, Number(storage[resourceKey]) || 0));
        amount = Math.min(amount, Math.max(0, capacity - stored));
      }
      if (amount > 0) {
        planet.resources[resourceKey] = available - amount;
        storage[resourceKey] = Number(storage[resourceKey] || 0) + amount;
        if (resourceKey === 'iron') state.tasks.ironMined = Number(state.tasks.ironMined || 0) + amount;
        if (resourceKey === 'stone') state.tasks.stoneMined = Number(state.tasks.stoneMined || 0) + amount;
      }
    });

    // Eisverarbeitung auf allen Planeten außer der Sonne: 0,1 t Eis/s je Anlage -> 0,2 Liter Wasser/s.
    // Es wird ausschließlich Eis aus dem jeweiligen lokalen Lager verbraucht; Wasser geht ins gleiche Lager. Kein Stromverbrauch.
    if (Number(bld.iceProcessingPlant || 0) > 0) {
      const neededIce = 0.1 * Number(bld.iceProcessingPlant) * delta;
      const availableIce = Number(storage.ice || 0);
      const factor = neededIce > 0 ? Math.min(1, availableIce / neededIce) : 0;
      if (factor > 0) {
        storage.ice = Math.max(0, availableIce - neededIce * factor);
        storage.water = Number(storage.water || 0) + 0.2 * Number(bld.iceProcessingPlant) * delta * factor;
      }
    }


    // Orbitaler CO₂-Extraktor: Die Fördermenge wird mit voller Genauigkeit
    // separat aufsummiert. Bei sehr großen Atmosphärenbeständen (z. B. 100 Billionen t
    // auf Venus) verliert direktes wiederholtes Subtrahieren kleiner Mengen Genauigkeit.
    // Der Planetenbestand wird deshalb aus dem Startbestand minus kumulierter Förderung
    // berechnet; im Orbitlager landet exakt dieselbe tatsächlich entnommene Menge.
    if (Number(bld.orbitalCo2Extractor || 0) > 0) {
      if (!Number.isFinite(Number(planet.co2OrbitExtractionBase))) {
        planet.co2OrbitExtractionBase = Math.max(0, Number(planet.resources.co2 || 0));
        planet.co2OrbitExtracted = 0;
      }
      const baseCo2 = Math.max(0, Number(planet.co2OrbitExtractionBase) || 0);
      const alreadyExtracted = Math.max(0, Number(planet.co2OrbitExtracted) || 0);
      const availableCo2 = Math.max(0, baseCo2 - alreadyExtracted);
      const requestedCo2 = 0.2 * Number(bld.orbitalCo2Extractor) * delta;
      const extracted = Math.min(availableCo2, requestedCo2);
      if (extracted > 0) {
        planet.co2OrbitExtracted = alreadyExtracted + extracted;
        planet.resources.co2 = Math.max(0, baseCo2 - planet.co2OrbitExtracted);
        const accepted = addStoredCO2(id, 'orbit', extracted);
        // Nur tatsächlich eingelagertes CO₂ gilt als gefördert.
        planet.co2OrbitExtracted = Math.max(0, alreadyExtracted + accepted);
        planet.resources.co2 = Math.max(0, baseCo2 - planet.co2OrbitExtracted);
      }
    }

    // Wasserkraftwerk: fördert Wasser aus dem endlichen Wasservorkommen der Erde ins lokale Lager.
    if (Number(bld.hydroelectricPlant || 0) > 0 && id === 'earth') {
      const powerFactor = getBuildingPowerFactor(id, 'hydroelectricPlant');
      const availableWater = Number(planet.resources.water || 0);
      const produced = Math.min(availableWater, hydroelectricWaterProduction(id) * delta * powerFactor);
      if (produced > 0) {
        planet.resources.water = availableWater - produced;
        storage.water = Number(storage.water || 0) + produced;
        state.tasks.waterProduced = Number(state.tasks.waterProduced || 0) + produced;
      }
    }

    // Gewächshaus: benötigt Strom und Wasser, um Getreide und Gemüse zu produzieren.
    if (Number(bld.greenhouse || 0) > 0) {
      const powerFactor = getBuildingPowerFactor(id, 'greenhouse');
      const neededWater = greenhouseWaterUse(id) * delta * powerFactor * waterAllocationFactor;
      const availableWater = Number(storage.water || 0);
      const waterFactor = neededWater > 0 && availableWater > 0 ? 1 : 0;
      if (waterFactor > 0) {
        storage.water = Math.max(0, availableWater - neededWater * waterFactor);
        const output = greenhouseCropProduction(id) * delta * powerFactor * waterFactor;
        storage.grain = Number(storage.grain || 0) + output;
        storage.vegetables = Number(storage.vegetables || 0) + output;
      }
    }

    // Neue Getreidefarmen: Getreideproduktion nach Gebäudestufe.
    if (id !== 'sun' && hasPlanetSurface(id)) {
      const farmConfigs = [
        ['grainFarmI', 0.000001, 0.005],
        ['grainFarmII', 0.000003, 0.01],
        ['domeFarmII', 0.000003, 0.01]
      ];
      for (const [farmKey, waterPerSecond, grainPerSecond] of farmConfigs) {
        const farmCount = Math.max(0, Number(bld[farmKey] || 0));
        if (!farmCount) continue;
        const requestedWater = waterPerSecond * farmCount * delta;
        const consumedWater = Math.min(Math.max(0, Number(storage.water) || 0), requestedWater * waterAllocationFactor);
        if (consumedWater > 0) {
          storage.water = Math.max(0, Number(storage.water || 0) - consumedWater);
          const waterFactor = requestedWater > 0 ? consumedWater / requestedWater : 0;
          const grainMade = grainPerSecond * farmCount * delta * waterFactor;
          if (grainMade > 0) storage.grain = Number(storage.grain || 0) + grainMade;
        }
      }
    }

    // Kuppelfarm: geschlossene Landwirtschaftskuppel, unabhängig von der Atmosphäre.
    // Erzeugt Getreide; Wasser wird über die zentrale planetare Fair-Share-Zuteilung bereitgestellt.
    if (Number(bld.domeFarm || 0) > 0 && id !== 'sun' && hasPlanetSurface(id)) {
      const farmCount = Math.max(0, Number(bld.domeFarm) || 0);
      const requestedWater = 0.0000001 * farmCount * delta;
      const waterFactor = requestedWater > 0 && waterAtTickStart > 0 ? waterAllocationFactor : 0;
      const consumedWater = Math.min(Math.max(0, Number(storage.water) || 0), requestedWater * waterFactor);
      if (consumedWater > 0) storage.water = Math.max(0, Number(storage.water || 0) - consumedWater);
      const actualFactor = requestedWater > 0 ? consumedWater / requestedWater : 0;
      const grainMade = 0.08 * farmCount * delta * actualFactor;
      if (grainMade > 0) storage.grain = Number(storage.grain || 0) + grainMade;
    }

    // Industriebäckerei: verarbeitet Weizen direkt zu Brot. Kein Strom-, CO₂- oder Arbeiterbedarf.
    if (Number(bld.industrialBakery || 0) > 0) {
      const bakeryCount = Math.max(0, Number(bld.industrialBakery) || 0);
      const wheatNeeded = 0.05 * bakeryCount * delta;
      const wheatAvailable = Math.max(0, Number(storage.grain) || 0);
      const productionFactor = wheatNeeded > 0 ? Math.min(1, wheatAvailable / wheatNeeded) : 0;
      if (productionFactor > 0) {
        const wheatUsed = wheatNeeded * productionFactor;
        const breadMade = 0.05 * bakeryCount * delta * productionFactor;
        storage.grain = Math.max(0, wheatAvailable - wheatUsed);
        storage.bread = Number(storage.bread || 0) + breadMade;
      }
    }


    // Weinproduktion: Weinberge teilen das lokale Wasser über die Fair-Share-Zuteilung.
    for (const vineyardKey of ['vineyard','domeVineyard']) {
      const vineyardCount = Math.max(0, Number(bld[vineyardKey]) || 0);
      if (!vineyardCount || id === 'sun' || !hasPlanetSurface(id)) continue;
      const requestedWater = 0.00001 * vineyardCount * delta;
      const consumedWater = Math.min(Math.max(0, Number(storage.water) || 0), requestedWater * waterAllocationFactor);
      if (consumedWater > 0) storage.water = Math.max(0, Number(storage.water || 0) - consumedWater);
      const waterFactor = requestedWater > 0 ? consumedWater / requestedWater : 0;
      const grapesMade = 0.003 * vineyardCount * delta * waterFactor;
      if (grapesMade > 0) storage.grapes = Number(storage.grapes || 0) + grapesMade;
    }

    // Weinfabrik: 0,006 t Trauben/s werden zu 0,004 t Wein/s verarbeitet.
    if (Number(bld.wineFactory || 0) > 0) {
      const factoryCount = Math.max(0, Number(bld.wineFactory) || 0);
      const grapesNeeded = 0.006 * factoryCount * delta;
      const grapesAvailable = Math.max(0, Number(storage.grapes) || 0);
      const productionFactor = grapesNeeded > 0 ? Math.min(1, grapesAvailable / grapesNeeded) : 0;
      if (productionFactor > 0) {
        storage.grapes = Math.max(0, grapesAvailable - grapesNeeded * productionFactor);
        storage.wine = Number(storage.wine || 0) + 0.004 * factoryCount * delta * productionFactor;
      }
    }

    // Elektronikwerk: produziert Computer lokal und ohne Strom-, Arbeiter- oder CO₂-Bedarf.
    if (Number(bld.electronicsWorks || 0) > 0 && id !== 'sun' && hasPlanetSurface(id)) {
      const computersMade = 0.0001 * Math.max(0, Number(bld.electronicsWorks) || 0) * delta;
      if (computersMade > 0) storage.computers = Number(storage.computers || 0) + computersMade;
    }

    // CO₂-Verarbeitung: 0,2 t CO₂/s werden in 0,1 t Kohlenstoff und 0,1 t Sauerstoff umgewandelt.
    if (Number(bld.co2ProcessingPlant || 0) > 0) {
      const availableCO2 = Number(storage.co2 || 0);
      const capacity = 0.2 * Number(bld.co2ProcessingPlant || 0) * delta;
      const processed = Math.min(availableCO2, capacity);
      if (processed > 0) {
        storage.co2 = availableCO2 - processed;
        storage.carbon = Number(storage.carbon || 0) + processed * 0.5;
        storage.oxygen = Number(storage.oxygen || 0) + processed * 0.5;
      }
    }

    // Lithiummine: 0,05 t Lithium/s je Mine.
    // Das Lithium wird direkt vom Planetenvorkommen ins Planetlager abgebaut.
    if (Number(bld.lithiumMine || 0) > 0) {
      const availableLithium = Number(planet.resources.lithium || 0);
      const amountLithium = Math.min(
        availableLithium,
        lithiumProduction(id) * delta
      );
      if (amountLithium > 0) {
        planet.resources.lithium = availableLithium - amountLithium;
        storage.lithium = Number(storage.lithium || 0) + amountLithium;
      }
    }

    // Kupfermine: 0,05 t Kupfererz/s je Mine.
    // Das Kupfererz wird direkt vom Planetenvorkommen ins Planetlager abgebaut.
    if (Number(bld.copperMine || 0) > 0) {
      const availableCopperOre = Number(planet.resources.copperOre || 0);
      const amountCopperOre = Math.min(
        availableCopperOre,
        copperProduction(id) * delta
      );
      if (amountCopperOre > 0) {
        planet.resources.copperOre = availableCopperOre - amountCopperOre;
        storage.copperOre = Number(storage.copperOre || 0) + amountCopperOre;
      }
    }
    if (bld.crudeOilPump > 0) {
      const neededPower = crudeOilElectricityUse(id) * delta;
      const availablePower = electricityProduction(id);
      const powerFactor = getBuildingPowerFactor(id, 'crudeOilPump');
      const availableOil = Number(planet.resources.crudeOil || 0);
      const amount = Math.min(availableOil, crudeOilProduction(id) * delta * powerFactor);
      if (amount > 0) { planet.resources.crudeOil -= amount; storage.crudeOil = Number(storage.crudeOil || 0) + amount; }
    }

    // Rohöl wird auf diesem Planeten proportional auf alle Verbraucher verteilt.
    // Dadurch erhalten Raffinerie, Polymerfabrik und Gummifabrik bei Knappheit denselben Versorgungsanteil.
    const sharedOilAvailable = Math.max(0, Number(storage.crudeOil || 0));
    const refineryCount = Number(bld.refinery || 0);
    const refineryOilNeed = 0.2 * refineryCount * delta;
    const polymerNeededOil = polymerOilUse(id) * delta;
    const rubberNeededOil = rubberOilUse(id) * delta;
    const syntheticGraphiteNeededOil = syntheticGraphiteOilUse(id) * delta;
    const sharedOilNeed = refineryOilNeed + polymerNeededOil + rubberNeededOil + syntheticGraphiteNeededOil;
    const sharedOilFactor = sharedOilNeed > 0 ? Math.min(1, sharedOilAvailable / sharedOilNeed) : 0;

    // Raffinerie: Rohöl aus dem lokalen Oberflächenlager wird in Treibstoff umgewandelt.
    // Treibstoff bleibt ausschließlich im Flüssiglager; ohne freien Tankplatz pausiert die Produktion.
    if (refineryCount > 0) {
      const tankCapacity = Math.max(0, Number(liquidTankCapacity(id, 'surface')) || 0);
      const fuelInTank = Math.max(0, Number(liquidFuelAmount(id, 'surface')) || 0);
      const freeFuelCapacity = Math.max(0, tankCapacity - fuelInTank);
      const fuelOutputCapacity = 0.4 * refineryCount * delta;
      const tankFactor = fuelOutputCapacity > 0 ? Math.min(1, freeFuelCapacity / fuelOutputCapacity) : 0;
      const inputFactor = tankCapacity > 0 && freeFuelCapacity > 0
        ? Math.min(sharedOilFactor, tankFactor)
        : 0;
      if (inputFactor > 0) {
        const oilUsed = refineryOilNeed * inputFactor;
        const fuelProduced = fuelOutputCapacity * inputFactor;
        storage.crudeOil = Math.max(0, Number(storage.crudeOil || 0) - oilUsed);
        const liquidData = ensureLiquidTankData(id);
        liquidData.liquidFuel.surface = Math.min(tankCapacity, fuelInTank + fuelProduced);
      }
    }

    if (bld.steelworks > 0 && storage.iron > 0) {
      const needed = ironUse(id) * delta;
      const used = Math.min(storage.iron, needed);
      storage.iron -= used;
      const steelMade = steelProduction(id) * delta * (needed ? used / needed : 0);
      storage.steel = Number(storage.steel || 0) + steelMade;
      state.tasks.steelProduced = Number(state.tasks.steelProduced || 0) + steelMade;
    }
    // Aluminiumkette: Bauxit -> Aluminiumoxid -> Aluminium.
    if (Number(bld.aluminiumOxideRefinery || 0) > 0) {
      const neededBauxite = 0.5 * Number(bld.aluminiumOxideRefinery) * delta;
      const availableBauxite = Number(storage.bauxite || 0);
      const factor = neededBauxite > 0 ? Math.min(1, availableBauxite / neededBauxite) : 0;
      if (factor > 0) {
        storage.bauxite = Math.max(0, availableBauxite - neededBauxite * factor);
        storage.aluminiumOxide = Number(storage.aluminiumOxide || 0) + 0.25 * Number(bld.aluminiumOxideRefinery) * delta * factor;
      }
    }
    if (Number(bld.aluminiumSmelter || 0) > 0) {
      const neededAluminiumOxide = 0.25 * Number(bld.aluminiumSmelter) * delta;
      const availableAluminiumOxide = Number(storage.aluminiumOxide || 0);
      const factor = neededAluminiumOxide > 0 ? Math.min(1, availableAluminiumOxide / neededAluminiumOxide) : 0;
      if (factor > 0) {
        storage.aluminiumOxide = Math.max(0, availableAluminiumOxide - neededAluminiumOxide * factor);
        storage.aluminium = Number(storage.aluminium || 0) + 0.125 * Number(bld.aluminiumSmelter) * delta * factor;
      }
    }
    // Titanaufbereitung: Titanerz -> aufbereitetes Titan.
    if (Number(bld.titanProcessing || 0) > 0) {
      const needed = 0.2 * Number(bld.titanProcessing) * delta;
      const available = Number(storage.titanOre || 0);
      const factor = needed > 0 ? Math.min(1, available / needed) : 0;
      if (factor > 0) {
        storage.titanOre = Math.max(0, available - needed * factor);
        storage.processedTitan = Number(storage.processedTitan || 0) + 0.1 * Number(bld.titanProcessing) * delta * factor;
      }
    }
    if (Number(bld.titanRefinery || 0) > 0) {
      const needed = 0.1 * Number(bld.titanRefinery) * delta;
      const available = Number(storage.processedTitan || 0);
      const factor = needed > 0 ? Math.min(1, available / needed) : 0;
      if (factor > 0) {
        storage.processedTitan = Math.max(0, available - needed * factor);
        storage.titanium = Number(storage.titanium || 0) + 0.05 * Number(bld.titanRefinery) * delta * factor;
      }
    }

    // Polymer- und Gummifabrik verwenden ihren proportional zugeteilten Rohölanteil.
    if (Number(bld.polymerFactory || 0) > 0 && polymerNeededOil > 0) {
      const oilUsed = polymerNeededOil * sharedOilFactor;
      storage.crudeOil = Math.max(0, Number(storage.crudeOil || 0) - oilUsed);
      storage.polymers = Number(storage.polymers || 0) + polymerProduction(id) * delta * sharedOilFactor;
    }

    if (Number(bld.rubberFactory || 0) > 0 && rubberNeededOil > 0) {
      const oilUsed = rubberNeededOil * sharedOilFactor;
      storage.crudeOil = Math.max(0, Number(storage.crudeOil || 0) - oilUsed);
      storage.rubber = Number(storage.rubber || 0) + rubberProduction(id) * delta * sharedOilFactor;
    }

    // Synthetische Graphitproduktion: Rohöl aus dem lokalen Lager wird mit Strom zu Graphit verarbeitet.
    // Importiertes Rohöl aus Raketen funktioniert genauso wie lokal gefördertes Rohöl.
    if (Number(bld.syntheticGraphitePlant || 0) > 0 && syntheticGraphiteNeededOil > 0) {
      const powerFactor = getBuildingPowerFactor(id, 'syntheticGraphitePlant');
      const factor = Math.min(sharedOilFactor, powerFactor);
      const oilUsed = syntheticGraphiteNeededOil * factor;
      storage.crudeOil = Math.max(0, Number(storage.crudeOil || 0) - oilUsed);
      storage.graphite = Number(storage.graphite || 0) + 0.05 * Number(bld.syntheticGraphitePlant) * delta * factor;
    }

    // Kunststofffabrik: verarbeitet lokal gelagertes Gummi zu Kunststoff.
    // Bei Gummimangel wird die Produktion proportional gedrosselt.
    if (Number(bld.plasticFactory || 0) > 0) {
      const neededRubber = plasticRubberUse(id) * delta;
      const availableRubber = Number(storage.rubber || 0);
      const factor = neededRubber > 0 ? Math.min(1, availableRubber / neededRubber) : 0;
      if (factor > 0) {
        storage.rubber = Math.max(0, availableRubber - neededRubber * factor);
        storage.plastics = Number(storage.plastics || 0) + plasticProduction(id) * delta * factor;
      }
    }

    // Lithium-Batteriefabrik: eigenständiges Produkt, lokale Inputs und lokale Lagerung.
    const batteryFactories = Number(bld.lithiumBatteryFactory || 0);
    const poweredBatteryFactories = batteryFactories * getBuildingPowerFactor(id, 'lithiumBatteryFactory');
    if (poweredBatteryFactories > 0 && delta > 0) {
      const inputs = [
        ['lithium', poweredBatteryFactories * 0.08],
        ['copper', poweredBatteryFactories * 0.04],
        ['plastics', poweredBatteryFactories * 0.02],
        ['electronics', poweredBatteryFactories * 0.01],
        ['graphite', poweredBatteryFactories * 0.01]
      ];
      const factor = inputs.reduce((current, [key, rate]) => {
        const needed = rate * delta;
        return needed > 0 ? Math.min(current, Math.max(0, Number(storage[key] || 0)) / needed) : current;
      }, 1);
      if (factor > 0) {
        inputs.forEach(([key, rate]) => { storage[key] = Math.max(0, Number(storage[key] || 0) - rate * delta * factor); });
        storage.lithiumBatteries = Number(storage.lithiumBatteries || 0) + poweredBatteryFactories * 0.005 * delta * factor;
      }
    }

    // Fahrzeugfabrik: Strommangel drosselt Verbrauch und Produktion proportional.
    const vehicleFactories = vehicleFactoryCount(id);
    const poweredVehicleFactories = vehicleFactories * getBuildingPowerFactor(id, 'vehicleFactory');
    if (poweredVehicleFactories > 0 && delta > 0) {
      const inputs = [
        ['steel', poweredVehicleFactories * 0.1],
        ['plastics', poweredVehicleFactories * 0.1],
        ['rubber', poweredVehicleFactories * 0.05],
        ['glass', poweredVehicleFactories * 0.3],
        ['chips', poweredVehicleFactories * 0.2]
      ];
      const factor = inputs.reduce((current, [key, rate]) => {
        const needed = rate * delta;
        return needed > 0 ? Math.min(current, Math.max(0, Number(storage[key] || 0)) / needed) : current;
      }, 1);
      if (factor > 0) {
        inputs.forEach(([key, rate]) => { storage[key] = Math.max(0, Number(storage[key] || 0) - rate * delta * factor); });
        storage.vehicles = Number(storage.vehicles || 0) + poweredVehicleFactories * 0.003 * delta * factor;
      }
    }

    if (bld.coalPowerPlant > 0) {
      const neededCoal = coalPowerUse(id) * delta;
      const usedCoal = Math.min(Number(storage.coal || 0), neededCoal);
      storage.coal = Number(storage.coal || 0) - usedCoal;
    }
    if (bld.copperSmelter > 0) {
      const neededCopperOre = copperSmeltingUse(id) * delta;
      const availableCopperOre = Number(storage.copperOre || 0);
      const usedCopperOre = Math.min(availableCopperOre, neededCopperOre);
      if (usedCopperOre > 0 && neededCopperOre > 0) {
        storage.copperOre = availableCopperOre - usedCopperOre;
        storage.copper = Number(storage.copper || 0) + copperSmeltingProduction(id) * delta * (usedCopperOre / neededCopperOre);
      }
    }
    if (bld.lithiumRefinery > 0) {
      const neededLithium = lithiumRefineryLithiumUse(id) * delta;
      const neededCopper = lithiumRefineryCopperUse(id) * delta;
      const availableLithium = Number(storage.lithium || 0);
      const availableCopper = Number(storage.copper || 0);
      const lithiumFactor = neededLithium > 0 ? Math.min(1, availableLithium / neededLithium) : 0;
      const copperFactor = neededCopper > 0 ? copperAllocationFactor : 0;
      const factor = Math.min(lithiumFactor, copperFactor);
      if (factor > 0) {
        storage.lithium = availableLithium - neededLithium * factor;
        storage.copper = availableCopper - neededCopper * factor;
        storage.batteries = Number(storage.batteries || 0) + batteryProduction(id) * delta * factor;
      }
    }
    // Baustofffabrik: 0,20 t Stein/s je Fabrik -> 0,15 t Baustoffe/s je Fabrik.
    // Es wird nur tatsächlich abgebauter Stein aus dem Planetenlager verbraucht.
    if (Number(bld.buildingMaterialsFactory || 0) > 0) {
      const neededStone = buildingMaterialsStoneUse(id) * delta;
      const availableStone = Number(storage.stone || 0);
      const factor = neededStone > 0 ? Math.min(1, availableStone / neededStone) : 0;

      if (factor > 0) {
        const usedStone = neededStone * factor;
        const producedMaterials = buildingMaterialsProduction(id) * delta * factor;
        storage.stone = Math.max(0, availableStone - usedStone);
        storage.buildingMaterials = Number(storage.buildingMaterials || 0) + producedMaterials;
      }
    }
    if (bld.glassFactory > 0) {
      const neededSilicon = glassFactorySiliconUse(id) * delta;
      const neededStone = glassFactoryStoneUse(id) * delta;
      const availableSilicon = Number(storage.silicon || 0);
      const availableStone = Number(storage.stone || 0);
      const siliconFactor = neededSilicon > 0 ? Math.min(1, availableSilicon / neededSilicon) : 0;
      const stoneFactor = neededStone > 0 ? Math.min(1, availableStone / neededStone) : 0;
      const factor = Math.min(siliconFactor, stoneFactor);
      if (factor > 0) {
        storage.silicon = availableSilicon - neededSilicon * factor;
        storage.stone = availableStone - neededStone * factor;
        storage.glass = Number(storage.glass || 0) + glassProduction(id) * delta * factor;
      }
    }
    if (bld.machineFactory > 0) {
      const neededSteel = machineFactorySteelUse(id) * delta;
      const neededCopper = machineFactoryCopperUse(id) * delta;
      const availableSteel = Number(storage.steel || 0);
      const availableCopper = Number(storage.copper || 0);
      const steelFactor = neededSteel > 0 ? Math.min(1, availableSteel / neededSteel) : 0;
      const copperFactor = neededCopper > 0 ? copperAllocationFactor : 0;
      const factor = Math.min(steelFactor, copperFactor);
      if (factor > 0) {
        storage.steel = availableSteel - neededSteel * factor;
        storage.copper = availableCopper - neededCopper * factor;
        storage.machines = Number(storage.machines || 0) + machineProduction(id) * delta * factor;
      }
    }
    if (Number(bld.uraniumProcessingPlant || 0) > 0) {
      const neededUranium = processedUraniumUraniumUse(id) * delta;
      const availableUranium = Number(storage.uranium || 0);
      const factor = neededUranium > 0 ? Math.min(1, availableUranium / neededUranium) : 0;
      if (factor > 0) {
        storage.uranium = availableUranium - neededUranium * factor;
        storage.processedUranium = Number(storage.processedUranium || 0) + processedUraniumProduction(id) * delta * factor;
      }
    }
    if (Number(bld.nuclearFuelPlant || 0) > 0) {
      const neededProcessed = nuclearFuelProcessedUraniumUse(id) * delta;
      const availableProcessed = Number(storage.processedUranium || 0);
      const factor = neededProcessed > 0 ? Math.min(1, availableProcessed / neededProcessed) : 0;
      if (factor > 0) {
        storage.processedUranium = availableProcessed - neededProcessed * factor;
        storage.nuclearFuel = Number(storage.nuclearFuel || 0) + nuclearFuelProduction(id) * delta * factor;
      }
    }

    if (bld.chipFactory > 0) {
      const neededLithium = chipFactoryLithiumUse(id) * delta;
      const neededCopper = chipFactoryCopperUse(id) * delta;
      const availableLithium = Number(storage.lithium || 0);
      const availableCopper = Number(storage.copper || 0);
      const lithiumFactor = neededLithium > 0 ? Math.min(1, availableLithium / neededLithium) : 0;
      const copperFactor = neededCopper > 0 ? copperAllocationFactor : 0;
      const factor = Math.min(lithiumFactor, copperFactor);
      if (factor > 0) {
        storage.lithium = availableLithium - neededLithium * factor;
        storage.copper = availableCopper - neededCopper * factor;
        storage.chips = Number(storage.chips || 0) + chipProduction(id) * delta * factor;
      }
    }

    // Elektronikfabrik: Kupfer, Chips und Lithium werden zu Elektronik verarbeitet.
    if (Number(bld.electronicsFactory || 0) > 0) {
      const neededCopper = electronicsFactoryCopperUse(id) * delta;
      const neededChips = electronicsFactoryChipUse(id) * delta;
      const neededLithium = electronicsFactoryLithiumUse(id) * delta;
      const availableCopper = Number(storage.copper || 0);
      const availableChips = Number(storage.chips || 0);
      const availableLithium = Number(storage.lithium || 0);
      const copperFactor = neededCopper > 0 ? copperAllocationFactor : 0;
      const chipsFactor = neededChips > 0 ? Math.min(1, availableChips / neededChips) : 0;
      const lithiumFactor = neededLithium > 0 ? Math.min(1, availableLithium / neededLithium) : 0;
      const factor = Math.min(copperFactor, chipsFactor, lithiumFactor);
      if (factor > 0) {
        storage.copper = Math.max(0, availableCopper - neededCopper * factor);
        storage.chips = Math.max(0, availableChips - neededChips * factor);
        storage.lithium = Math.max(0, availableLithium - neededLithium * factor);
        storage.electronics = Number(storage.electronics || 0) + electronicsProduction(id) * delta * factor;
      }
    }

    if (bld.nuclearReactorII > 0) {
      const required = Number(bld.nuclearReactorII || 0) * 0.0001 * delta;
      const available = Number(storage.uranium || 0);
      const factor = required > 0 ? Math.min(1, available / required) : 0;
      if (factor > 0) {
        storage.uranium = Math.max(0, available - required * factor);
        const capacity = radioactiveStorageCapacity(id, 'surface');
        const used = radioactiveStoredAmount(storage);
        const free = Math.max(0, capacity - used);
        storage.plutonium = Number(storage.plutonium || 0) + Math.min(free, Number(bld.nuclearReactorII || 0) * 0.00008 * delta * factor);
      }
    }

    if (bld.nuclearReactor > 0) {
      const neededFuel = nuclearReactorNuclearFuelUse(id) * delta;
      const availableFuel = Number(storage.nuclearFuel || 0);
      const factor = neededFuel > 0 ? Math.min(1, availableFuel / neededFuel) : 0;
      if (factor > 0) {
        storage.nuclearFuel = availableFuel - neededFuel * factor;
      }
    }

    if (bld.fusionReactor > 0) {
      const neededHelium3 = fusionHelium3Use(id) * delta;
      const availableHelium3 = Number(storage.helium3 || 0);
      const usedHelium3 = Math.min(availableHelium3, neededHelium3);
      // Strom ist ein Produktionswert wie beim bestehenden Kohlekraftwerk;
      // Helium-3 wird nur dann verbraucht, wenn es tatsächlich vorhanden ist.
      if (usedHelium3 > 0) {
        storage.helium3 = availableHelium3 - usedHelium3;
      }
    }
  });

  // Luxusgüterverbrauch und Bevölkerungswachstum werden nach der lokalen Produktion verarbeitet.
  // Jedes Habitat kostet 88 GD pro Ingame-Stunde.
  Object.keys(bodies).forEach(id => {
    if (id === 'sun') return;
    processColonists(id, delta);
    processFreePopulation(id, delta);
    if (globalThis.SolarFrontierRecruitment && typeof globalThis.SolarFrontierRecruitment.process === 'function') {
      globalThis.SolarFrontierRecruitment.process(id, delta, now);
    }
    const habitatCount = Math.max(0, Number(getBuildingsOnPlanet(id).habitat) || 0);
    const upkeepDue = habitatCount * (88 / 3600) * delta;
    if (upkeepDue > 0) {
      const balance = Math.max(0, Number(state.gunniDollar) || 0);
      const paid = Math.min(balance, upkeepDue);
      state.gunniDollar = balance - paid;
      if (paid > 0) recordCompanyFinance('expense', paid, 'Habitat-Unterhalt', false);
    }
  });

  // Das Lager der Erde ist gleichzeitig das Spieler-/Hauptlager.
  updateOutposts(now); renderConstructionQueue();
  updateRocketFactoryConstruction(now);
  updateRockets(now);
  updateOrbitMissions(gameNow());
  // Forschungspunkte werden durch das Forschungslabor auf der Erde erzeugt.
  const researchPointsDelta = researchPointProduction() * delta;
  if (researchPointsDelta > 0) {
    state.research.points = Number(state.research.points || 0) + researchPointsDelta;
  }

  updateResearch(now);
  updateMobileMiners(now);
  updateAtomReactorRuntime(delta);
  taskProgressUpdate();

  // Forschungs-Timer sichtbar und synchron im Sekundenrhythmus aktualisieren.
  if (!updateResources.lastResearchUiUpdate || now - updateResources.lastResearchUiUpdate >= 250) {
    const researchPanel = document.querySelector('#research-panel');
    const asteroidPanel = document.querySelector('#asteroids-panel');
    if (asteroidPanel && !asteroidPanel.hidden) updateAsteroidPanelLive();
    if (!updateResources.lastHeadquartersUiUpdate || now - updateResources.lastHeadquartersUiUpdate >= 1000) {
      updateResources.lastHeadquartersUiUpdate = now;
      const headquartersPanel = document.querySelector('#company-headquarters-panel');
      if (headquartersPanel && !headquartersPanel.hidden) renderCompanyHeadquarters();
    }
    if (researchPanel && !researchPanel.hidden && (state.research?.active || state.research?.orders?.active || state.research?.orders?.completed?.skyObservation)) {
      updateResources.lastResearchUiUpdate = now;
      renderResearch();
    }
  }

  // Alle 5 Sekunden werden die aktuellen Lagerstände, Gebäude,
  // Forschungspunkte und laufenden Spielzustände automatisch gespeichert.
  // Die Produktion selbst läuft weiterhin kontinuierlich über requestAnimationFrame.
  const realNowForSave = performance.now();
  if (!updateResources.lastStorageSyncReal || realNowForSave - updateResources.lastStorageSyncReal >= 5000) {
    updateResources.lastStorageSyncReal = realNowForSave;
    saveGame(false);
  }

  // Wichtig: Während des laufenden Spiels NICHT ständig renderInfo()/renderSystem()
  // aufrufen. Das würde das scrollbare Gebäudemenü jede Sekunde neu erzeugen
  // und auf dem Handy wieder nach oben springen lassen.
  // Die Rohstoffanzeige oben wird direkt aus dem aktuellen Planetlager aktualisiert.
  // Dadurch bleibt sie synchron, auch wenn die Produktionswerte schneller steigen
  // als ein kompletter UI-Renderzyklus.
  refreshTopResourceValues();
  refreshPlanetDepositValues();
  // Die untere Lageransicht wird gezielt einmal pro Sekunde aktualisiert,
  // ohne renderInfo() aufzurufen oder das gesamte Planetenmenü neu aufzubauen.
  const realNowForStorageUi = performance.now();
  if (!updateResources.lastStorageUiUpdate || realNowForStorageUi - updateResources.lastStorageUiUpdate >= 1000) {
    updateResources.lastStorageUiUpdate = realNowForStorageUi;
    refreshPlanetStorageDisplay();
  }


  // Raketen werden unabhängig vom restlichen UI animiert, damit der Flugweg
  // zwischen Startplanet und Zielorbit auf dem Sonnensystem sichtbar bleibt.
  updateRocketVisuals(now);
  refreshColonistsPanelLive();
  if (!updateResources.lastClockUiUpdate || now - updateResources.lastClockUiUpdate >= 200) {
    updateResources.lastClockUiUpdate = now;
    updateGameClockDisplay(now);
  }

  requestAnimationFrame(updateResources);
}


