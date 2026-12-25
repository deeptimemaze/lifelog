'use strict';
// ---------------------------------------------------------------- sync and backup (Dropbox, encrypted)
// Each device keeps working on its own copy, offline too. Every edit is recorded with its time and device,
// and uploaded as a small file of its own under /changes/<device>/; other devices read those files and keep
// whatever is newer. Two devices never write the same file, so Dropbox never has to choose between them.
// Two edits to the same text (a diary day, a note) keep both texts. Everything in Dropbox is compressed and
// encrypted with your passphrase; Dropbox only sees unreadable files. Lifelog's own Dropbox folder: Apps/Lifelog.
//   /lifelog-key.json         salt and a check, so a device can tell if the passphrase is right (no secrets)
//   /changes/<device>/N.lls   edits
//   /snapshots/<date>.lls     a full copy of your edits, daily (kept 30 days, then monthly for a year)
//   /timeline/days-<t>.lls    the processed Google Timeline, after each import
//   /files/<id>.lls           photos and documents you added
//   /Inbox/                   drop new exports here (not encrypted: you put them there); imported once, then
//   /archive/                 kept here encrypted

const DBX_KEY = localStorage.getItem('lifelog-dbx-key') || 'xaelmc552g4krig';
const DBX_FOLDER = 'Deeptimemaze-Lifelog';   // Dropbox names the app's folder after the app: Dropbox → Apps → <this>
const SYNC_META = ['modeFix', 'visitFix', 'shopFix', 'billFix', 'spendFix', 'nameFix', 'whoFix', 'payerFix', 'noLunch', 'shopGeo', 'photoPts', 'receipts', 'prodGroup', 'parkFix', 'mail', 'archive', 'stopFix', 'tripSheets', 'people'];
const metaLocal = k => k === 'photoPts' ? ppOwn() : k === 'receipts' ? Object.fromEntries(S.rcpt || []) : S[k] || {};
const PLACE_LOCAL = ['en', 'edays', 'n', 'days'];     // worked out on each device from its own timeline
const TEXT_KINDS = new Set(['diary', 'note']);
const SY = {on: false, muted: 0, key: null, st: null, ver: new Map(), hash: new Map(), meta: {}, queue: [], busy: false, status: '', err: '', log: []};
const dbxApi = () => localStorage.getItem('lifelog-dbx-mock') || 'https://api.dropboxapi.com';
const dbxContent = () => localStorage.getItem('lifelog-dbx-mock') || 'https://content.dropboxapi.com';

// a small database of its own: survives "Delete everything", so a device stays connected and can restore itself
let sdb;
function sOpen() {
  return sdb ? Promise.resolve(sdb) : new Promise((res, rej) => {
    const r = indexedDB.open('lifelog-sync', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('kv'); d.createObjectStore('outbox', {autoIncrement: true}); d.createObjectStore('ver'); };
    r.onsuccess = () => res(sdb = r.result); r.onerror = () => rej(r.error);
  });
}
const sStore = (s, m = 'readonly') => sdb.transaction(s, m).objectStore(s);
const sGet = async (s, k) => { await sOpen(); return rq(sStore(s).get(k)); };
const sPut = async (s, v, k) => { await sOpen(); return rq(sStore(s, 'readwrite').put(v, k)); };
const sSave = () => sPut('kv', SY.st, 'state');
const sClear = async s => { await sOpen(); return rq(sStore(s, 'readwrite').clear()); };

const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; };
const vk = c => `${c.s}|${c.k}|${c.sk ?? ''}`;
const payloadOf = (s, v) => s === 'places' ? Object.fromEntries(Object.entries(v).filter(([k]) => !PLACE_LOCAL.includes(k))) : v;
const clone = v => JSON.parse(JSON.stringify(v));
const devGuess = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows PC' : 'This device'; };

// ---- recording edits (called by dbPut / dbPutMany / dbDel)
function syncTrack(s, v, k) {
  if (!SY.on || SY.muted) return;
  const t = Date.now();
  if (s === 'items' || s === 'places') {
    const id = v ? v.id : k; if (!id) return;
    const hk = s + '|' + id, base = SY.hash.get(hk);
    if (v === undefined) { if (base === undefined) return; SY.hash.delete(hk); return addChange({s, k: id, del: 1, t, b: base}); }
    const p = payloadOf(s, v), json = JSON.stringify(p), h = fnv(json);
    if (base === h) return;
    SY.hash.set(hk, h); addChange({s, k: id, v: JSON.parse(json), t, b: base});
  } else if (s === 'meta' && SYNC_META.includes(k)) {
    const old = SY.meta[k] || {}, now = {};
    for (const [sk, val] of Object.entries(v || {})) { const h = fnv(JSON.stringify(val)); now[sk] = h; if (old[sk] !== h) addChange({s, k, sk, v: clone(val), t}); }
    for (const sk of Object.keys(old)) if (!(sk in now)) addChange({s, k, sk, del: 1, t});
    SY.meta[k] = now;
  }
}
function addChange(c) {
  SY.ver.set(vk(c), c.t); SY.queue.push(c);
  clearTimeout(SY.ft); SY.ft = setTimeout(() => sFlush().catch(console.warn), 400);
  clearTimeout(SY.pt); SY.pt = setTimeout(() => syncNow('edit'), 8000);
  syncHud();
}
async function sFlush() {
  clearTimeout(SY.ft); const q = SY.queue.splice(0); if (!q.length) return; await sOpen();
  await new Promise((res, rej) => { const t = sdb.transaction(['outbox', 'ver'], 'readwrite');
    for (const c of q) { t.objectStore('outbox').add(c); t.objectStore('ver').put(c.t, vk(c)); }
    t.oncomplete = res; t.onerror = () => rej(t.error); });
}
async function outboxCount() { await sOpen(); return (await rq(sStore('outbox').count())) + SY.queue.length; }

// ---- encryption: AES-GCM with a key made from your passphrase (PBKDF2, 600,000 rounds); gzip first
const te = new TextEncoder(), td = new TextDecoder();
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64url = u => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function deriveKey(pass, salt, iter) {
  const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
async function gzip(bytes, on) {
  const st = new Blob([bytes]).stream().pipeThrough(on ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(st).arrayBuffer());
}
async function sealBytes(bytes, magic = 'LLS1', key = SY.key) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, await gzip(bytes, true)));
  const out = new Uint8Array(16 + ct.length); out.set(te.encode(magic)); out.set(iv, 4); out.set(ct, 16); return out;
}
async function unsealBytes(buf, key = SY.key) {
  const u = new Uint8Array(buf); if (!/^LL[SB]1$/.test(td.decode(u.slice(0, 4)))) throw new Error('not a Lifelog sync file');
  return gzip(new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: u.slice(4, 16)}, key, u.slice(16))), false);
}
const seal = (obj, key) => sealBytes(te.encode(JSON.stringify(obj)), 'LLS1', key);
const unseal = async (buf, key) => JSON.parse(td.decode(await unsealBytes(buf, key)));
async function sealBlob(blob) {       // a file: its type, then its bytes
  const head = te.encode(JSON.stringify({type: blob.type || '', name: blob.name || ''})), body = new Uint8Array(await blob.arrayBuffer());
  const all = new Uint8Array(4 + head.length + body.length); new DataView(all.buffer).setUint32(0, head.length); all.set(head, 4); all.set(body, 4 + head.length);
  return sealBytes(all, 'LLB1');
}
async function unsealBlob(buf) {
  const all = await unsealBytes(buf), n = new DataView(all.buffer).getUint32(0), head = JSON.parse(td.decode(all.slice(4, 4 + n)));
  return new Blob([all.slice(4 + n)], {type: head.type});
}

