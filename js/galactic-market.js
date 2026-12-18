/* Solar Frontier: Origins – Galaktischer Spielermarkt */
(function (global) {
  'use strict';
  const TABLE = 'sfo_galactic_market_offers';
  const $ = id => document.getElementById(id);
  let client = null, busy = false, mode = 'sell', offers = [];
  const money = n => `${Number(n || 0).toLocaleString('de-DE',{maximumFractionDigits:2})} GünniDolla`;
  const amount = n => Number(n || 0).toLocaleString('de-DE',{maximumFractionDigits:3});
  const unit = key => MARKET_RESOURCES[key]?.unit || (['water','crudeOil','liquidFuel'].includes(key) ? 'L' : 't');
  function profile(){ return global.SFOGuestProfile?.getProfile?.() || null; }
  function ready(){ const p=profile(); if(!p?.playerId || !p?.companyName) throw new Error('Bitte zuerst einen Unternehmensnamen im Spielerprofil festlegen.'); return p; }
  function sb(){ if(client)return client; if(!global.SFOCloud?.getRealtimeClient) throw new Error('Supabase ist nicht verfügbar.'); client=global.SFOCloud.getRealtimeClient(); return client; }
  function context(){
    const planet = state.selected || 'earth';
    const storage = getLocationStorage(planet, state.viewMode === 'orbit' ? 'orbit' : 'surface');
    const keys = (typeof sfoGetResourceRegistry === 'function' ? sfoGetResourceRegistry() : Object.keys(MARKET_RESOURCES)).filter(k => resourceNames[k] || MARKET_RESOURCES[k]);
    return {planet,storage,keys};
  }
  function setStatus(msg,error=false){ const e=$('galactic-market-status'); if(e){e.textContent=msg;e.classList.toggle('is-error',error);} }
  function showMarketPopup(message, error=false){
    let popup=$('galactic-market-feedback');
    if(!popup){
      popup=document.createElement('div');
      popup.id='galactic-market-feedback';
      popup.setAttribute('role','alert');
      popup.setAttribute('aria-live','assertive');
      Object.assign(popup.style,{
        position:'fixed',left:'50%',top:'18px',transform:'translateX(-50%)',
        zIndex:'100000',maxWidth:'min(92vw,440px)',width:'max-content',
        padding:'14px 20px',borderRadius:'12px',fontWeight:'700',
        fontSize:'15px',lineHeight:'1.4',textAlign:'center',
        boxShadow:'0 8px 28px rgba(0,0,0,.35)',border:'1px solid rgba(255,255,255,.25)'
      });
      document.body.appendChild(popup);
    }
    popup.textContent=(error?'✖ ':'✔ ')+message;
    popup.style.background=error?'#a92323':'#187a3c';
    popup.style.color='#fff';
    popup.style.display='block';
    if(popup._hideTimer)clearTimeout(popup._hideTimer);
    popup._hideTimer=setTimeout(()=>{popup.style.display='none';},6500);
  }
  function errorMessage(err){
    if(!err)return 'Unbekannter Fehler.';
    const parts=[err.message,err.details,err.hint,err.code].filter(Boolean);
    return parts.length?parts.join(' – '):String(err);
  }
  function isOwnOffer(o){ const p=profile(); if(!p)return false; const idMatch=String(o.player_id||'')===String(p.playerId||''); const companyMatch=String(o.company_name||'').trim().toLocaleLowerCase('de-DE')===String(p.companyName||'').trim().toLocaleLowerCase('de-DE'); return idMatch||companyMatch; }
  function fmtOffer(o){ const label=resourceNames[o.resource_key]||o.resource_key; const own=isOwnOffer(o); return `<article class="galactic-offer"><div class="galactic-offer-top"><strong>${o.side==='sell'?'🟢 Verkauf':'🔎 Kaufgesuch'} · ${resourceIcons[o.resource_key]||'📦'} ${label}</strong><span>${amount(o.amount_remaining)} ${unit(o.resource_key)}</span></div><div class="galactic-offer-meta"><span>${escapeHtml(o.company_name||'Unbekanntes Unternehmen')}</span><strong>${money(o.unit_price)} / t</strong></div><div class="galactic-offer-actions">${own?'':`<input type="text" inputmode="decimal" autocomplete="off" value="${Math.min(10,Number(o.amount_remaining))}" aria-label="Handelsmenge" data-qty="${o.id}"><button type="button" data-fill="${o.id}">${o.side==='sell'?'Kaufen':'Verkauf erfüllen'}</button>`}${own?`<button type="button" class="secondary" data-share-chat="${o.id}">💬 Einmalig im Chat posten</button><button type="button" class="secondary" data-cancel="${o.id}">Abbrechen</button>`:''}</div></article>`; }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function load(){
    const {data,error}=await sb().from(TABLE).select('*').eq('status','active').gt('amount_remaining',0).order('created_at',{ascending:false}).limit(150);
    if(error)throw error; offers=data||[]; renderOffers();
  }
  function renderOffers(){ const list=$('galactic-market-offers'); if(!list)return; const filter=$('galactic-market-filter')?.value||'all'; const filtered=offers.filter(o=>filter==='all'||o.side===filter); list.innerHTML=filtered.length?filtered.map(fmtOffer).join(''):'<p class="hint">Aktuell gibt es keine passenden Angebote.</p>'; }
  function render(){
    const panel=$('galactic-market-content'); if(!panel)return;
    const {keys}=context(); const opts=keys.map(k=>`<option value="${k}">${resourceIcons[k]||'📦'} ${resourceNames[k]||k}</option>`).join('');
    const p=profile(); const own=offers.filter(o=>isOwnOffer(o)).length;
    panel.innerHTML=`<div class="galactic-market-summary"><div><span>Deine aktiven Angebote</span><strong>${own} / 4</strong></div><div><span>Handelsort</span><strong>${escapeHtml(bodies[state.selected]?.name||state.selected||'Erde')} · ${state.viewMode==='orbit'?'Orbit':'Oberfläche'}</strong></div></div>
      <div class="galactic-market-create"><h3>Neues Angebot einstellen</h3><div class="galactic-market-kind"><button type="button" data-kind="sell" class="${mode==='sell'?'active':''}">📦 Verkaufen</button><button type="button" data-kind="buy" class="${mode==='buy'?'active':''}">🔎 Suchen</button></div>
      <label>Ressource<select id="galactic-resource">${opts}</select></label><div class="galactic-market-fields"><label>Menge (<span id="galactic-unit">t</span>)<input id="galactic-amount" type="number" min="0.001" step="0.001" value="100"></label><label>Preis pro Tonne (GD)<input id="galactic-price" type="number" min="0.0001" step="0.01" value="2"></label></div><button id="galactic-create" type="button" ${own>=4?'disabled':''}>${mode==='sell'?'Verkaufsangebot einstellen':'Kaufgesuch veröffentlichen'}</button><p class="hint">Maximal 4 aktive Angebote pro Spieler – ausschließlich im Galaktischen Markt. Preise sind frei wählbar.</p></div>
      <h3>Aktuelle Angebote</h3><label>Anzeige<select id="galactic-market-filter"><option value="all">Alle Angebote</option><option value="sell">Verkaufsangebote</option><option value="buy">Kaufgesuche</option></select></label><div id="galactic-market-offers"></div><p id="galactic-market-status" class="market-status" role="status">Verbinde mit dem Galaktischen Markt …</p>`;
    renderOffers();
    panel.querySelectorAll('[data-kind]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.kind;render();}));
    $('galactic-market-filter').addEventListener('change',renderOffers);
    $('galactic-resource').addEventListener('change',()=>{$('galactic-unit').textContent=unit($('galactic-resource').value);});
    $('galactic-unit').textContent=unit($('galactic-resource').value);
    $('galactic-create').addEventListener('click',async()=>{
      const button=$('galactic-create');
      if(button)button.disabled=true;
      try{
        await createOffer();
        showMarketPopup('Angebot erfolgreich eingestellt!',false);
      }catch(err){
        const message=errorMessage(err);
        setStatus(message,true);
        showMarketPopup('Angebot nicht eingestellt: '+message,true);
      }finally{
        const current=$('galactic-create');
        if(current)current.disabled=offers.filter(o=>isOwnOffer(o)).length>=4;
      }
    });
    panel.addEventListener('click',async e=>{const fill=e.target.closest('[data-fill]');const cancel=e.target.closest('[data-cancel]');const share=e.target.closest('[data-share-chat]');try{if(fill)await fillOffer(fill.dataset.fill);if(cancel)await cancelOffer(cancel.dataset.cancel);if(share){const offer=offers.find(o=>String(o.id)===String(share.dataset.shareChat));if(!offer)throw new Error('Marktangebot nicht mehr verfügbar.');share.disabled=true;try{if(!global.SFOGlobalChat?.postMarketOffer)throw new Error('Chat-Funktion ist nicht verfügbar.');await global.SFOGlobalChat.postMarketOffer(offer);setStatus('Angebot einmalig im globalen Chat gepostet.');}catch(err){share.disabled=false;throw err;}}}catch(err){setStatus(err.message||'Aktion fehlgeschlagen.',true);}});
  }
  async function createOffer(){
    if(busy)return; busy=true;
    setStatus('Angebot wird eingestellt …');
    let reserved=0, resource='', storage=null, player=null, committed=false;
    try{
      player=ready(); const c=context(); storage=c.storage; resource=$('galactic-resource').value;
      const qty=Number($('galactic-amount').value), price=Number($('galactic-price').value);
      if(!Number.isFinite(qty)||qty<=0||!Number.isFinite(price)||price<=0)throw new Error('Bitte Menge und Preis größer 0 eingeben.');
      const {count,error:countError}=await sb().from(TABLE).select('id',{count:'exact',head:true}).eq('player_id',player.playerId).eq('status','active');
      if(countError)throw countError; if((count||0)>=4)throw new Error('Du hast bereits 4 aktive Angebote im Galaktischen Markt.');
      if(mode==='sell'){ if(Number(storage[resource]||0)<qty)throw new Error('Nicht genügend Bestand im ausgewählten Lager.'); storage[resource]=Number(storage[resource]||0)-qty; reserved=qty; }
      else { const total=qty*price; if(Number(state.gunniDollar||0)<total)throw new Error('Nicht genügend GünniDollar für dieses Kaufgesuch.'); state.gunniDollar=Number(state.gunniDollar||0)-total; reserved=total; }
      saveGame(false);
      const {error}=await sb().rpc('sfo_galactic_market_create',{p_player_id:player.playerId,p_company_name:player.companyName,p_side:mode,p_resource_key:resource,p_quantity:qty,p_unit_price:price,p_planet_id:c.planet,p_storage_mode:state.viewMode==='orbit'?'orbit':'surface'});
      if(error)throw error; committed=true;
      await load(); render(); setStatus('Angebot eingestellt. Waren bzw. Geld sind reserviert.');
    }catch(err){
      if(reserved>0&&!committed){if(mode==='sell'&&storage)storage[resource]=Number(storage[resource]||0)+reserved;else if(mode==='buy')state.gunniDollar=Number(state.gunniDollar||0)+reserved;saveGame(false);} throw err;
    }finally{busy=false;}
  }
  async function fillOffer(id){
    if(busy)return;busy=true;
    try{
      const player=ready(), offer=offers.find(o=>String(o.id)===String(id));if(!offer)throw new Error('Angebot nicht mehr verfügbar.');if(isOwnOffer(offer))throw new Error('Du kannst dein eigenes Angebot nicht erfüllen.');
      const card=document.querySelector(`[data-fill="${CSS.escape(String(id))}"]`)?.closest('.galactic-offer');const input=card?.querySelector('[data-qty]');const raw=String(input?.value??'').trim().replace(/\s/g,'').replace(',','.');const qty=raw===''?NaN:Number(raw);if(!Number.isFinite(qty)||qty<=0||qty>Number(offer.amount_remaining)+1e-9)throw new Error(`Ungültige Handelsmenge. Bitte eine Menge zwischen 0,001 und ${amount(offer.amount_remaining)} ${unit(offer.resource_key)} eingeben.`);
      const c=context(), total=qty*Number(offer.unit_price);
      if(offer.side==='sell'){
        if(Number(state.gunniDollar||0)<total)throw new Error('Nicht genügend GünniDollar.');
        const {data,error}=await sb().rpc('sfo_galactic_market_fill',{p_offer_id:id,p_player_id:player.playerId,p_company_name:player.companyName,p_quantity:qty});if(error)throw error;
        state.gunniDollar=Number(state.gunniDollar||0)-total;
      }else{
        if(Number(c.storage[offer.resource_key]||0)<qty)throw new Error('Nicht genügend Ware im ausgewählten Lager.');
        const {data,error}=await sb().rpc('sfo_galactic_market_fill',{p_offer_id:id,p_player_id:player.playerId,p_company_name:player.companyName,p_quantity:qty});if(error)throw error;
        c.storage[offer.resource_key]=Number(c.storage[offer.resource_key]||0)-qty;
      }
      saveGame(false);setStatus('Handel erfolgreich abgeschlossen.');await claimPayouts();await claimDeliveries();await load();render();
    }finally{busy=false;}
  }
  async function cancelOffer(id){
    if(busy)return;busy=true;
    try{
      const player=ready(),{data,error}=await sb().rpc('sfo_galactic_market_cancel',{p_offer_id:id,p_player_id:player.playerId});if(error)throw error;
      const result=Array.isArray(data)?data[0]:data;if(!result)throw new Error('Angebot konnte nicht abgebrochen werden.');
      const c=context();if(result.side==='sell')getLocationStorage(result.planet_id||c.planet,result.storage_mode||'surface')[result.resource_key]=Number(getLocationStorage(result.planet_id||c.planet,result.storage_mode||'surface')[result.resource_key]||0)+Number(result.amount_returned||0);else state.gunniDollar=Number(state.gunniDollar||0)+Number(result.money_returned||0);
      saveGame(false);setStatus('Angebot abgebrochen. Reservierte Waren bzw. Geld wurden zurückgebucht.');await load();render();
    }finally{busy=false;}
  }
  async function claimDeliveries(){
    const p=profile();if(!p?.playerId)return;
    const {data,error}=await sb().rpc('sfo_galactic_market_claim_deliveries',{p_player_id:p.playerId});if(error)throw error;
    const c=context();(data||[]).forEach(row=>{c.storage[row.resource_key]=Number(c.storage[row.resource_key]||0)+Number(row.amount||0);});
    if((data||[]).length)saveGame(false);
  }
  async function claimPayouts(){
    const p=profile();if(!p?.playerId)return;
    const {data,error}=await sb().rpc('sfo_galactic_market_claim_payouts',{p_player_id:p.playerId});if(error)throw error;
    const total=(data||[]).reduce((sum,row)=>sum+Number(row.amount||0),0);if(total>0){state.gunniDollar=Number(state.gunniDollar||0)+total;saveGame(false);setStatus(`${money(total)} aus dem Galaktischen Markt gutgeschrieben.`);}
  }
  async function open(){try{ready();await claimPayouts();await claimDeliveries();await load();render();setStatus('Mit dem Galaktischen Markt verbunden.');}catch(e){setStatus(e.message||'Galaktischer Markt nicht erreichbar.',true);}}
  function boot(){
    const switcher=$('galactic-market-tab');switcher?.addEventListener('click',()=>{document.querySelectorAll('.market-mode-switch button').forEach(b=>b.classList.remove('active'));switcher.classList.add('active');$('market-content').hidden=true;$('ai-exchange-content').hidden=true;$('galactic-market-content').hidden=false;open();});
    $('normal-market-tab')?.addEventListener('click',()=>{ $('galactic-market-content').hidden=true; });
    $('ai-exchange-tab')?.addEventListener('click',()=>{ $('galactic-market-content').hidden=true; });
    $('market-button')?.addEventListener('click',()=>{if(!$('market-panel').hidden&&$('galactic-market-content')&&!$('galactic-market-content').hidden)open();});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(window);
