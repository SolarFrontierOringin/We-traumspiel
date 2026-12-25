/* Solar Frontier: Origins – Gast-Unternehmensprofil ohne Online-Anmeldung.
 * Die UUID ist eine lokale Gast-Identität und wird später mit einem Konto verknüpft.
 */
(function (global) {
  'use strict';
  const STORAGE_KEY = 'sfo_guest_profile_v1';
  const NAME_MIN = 3;
  const NAME_MAX = 32;
  let profile = null;
  let busy = false;
  let registrationPromise = null;
  let serverRegistered = false;
  const $ = id => global.document.getElementById(id);

  function getClient() {
    if (!global.SFOCloud || typeof global.SFOCloud.getRealtimeClient !== 'function') {
      throw new Error('Online-Dienst ist derzeit nicht erreichbar.');
    }
    return global.SFOCloud.getRealtimeClient();
  }
  function newId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') return global.crypto.randomUUID();
    throw new Error('Dieses Gerät kann keine sichere Spieler-ID erstellen. Bitte öffne das Spiel über HTTPS.');
  }
  function readProfile() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(parsed.playerId)) return parsed;
      }
    } catch (error) { console.warn('Gastprofil konnte nicht gelesen werden:', error); }
    profile = { playerId: newId(), companyName: '', createdAt: new Date().toISOString() };
    persist();
    return profile;
  }
  function persist() { global.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile)); }
  function validateName(value) {
    const name = String(value || '').trim().replace(/\s+/g, ' ');
    if (name.length < NAME_MIN || name.length > NAME_MAX) throw new Error(`Der Unternehmensname muss ${NAME_MIN} bis ${NAME_MAX} Zeichen lang sein.`);
    if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(name)) throw new Error('Erlaubt sind Buchstaben, Zahlen, Leerzeichen, Punkt, Bindestrich und Unterstrich.');
    return name;
  }
  function setStatus(message, isError) {
    const node = $('player-profile-name-status');
    if (node) { node.textContent = message; node.classList.toggle('is-error', !!isError); }
  }
  function updateUi() {
    const name = profile && profile.companyName || '';
    const nameNode = $('player-profile-company-name');
    const input = $('player-profile-company-input');
    const idNode = $('player-profile-company-id');
    const saveButton = $('player-profile-company-save');
    if (nameNode) nameNode.textContent = name || 'Unternehmensname noch nicht festgelegt';
    if (input && input !== global.document.activeElement) input.value = name;
    if (idNode) idNode.textContent = profile ? profile.playerId : 'Wird erstellt …';
    if (saveButton) saveButton.disabled = busy;
    global.dispatchEvent(new CustomEvent('sfo:guest-profile-updated', { detail: { ...profile } }));
  }
  async function setCompanyName(value) {
    if (busy && registrationPromise) return registrationPromise;
    if (busy) throw new Error('Die Namensprüfung läuft bereits.');
    const companyName = validateName(value);
    busy = true; updateUi(); setStatus('Unternehmensname wird geprüft …', false);
    registrationPromise = (async () => {
      try {
        const { data, error } = await getClient().rpc('sfo_register_guest_profile', {
          p_player_id: profile.playerId,
          p_company_name: companyName
        });
        if (error) throw error;
        const result = Array.isArray(data) ? data[0] : data;
        if (result && result.error) throw new Error(result.error);
        profile.companyName = result && result.company_name ? result.company_name : companyName;
        profile.createdAt = result && result.created_at ? result.created_at : (profile.createdAt || new Date().toISOString());
        persist();
        serverRegistered = true;
        try { if (typeof state !== 'undefined' && state) { state.companyName = profile.companyName; if (typeof saveGame === 'function') saveGame(false); } } catch (_) {}
        updateUi();
        setStatus('Unternehmen erfolgreich angelegt. Der Name ist jetzt für den Global Chat reserviert.', false);
        return profile;
      } catch (error) {
        serverRegistered = false;
        setStatus(error.message || 'Unternehmensname konnte nicht gespeichert werden.', true);
        throw error;
      } finally {
        busy = false;
        registrationPromise = null;
        updateUi();
      }
    })();
    return registrationPromise;
  }
  async function ensureRegistered() {
    if (!profile) profile = readProfile();
    if (!profile.companyName) {
      try { if (typeof state !== 'undefined' && state && state.companyName) profile.companyName = String(state.companyName).trim(); } catch (_) {}
      if (profile.companyName) persist();
    }
    if (!profile.companyName) throw new Error('Lege zuerst im Spielerprofil deinen Unternehmensnamen fest.');
    if (registrationPromise) return registrationPromise;
    if (serverRegistered) return profile;
    return setCompanyName(profile.companyName);
  }
  function getProfile() { return profile ? { ...profile } : null; }
  function isReady() { return !!(profile && profile.playerId && profile.companyName); }
  function boot() {
    profile = readProfile();
    // Einen bereits gespeicherten Spiel-Unternehmensnamen als Vorschlag übernehmen,
    // aber erst nach explizitem Speichern serverseitig reservieren.
    if (!profile.companyName) {
      try { if (typeof state !== 'undefined' && state && state.companyName) profile.companyName = String(state.companyName).trim(); } catch (_) {}
      if (profile.companyName) persist();
    }
    $('player-profile-company-save')?.addEventListener('click', async () => {
      const input = $('player-profile-company-input');
      try { await setCompanyName(input ? input.value : ''); }
      catch (error) { console.warn('Gast-Unternehmensprofil:', error); }
    });
    updateUi();
    if (profile.companyName) {
      // Bestehende Namen einmalig auf dem Server reservieren/validieren.
      setCompanyName(profile.companyName).catch(error => console.warn('Gastprofil-Synchronisierung:', error));
    }
  }
  global.SFOGuestProfile = Object.freeze({ getProfile, isReady, setCompanyName, ensureRegistered, validateName });
  if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(window);