// ---- Dropbox
const redirectURI = () => location.origin + location.pathname.replace(/index\.html$/, '');
const apiArg = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
async function dbxConnect() {
  const v = b64url(crypto.getRandomValues(new Uint8Array(48))), ch = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(v))));
  // an iPhone home-screen app can't be sent back after signing in: show the code to paste instead
  const paste = navigator.standalone === true, state = b64url(crypto.getRandomValues(new Uint8Array(12)));
  await sPut('kv', {v, state, paste}, 'pkce');
  const u = `https://www.dropbox.com/oauth2/authorize?client_id=${DBX_KEY}&response_type=code&code_challenge=${ch}&code_challenge_method=S256&token_access_type=offline` +
    (paste ? '' : `&state=${state}&redirect_uri=${encodeURIComponent(redirectURI())}`);
  if (paste) { window.open(u, '_blank'); return syncCodePrompt(); }
  location.href = u;
}
async function dbxExchange(code, pkce) {
  const r = await fetch(dbxApi() + '/oauth2/token', {method: 'POST', body: new URLSearchParams({grant_type: 'authorization_code', code, client_id: DBX_KEY, code_verifier: pkce.v, ...(pkce.paste ? {} : {redirect_uri: redirectURI()})})});
  if (!r.ok) throw new Error('Dropbox did not accept the sign-in (' + r.status + '). Try connecting again.');
  const j = await r.json();
  SY.st.auth = {refresh: j.refresh_token, access: j.access_token, exp: Date.now() + j.expires_in * 1000, account: j.account_id};
  await sSave(); await sPut('kv', null, 'pkce');
}
async function dbxToken() {
  const a = SY.st.auth; if (!a) throw new Error('Not connected to Dropbox');
  if (a.access && a.exp > Date.now() + 60000) return a.access;
  const r = await fetch(dbxApi() + '/oauth2/token', {method: 'POST', body: new URLSearchParams({grant_type: 'refresh_token', refresh_token: a.refresh, client_id: DBX_KEY})});
  if (r.status === 400 || r.status === 401) { SY.st.auth = null; await sSave(); SY.on = false; throw new Error('Dropbox sign-in has ended. Connect again on the Data page.'); }
  if (!r.ok) throw new Error('Dropbox is not answering (' + r.status + ')');
  const j = await r.json(); a.access = j.access_token; a.exp = Date.now() + j.expires_in * 1000; await sSave(); return a.access;
}
async function dbx(path, body, opt = {}) {
  for (let tries = 0; tries < 5; tries++) {
    const tok = await dbxToken();
    const r = opt.content
      ? await fetch(dbxContent() + '/2/' + path, {method: 'POST', headers: {Authorization: 'Bearer ' + tok, 'Dropbox-API-Arg': apiArg(body), ...(opt.data ? {'Content-Type': 'application/octet-stream'} : {})}, body: opt.data})
      : await fetch(dbxApi() + '/2/' + path, {method: 'POST', headers: {Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    if (r.status === 401) {       // missing permission: say which; an expired sign-in: renew it once
      const j = await r.json().catch(() => ({})), sum = j.error_summary || '';
      if (/missing_scope/.test(sum)) throw new Error(`Lifelog's Dropbox app lacks the permission “${j.error?.required_scope || 'files.content.write'}”. On dropbox.com/developers/apps → your app → Permissions, tick files.metadata.write and files.content.write and press Submit. Then press “Disconnect” here and connect again.`);
      if (tries) throw new Error('Dropbox did not accept Lifelog’s sign-in (' + (sum || 401) + '). Press “Disconnect” and connect again.');
      SY.st.auth.exp = 0; continue;
    }
    if (r.status === 429 || r.status >= 500) { await sleep(2000 * (tries + 1)); continue; }
    if (r.status === 409) { const j = await r.json().catch(() => ({})); const e = new Error(j.error_summary || 'conflict'); e.summary = j.error_summary || ''; throw e; }
    if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error(`Dropbox said ${r.status} to ${path}: ${t.slice(0, 200)}`); }
    return opt.content && !opt.data ? r : r.json();
  }
  throw new Error('Dropbox is busy. Lifelog will try again later.');
}
async function dbxList(path, recursive = false) {
  let j; try { j = await dbx('files/list_folder', {path, recursive}); } catch (e) { if (/not_found/.test(e.summary)) return []; throw e; }
  const out = [...j.entries];
  while (j.has_more) { j = await dbx('files/list_folder/continue', {cursor: j.cursor}); out.push(...j.entries); }
  return out.filter(e => e['.tag'] === 'file');
}
const dbxUp = (path, bytes, mode = 'overwrite') => dbx('files/upload', {path, mode, mute: true, autorename: false}, {content: true, data: bytes});
const dbxDown = async path => (await dbx('files/download', {path}, {content: true})).arrayBuffer();
const dbxDel = path => dbx('files/delete_v2', {path}).catch(() => {});

// ---- passphrase
async function syncKeySetup() {
  let doc = null; try { doc = JSON.parse(td.decode(await dbxDown('/lifelog-key.json'))); } catch (e) { if (!/not_found/.test(e.summary || '')) throw e; }
  return new Promise(done => {
    const fresh = !doc;
    modal(`<h2>${fresh ? 'Choose a passphrase' : 'Enter your passphrase'}</h2>
      <p class="mute">${fresh ? 'Everything Lifelog stores in Dropbox is encrypted with it. You type it once on each device. <b>Write it down somewhere safe:</b> without it the copy in Dropbox can’t be opened (your devices keep their own copies).' : 'The passphrase you chose when you first connected Lifelog to Dropbox.'}</p>
      <div class="form"><label>Passphrase</label><input type="password" id="spP" autocomplete="new-password">${fresh ? '<label>Again</label><input type="password" id="spP2" autocomplete="new-password">' : ''}</div>
      <p id="spErr" class="warn"></p><div class="btns"><button class="primary" id="spOk">${fresh ? 'Encrypt and continue' : 'Unlock'}</button><button id="spNo">Cancel</button></div>`, b => {
      $('#spP', b).focus();
      $('#spNo', b).onclick = () => { closeModal(); done(false); };
      $('#spOk', b).onclick = async () => {
        const p = $('#spP', b).value, err = m => $('#spErr', b).textContent = m;
        if (fresh && p.length < 10) return err('Use at least 10 characters: a few words work well.');
        if (fresh && p !== $('#spP2', b).value) return err('The two don’t match.');
        $('#spOk', b).disabled = true; err('Working…');
        try {
          if (fresh) {
            const salt = crypto.getRandomValues(new Uint8Array(16)), iter = 600000, key = await deriveKey(p, salt, iter);
            const d = {v: 1, salt: b64(salt), iter, check: b64(await seal({lifelog: 'check'}, key))};
            await dbxUp('/lifelog-key.json', te.encode(JSON.stringify(d)), 'add');
            SY.key = key;
          } else {
            const key = await deriveKey(p, unb64(doc.salt), doc.iter);
            try { await unseal(unb64(doc.check), key); } catch (e) { $('#spOk', b).disabled = false; return err('That passphrase doesn’t open your Lifelog data.'); }
            SY.key = key;
          }
          await sPut('kv', SY.key, 'key'); closeModal(); done(true);
        } catch (e) { $('#spOk', b).disabled = false; err(e.message); }
      };
    });
  });
}
function syncCodePrompt() {
  modal(`<h2>Paste the code from Dropbox</h2><p class="mute">Allow Lifelog in the Dropbox page that opened, then copy the code it shows and paste it here.</p>
    <div class="form"><label>Code</label><input id="scCode" autocomplete="off"></div><p id="scErr" class="warn"></p><div class="btns"><button class="primary" id="scOk">Connect</button></div>`, b => {
    $('#scOk', b).onclick = async () => {
      try { await dbxExchange($('#scCode', b).value.trim(), await sGet('kv', 'pkce')); closeModal(); await syncAfterAuth(); }
      catch (e) { $('#scErr', b).textContent = e.message; }
    };
  });
}

// ---- start
async function syncStart() {
  await sOpen();
  SY.st = (await sGet('kv', 'state')) || {dev: 'd' + uid().toLowerCase(), devName: devGuess(), seq: 0, cursors: {}, sent: {}};
  await sSave();
  // back from Dropbox's sign-in page
  const q = new URLSearchParams(location.search);
  if (q.get('code')) {
    const pkce = await sGet('kv', 'pkce'); history.replaceState(null, '', location.pathname + (pkce?.back || '#/data'));
    if (pkce && q.get('state') === pkce.state) { try { await dbxExchange(q.get('code'), pkce); await syncAfterAuth(); } catch (e) { toast(e.message, 8000); } }
    return;
  }
  if (!SY.st.auth) return syncHud();
  SY.key = await sGet('kv', 'key');
  if (!SY.key) { syncHud(); return; }
  await syncBegin();
}
async function syncAfterAuth() {
  syncHud('Connected to Dropbox');
  if (!(await syncKeySetup())) { toast('Dropbox is connected, but sync waits for your passphrase (Data page).'); return syncHud(); }
  await syncBegin();
}
async function syncBegin() {
  // what this device has now, so only real edits count as changes
  SY.hash.clear();
  for (const it of S.items.values()) SY.hash.set('items|' + it.id, fnv(JSON.stringify(it)));
  for (const p of S.places.values()) SY.hash.set('places|' + p.id, fnv(JSON.stringify(payloadOf('places', p))));
  for (const k of SYNC_META) { const d = (await dbGet('meta', k)) || {}; SY.meta[k] = Object.fromEntries(Object.entries(d).map(([sk, v]) => [sk, fnv(JSON.stringify(v))])); }
  await sOpen();
  if (!SY.st.rcptShared) { for (const k of ['receipts', 'prodGroup']) { const l = metaLocal(k); addAll(k, Object.keys(l), l); } SY.st.rcptShared = 1; await sSave(); }
  if (!SY.st.arcShared) { const l = metaLocal('archive'); if (l.recs) addAll('archive', Object.keys(l), l); SY.st.arcShared = 1; await sSave(); }   // v129: the finance archive file is shared too
  SY.ver = new Map(); await new Promise(res => { const r = sStore('ver').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return res(); SY.ver.set(c.key, c.value); c.continue(); }; });
  SY.on = true;
  if (!SY.wired) {
    SY.wired = true;
    setInterval(() => { if (!document.hidden) syncNow('timer'); }, 5 * 60000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) sFlush().catch(() => {}); else syncNow('back'); });
  }
  await syncNow('start');
}
async function syncDisconnect() {
  SY.on = false; SY.st.auth = null; SY.key = null; SY.st.joined = false; SY.st.cursors = {};
  await sSave(); await sPut('kv', null, 'key'); await sClear('outbox'); await sClear('ver'); syncHud();
}
// "Delete everything": this device forgets what it had synced, and fills up again from Dropbox
async function syncForgetLocal() { if (!SY.st) return; SY.st.joined = false; SY.st.cursors = {}; SY.st.tlAt = 0; SY.st.sent = {}; await sSave(); await sClear('outbox'); await sClear('ver'); }

