'use strict';

// Paired devices use a relay. The static prototype can also be tried in two tabs on one origin.
window.phoneFolder = (() => {
  const validKey = value => /^[a-f0-9]{32}$/.test(value || '');
  function randomId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2,'0')).join('');
  }
  function key() {
    const invitation = new URLSearchParams(location.search).get('folder');
    if (validKey(invitation)) return invitation;
    if (validKey(window.outermindPhoneDemo?.folder)) return window.outermindPhoneDemo.folder;
    const saved = localStorage.getItem('outermind-phone-folder');
    if (validKey(saved)) return saved;
    const id = randomId();
    localStorage.setItem('outermind-phone-folder', id);
    return id;
  }
  async function access(records) {
    const folder = key();
    const relay = window.outermindPhoneDemo?.relay;
    if (relay) {
      const response = await fetch(new URL(folder, relay), records
        ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(records), signal:AbortSignal.timeout(10000)}
        : {cache:'no-store', signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error('Phone folder unavailable');
      return response.json();
    }
    const prefix = 'outermind-inbox:' + folder + ':';
    if (records) {
      for (const item of records) localStorage.setItem(prefix + item.id, JSON.stringify(item));
      return;
    }
    return Object.keys(localStorage).filter(k => k.startsWith(prefix))
      .map(k => JSON.parse(localStorage.getItem(k))).sort((a,b) => b.savedAt.localeCompare(a.savedAt));
  }
  return {key, randomId, list:() => access(), put:records => access(records)};
})();