// ---- one round: others' edits in, the Inbox, the timeline, our edits out, a daily backup
async function syncNow(why) {
  if (!SY.on || !SY.key || SY.busy || !navigator.onLine) return;
  SY.busy = true; clearTimeout(SY.pt); syncHud('Syncing…');
  let changed = 0;
  // each step on its own: one that fails (say the Inbox) must not keep this device's edits from going out
  const errs = [], step = async (name, f) => { try { return (await f()) || 0; } catch (e) { errs.push(`${name}: ${e.message}`); console.warn('sync', name, e); return 0; } };
  try {
    await sFlush();
    if (!SY.st.joined) { changed += await syncJoin(); }
    changed += await step('getting edits from your other devices', syncPull);
    changed += await step('the Inbox', syncInbox);
    changed += await step('the timeline', () => syncTimeline());
    changed += await step('YouTube', () => syncYouTube());
    changed += await step('browsing', () => syncWeb());
    await step('sending this device’s edits', syncPush);
    await step('the daily backup', () => syncSnapshot());
    if (!errs.length) SY.st.lastSync = Date.now();
    SY.err = errs.join(' · '); await sSave();
  } catch (e) { SY.err = e.message; console.warn('sync', e); }
  finally { SY.busy = false; syncHud(); }
  if (changed) {
    await loadState(); await cleanBankNames(); await recomputeSummaries(); computeEff(); indexItems(); await applyGeo();
    if (SY.rcptRedo) { SY.rcptRedo = 0; if (S.rcpt.size) await applyReceipts(); else await dropReceiptVisits(); }
    route(); window.hudRefresh?.();
  }
}

// first time on this device: start Dropbox from it, or fill it from Dropbox, or both
async function syncJoin() {
  const snaps = (await dbxList('/snapshots')).sort((a, b) => a.name < b.name ? 1 : -1);
  const has = S.items.size || S.places.size;
  if (!snaps.length) {      // Dropbox is empty: this device starts it
    SY.st.joined = true; await sSave(); await syncSnapshot(true); await syncTimeline(true); return 0;
  }
  if (has) await dbxUp(`/snapshots/before-join-${SY.st.devName.replace(/\W+/g, '')}-${todayStr()}.lls`, await seal(snapshotData()), 'overwrite');   // what this device had, just in case
  const snap = await unseal(await dbxDown(snaps.find(s => !/^before-join/.test(s.name))?.path_lower || snaps[0].path_lower));
  const n = await applySnapshot(snap, has);
  SY.st.cursors = {...snap.cursors}; delete SY.st.cursors[SY.st.dev]; SY.st.joined = true; await sSave();
  return n + 1;
}
function snapshotData() {
  return {at: Date.now(), app: APP_V, dev: SY.st.dev, devName: SY.st.devName, cursors: {...SY.st.cursors, [SY.st.dev]: SY.st.seq},
    items: [...S.items.values()], places: [...S.places.values()].map(p => payloadOf('places', p)),
    meta: Object.fromEntries(SYNC_META.map(k => [k, metaLocal(k)]))};
}
async function applySnapshot(snap, keepLocal) {
  const remoteItems = new Set(snap.items.map(i => i.id)), remotePlaces = new Set(snap.places.map(p => p.id));
  SY.muted++;
  try {
    await dbPutMany('items', snap.items);
    await dbPutMany('places', snap.places.map(p => { const o = S.places.get(p.id); return o ? {...p, n: o.n, days: o.days} : p; }));
    for (const k of SYNC_META) { const cur = keepLocal ? (await dbGet('meta', k)) || {} : {}; await dbPut('meta', {...cur, ...(snap.meta[k] || {})}, k); }
  } finally { SY.muted--; }
  for (const i of snap.items) SY.hash.set('items|' + i.id, fnv(JSON.stringify(i)));
  for (const p of snap.places) SY.hash.set('places|' + p.id, fnv(JSON.stringify(p)));
  if (keepLocal) {          // what only this device had goes to the others
    for (const it of S.items.values()) if (!remoteItems.has(it.id)) { SY.hash.delete('items|' + it.id); syncTrack('items', it); }
    for (const p of S.places.values()) if (!remotePlaces.has(p.id)) { SY.hash.delete('places|' + p.id); syncTrack('places', p); }
    for (const k of SYNC_META) { const local = metaLocal(k); const extra = Object.keys(local).filter(sk => !(sk in (snap.meta[k] || {})));
      if (extra.length) addAll(k, extra, local); }
  }
  for (const k of SYNC_META) { const d = (await dbGet('meta', k)) || {}; SY.meta[k] = Object.fromEntries(Object.entries(d).map(([sk, v]) => [sk, fnv(JSON.stringify(v))])); }
  if (Object.keys(snap.meta.receipts || {}).length) SY.rcptRedo = 1;
  await fetchMissingFiles(snap.items);
  return snap.items.length;
}
const addAll = (k, sks, dict) => { const t = Date.now(); for (const sk of sks) addChange({s: 'meta', k, sk, v: clone(dict[sk]), t}); };

async function syncPull() {
  const mine = SY.st.dev;
  const files = (await dbxList('/changes', true)).map(f => { const m = f.path_lower.match(/^\/changes\/([^/]+)\/(\d+)\.lls$/); return m && {dev: m[1], seq: +m[2], path: f.path_lower}; })
    .filter(f => f && f.dev !== mine && f.seq > (SY.st.cursors[f.dev] || 0)).sort((a, b) => a.dev < b.dev ? -1 : a.dev > b.dev ? 1 : a.seq - b.seq);
  let n = 0;
  for (const f of files) {
    const batch = await unseal(await dbxDown(f.path));
    n += await applyChanges(batch);
    SY.st.cursors[f.dev] = f.seq; (SY.st.seen ||= {})[f.dev] = {name: batch.devName, at: batch.at}; await sSave();
  }
  return n;
}
async function applyChanges(b) {
  let n = 0; const metaW = {}, items = [];
  SY.muted++;
  try {
    for (const c of b.changes) {
      const key = vk(c), mine = SY.ver.get(key) || 0, theirsNewer = c.t > mine || (c.t === mine && b.dev > SY.st.dev);
      if (c.s === 'items' || c.s === 'places') {
        const hk = c.s + '|' + c.k, local = c.s === 'items' ? S.items.get(c.k) : S.places.get(c.k);
        const localJson = local ? JSON.stringify(payloadOf(c.s, local)) : null;
        if (c.v && localJson && JSON.stringify(c.v) === localJson) { SY.ver.set(key, Math.max(mine, c.t)); continue; }   // already the same
        const concurrent = local && c.b !== undefined && fnv(localJson) !== c.b && mine > 0;
        // the same text edited on two devices: keep both, oldest first (both devices end up with the same text)
        if (concurrent && c.s === 'items' && c.v && TEXT_KINDS.has(c.v.kind) && local.text && c.v.text && !c.v.text.includes(local.text) && !local.text.includes(c.v.text)) {
          const [older, newer] = theirsNewer ? [{t: local.text, d: SY.st.devName}, {t: c.v.text, d: b.devName}] : [{t: c.v.text, d: b.devName}, {t: local.text, d: SY.st.devName}];
          const merged = {...(theirsNewer ? c.v : local), text: `${older.t}\n\n— also written on ${newer.d} —\n${newer.t}`, updated: Date.now()};
          SY.muted--; try { await dbPut('items', merged); } finally { SY.muted++; }      // recorded as a new edit, so the other device gets it too
          S.items.set(merged.id, merged); n++; continue;
        }
        if (!theirsNewer) continue;
        if (c.del) { if (local) { if (c.s === 'items') { await dbDel('items', c.k); S.items.delete(c.k); } n++; } SY.hash.delete(hk); }
        else {
          const v = c.s === 'places' ? {...c.v, n: local?.n || 0, days: local?.days || []} : c.v;
          await dbPut(c.s, v); (c.s === 'items' ? S.items : S.places).set(v.id, v); if (c.s === 'items') items.push(v);
          SY.hash.set(hk, fnv(JSON.stringify(c.v))); n++;
        }
        SY.ver.set(key, c.t);
      } else if (c.s === 'meta') {
        if (!theirsNewer) continue;
        const d = metaW[c.k] ||= (await dbGet('meta', c.k)) || {};
        if (c.del) delete d[c.sk]; else d[c.sk] = c.v;
        (SY.meta[c.k] ||= {})[c.sk] = c.del ? undefined : fnv(JSON.stringify(c.v)); if (c.del) delete SY.meta[c.k][c.sk];
        SY.ver.set(key, c.t); n++;
      }
    }
    for (const [k, d] of Object.entries(metaW)) await dbPut('meta', d, k);
    if (metaW.receipts) SY.rcptRedo = 1;
  } finally { SY.muted--; }
  await new Promise(res => { const t = sdb.transaction('ver', 'readwrite'); for (const c of b.changes) t.objectStore('ver').put(SY.ver.get(vk(c)) || c.t, vk(c)); t.oncomplete = res; t.onerror = res; });
  await fetchMissingFiles(items);
  return n;
}
async function fetchMissingFiles(items) {
  for (const it of items) for (const f of ['thumb', 'view', 'blob']) {
    const id = it[f]; if (!id || await dbGet('blobs', id)) continue;
    try { await dbPut('blobs', await unsealBlob(await dbxDown(`/files/${id}.lls`)), id); } catch (e) { /* not uploaded yet: next time */ }
  }
}
async function syncPush() {
  await sFlush(); await sOpen();
  const rows = await new Promise((res, rej) => { const out = []; const r = sStore('outbox').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return res(out); out.push([c.key, c.value]); c.continue(); }; r.onerror = () => rej(r.error); });
  if (!rows.length) return 0;
  const last = new Map(); for (const [, c] of rows) { const p = last.get(vk(c)); last.set(vk(c), p && p.b !== undefined ? {...c, b: p.b} : c); }    // the latest of each, based on what was there first
  const changes = [...last.values()];
  await uploadFiles(changes.filter(c => c.s === 'items' && c.v).map(c => c.v));
  let seq = (SY.st.seq || 0) + 1;
  const send = () => seal({dev: SY.st.dev, devName: SY.st.devName, seq, at: Date.now(), app: APP_V, changes}).then(b => dbxUp(`/changes/${SY.st.dev}/${String(seq).padStart(8, '0')}.lls`, b, 'add'));
  try { await send(); }
  catch (e) {
    // the number is taken: this device stopped once between sending and noting it. Go on after the last one it sent
    if (!/conflict/.test(e.summary || e.message)) throw e;
    const nums = (await dbxList('/changes/' + SY.st.dev)).map(f => +(f.name.match(/^(\d+)\.lls$/)?.[1] || 0));
    seq = Math.max(seq, ...nums) + 1; await send();
  }
  SY.st.seq = seq; await sSave();
  await new Promise((res, rej) => { const t = sdb.transaction('outbox', 'readwrite'); for (const [k] of rows) t.objectStore('outbox').delete(k); t.oncomplete = res; t.onerror = () => rej(t.error); });
  return changes.length;
}
async function uploadFiles(items) {        // photos and documents, once each
  for (const it of items) for (const f of ['thumb', 'view', 'blob']) {
    const id = it[f]; if (!id || SY.st.sent[id]) continue;
    const bl = await dbGet('blobs', id); if (!bl || bl.size > 140e6) continue;
    syncHud('Uploading files…'); await dbxUp(`/files/${id}.lls`, await sealBlob(bl)); SY.st.sent[id] = 1; await sSave();
  }
}
// a full copy once a day: 30 daily copies, then one a month for a year
async function syncSnapshot(force) {
  const snaps = (await dbxList('/snapshots')).filter(f => /^\d{4}-\d\d-\d\d/.test(f.name)).sort((a, b) => a.name < b.name ? 1 : -1);
  if (!force && snaps[0] && snaps[0].name.slice(0, 10) === todayStr()) return;
  await syncPush(); await uploadFiles(S.items.values());
  await dbxUp(`/snapshots/${todayStr()}-${SY.st.dev}.lls`, await seal(snapshotData()));
  const keep = new Set(), months = new Set(), all = [{name: todayStr() + '-' + SY.st.dev + '.lls'}, ...snaps];
  all.forEach((f, i) => { const m = f.name.slice(0, 7); if (i < 30) keep.add(f.name); else if (!months.has(m) && months.size < 12) { months.add(m); keep.add(f.name); } });
  for (const f of snaps) if (!keep.has(f.name)) await dbxDel(f.path_lower);
}
// YouTube views: one encrypted file with all of them; a device with views the file lacks sends a new one
async function syncYouTube() {
  if (!YT.rows && S.ytInfo) await ytLoad();
  const local = S.ytInfo?.at || 0;
  const files = (await dbxList('/youtube')).map(f => ({at: +(f.name.match(/^yt-(\d+)\.lls$/)?.[1] || 0), path: f.path_lower})).filter(f => f.at).sort((a, b) => b.at - a.at);
  const remote = files[0]?.at || 0;
  let changed = 0, at = local;
  if (remote > local || (remote && remote !== SY.st.ytAt)) {
    syncHud('Getting YouTube views…');
    const d = await unseal(await dbxDown(files[0].path));
    const before = S.ytInfo?.n || 0, n = await ytMerge(d.views || [], remote);
    changed = n ? 1 : 0;
    at = (S.ytInfo?.n || 0) > (d.views || []).length ? Date.now() : remote;      // this device has some the file lacks
    if (S.ytInfo && S.ytInfo.at !== at) { S.ytInfo.at = at; await dbPut('meta', S.ytInfo, 'ytInfo'); }
    SY.st.ytAt = remote; await sSave();
    if (before === 0 && !n) return 0;
  }
  if (S.ytInfo && at > remote && SY.st.ytUp !== at) {
    syncHud('Sending YouTube views…');
    await dbxUp(`/youtube/yt-${at}.lls`, await seal({at, views: YT.rows}));
    SY.st.ytUp = at; SY.st.ytAt = at; await sSave();
    for (const f of files) await dbxDel(f.path);
  }
  return changed;
}
// Chrome browsing: like the YouTube views, one encrypted file with all visits
async function syncWeb() {
  if (!WEB.rows && S.webInfo) await webLoad();
  const local = S.webInfo?.at || 0;
  const files = (await dbxList('/web')).map(f => ({at: +(f.name.match(/^web-(\d+)\.lls$/)?.[1] || 0), path: f.path_lower})).filter(f => f.at).sort((a, b) => b.at - a.at);
  const remote = files[0]?.at || 0;
  let changed = 0, at = local;
  if (remote > local || (remote && remote !== SY.st.webAt)) {
    syncHud('Getting browsing history…');
    const d = await unseal(await dbxDown(files[0].path));
    const before = S.webInfo?.n || 0, n = await webMerge(d.visits || [], remote);
    changed = n ? 1 : 0;
    at = (S.webInfo?.n || 0) > (d.visits || []).length ? Date.now() : remote;
    if (S.webInfo && S.webInfo.at !== at) { S.webInfo.at = at; await dbPut('meta', S.webInfo, 'webInfo'); }
    SY.st.webAt = remote; await sSave();
    if (before === 0 && !n) return 0;
  }
  if (S.webInfo && at > remote && SY.st.webUp !== at) {
    syncHud('Sending browsing history…');
    await dbxUp(`/web/web-${at}.lls`, await seal({at, visits: WEB.rows}));
    SY.st.webUp = at; SY.st.webAt = at; await sSave();
    for (const f of files) await dbxDel(f.path);
  }
  return changed;
}
// the processed Google Timeline: whoever has the newest import shares it
async function syncTimeline(force) {
  const info = await dbGet('meta', 'timelineInfo'), local = info?.at || 0;
  const files = (await dbxList('/timeline')).map(f => ({at: +(f.name.match(/^days-(\d+)\.lls$/)?.[1] || 0), path: f.path_lower})).filter(f => f.at).sort((a, b) => b.at - a.at);
  const remote = files[0]?.at || 0;
  if (local > remote && (force || SY.st.tlAt !== local)) {
    syncHud('Uploading the timeline…');
    await dbxUp(`/timeline/days-${local}.lls`, await seal({at: local, info, days: await dbAll('days'), trips: await dbAll('trips'), summary: S.summary}));
    SY.st.tlAt = local; await sSave();
    for (const f of files.slice(1)) await dbxDel(f.path);
    return 0;
  }
  if (remote > local) {
    syncHud('Downloading the timeline…');
    const d = await unseal(await dbxDown(files[0].path));
    await dbClear('days'); await dbClear('trips');
    await dbPutMany('days', d.days); await dbPutMany('trips', d.trips || []);
    await dbPut('meta', d.summary || {}, 'summary'); await dbPut('meta', d.info, 'timelineInfo');
    await dbDel('meta', 'oldFill'); S.oldFill = null;   // another device's timeline: what this one filled in isn't there to remove
    await recountPlaces(d.days);
    SY.rcptRedo = 1;           // the shared timeline may lack the store visits receipts add
    SY.st.tlAt = remote; await sSave();
    return 1;
  }
  return 0;
}
async function recountPlaces(days) {        // visits per place, counted as an import counts them
  const n = new Map(), ds = new Map();
  for (const r of days) for (const v of r.v) {
    if (dayOf(v.s) !== r.date) continue;     // a visit over midnight counts once
    n.set(v.pid, (n.get(v.pid) || 0) + 1); if (!ds.has(v.pid)) ds.set(v.pid, new Set()); ds.get(v.pid).add(r.date);
  }
  const all = await dbAll('places');
  await dbPutMany('places', all.map(p => ({...p, n: n.get(p.id) || 0, days: [...(ds.get(p.id) || [])].sort()})));
}

// ---- Inbox: files you drop into Dropbox → Apps → Lifelog → Inbox are imported once, by whichever device sees them first
async function syncInbox() {
  const own = `/inbox/.importing-${SY.st.dev}`;
  if (!SY.st.inboxMade) { await dbx('files/create_folder_v2', {path: '/Inbox'}).catch(() => {}); SY.st.inboxMade = 1; await sSave(); }
  const files = [...await dbxList(own), ...await dbxList('/Inbox')];
  if (SY.st.inboxRetry !== APP_V) {         // this version may know files an older one couldn't read
    files.push(...await dbxList('/Inbox/Not imported'));
    SY.st.inboxRetry = APP_V; await sSave();
  }
  let n = 0; const rcpts = [];
  for (const f of files) {
    let path = f.path_lower;
    if (!path.startsWith(own)) {
      try { path = (await dbx('files/move_v2', {from_path: f.path_lower, to_path: `${own}/${f.name}`, autorename: true})).metadata.path_lower; }
      catch (e) { continue; }           // another device took it
    }
    syncHud(rcpts.length ? `Reading receipts ${rcpts.length + 1}…` : 'Importing ' + f.name + '…');
    const file = new File([await dbxDown(path)], f.name);
    if (/\.pdf$/i.test(f.name) && !(await readEasyPark(file))) { const r = await readReceipt(file); if (r) { rcpts.push({r, path, file}); continue; } }
    let msg = null, err = '';
    try { msg = await importInboxFile(file); } catch (e) { err = e.message; console.warn('inbox', f.name, e); }
    if (msg) {
      await dbxUp(`/archive/${todayStr()}-${f.name.replace(/[^\w.\-]+/g, '_')}.lls`, await sealBlob(file));
      await dbxDel(path); n++;
      SY.log.unshift({at: Date.now(), name: f.name, msg}); toast(`Imported from Dropbox: ${f.name} · ${msg}`, 8000);
    } else {
      await dbx('files/move_v2', {from_path: path, to_path: `/Inbox/Not imported/${f.name}`, autorename: true}).catch(() => {});
      SY.log.unshift({at: Date.now(), name: f.name, msg: 'not imported: ' + (err || 'Lifelog doesn’t recognise this file')});
    }
    await loadState();
  }
  if (rcpts.length) {        // saved first, then taken out of the Inbox: nothing is lost if this stops half-way
    syncHud('Matching receipts to your purchases…');
    let dup = 0; for (const {r} of rcpts) { if (S.rcpt.has(r.id)) { dup++; r.tx = S.rcpt.get(r.id).tx || null; } S.rcpt.set(r.id, r); }
    const res = await applyReceipts();
    let i = 0;
    for (const {path, file} of rcpts) {
      syncHud(`Archiving receipts ${++i}/${rcpts.length}…`);
      await dbxUp(`/archive/receipts/${file.name.replace(/[^\w.\-]+/g, '_')}.lls`, await sealBlob(file));
      await dbxDel(path); n++;
    }
    const msg = `${rcpts.length} receipt${rcpts.length === 1 ? '' : 's'}${dup ? ` (${dup} were copies or already there)` : ''}: ${res.matched} match a purchase, ${res.timed} got their exact time, ${res.linked} linked to a visit, ${res.made} store visit${res.made === 1 ? '' : 's'} added`;
    SY.log.unshift({at: Date.now(), name: 'Receipts', msg}); toast(`Imported from Dropbox: ${msg}`, 9000);
    await loadState();
  }
  return n;
}
async function importInboxFile(file) {
  const n = file.name.toLowerCase(), head = await file.slice(0, 400).text();
  if (n.endsWith('.pdf')) { const ps = await readEasyPark(file); if (ps) return importMailReceipts({recs: ps}); }
  if (n.endsWith('.json')) {
    if (/"format":\s*"lifelog-photopoints"/.test(head)) return importPhotoPoints(JSON.parse(await file.text()), () => {});
    if (/"format":\s*"lifelog-mailreceipts"/.test(head)) return importMailReceipts(JSON.parse(await file.text()));
    if (/"format":\s*"lifelog-archive"/.test(head)) return importArchive(JSON.parse(await file.text()));
    if (/"format":\s*"lifelog-tripsheet"/.test(head)) return importTripSheet(JSON.parse(await file.text()));
    if (/"format":\s*"lifelog-web"/.test(head)) return importWeb(JSON.parse(await file.text()).visits || []);
    if (/"Browser History"\s*:/.test(head)) return importWeb(webFromChrome(JSON.parse(await file.text())));
    if (/"format":\s*"lifelog-youtube"/.test(head)) return importYouTube(JSON.parse(await file.text()).views || []);
    if (/^\s*\[/.test(head) && /"titleUrl"|"header":\s*"YouTube/.test(head)) return importYouTube(ytFromJson(JSON.parse(await file.text())));
    if (/"format":\s*"lifelog-backup"/.test(head)) return importBackup(file, () => {});
    if (hasTimeline() && isOldRecords(head)) throw new Error('an older location history: choose it on the Data page (Google Timeline) to see what it would fill in');
    if (hasTimeline() && /semanticSegments|timelineObjects|"startTime"|"visit"|"activity"/.test(head)) { const B = await buildTimeline(await file.text(), () => {}); return 'timeline: ' + await tlMergeApply(B, await tlMergePlan(B), () => {}); }
    if (/semanticSegments|timelineObjects|"locations"|"startTime"|"visit"|"activity"/.test(head)) { const d = await importTimelineText(await file.text(), () => {}); return `timeline: ${d.toLocaleString(LANG)} days`; }
    return null;
  }
  if (isYtHtml(n, head)) { const v = ytFromHtml(await file.text()); if (v.length) return importYouTube(v); }
  const nflx = n.endsWith('.csv') && /^\uFEFF?"?Title"?,"?Date"?\s*$/m.test(head.split('\n')[0]);     // Netflix viewing history
  const bank = !nflx && BANK_FILE.test(n) ? await importBankFiles([file]) : null;
  if (bank) return bank;
  if (guessKind(n, '') === 'photo') return importInboxPhoto(file);
  if (!/\.(csv|ics|eml)$/.test(n)) return null;      // the Inbox takes data, not loose documents
  const c = await analyzeFiles([file], null);
  if (!c.length) return null;
  await saveCandidates(c, true, () => {});
  return `${c.length} item${c.length > 1 ? 's' : ''}`;
}

// ---- what you see: a line in the header, and a card on the Data page
function syncHud(busy) {
  if (busy) SY.status = busy;
  const el = $('#syncHud'); if (!el) return;
  const st = SY.st;
  el.textContent = !st?.auth ? '' : !SY.key ? ' · sync: passphrase needed' : SY.busy ? ' · ' + (busy || SY.status) : SY.err ? ' · sync problem' : st.lastSync ? ` · synced ${new Date(st.lastSync).toLocaleTimeString(LANG, {hour: '2-digit', minute: '2-digit'})}` : '';
  el.title = SY.err || '';
  if ($('#v-data').classList.contains('on') && $('#syncCard') && !SY.busy) renderSyncCard();
}
async function renderSyncCard() {
  const el = $('#syncCard'); if (!el || !SY.st) return;
  const st = SY.st, ago = t => t ? fmtAgo(t) : 'never';
  if (!DBX_KEY && !localStorage.getItem('lifelog-dbx-mock')) { el.innerHTML = `<h3>Sync and backup</h3><p class="mute"><small>Dropbox sync is being set up: Lifelog still needs its Dropbox app key.</small></p>`; return; }
  if (!st.auth) {
    el.innerHTML = `<h3>Sync and backup</h3><p>Keep your devices in step and your data backed up, in your own Dropbox. Everything is encrypted with a passphrase only you know.</p>
      <p class="mute"><small>Lifelog gets a folder of its own (Dropbox → Apps → ${esc(DBX_FOLDER || 'the folder named after the app')}) and can’t see the rest of your Dropbox.</small></p><button class="primary" id="syConnect">Connect Dropbox</button>`;
    $('#syConnect').onclick = () => dbxConnect().catch(e => toast(e.message, 12000));
    return;
  }
  if (!SY.key) { el.innerHTML = `<h3>Sync and backup</h3><p>Connected to Dropbox. Enter your passphrase to start syncing.</p>${SY.err ? `<p class="warn"><small>${esc(SY.err)}</small></p>` : ''}<button class="primary" id="syKey">Enter passphrase</button> <button id="syOff">Disconnect</button>`;
    $('#syKey').onclick = () => syncAfterAuth().catch(e => { SY.err = e.message; toast(e.message, 12000); renderSyncCard(); }); $('#syOff').onclick = async () => { await syncDisconnect(); renderSyncCard(); }; return; }
  const waiting = await outboxCount(), others = Object.values(st.seen || {});
  el.innerHTML = `<h3>Sync and backup</h3>
    <table class="mtable"><tr><td>This device</td><td>${esc(st.devName)} <a href="#" id="syName"><small>rename</small></a></td></tr>
    <tr><td>Last synced</td><td>${SY.busy ? esc(SY.status) : ago(st.lastSync)}</td></tr>
    <tr><td>Edits waiting to upload</td><td>${waiting.toLocaleString(LANG)}</td></tr>
    ${others.map(o => `<tr><td>${esc(o.name)}</td><td>last edit ${ago(o.at)}</td></tr>`).join('')}</table>
    ${SY.err ? `<p class="warn"><small>${esc(SY.err)}</small></p>` : ''}
    <p class="mute"><small>To add new data, put the file in <b>Dropbox → Apps → ${esc(DBX_FOLDER || 'your Lifelog folder')} → Inbox</b>: a Google Timeline export, a bank export (.xlsx, .csv, or an American Express PDF invoice), digital receipts from Kivra, the ICA app or Willys (PDF, as many as you like), EasyPark receipts (PDF), receipts read from your email (Lifelog's .json files), photo locations, calendars (.ics), emails (.eml), a setlist.fm list, a Lifelog backup file, photos (each goes to the day it was taken, as a small copy). The next device that syncs imports it and keeps an encrypted copy in “archive”. A full backup is made daily (30 days, then monthly for a year).</small></p>
    ${SY.log.length ? `<ol class="mlist">${SY.log.slice(0, 5).map(l => `<li><small>${esc(l.name)} · ${esc(l.msg)}</small></li>`).join('')}</ol>` : ''}
    <div class="btns"><button class="primary" id="syNow">Sync now</button><button id="syOff">Disconnect this device</button></div>`;
  $('#syNow').onclick = () => syncNow('button');
  $('#syName').onclick = async e => { e.preventDefault(); const n = prompt('Name this device (as your other devices will show it)', st.devName); if (n && n.trim()) { st.devName = n.trim().slice(0, 40); await sSave(); renderSyncCard(); } };
  $('#syOff').onclick = async () => { if (!confirm('Stop syncing on this device? Your data stays here and in Dropbox.')) return; await syncDisconnect(); renderSyncCard(); };
}
const fmtAgo = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : new Date(t).toLocaleDateString(LANG, {day: 'numeric', month: 'short'}); };

// ---------------------------------------------------------------- bank exports (.csv, .xlsx, Amex .pdf)
// Finds the date, text and amount columns by their names (Swedish or English), adds only rows Lifelog
// doesn't have yet (same day and amount as a purchase already there counts as the same), then links them
// to visits the usual way: your shop rules and the shops you placed on the map.
async function readXlsx(buf) {
  const u = new Uint8Array(buf), dv = new DataView(buf), files = {};
  let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return null;
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for (let i = 0; i < n; i++) {
    const meth = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    files[td.decode(u.slice(p + 46, p + 46 + nl))] = {meth, csize, off}; p += 46 + nl + xl + cl;
  }
  const read = async name => { const f = files[name]; if (!f) return null;
    const s = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), raw = u.slice(s, s + f.csize);
    return td.decode(f.meth ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw); };
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const ss = [...(xml((await read('xl/sharedStrings.xml')) || '<a/>').getElementsByTagName('si'))].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join(''));
  const sheet = Object.keys(files).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)))[0];
  if (!sheet) return null;
  const col = r => { let c = 0; for (const ch of r.replace(/\d+/g, '')) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };
  return [...xml(await read(sheet)).getElementsByTagName('row')].map(row => {
    const out = [];
    for (const c of row.getElementsByTagName('c')) {
      const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent ?? [...c.getElementsByTagName('t')].map(x => x.textContent).join('');
      out[col(c.getAttribute('r'))] = t === 's' ? ss[+v] : t === 'str' || t === 'inlineStr' || t === 'b' ? v : v === '' ? '' : +v;
    }
    return out;
  });
}
function readCsv(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split('\n').slice(0, 5).join('\n'), sep = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const BANK_COLS = {
  date: /^(transaktionsdatum|transaktionsdag|datum|bokföringsdatum|bokföringsdag|bokförd|reskontradatum|valutadatum|date|transaction date|booking date|posted)$/,
  text: /^(text|inköpsställe|beskrivning|specifikation|transaktion|transaktionstext|mottagare|motpart|meddelande|rubrik|namn|description|details|merchant|payee|name)$/,
  amount: /^(belopp|belopp i sek|summa|amount|belopp sek)$/,
  out: /^(uttag|debet|debit|utgående)$/, in: /^(insättning|kredit|credit|ingående)$/,
};
function bankDate(v) {
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + v * 864e5); return d.toISOString().slice(0, 10); }
  const s = String(v ?? '').trim(); let m;
  if ((m = s.match(/^(\d{4})-?(\d\d)-?(\d\d)/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d\d?)[./](\d\d?)[./](\d{4})/))) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return null;
}
function bankAmount(v) {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').replace(/[\s ]|sek|kr/gi, '').replace(/−/g, '-'); if (!s) return null;
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  const n = parseFloat(s); return isNaN(n) ? null : n;
}
// Statements as PDF: American Express (Sweden) monthly invoices. The text is read straight from the PDF
// (no OCR): every line that starts with a transaction date and a processing date, and ends with an amount.
async function pdfRuns(buf) {
  const u = new Uint8Array(buf), raw = new TextDecoder('latin1').decode(u), pages = [];
  const inflate = async b => new TextDecoder('latin1').decode(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  for (const m of raw.matchAll(/stream(\r\n|\r|\n)/g)) {
    const dict = raw.slice(Math.max(0, m.index - 400), m.index), d = dict.slice(dict.lastIndexOf('obj') + 3);
    if (!/FlateDecode/.test(d) || /Length1|\/Image|\/XRef|\/ObjStm|\/Metadata/.test(d)) continue;
    const st = m.index + m[0].length, len = d.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/);
    let end = len ? st + +len[1] : raw.indexOf('endstream', st); if (end < st) continue;
    if (!len) while (end > st && /[\r\n]/.test(raw[end - 1])) end--;
    let txt; try { txt = await inflate(u.subarray(st, end)); } catch (e) { continue; }
    if (!/\bBT\b/.test(txt) || !/T[Jj]\b/.test(txt)) continue;
    const runs = []; let x = 0, y = 0, f = '';
    const str = t => t.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (q, c) => /\d/.test(c) ? String.fromCharCode(parseInt(c, 8)) : ({n: '\n', r: '', t: '\t', b: '', f: ''})[c] ?? c);
    const hex = h => { h = h.replace(/\s/g, ''); let o = ''; for (let i = 0; i < h.length; i += 2) o += String.fromCharCode(parseInt(h.substr(i, 2).padEnd(2, '0'), 16)); return o; };
    const re = /\/([^\s/\[\]()<>]+)\s+[\d.]+\s+Tf|([\d.\-]+)\s+([\d.\-]+)\s+T[dD]|[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+([\d.\-]+)\s+([\d.\-]+)\s+Tm|\[((?:\((?:\\.|[^\\)])*\)|<[\da-fA-F\s]*>|[^\]])*)\]\s*TJ|\(((?:\\.|[^\\)])*)\)\s*Tj|<([\da-fA-F\s]*)>\s*Tj/g;
    for (const q of txt.matchAll(re)) {
      if (q[1]) f = q[1];
      else if (q[2] != null) { x += +q[2]; y += +q[3]; }
      else if (q[4] != null) { x = +q[4]; y = +q[5]; }
      else {
        const t = q[6] != null ? [...q[6].matchAll(/\(((?:\\.|[^\\)])*)\)|<([\da-fA-F\s]*)>/g)].map(z => z[1] != null ? str(z[1]) : hex(z[2])).join('') : q[7] != null ? str(q[7]) : hex(q[8]);
        if (t.trim()) runs.push({x, y, f, t});
      }
    }
    pages.push(runs);
  }
  return pages;
}
async function readAmexPdf(buf) {
  const pages = await pdfRuns(buf);
  if (!pages.some(r => r.some(z => /American Express|americanexpress/i.test(z.t)))) return null;
  const DT = '(\\d\\d) ?\\. ?(\\d\\d) ?\\. ?(\\d\\d)', TX = new RegExp(`^${DT} ${DT} (.+?) (-?[\\d.]+,\\d\\d)$`);
  const rows = [['Transaktionsdatum', 'Text', 'Belopp', 'Details', 'Card']];
  for (const runs of pages) for (const col of [runs.filter(r => r.x < 276), runs.filter(r => r.x >= 276)]) {
    const lines = [];
    for (const r of col.sort((a, b) => b.y - a.y || a.x - b.x)) { const l = lines.find(l => Math.abs(l.y - r.y) < 1.6); if (l) l.r.push(r); else lines.push({y: r.y, r: [r]}); }
    let cur = null, py = 0;
    for (const l of lines.sort((a, b) => b.y - a.y)) {
      const near = py - l.y < 12; py = l.y;
      const t = l.r.sort((a, b) => a.x - b.x).map(r => r.t.trim()).join(' ').replace(/\s+/g, ' '), m = t.match(TX);
      if (m) { cur = ['20' + m[3] + '-' + m[2] + '-' + m[1], m[7], m[8][0] === '-' ? m[8].slice(1) : '-' + m[8], '', 'American Express']; rows.push(cur); continue; }    // the invoice shows purchases as plus
      if (cur && near && cur[3].split(' · ').length < 3 && /^[\w\s*#\/.,:&'+\-()åäöÅÄÖéüÉÜ]{2,40}$/.test(t) && !/^(CR|Summa|Nya köp|Transaktions|datum)/.test(t)) cur[3] = cur[3] ? cur[3] + ' · ' + t : t;
      else if (cur && !/^CR$/.test(t)) cur = null;
    }
  }
  return rows.length > 1 ? rows : null;
}
async function bankRows(file) {
  const n = file.name.toLowerCase();
  if (n.endsWith('.xlsx')) return readXlsx(await file.arrayBuffer());
  if (n.endsWith('.pdf')) return readAmexPdf(await file.arrayBuffer());
  if (/\.(csv|txt|tsv)$/.test(n)) {
    const buf = await file.arrayBuffer(); let t = new TextDecoder('utf-8').decode(buf);
    if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);       // older Swedish bank exports
    return readCsv(t);
  }
  return null;
}
const BANK_FILE = /\.(csv|txt|tsv|xlsx|pdf)$/i;
// money going out is what Lifelog shows as purchases; these are not purchases: the card bill's monthly total
// (the card file has each purchase), moving money between your own accounts, and paying the card bill
const BANK_SKIP = /^(periodens köp|överf(öring)? (mobil|internet|egna)|överföring egna|från lön|betalning mottagen|inbetalning|betalning,? tack)/i;
async function bankFileRows(file) {
  const rows = await bankRows(file); if (!rows) return null;
  let h = -1, C = {};
  for (let i = 0; i < Math.min(rows.length, 25) && h < 0; i++) {
    const c = {}; (rows[i] || []).forEach((x, j) => { const k = String(x ?? '').trim().toLowerCase(); for (const [f, re] of Object.entries(BANK_COLS)) if ((c[f] === undefined || f === 'date' && /^(transaktions|transaction)/.test(k)) && re.test(k)) c[f] = j; });
    if (c.date !== undefined && c.text !== undefined && (c.amount !== undefined || c.out !== undefined)) { h = i; C = c; }
  }
  if (h < 0) return null;
  const head = rows[h].map(x => String(x ?? '').trim()), out = [];
  let skipped = 0;
  for (const r of rows.slice(h + 1)) {
    const day = bankDate(r[C.date]), title = String(r[C.text] ?? '').trim().replace(/\s+/g, ' ');
    let amt = C.amount !== undefined ? bankAmount(r[C.amount]) : null;
    if (amt == null && C.out !== undefined) { const o = bankAmount(r[C.out]), i = C.in !== undefined ? bankAmount(r[C.in]) : null; amt = o ? -Math.abs(o) : i ? Math.abs(i) : null; }
    if (!day || amt == null || !title) continue;
    if (amt >= 0 || BANK_SKIP.test(title)) { skipped++; continue; }
    const extra = Object.fromEntries(head.map((x, j) => [x, r[j]]).filter(([x, v], j) => x && v !== '' && v != null && ![C.date, C.text, C.amount, C.out, C.in].includes(j) && !/^(saldo|balance|reskontradatum|valuta)$/i.test(x)).slice(0, 6).map(([x, v]) => [x, String(v)]));
    out.push({day, title, amt, extra});
  }
  return {rows: out, skipped};
}
// one or more bank files: rows Lifelog already has are left out (same day and amount as a purchase already
// there, or within 2 days when the shop's first word is the same too: banks and card statements can date a
// purchase differently), and so are rows of a file whose twin was in an earlier file
async function importBankFiles(files, dry) {
  const have = new Map(), w1 = t => shopKey(t).split(' ')[0];
  // rows from the files being added now must match by shop too: two cards can both have a 149 kr purchase that day
  const put = (day, a, t, now) => { const k = day + '|' + Math.abs(a).toFixed(2); if (!have.has(k)) have.set(k, []); have.get(k).push(now ? '\u0001' + w1(t) : w1(t)); };
  for (const it of S.items.values()) if (it.kind === 'transaction' && it.src !== 'receipt') { const a = amountOf(it); if (a) put(it.day, a, it.title); }
  const taken = (day, amt, title) => {
    const at = d => have.get(d + '|' + Math.abs(amt).toFixed(2)) || [];
    const w = w1(title); let l = at(day), i = l.findIndex(x => x === w || x === '\u0001' + w);
    if (i < 0) i = l.findIndex(x => x[0] !== '\u0001');
    if (i >= 0) { l.splice(i, 1); return true; }
    for (const o of [-1, 1, -2, 2]) { l = at(addDays(day, o)); i = l.findIndex(x => x === w || x === '\u0001' + w); if (i >= 0) { l.splice(i, 1); return true; } }
    return false;
  };
  const add = [], ids = new Set(); let rows = 0, skipped = 0, read = 0;
  for (const file of files) {
    const r = await bankFileRows(file); if (!r) continue;
    read++; rows += r.rows.length + r.skipped; skipped += r.skipped;
    const seen = new Map(), mine = [];
    for (const {day, title, amt, extra} of r.rows) {
      const k = day + '|' + Math.abs(amt).toFixed(2), occ = (seen.get(k + title) || 0) + 1; seen.set(k + title, occ);
      if (taken(day, amt, title)) continue;       // already there
      const id = 'bank-' + fnv(`${day}|${title}|${amt.toFixed(2)}|${occ}`).toString(36);
      if (S.items.has(id) || ids.has(id)) continue;
      ids.add(id); mine.push([day, amt, title]);
      const amount = `${Math.abs(amt).toLocaleString('en', {minimumFractionDigits: 2, maximumFractionDigits: 2}).replace(/,/g, ' ')} SEK`;
      add.push({id, kind: 'transaction', title, text: amount, tags: [], url: '', src: 'bank', created: Date.now(), updated: Date.now(),
        meta: {Amount: amount, From: file.name, ...extra}, t: day + 'T00:00', day, ll: null, llSrc: null, allDay: true});
    }
    for (const m of mine) put(...m, true);
  }
  if (!read) return null;
  if (dry) return {rows, skipped, add};
  if (!add.length) return 'bank file: nothing new';
  const idx = bankShopIndex(); for (const it of add) cleanBankItem(it, idx);
  await dbPutMany('items', add);
  for (const it of add) S.items.set(it.id, it);
  indexItems(); await applyShopRules(); await applyGeo();
  if (S.rcpt?.size) await applyReceipts();      // receipts counted on their own step aside for the bank's purchases
  const days = [...new Set(add.map(i => i.day))].sort();
  return `${add.length} new purchase${add.length > 1 ? 's' : ''} · ${days[0]}${days.length > 1 ? ' – ' + days[days.length - 1] : ''}`;
}
// Card files name a shop the way the card terminal does: in capitals, cut at 20 characters, with the town
// tacked on and å/ä/ö written as "A." or "O." (LUNCHBAR GA.RDEN, CIRCLE K CENTRUM STA). Older purchases, from the
// bank's app, have the clean name, address and category. A new row takes those from the older shop whose name
// it starts with (and the branch whose address fits the rest best), so the shop rules, places on the map,
// lunches and bills you set up for that shop work for it too. The bank's own text is kept as "Bank text".
const rawShop = t => shopKey(String(t).replace(/([AO])\.(?=[A-Z])/g, '$1')).split(' ').filter(Boolean);
function bankShopIndex() {
  const by = new Map();      // first word of the name -> branches: name + address
  for (const it of S.items.values()) {
    if (it.kind !== 'transaction' || it.src === 'bank' || it.src === 'receipt' || !it.title) continue;
    const tk = shopKey(it.title).split(' ').filter(Boolean); if (!tk.length) continue;
    let l = by.get(tk[0]); if (!l) by.set(tk[0], l = new Map());
    const k = it.title + '|' + (it.meta?.Address || ''), e = l.get(k);
    if (e) { e.n++; if (it.day > e.src.day) e.src = it; }
    else l.set(k, {tk, at: shopKey(it.meta?.Address || '').split(' ').filter(w => w.length > 1), n: 1, src: it});
  }
  return by;
}
function matchBankShop(title, idx) {
  const r = rawShop(title), l = r.length && idx.get(r[0]); if (!l) return null;
  let best = null;
  for (const e of l.values()) {
    const t = e.tk; let ok = true;
    for (let i = 0; i < t.length && ok; i++) {
      if (i >= r.length) ok = title.length >= 18;                           // the terminal cut the name short
      else if (r[i] !== t[i]) ok = i === r.length - 1 && r[i].length > 1 && t[i].startsWith(r[i]);
    }
    if (!ok) continue;
    const rest = r.slice(t.length).filter(w => w.length > 1);
    const fit = rest.filter(w => e.at.some(a => a.startsWith(w) || (w.length > 3 && w.startsWith(a)))).length;
    // the very same text first (a rule you made may hang on it), then names from the bank's app (they have a
    // category), then the longest name, the best-fitting address and the branch you use most
    const score = (t.join(' ') === r.join(' ') ? 1e5 : 0) + ((e.src.tags || []).length || e.src.meta?.Category ? 1e4 : 0) + t.length * 100 + fit * 10 + Math.min(e.n, 9);
    if (!best || score > best.score) best = {e, fit, score, branches: [...l.values()].filter(o => o.tk.join(' ') === t.join(' ')).length};
  }
  return best;
}
function cleanBankItem(it, idx) {
  if (it.kind !== 'transaction' || it.src !== 'bank' || it.meta?.['Bank text']) return false;
  const m = matchBankShop(it.title, idx); if (!m) return false;
  const o = m.e.src;
  it.meta = {...it.meta, 'Bank text': it.title}; it.title = o.title;     // same text: keeps it, adds the category
  if (o.meta?.Address && (m.fit || m.branches === 1)) it.meta.Address = o.meta.Address;      // not a guessed branch
  for (const k of ['Category', 'Country']) if (o.meta?.[k] && !it.meta[k]) it.meta[k] = o.meta[k];
  it.tags = [...new Set([...(o.tags || []), ...(it.tags || [])])];
  it.updated = Date.now();
  return true;
}
async function cleanBankNames() {
  const idx = bankShopIndex(), ch = [];
  for (const it of S.items.values()) if (cleanBankItem(it, idx)) ch.push(it);
  if (!ch.length) return 0;
  await dbPutMany('items', ch); indexItems(); await applyShopRules(); await applyGeo();
  return ch.length;
}
// bank files picked or dropped by hand: show what's new before adding it
async function bankFileDialog(files) {
  if (!files.length || !files.every(f => BANK_FILE.test(f.name))) return false;
  let r; try { r = await importBankFiles(files, true); } catch (e) { console.warn(e); return false; }
  if (!r) return false;
  $('#toast').hidden = true;
  const days = [...new Set(r.add.map(i => i.day))].sort(), sum = r.add.reduce((t, i) => t + (amountOf(i) || 0), 0), have = r.rows - r.add.length - r.skipped;
  const name = files.length === 1 ? esc(files[0].name) : `${files.length} files`;
  modal(`<h2>Bank file${files.length > 1 ? 's' : ''}</h2><p>${name}: ${r.rows.toLocaleString(LANG)} rows, <b>${r.add.length.toLocaleString(LANG)} new</b>${r.add.length ? ` (${days[0]} – ${days[days.length - 1]})` : ''}.${have > 0 ? ` ${have.toLocaleString(LANG)} are already in Lifelog.` : ''}${r.skipped ? ` ${r.skipped.toLocaleString(LANG)} are money coming in, card-bill payments or transfers between your own accounts, and are left out.` : ''}</p>
    ${r.add.length ? `<table class="mtable">${r.add.slice(0, 8).map(i => `<tr><td>${i.day}</td><td>${esc(i.title)}</td><td class="num">${esc(i.text)}</td></tr>`).join('')}${r.add.length > 8 ? `<tr><td colspan="3" class="mute">and ${r.add.length - 8} more · ${Math.round(sum).toLocaleString(LANG)} SEK in all</td></tr>` : ''}</table>` : ''}
    <div class="btns">${r.add.length ? `<button class="primary" id="bfOk">Add ${r.add.length} purchase${r.add.length > 1 ? 's' : ''}</button>` : ''}<button id="bfNo">${r.add.length ? 'Cancel' : 'Close'}</button></div>`, b => {
    $('#bfNo', b).onclick = closeModal;
    if ($('#bfOk', b)) $('#bfOk', b).onclick = async () => { $('#bfOk', b).disabled = true; const msg = await importBankFiles(files); closeModal(); toast(msg, 6000); route(); };
  });
  return true;
}
