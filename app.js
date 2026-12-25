/* Lifelog — a personal, local-first timeline browser.
   All data lives in this browser's IndexedDB. Nothing is uploaded anywhere,
   except optional place-name lookups (OpenStreetMap Nominatim) if you turn them on. */
'use strict';

// ---------------------------------------------------------------- constants
const MODES = {
  WALKING:{i:'🚶',l:'Walking',c:'#2e9d5b'}, RUNNING:{i:'🏃',l:'Running',c:'#2e9d5b'},
  CYCLING:{i:'🚲',l:'Cycling',c:'#7cb518'}, IN_PASSENGER_VEHICLE:{i:'🚗',l:'Car',c:'#e07a1f'},
  IN_VEHICLE:{i:'🚗',l:'Vehicle',c:'#e0a01f'}, IN_TAXI:{i:'🚕',l:'Taxi',c:'#e0b91f'},
  MOTORCYCLING:{i:'🏍',l:'Motorcycle',c:'#e07a1f'}, IN_BUS:{i:'🚌',l:'Bus',c:'#c0392b'},
  IN_SUBWAY:{i:'🚇',l:'Subway',c:'#2c6fd1'}, IN_TRAIN:{i:'🚆',l:'Train',c:'#6a4cc9'},
  IN_TRAM:{i:'🚊',l:'Tram',c:'#1aa3a3'}, FLYING:{i:'✈️',l:'Flight',c:'#d6336c'},
  BOATING:{i:'⛴',l:'Boat',c:'#0b7ea3'}, IN_FERRY:{i:'⛴',l:'Ferry',c:'#0b7ea3'},
  SKIING:{i:'⛷',l:'Skiing',c:'#5aa9e6'}, UNKNOWN_ACTIVITY_TYPE:{i:'↝',l:'Moving',c:'#888'},
};
const mode = m => MODES[m] || {i:'↝', l:(m||'Moving').toLowerCase().replace(/_/g,' '), c:'#888'};
const KINDS = {
  note:{i:'📝',l:'Note'}, photo:{i:'📷',l:'Photo'}, video:{i:'🎬',l:'Video'},
  receipt:{i:'🧾',l:'Receipt'}, ticket:{i:'🎫',l:'Ticket'}, email:{i:'✉️',l:'Email'},
  event:{i:'📅',l:'Event'}, document:{i:'📄',l:'Document'}, link:{i:'🔗',l:'Link'},
  data:{i:'◆',l:'Data'}, parking:{i:'🅿️',l:'Parking'}, diary:{i:'📔',l:'Diary'}, transaction:{i:'💳',l:'Transaction'}, concert:{i:'🎤',l:'Concert'}, watched:{i:'📺',l:'Watched'}, income:{i:'💰',l:'Income'},
};
const kind = k => KINDS[k] || {i:'◆', l:k||'Item'};
const PTYPE = {HOME:'Home',INFERRED_HOME:'Home',WORK:'Work',INFERRED_WORK:'Work',
  SEARCHED_ADDRESS:'Searched address',ALIASED_LOCATION:'Saved place',UNKNOWN:'Place'};
const PICON = t => /HOME/.test(t)?'🏠':/WORK/.test(t)?'💼':'📍';
const CATS = {
  restaurant:{i:'🍽',l:'Restaurant'}, cafe:{i:'☕',l:'Café'}, bar:{i:'🍺',l:'Bar / pub'}, museum:{i:'🏛',l:'Museum'},
  gallery:{i:'🖼',l:'Gallery / art'}, records:{i:'💿',l:'Record store'}, books:{i:'📚',l:'Bookshop'}, shop:{i:'🛍',l:'Shop'},
  grocery:{i:'🛒',l:'Grocery'}, alcohol:{i:'🍷',l:'Alcohol / Systembolaget'}, music:{i:'🎵',l:'Concert / venue'}, cinema:{i:'🎬',l:'Cinema'}, theatre:{i:'🎭',l:'Theatre'},
  mall:{i:'🏬',l:'Shopping centre'}, recycling:{i:'♻️',l:'Recycling station'}, bath:{i:'🏊',l:'Public bath / swimming'},
  park:{i:'🌳',l:'Park / nature'}, beach:{i:'🏖',l:'Beach'}, sport:{i:'🏋',l:'Sport / gym'}, hotel:{i:'🏨',l:'Hotel'},
  airport:{i:'🛫',l:'Airport'}, station:{i:'🚉',l:'Station'},
  secondhand:{i:'🔄',l:'Second hand / antiques'}, fuel:{i:'⛽',l:'Gas station'}, car:{i:'🔧',l:'Car service / wash'}, parking:{i:'🅿️',l:'Parking'},
  beauty:{i:'💇',l:'Hair / beauty'}, pharmacy:{i:'💊',l:'Pharmacy'}, dentist:{i:'🦷',l:'Dentist'}, library:{i:'📖',l:'Library'},
  bank:{i:'🏧',l:'Bank / ATM'}, diy:{i:'🔨',l:'Hardware / DIY'}, electronics:{i:'🖥',l:'Electronics'}, clothes:{i:'👕',l:'Clothing / shoes'},
  furniture:{i:'🛋',l:'Home / furniture'}, games:{i:'🎲',l:'Games / toys'}, fastfood:{i:'🍔',l:'Fast food'}, sights:{i:'📸',l:'Sights / landmark'},
  friends:{i:'👥',l:'Friends'}, family:{i:'👪',l:'Family'},
  photo:{i:'📷',l:'Camera shop'}, art:{i:'🎨',l:'Art supplies'}, watches:{i:'⌚',l:'Watches / watchmaker'}, optician:{i:'👓',l:'Optician'},
  health:{i:'🏥',l:'Health'}, school:{i:'🎓',l:'School'}, worship:{i:'⛪',l:'Church / worship'}, work:{i:'💼',l:'Work'},
  home:{i:'🏠',l:'Home'}, other:{i:'📍',l:'Other'},
};
const cat = c => c ? (CATS[c] || {i:'🏷', l:c}) : null;
// visit groups for the day timeline: each has its own hue, and a badge shape
const VG_STYLE_L = {food: 'Food & drink', grocery: 'Grocery', shop: 'Shopping', culture: 'Culture', nature: 'Nature & sport', travel: 'Travel', service: 'Services & health', people: 'Friends & family'};
const VGROUPS = {
  home: ['home'], work: ['work'], food: ['restaurant', 'cafe', 'bar', 'fastfood'], grocery: ['grocery', 'alcohol'],
  shop: ['mall', 'shop', 'records', 'books', 'secondhand', 'electronics', 'clothes', 'furniture', 'games', 'diy', 'photo', 'art', 'watches'],
  culture: ['museum', 'gallery', 'music', 'cinema', 'theatre', 'sights', 'library'], nature: ['park', 'beach', 'sport', 'bath'],
  travel: ['hotel', 'airport', 'station', 'fuel', 'car', 'parking'], people: ['friends', 'family'],
  service: ['beauty', 'pharmacy', 'dentist', 'optician', 'health', 'bank', 'recycling', 'school', 'worship'],
};
// the place window's kind picker: grouped like the day page's colours, the rest under Other
const CAT_PICK = (() => {
  const order = ['food', 'grocery', 'shop', 'culture', 'nature', 'travel', 'service', 'people'];
  const out = order.map(g => [VG_STYLE_L[g], VGROUPS[g].filter(k => CATS[k])]);
  const used = new Set(out.flatMap(x => x[1]));
  out.push(['Home, work, other', ['home', 'work', ...Object.keys(CATS).filter(k => !used.has(k) && k !== 'home' && k !== 'work')].filter(k => CATS[k])]);
  return out;
})();
const VGROUP_OF = Object.fromEntries(Object.entries(VGROUPS).flatMap(([g, cs]) => cs.map(c => [c, g])));
const VG_STYLE = {home: [220, 18, 'Home'], work: [205, 75, 'Work'], food: [32, 90, 'Food & drink'], grocery: [78, 70, 'Grocery'], shop: [318, 75, 'Shopping'],
  culture: [265, 75, 'Culture'], nature: [145, 65, 'Nature & sport'], travel: [175, 70, 'Travel'], people: [8, 80, 'Friends & family'], service: [48, 35, 'Services & health'], other: [210, 6, 'Other / unknown']};
// a visit shown under the shop you paid at: found in the GPS track it's that kind of shop, otherwise it's a lunch stop
const shopCatOf = v => v.gps && v.shop ? nameCat(v.shop) || null : null;
const vgOf = v => v.drive ? 'other' : v.gps && v.shop ? (VGROUP_OF[shopCatOf(v)] || 'other') : v.lunchAtWork || v.shop ? 'food' : vgroup(v.pid);
const vgroup = pid => { const p = S.places.get(pid); return p ? (isWorkPlace(p) ? 'work' : VGROUP_OF[placeCat(p)] || 'other') : 'other'; };
// Map OpenStreetMap categories (from place lookup) to ours
function osmCat(c, t) {
  const k = c + '/' + t;
  const M = [[/shop\/mall|shop\/department_store|amenity\/marketplace/,'mall'],[/amenity\/recycling|amenity\/waste_transfer_station/,'recycling'],[/amenity\/public_bath|leisure\/(water_park|swimming_pool|swimming_area)/,'bath'],[/shop\/(alcohol|wine|beverages)/,'alcohol'],[/amenity\/fast_food/,'fastfood'],[/shop\/(second_hand|charity|antiques)/,'secondhand'],[/amenity\/fuel/,'fuel'],
    [/shop\/(car_repair|tyres|car_parts)|amenity\/car_wash/,'car'],[/amenity\/(parking|parking_entrance)/,'parking'],
    [/shop\/(hairdresser|beauty|cosmetics|perfumery)/,'beauty'],[/amenity\/pharmacy|shop\/chemist/,'pharmacy'],[/amenity\/dentist/,'dentist'],[/shop\/optician/,'optician'],[/shop\/(photo|camera)/,'photo'],[/shop\/(art|craft)/,'art'],[/shop\/(watches|jewelry)/,'watches'],
    [/amenity\/library/,'library'],[/amenity\/(bank|atm|bureau_de_change)/,'bank'],[/shop\/(doityourself|hardware|trade|paint)/,'diy'],
    [/shop\/(electronics|computer|mobile_phone|hifi)/,'electronics'],[/shop\/(clothes|shoes|fashion|boutique|sports)/,'clothes'],
    [/shop\/(furniture|interior_decoration|houseware|frame|kitchen)/,'furniture'],[/shop\/(games|toys|hobby|model|video_games|anime)/,'games'],
    [/tourism\/(attraction|viewpoint)|historic\//,'sights'],
    [/amenity\/(restaurant|food_court)/,'restaurant'],[/amenity\/(cafe|ice_cream)/,'cafe'],[/amenity\/(bar|pub|nightclub|biergarten)/,'bar'],
    [/tourism\/museum/,'museum'],[/tourism\/(gallery|artwork)|amenity\/arts_centre/,'gallery'],[/shop\/music/,'records'],[/shop\/books/,'books'],
    [/shop\/(supermarket|convenience|greengrocer|bakery|butcher)/,'grocery'],[/^shop\//,'shop'],[/amenity\/(cinema)/,'cinema'],[/amenity\/(theatre)/,'theatre'],
    [/amenity\/(music_venue|concert_hall)/,'music'],[/leisure\/(park|garden|nature_reserve)|boundary\/national_park|natural\/(wood|peak)/,'park'],[/natural\/beach/,'beach'],
    [/leisure\/(fitness_centre|sports_centre|stadium|pitch|swimming_pool)/,'sport'],[/tourism\/(hotel|hostel|guest_house|motel)/,'hotel'],
    [/aeroway\//,'airport'],[/railway\/(station|halt)|public_transport\/station/,'station'],[/amenity\/(hospital|clinic|doctors|dentist|pharmacy)/,'health'],
    [/amenity\/(school|university|college|kindergarten)/,'school'],[/amenity\/place_of_worship/,'worship']];
  for (const [re, v] of M) if (re.test(k)) return v;
  return null;
}
const CHECKABLE = {WALKING:[0,9],RUNNING:[0,22],CYCLING:[0,40],IN_PASSENGER_VEHICLE:[0,200],IN_VEHICLE:[0,200],IN_TAXI:[0,180],MOTORCYCLING:[0,220],
  IN_BUS:[0,130],IN_SUBWAY:[0,110],IN_TRAM:[0,80],IN_TRAIN:[0,360],BOATING:[0,90],IN_FERRY:[0,90],SKIING:[0,120]};

// ---------------------------------------------------------------- helpers
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
// a link from imported data opens only if it is a web address: a file could otherwise hide a javascript: link that runs code when clicked
const webURL = u => /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad = n => String(n).padStart(2, '0');
const LANG = navigator.language || 'en';
const fmtKm = m => m >= 100000 ? Math.round(m/1000).toLocaleString(LANG)+' km' : m >= 1000 ? (m/1000).toFixed(1)+' km' : Math.round(m)+' m';
const hm = s => s ? s.slice(11, 16) : '';
const dayOf = s => s.slice(0, 10);
const toDate = d => new Date(d + 'T12:00:00Z');
const addDays = (d, n) => { const x = toDate(d); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); };
const fmtDay = (d, opt={weekday:'long', day:'numeric', month:'long', year:'numeric'}) => toDate(d).toLocaleDateString(LANG, {...opt, timeZone:'UTC'});
const addMin = (s, m) => new Date(Date.parse(s + 'Z') + m * 60000).toISOString().slice(0, 16);
const minsBetween = (a, b) => (Date.parse(b+'Z') - Date.parse(a+'Z'))/60000;
const fmtDur = m0 => { const m = Math.round(m0); return m < 60 ? Math.round(m)+' min' : m < 1440 ? Math.floor(m/60)+' h'+(m%60 ? ' '+(m%60)+' min' : '') : (m/1440).toFixed(1)+' days'; };
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const wallFromDate = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
function parseLL(s) {
  if (s == null) return null;
  if (typeof s === 'object') { if (s.latitudeE7 != null) return [s.latitudeE7/1e7, s.longitudeE7/1e7]; if (s.latLng) return parseLL(s.latLng); return null; }
  const m = String(s).replace('geo:', '').replace(/°/g, '').split(',');
  const a = parseFloat(m[0]), b = parseFloat(m[1]);
  return isFinite(a) && isFinite(b) ? [Math.round(a*1e6)/1e6, Math.round(b*1e6)/1e6] : null;
}
function offOf(iso) { // minutes east of UTC from an ISO string
  const m = String(iso).match(/([+-])(\d\d):?(\d\d)$/);
  return m ? (m[1] === '-' ? -1 : 1) * (+m[2]*60 + +m[3]) : 0;
}
const localStr = (ms, off) => new Date(ms + off*60000).toISOString().slice(0, 16);
function toast(msg, ms=3500) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); if (ms) toast.h = setTimeout(() => t.hidden = true, ms); }

// ---------------------------------------------------------------- IndexedDB
let db;
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('lifelog', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('days', {keyPath:'date'});
      d.createObjectStore('places', {keyPath:'id'});
      d.createObjectStore('trips', {keyPath:'id'});
      d.createObjectStore('items', {keyPath:'id'}).createIndex('day', 'day');
      d.createObjectStore('blobs');
      d.createObjectStore('meta');
    };
    r.onsuccess = () => res(db = r.result);
    r.onerror = () => rej(r.error);
  });
}
const rq = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const os = (s, m='readonly') => db.transaction(s, m).objectStore(s);
const dbGet = (s, k) => rq(os(s).get(k));
const dbAll = s => rq(os(s).getAll());
const dbKeys = s => rq(os(s).getAllKeys());
const APP_V = 166, BACKUP_V = 2;    // APP_V follows the cache name in sw.js
// every write also tells sync.js, which records edits to purchases, notes, places and your corrections
const dbPut = (s, v, k) => { syncTrack(s, v, k); return rq(os(s, 'readwrite').put(v, k)); };
const dbDel = (s, k) => { if (s === 'items' || s === 'places') syncTrack(s, undefined, k); return rq(os(s, 'readwrite').delete(k)); };
const dbClear = s => rq(os(s, 'readwrite').clear());
function dbPutMany(s, arr, keyFn) {
  return new Promise((res, rej) => {
    const t = db.transaction(s, 'readwrite'), o = t.objectStore(s);
    for (const v of arr) keyFn ? o.put(v, keyFn(v)) : o.put(v);
    if (s === 'items' || s === 'places') for (const v of arr) syncTrack(s, v);
    t.oncomplete = res; t.onerror = () => rej(t.error);
  });
}

// ---------------------------------------------------------------- state
const S = {
  rcpt: new Map(),      // receipt id -> grocery receipt (lines, time, store)
  rcptByTx: new Map(),  // purchase id -> its receipt
  prodGroup: {},        // product (barcode or name) -> group you chose
  summary: {},          // date -> {km (meters), v (#places), modes:{mode:meters}}
  places: new Map(),
  items: new Map(),     // id -> item (metadata only)
  byDay: new Map(),     // date -> [item]
  trips: [],
  settings: {geoAuto:false},
  metric: 'pattern',
  day: null,
  modeFix: {},          // "start|end" -> {m: mode, ok: true}  (your corrections; survive re-import)
  visitFix: {},         // "start|end|pid" -> pid   (one visit reassigned to another place)
  lunchByDay: new Map(), // date -> [pid] places where you paid for lunch but no visit was linked
  shopFix: {},          // normalised shop name -> pid  (purchases from this shop belong to visits there)
  billFix: {},          // normalised payee -> true (a bill) | false (in the timeline) | 'off' (off the timeline); single purchases: it.bill, same values
  shopGeo: {},          // shop name -> {ll, name}: where you placed it on the map (all purchases with that name)
  mail: {},             // ref -> a receipt read from your email (Gmail export)
  parkFix: {},          // 'v:'+visitKey -> 1 parked here | 0 not parking; 'p:'+pid -> 1 every car stop here is parking
};
// Items can belong to a visit: it.pid = place, it.link = 'manual' | 'rule' | 'script' | 'none' (unlinked by you)
const shopKey = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// a shop is its name plus the bank's address, so branches of a chain get their own rule
const itemShopKey = it => shopKey((it.title || '') + (it.meta?.Address ? ' ' + it.meta.Address : ''));
// The day's visits resolved to their real place, back-to-back stays at one place merged: less than 4 h and 2 km of
// (drift) trips between them. The one rule for the day page and everything else (linking, figures, patterns).
// hidden, when given, collects the trips the merge swallowed.
function mergeStays(rec, hidden) {
  const out = [];
  for (const v of rec.v) {
    if (v.cut && v.e <= v.s) continue;   // a stay moved whole to another place (see cutLongLunches)
    const r = resolveVisit(v), pid = r.pid, last = out[out.length - 1];
    if (last && last.pid === pid && !r.lunchAtWork && !last.r.lunchAtWork) {
      const between = rec.a.filter(a => a.s >= last.e && a.e <= v.s), gapMin = minsBetween(last.e, v.s);
      if (between.reduce((t, a) => t + effDist(a), 0) < 2000 && gapMin < 240) {
        between.forEach(a => hidden?.add(a));
        last.d = (last.d ?? minsBetween(last.s, last.e)) + Math.max(0, gapMin) + (v.d ?? minsBetween(v.s, v.e));
        if (v.e > last.e) last.e = v.e;
        last.raws.push(v); if (r.note && !last.note) { last.note = r.note; last.from = r.from; }
        continue;
      }
    }
    out.push({s: v.s, e: v.e, d: v.d, pid, r, raws: [v], note: r.note || v.stop?.note || v.gps?.note || v.back?.note || v.cut?.note || v.flipV?.note || v.sheet?.note || undefined, from: r.from});
  }
  return out;
}
const dayVisitsOf = rec => mergeStays(rec).map(m => ({s: m.s, e: m.e, pid: m.pid, lunchAtWork: m.r.lunchAtWork}));
// Can this visit be where you paid? Not a pass-by of a minute or two, and a lunch not at 06:48.
const isLunchTx = it => it.kind === 'transaction' && /\blunch/i.test((it.tags || []).join(' ') + ' ' + (it.meta?.Category || ''));
function visitFitsTx(it, v) {
  if (it.kind !== 'transaction') return true;
  if (minsBetween(v.s, v.e) < 2) return false;
  if (isLunchTx(it)) { const d = it.day, a = v.s.slice(0, 10) < d ? '00:00' : v.s.slice(11, 16), b = v.e.slice(0, 10) > d ? '23:59' : v.e.slice(11, 16); if (b < '10:30' || a > '15:00') return false; }
  return true;
}
function linkItem(it, pid, how, visits) {
  const inV = (v) => v.s <= it.t && it.t <= v.e ? 0 : 1, fit = v => how === 'manual' || visitFitsTx(it, v) ? 0 : 1;
  const v = visits.filter(x => x.pid === rootOf(pid)).sort((a, b) => fit(a) - fit(b) || inV(a) - inV(b))[0];
  it.pid = pid; it.link = how;
  const p = S.places.get(pid); if (p?.ll && (!it.ll || it.llSrc === 'timeline')) { it.ll = p.ll; it.llSrc = 'timeline'; }
  if (v && !it.rt && (it.allDay || (it.kind === 'transaction' && (it.t < v.s || it.t > v.e)))) { it.t = v.s.slice(0, 10) === it.day ? v.s : it.day + 'T00:00'; it.allDay = false; }
}
function unlinkItem(it) {
  if (it.pid && it.llSrc === 'timeline' && it.kind === 'transaction') { it.ll = null; it.llSrc = null; }
  it.pid = null; it.link = 'none';
  if (it.kind === 'transaction') { txReset(it); }
}
// Which visit an item belongs to: linked items by their place; photos and videos by time
// (and, when they have their own GPS, only if taken within 500 m of the place)
const AUTO_ATTACH = new Set(['photo', 'video']);
function visitFor(it, vis) {
  if (it.link === 'none' || it.kind === 'diary') return null;
  if (it.pid) {
    const P = rootOf(it.pid);
    let cand = vis.filter(v => v.pid === P);
    // the visit was renamed after the link was made: find it by the place Google recorded
    if (!cand.length) cand = vis.filter(v => v.raws?.some(r => rootOf(r.pid) === P || resolvePid(r) === P));
    return cand.find(v => v.s <= it.t && it.t <= v.e) || cand.sort((a, b) => Math.abs(minsBetween(a.s, it.t)) - Math.abs(minsBetween(b.s, it.t)))[0] || null;
  }
  if (!AUTO_ATTACH.has(it.kind) || it.allDay) return null;
  const v = vis.find(v => v.s <= it.t && it.t <= v.e); if (!v) return null;
  const p = S.places.get(v.pid);
  if (it.ll && it.llSrc !== 'timeline' && p?.ll && hav(it.ll, p.ll) > 500) return null;
  return v;
}
// purchases that belong to a trip: a taxi receipt to the car ride, a ticket to the train
const RIDE_TX = /\btaxi\b|\buber\b|\bbolt\b|cabonline|\blyft\b|free ?now|topcab|taxikurir/i;
const CARLIKE = new Set(['IN_PASSENGER_VEHICLE', 'IN_TAXI', 'IN_VEHICLE', 'DRIVING']);
const isRideTx = it => it.kind === 'transaction' && (RIDE_TX.test(it.title || '') || (it.tags || []).some(t => /^taxi/i.test(t)));
// bus, metro, train and ferry tickets go with the day's public transport
const TRANSIT_TX = /lokaltrafik|^sl\b|västtrafik|skånetrafiken|östgötatrafiken|upplands ?lokal|^ul\b|nyct|metrorail|metro transit|\bmta\b|\bsj\b|^sj |\bmtr\b|flixbus|vy buss|arlanda ?express|öresundståg|mälartåg|tunnelbana|waxholmsbolaget|ruter|hsl\b|\bdsb\b|deutsche bahn|\bdb\b vertrieb|trainline|\bsbb\b|ratp|tfl\b|oyster|suica|pasmo/i;
const TRANSIT_MODES = new Set(['IN_BUS', 'IN_SUBWAY', 'IN_TRAIN', 'IN_TRAM', 'IN_FERRY', 'BOATING']);
const isTransitTx = it => it.kind === 'transaction' && (TRANSIT_TX.test(it.title || '') || /kollektivtrafik/i.test((it.tags || []).join(' ') + ' ' + (it.meta?.Category || '')));
function tripFor(it, acts) {
  if (it.trip === 'none' || it.link === 'none' || it.kind === 'diary') return null;
  if (it.trip) { const a = acts.find(a => actKey(a) === it.trip); return a ? {a, how: 'you'} : null; }
  if (it.pid) return null;
  if (isTransitTx(it) && !isRideTx(it)) {
    const rides = acts.filter(a => TRANSIT_MODES.has(effMode(a)) && dayOf(a.e) >= it.day && dayOf(a.s) <= it.day).sort((a, b) => a.s < b.s ? -1 : 1);
    if (!rides.length) return null;
    if (it.allDay) {   // a ticket is bought before a ride and covers the next ones; several tickets go to the rides in turn
      const mine = (S.byDay.get(it.day) || []).filter(o => o.allDay && !o.pid && o.trip !== 'none' && isTransitTx(o) && !isRideTx(o)).sort((a, b) => String(a.id) < String(b.id) ? -1 : 1);
      return {a: rides[Math.min(rides.length - 1, Math.max(0, mine.indexOf(it)))], how: 'auto'};
    }
    // bought up to an hour before a ride, or during it
    const best = rides.map(a => ({a, d: it.t <= a.s ? minsBetween(it.t, a.s) : it.t <= a.e ? 0 : 1e9})).filter(x => x.d <= 60).sort((x, y) => x.d - y.d)[0];
    return best ? {a: best.a, how: 'auto'} : null;
  }
  if (!isRideTx(it)) return null;
  const cars = acts.filter(a => CARLIKE.has(effMode(a)) && dayOf(a.e) >= it.day && dayOf(a.s) <= it.day);
  if (!cars.length) return null;
  if (it.allDay) { const tx = cars.filter(a => effMode(a) === 'IN_TAXI'); return cars.length === 1 ? {a: cars[0], how: 'auto'} : tx.length === 1 ? {a: tx[0], how: 'auto'} : null; }
  // you pay when the ride ends: during the ride, or up to 45 min after it
  const best = cars.map(a => ({a, d: it.t < a.s ? minsBetween(it.t, a.s) + 60 : it.t <= a.e ? 0 : minsBetween(a.e, it.t)})).filter(x => x.d <= 45).sort((x, y) => x.d - y.d)[0];
  return best ? {a: best.a, how: 'auto'} : null;
}
const tripLabel = a => `${mode(effMode(a)).i} ${mode(effMode(a)).l} ${hm(a.s)}–${hm(a.e)} · ${fmtKm(effDist(a))}`;

// link every purchase whose shop has a rule, on days you were at that place
async function applyShopRules(only) {
  const rules = only ? {[only]: S.shopFix[only]} : S.shopFix;
  if (!Object.keys(rules).length) return 0;
  let n = 0;
  for (const it of S.items.values()) {
    if (it.kind !== 'transaction' || it.link === 'none' || it.link === 'manual' || (it.trip && it.trip !== 'none') || it.epWhy === 'fee') continue;
    const pid = rules[itemShopKey(it)];
    if (!pid || (it.pid && rootOf(it.pid) === rootOf(pid))) continue;
    const rec = await dbGet('days', it.day); if (!rec) continue;
    const visits = dayVisitsOf(rec);
    if (!visits.some(v => v.pid === rootOf(pid) && visitFitsTx(it, v))) continue;
    linkItem(it, pid, 'rule', visits); it.updated = Date.now(); await dbPut('items', it); n++;
  }
  indexItems();
  return n;
}
// Money helpers: amounts are stored as text like "2 897.00 SEK"
const isNeg = it => /-\s*\d/.test(it?.meta?.Amount || '');
const isBack = it => it?.kind === 'transaction' && isNeg(it) && !it.costFix;      // a refund, or money paid back to you
const sAmt = it => isBack(it) ? -amountOf(it) : amountOf(it);
const amountOf = it => { const n = parseFloat(String(it?.meta?.Amount || '').replace(/[^\d.,-]/g, '').replace(',', '.')); return isFinite(n) ? Math.abs(n) : 0; };
const fmtMoney = n => Math.round(n).toLocaleString(LANG) + ' kr';
// Bills and subscriptions: the same payee in many months, about once a month, at a steady amount.
// They belong to the month, not to the day the money happened to leave.
const BILL_TAGS = /bostad|internet|tv\/film|telefoni|fack|bredband|bankavgift|lån|försäkring|skatt/i;
const NOT_BILL_TAGS = /^(lunch|livsmedel|restaurang|restarurang|kläder|hemelektronik|hem\/hushåll)/i;
// a payee's purchases that are a bill by themselves: about once a month, most months, at a steady amount (or a bill category)
function recurringOf(all) {
  const list = all.filter(it => !it.pid && !(it.tags || []).some(t => NOT_BILL_TAGS.test(t)));
  const months = new Map(); for (const it of list) { const m = it.day.slice(0, 7); months.set(m, (months.get(m) || 0) + 1); }
  if (months.size < 3) return null;
  const bill = list.some(it => (it.tags || []).some(t => BILL_TAGS.test(t)));
  const perMonth = median([...months.values()]);
  const med = median(list.map(amountOf)), steady = list.filter(it => Math.abs(amountOf(it) - med) <= Math.max(25, med * 0.25)).length / list.length;
  const ms = [...months.keys()].sort(), span = (+ms.at(-1).slice(0, 4) - +ms[0].slice(0, 4)) * 12 + (+ms.at(-1).slice(5) - +ms[0].slice(5)) + 1;
  if (!(perMonth <= 1.5 && months.size / span >= 0.5 && (bill ? months.size >= 3 : months.size >= 8 && steady >= 0.8))) return null;
  // a one-off purchase from the same company (a new phone from the phone company) is not the bill
  return {keep: list.filter(it => bill || Math.abs(amountOf(it) - med) <= Math.max(50, med * 0.4)), med, months: months.size};
}
// where Lifelog would put a payee's purchases without your choices
function autoWhere(list) {
  const r = recurringOf(list), keep = new Set(r?.keep.map(i => i.id) || []);
  const k = list.map(it => { if (isBack(it) || CARD_BILL(it) || CASH_TX(it) || isCarTx(it)) return 'other'; if (keep.has(it.id)) return NOT_FIXED(it) && !it.pid ? 'off' : 'bill'; return placelessTx(it) ? 'off' : 'day'; });
  const n = w => k.filter(x => x === w).length;
  return n('other') === list.length ? 'other' : ['bill', 'off', 'day'].sort((a, b) => n(b) - n(a))[0];
}
function findRecurring() {
  const by = new Map(), BF = S.billFix || {};
  S.recurring = new Set(); S.recurPayee = new Map(); txCatCache.clear(); tagHist = null;
  const mine = new Map();
  for (const it of S.items.values()) {
    if (it.kind !== 'transaction' || S.dupOf?.has(it.id)) continue;
    const k = shopKey(it.title); if (!k) continue;
    // your choices first: this purchase, then this payee
    const own = it.bill ?? BF[k];
    if (own === true) { S.recurring.add(it.id); if (!mine.has(k)) mine.set(k, []); mine.get(k).push(it); continue; }
    if (own === false || own === 'off') continue;
    if (it.pid || (it.tags || []).some(t => NOT_BILL_TAGS.test(t))) continue;
    if (!by.has(k)) by.set(k, []); by.get(k).push(it);
  }
  for (const [k, list] of mine) S.recurPayee.set(k, {title: list[0].title, med: median(list.map(amountOf)), months: new Set(list.map(i => i.day.slice(0, 7))).size, mine: BF[k] === true ? 'payee' : 'some'});
  for (const [k, list] of by) {
    if (S.recurPayee.has(k)) continue;
    const r = recurringOf(list); if (!r) continue;
    for (const it of r.keep) S.recurring.add(it.id);
    S.recurPayee.set(k, {title: list[0].title, med: r.med, months: r.months});
  }
  // what each purchase is to the month: out and about, a bill, paid without a place, or not counted at all
  S.money = new Map(); S.offDay = new Set();
  for (const it of S.items.values()) if (it.kind === 'transaction' && !S.dupOf?.has(it.id)) {
    const k = moneyKind(it); S.money.set(it.id, k);
    // car costs at a place (fuel at the station, parking at a visit) stay in the timeline; those paid in an app don't
    if (k === 'car' ? whereFix(it) === 'off' || (whereFix(it) !== false && (placelessTx(it) || (S.recurring.has(it.id) && !it.pid))) : k !== 'place' && k !== 'back') S.offDay.add(it.id);
  }
}
// Paying the American Express bill: the purchases on the card are already counted one by one
// a parking payment (EasyPark and the like): shown on the parking line, not inside the visit
const isParkPay = it => it.kind === 'transaction' && S.money?.get(it.id) === 'car' && carSub(it) === 'Parking';
const CARD_BILL = it => /american express|\bamex\b/i.test(it.title || '') && !/årsavgift|annual fee/i.test(it.title || '');
// a bill-like payment that is really shopping, parking or travel: online shops, parking apps, the car
const NOT_FIXED = it => /parkering|^bil\b|kollektivtrafik|kläder|hemelektronik|livsmedel|hem\/hushåll|utlägg/i.test((it.tags || []).join(' ') + ' ' + (it.meta?.Category || ''))
  || /ebay|tradera|amazon|discogs|klarna|paypal|steam|bandcamp|airbnb|booking\.com|g2a|easy ?park|parkering|betala p\b|aimo|apcoa|europark|q-?park|volvokort/i.test(it.title || '');
function placelessTx(it) {
  if (it.pid || geoOf(it) || (it.trip && it.trip !== 'none') || isTransitTx(it) || isRideTx(it)) return false;
  if (S.shopGeo?.[geoKeyFor(it.title)]?.none) return true;
  return ONLINE_TX.test(it.title) || NOPLACE_CAT.test(it.meta?.Category || '') || NOPLACE_CAT.test((it.tags || []).join(' ')) || NOPLACE_TX.test(it.title);
}
// car costs, wherever they were paid: the bank's "Bil / …" categories, and parking, tolls and fuel by name
const CAR_TX = /easy ?park|betala p\b|aimo park|apcoa|europark|q-?park|parkering|\bparkaden|tegelgaraget|epark|transportstyrelsen|vägverket|trafikkontoret|trängselskatt|öresundsbron|oresundsbron|volvokort|circle ?k|okq8|preem|\bst1\b|\bingo\b|statoil|\bshell\b|bilprovning|mekonomen|däck|biltvätt/i;
function isCarTx(it) {
  const c = (it.meta?.Category || '') + ' ' + (it.tags || []).join(' ');
  if (/^bil\b/i.test(it.meta?.Category || '') || /^bil$/i.test((it.tags || [])[0] || '')) return !/restaurang|lunch|livsmedel|kiosk/i.test(c) || /drivmedel|parkering/i.test(c);
  // a parking or toll payee always; a fuel station only without a category of its own (else it was a coffee or a snack)
  return /easy ?park|betala p\b|aimo park|apcoa|europark|q-?park|parkering|\bparkaden|tegelgaraget|epark|transportstyrelsen|vägverket|trängselskatt|öresundsbron|oresundsbron|volvokort/i.test(it.title || '') && !/restaurang|lunch|livsmedel|café|glass|kontantuttag/i.test(c)
    || (!c.trim() && CAR_TX.test(it.title || ''));
}
const CAR_SUBS = [['Parking', /parkering|park\b|park(?=[^a-z])|easy ?park|betala p|aimo|apcoa|parkaden|garage|tegelgaraget/i], ['Tolls and congestion tax', /trängsel|vägtull|toll|öresundsbron|oresundsbron|broavgift|infrastruktur|transportstyrelsen|vägverket/i],
  ['Fuel', /drivmedel|bensin|diesel|laddning|circle ?k|okq8|preem|\bst1\b|\bingo\b|statoil|\bshell\b/i], ['Car wash', /tvätt/i], ['Service and inspection', /service|besiktning|däck|verkstad|mekonomen|bilprovning|reparation/i],
  ['Insurance and tax', /försäkring|fordonsskatt|skatt/i], ['Buying and leasing', /handpenning|leasing|billån|volvokort|^bil$/i]];
const carSub = it => { const c = (it.meta?.Category || '').replace(/^bil\s*\/?\s*/i, ''); return (c && CAR_SUBS.find(([, re]) => re.test(c)) || CAR_SUBS.find(([, re]) => re.test(it.title)) || ['Other'])[0]; };
const CASH_TX = it => /kontantuttag|automatuttag/i.test(catText(it)) || /^(automatuttag|bankomat|uttag)\b/i.test(it.title || '');
// where you put a purchase yourself: this one first, then its payee
const whereFix = it => it.bill ?? S.billFix?.[shopKey(it.title)];
function moneyKind(it) {
  if (isBack(it)) return 'back';
  if (CARD_BILL(it) || CASH_TX(it)) return 'transfer';
  if (isCarTx(it)) return 'car';
  const w = whereFix(it);
  if (w === 'off') return 'noplace';
  if (w === false) return 'place';
  if (S.recurring.has(it.id)) return NOT_FIXED(it) && !it.pid ? 'noplace' : 'bill';
  return placelessTx(it) ? 'noplace' : 'place';
}
// the same payment imported twice from two different files (same day, same amount): counted once
const txFamily = it => String(it.id).replace(/\d+$/, '');
// ---- Names: the bank's "ICA STORGATAN STORG" reads as the "ICA Storgatan Storgatan" your spreadsheet calls it.
// Your own name for a payee wins (S.nameFix, by the name as imported); else a copy of the same payment in your
// spreadsheet says what it is; else the spreadsheet name it starts like, the one you have bought from most.
const isRawName = t => /[A-ZÅÄÖ]{2}/.test(t || '') && !/[a-zåäö]/.test(t || '');
const nm = x => x?.kind === 'transaction' ? (S.dispName?.get(x.id) ?? x.title) : x?.title;
const payKey = it => shopKey(nm(it));
function buildNames() {
  S.dispName = new Map(); S.nameAuto = new Map();
  const titles = new Map();
  for (const it of S.items.values()) if (it.kind === 'transaction' && it.title && !isRawName(it.title) && !S.dupOf?.has(it.id)) {
    const k = shopKey(it.title); if (!k) continue; const m = titles.get(k) || new Map(); m.set(it.title, (m.get(it.title) || 0) + 1); titles.set(k, m); }
  const clean = new Map(), by3 = new Map();
  for (const [k, m] of titles) { clean.set(k, {t: [...m].sort((a, b) => b[1] - a[1])[0][0].replace(/(\s+-?\d+[,.]\d\d)+$/, ''), n: [...m.values()].reduce((a, b) => a + b, 0)});
    const f = k.replace(/ /g, '').slice(0, 3); if (!by3.has(f)) by3.set(f, []); by3.get(f).push(k); }
  // copies of one payment: the name as imported, and your spreadsheet's
  const votes = new Map();
  for (const [dup, prim] of S.dupOf || []) {
    const a = S.items.get(dup), b = S.items.get(prim); if (!a || !b) continue;
    const [raw, cl] = isRawName(a.title) && !isRawName(b.title) ? [a, b] : isRawName(b.title) && !isRawName(a.title) ? [b, a] : [];
    if (!raw) continue; const rk = shopKey(raw.title), m = votes.get(rk) || new Map(); m.set(cl.title, (m.get(cl.title) || 0) + 1); votes.set(rk, m);
  }
  const memo = new Map();
  const auto = rk => {
    if (memo.has(rk)) return memo.get(rk);
    let r = null;
    if (clean.has(rk)) r = clean.get(rk).t;
    const v = votes.get(rk); if (!r && v) r = [...v].sort((a, b) => b[1] - a[1])[0][0];
    if (!r) {
      const rt = rk.split(' ').filter(t => !/^\d+$/.test(t)), rc = rt.join(''); let best = null;
      for (const ck of by3.get(rc.slice(0, 3)) || []) {
        const ct = ck.split(' '), cc = ct.join(''); let i = 0, sc = 0;
        while (i < rt.length && i < ct.length && ct[i].startsWith(rt[i])) i++;
        if (i >= 2 && (i === rt.length || i === ct.length)) sc = 100 + i * 10 + (i === ct.length ? 5 : 0);
        else if (cc.length >= 6 && rc.startsWith(cc)) sc = cc.length;
        else if (rc.length >= 6 && cc.startsWith(rc)) sc = rc.length;
        if (!sc) continue;
        const n = clean.get(ck).n; if (!best || sc > best.sc || (sc === best.sc && n > best.n)) best = {sc, n, t: clean.get(ck).t};
      }
      r = best?.t || null;
    }
    memo.set(rk, r); return r;
  };
  for (const it of S.items.values()) {
    if (it.kind !== 'transaction' || !it.title) continue;
    const k = shopKey(it.title), own = S.nameFix?.[k], a = isRawName(it.title) ? auto(k) : null, n = own || a;
    if (a && !own) S.nameAuto.set(k, a);
    if (n && n !== it.title) S.dispName.set(it.id, n);
  }
}
function findDuplicates() {
  S.dupOf = new Map(); S.dupsOf = new Map();
  const by = new Map();
  for (const it of S.items.values()) {
    if (it.kind !== 'transaction' || it.notDup) continue;
    const k = it.day + '|' + (isNeg(it) ? '-' : '') + amountOf(it).toFixed(2); if (!amountOf(it)) continue;
    if (!by.has(k)) by.set(k, []); by.get(k).push(it);
  }
  const score = it => (it.pid ? 4 : 0) + (it.trip ? 4 : 0) + (it.tags?.length ? 2 : 0) + (it.bill != null ? 1 : 0);
  const mark = (it, prim) => { S.dupOf.set(it.id, prim.id); if (!S.dupsOf.has(prim.id)) S.dupsOf.set(prim.id, []); S.dupsOf.get(prim.id).push(it.id); };
  // copies you said were the same purchase
  for (const it of S.items.values()) { const p = it.kind === 'transaction' && it.dupOfId && S.items.get(it.dupOfId); if (p && p !== it && !p.dupOfId) mark(it, p); }
  for (const list of by.values()) {
    if (list.length < 2 || new Set(list.map(txFamily)).size < 2) continue;
    // one copy per file: pair each file's copies with the best copy from the other files
    const fams = new Map(); for (const it of list) { if (!fams.has(txFamily(it))) fams.set(txFamily(it), []); fams.get(txFamily(it)).push(it); }
    const main = [...fams.values()].sort((a, b) => Math.max(...b.map(score)) - Math.max(...a.map(score)) || b.length - a.length)[0];
    for (const [f, its] of fams) {
      if (its === main) continue;
      its.forEach((it, i) => { const prim = main[i]; if (!prim || S.dupOf.has(it.id) || S.dupOf.has(prim.id)) return; mark(it, prim); });
    }
  }
  // an older card record with its amount in the name ("ICA KVANTUM CENTRUM 0201 STADEN 286,41"), sometimes an
  // öre off from the clean copy of the same purchase, even within one file
  const w1 = t => shopKey(t).split(' ')[0];
  for (const it of S.items.values()) {
    if (it.kind !== 'transaction' || it.notDup || S.dupOf.has(it.id) || S.dupsOf.has(it.id)) continue;
    const m = /(\d+)[,.](\d\d)$/.exec(it.title || ''); if (!m) continue;
    const a = +(m[1] + '.' + m[2]); if (Math.abs(amountOf(it) - a) > 0.021) continue;
    const prim = [...S.items.values()].find(o => o !== it && o.kind === 'transaction' && o.day === it.day && !o.notDup && !S.dupOf.has(o.id)
      && !/\d[,.]\d\d$/.test(o.title || '') && Math.abs(amountOf(o) - a) <= 0.021 && w1(o.title) === w1(it.title));
    if (prim) mark(it, prim);
  }
}
function indexItems() {
  S.qual = null; placeBuyMap = null;
  S.byDay = new Map(); usualCache.clear();
  findDuplicates(); buildNames();
  for (const it of S.items.values()) {
    if (S.dupOf.has(it.id)) continue;
    if (!S.byDay.has(it.day)) S.byDay.set(it.day, []);
    S.byDay.get(it.day).push(it);
  }
  for (const a of S.byDay.values()) a.sort((x, y) => x.t < y.t ? -1 : 1);
  const shopPid = new Map();
  for (const it of S.items.values()) if (it.kind === 'transaction' && it.pid && it.link !== 'none') shopPid.set(shopKey(it.title), it.pid);
  // places by name word, so "Ica" can be any ICA near the place you were
  const byWord = new Map(), GEN = new Set(['restaurang', 'restaurant', 'cafe', 'café', 'the', 'bar', 'och', 'pizzeria', 'pizza', 'sushi', 'thai', 'grill', 'kök', 'kitchen', 'bistro', 'burger', 'kebab', 'wok', 'deli', 'livs', 'livsmedel', 'centrum', 'gourmet', 'service', 'food']);
  for (const p of S.places.values()) {
    if (p.alias) continue;
    for (const t of new Set(shopKey(p.name || p.g?.name).split(' '))) if (t.length >= 3 && !GEN.has(t)) { if (!byWord.has(t)) byWord.set(t, []); byWord.get(t).push(p.id); }
  }
  // food bought on a day without a visit at the shop: lunch purchases first, then restaurants,
  // then small grocery purchases (a salad from the supermarket)
  findRecurring();
  S.lunchByDay = new Map();
  for (const it of S.items.values()) {
    if (S.offDay.has(it.id) || S.dupOf.has(it.id)) continue;
    if (it.kind !== 'transaction' || it.pid) continue;
    const tags = (it.tags || []).join(' '), amount = parseFloat(String(it.meta?.Amount || '').replace(/[^\d.-]/g, ''));
    const pri = isLunchTx(it) ? 1 : /restaurang/i.test(tags) ? 2 : /livsmedel/i.test(tags) && Math.abs(amount) <= 150 ? 3 : 0;
    if (!pri) continue;
    const key = shopKey(it.title), word = key.split(' ').find(t => t.length >= 3 && !GEN.has(t));
    const g = S.shopGeo?.[geoKeyFor(it.title)], gp = g?.ll ? nearestPlace(g.ll, 150) : null;
    const pids = [...new Set([gp, shopPid.get(key), ...(gp ? [] : byWord.get(word) || [])].filter(Boolean))];
    if (!pids.length) continue;
    if (!S.lunchByDay.has(it.day)) S.lunchByDay.set(it.day, []);
    S.lunchByDay.get(it.day).push({pids, pri, title: it.title, amount: isFinite(amount) ? Math.abs(amount) : null});
  }
}
async function saveItem(it) {
  it.day = dayOf(it.t);
  it.updated = Date.now();
  S.items.set(it.id, it);
  await dbPut('items', it);
  indexItems();
}
async function deleteItem(it) {
  for (const k of ['blob', 'thumb', 'view']) if (it[k]) await dbDel('blobs', it[k]);
  S.items.delete(it.id);
  await dbDel('items', it.id);
  indexItems();
}
const urlCache = new Map();
async function blobURL(id) {
  if (!id) return null;
  if (/^https:\/\//.test(id)) return id;   // a photo on Flickr
  if (urlCache.has(id)) return urlCache.get(id);
  const b = await dbGet('blobs', id);
  if (!b) return null;
  const u = URL.createObjectURL(b); urlCache.set(id, u); return u;
}

// ---------------------------------------------------------------- places
function placeName(pid) {
  const p = S.places.get(pid);
  if (!p) return 'Unknown place';
  if (p.name) return p.name;
  if (p.g && p.g.name) return p.g.name;
  if (p.type && p.type !== 'UNKNOWN' && PTYPE[p.type]) return PTYPE[p.type];
  return p.ll ? 'Unnamed place · '+p.ll[0].toFixed(3)+', '+p.ll[1].toFixed(3) : 'Place';
}
// Category guessed from a place's name (chains and common words, Swedish and English)
const NAME_CATS = [
  ['recycling', /[aå]tervinningscentral|[aå]tervinningsstation|\b[aå]vc\b|recycling (centre|center|station)|kretsloppspark|milj[oö]stuga|sopstation/i],
  ['bath', /simhall|badhus|eriksdalsbadet|\w+badet\b|kallbadhus|public bath|swimming (pool|hall)|onsen|sent[oō]\b|vattenpark/i],
  ['mall', /\bcentrum\b|gallerian?\b|k[oö]pkvarter|k[oö]pcentrum|shopping ?(center|centre|mall)|\bmall\b|westfield|\bnk (city|g[oö]teborg|stockholm)\b|outlet|mood stockholm|[aå]hl[eé]ns city/i],
  ['alcohol', /systembolag|vinmonopol|\balko\b|liquor|wine (shop|store)|vinbutik|bottle shop|spirits/i],
  ['secondhand', /myrorna|stadsmission|erikshj[aä]lpen|r[oö]da korset|second ?hand|kupan|l[aä]karmissionen|emmaus|bj[oö]rk[aå]|loppis|antik|vintage|skopan|fyndet|[aå]tervinningen|thrift|goodwill/i],
  ['fuel', /circle ?k|okq8|preem|\bst1\b|\bingo\b|\bshell\b|\bcng\b|bensin|tankstation|gas station|\bq8\b|statoil|uno-?x|\besso\b/i],
  ['car', /biltv[aä]tt|bilverkstad|mekonomen|bilia|besiktning|bilprovning|carglass|d[aä]ckia|vianor|car wash|torvalla bil/i],
  ['sport', /nordic wellness|friskis|\bsats\b|actic|\bgym\b|fitness/i],
  ['optician', /synsam|specsavers|\boptik/i], ['pharmacy', /apotek|kronans|hjärtat|lloyds apotek/i], ['dentist', /tandl[aä]k|folktandv|tandv[aå]rd|\bdental\b/i],
  ['parking', /parkering|parking|p-hus|easypark|betala p\b/i],
  ['beauty', /fris[oö]r|hair|barber|nails?\b|\bkicks\b|sk[oö]nhet|beauty|salong|\bspa\b|cleancut/i],
  ['pharmacy', /apotek|pharmacy|kronans|lloyds|hj[aä]rtat|\bcvs\b|walgreens/i],
  ['dentist', /tandl[aä]kar|tandv[aå]rd|dental|dentist/i],
  ['library', /bibliotek|library|biblioteca/i],
  ['bank', /handelsbanken|swedbank|\bseb\b|nordea|bankomat|\batm\b|forex|euronet|\bbank\b|valuta/i],
  ['diy', /bauhaus|\bjula\b|biltema|clas ohlson|byggmax|hornbach|k-rauta|beijer|j[aä]rnhandel|home depot|hardware|panduro/i],
  ['electronics', /webhallen|elgiganten|media ?markt|netonnet|kjell|\binet\b|apple store|ifon|verizon|best buy|elektronik|teknikmagasinet/i],
  ['clothes', /h&m|primark|lindex|kappahl|dressmann|nudie|uniqlo|zara|\bmq\b|\bcos\b|weekday|jeans|sally voltaire|stadium|\bxxl\b|skoaff|\bskor\b|shoes?\b|clothing|kl[aä]der|acne|\bgant\b/i],
  ['furniture', /ikea|\bmio\b|jysk|rusta|hemtex|ellos|granit|svenskt tenn|designtorget|cervera|m[oö]bler|interi[oö]r|frame it/i],
  ['games', /alphaspel|warhammer|games workshop|nintendo|\bspel( |&|butik|aff[aä]r|$)|science fiction bokhandeln|pok[eé]mon|lekia|toys|br-leksaker|leksak/i],
  ['fastfood', /mcdonald|burger king|\bmax\b|\bkfc\b|subway|sibylla|pizza hut|taco bell|five guys|shake shack|burger|kebab|falafel|chipotle/i],
  ['sights', /tornet\b|\bslott\b|\bcastle\b|palats|monument|memorial|viewpoint|utsikt|borgg[aå]rd|\bsquare\b/i]
];
const nameCatCache = new Map();
function nameCat(name) {
  if (!name) return null;
  if (!nameCatCache.has(name)) nameCatCache.set(name, NAME_CATS.find(([, re]) => re.test(name))?.[0] || null);
  return nameCatCache.get(name);
}
function placeCatOwn(p) {
  if (!p) return null;
  return p.cat || p.g?.cat || (/HOME/.test(p.type) ? 'home' : /WORK/.test(p.type) ? 'work' : null) || nameCat(p.name || p.g?.name);
}
function placeCat(p) { return !p ? null : placeCatOwn(p) || placeBuy().get(p.id)?.c || null; }
// a place without a kind takes the one most of what you paid there says (a record shop, a pharmacy); never over one you or the map gave it
let placeBuyMap = null, placeBuyBusy = false;
function placeBuy() {
  if (placeBuyMap) return placeBuyMap;
  if (placeBuyBusy || !S.items || !S.money) return new Map();
  placeBuyBusy = true;
  try {
    const by = new Map();
    for (const it of S.items.values()) {
      if (it.kind !== 'transaction' || !it.pid || S.dupOf?.has(it.id)) continue;
      const pid = rootOf(it.pid), pl = S.places.get(pid); if (!pl || placeCatOwn(pl)) continue;
      const k = lineKind(spendBox(it)); if (!by.has(pid)) by.set(pid, []); by.get(pid).push(k);
    }
    placeBuyMap = new Map();
    for (const [pid, ks] of by) { const n = new Map(); for (const k of ks) if (k) n.set(k, (n.get(k) || 0) + 1);
      const [c, m] = [...n].sort((a, b) => b[1] - a[1])[0] || []; if (c && m / ks.length >= 0.6) placeBuyMap.set(pid, {c, n: m, of: ks.length}); }
  } finally { placeBuyBusy = false; }
  return placeBuyMap;
}
// Place merging: place.alias = target pid ("I was never here, it was there"), or one visit reassigned.
const visitKey = v => v.s + '|' + v.e + '|' + v.pid;
// Parking: a short stop between a drive and a walk (or a walk and a drive) is often just where the car was left.
// You mark it; it then shows as a line between the trips, not as a place you visited.
const PARK_CAR = /VEHICLE|TAXI|MOTORCYCL|DRIVING/, ONFOOT = /WALK|RUN|FOOT|CYCL/;
function parkSide(v, acts) {
  const before = acts.filter(a => a.e <= v.s).sort((x, y) => x.e < y.e ? 1 : -1)[0], after = acts.filter(a => a.s >= v.e).sort((x, y) => x.s < y.s ? -1 : 1)[0];
  const near = (x, y) => Math.abs(minsBetween(x, y)) <= 10;
  if (before && after && near(before.e, v.s) && near(v.e, after.s)) {
    if (PARK_CAR.test(effMode(before)) && ONFOOT.test(effMode(after))) return {side: 'in', car: before};
    if (ONFOOT.test(effMode(before)) && PARK_CAR.test(effMode(after))) return {side: 'out', car: after};
  }
  return null;
}
const parkKey = v => 'v:' + visitKey(v.raws?.[0] || v);
function isParked(v) {
  const k = S.parkFix[parkKey(v)]; if (k === 0) return false; if (k === 1 || S.mailPark?.has(parkKey(v))) return true;
  return !!(S.parkFix['p:' + v.pid] && v.parkSide && (v.d ?? minsBetween(v.s, v.e)) <= 30);
}
function rootOf(pid) {
  let id = pid;
  for (let i = 0; i < 10; i++) { const p = S.places.get(id); if (!p || !p.alias || p.alias === id) return id; id = p.alias; }
  return id;
}
// ---- how a day's timeline is read, in order (your own corrections always win):
//  stored, once:  fixFlips (phone jumping between two spots) · cutLongLunches (lunch Google stretched over the afternoon)
//                 · persistGpsVisits / receipts (a stop at a placed shop or a receipt Google missed)
//  shown only:    withStops (stays hidden inside a long trip, or between two trips that meet in one spot: dashed "probably")
//  each visit:    resolveVisit → place (your fix, work for a long morning at a café, lunch kept apart from work) and purpose
//  the day:       mergeStays (one rule) → one lunch a day (a lunch break at work only when you ate nowhere else)
//                 → inferLunch (a paid lunch Google missed) → purchases to visits → stops on the way → parking
// Shared tests: isWorkday, isWorkPlace, isEatPlace, isLooseTx, isLunchTx, LUNCH_FROM–LUNCH_TO.
// What a stay was probably for, from its start time, length and weekday
const FOOD = new Set(['restaurant', 'cafe', 'bar', 'fastfood']);
const isWorkPlace = p => !!p && (placeCat(p) === 'work' || /WORK/.test(p.type || ''));
const isEatPlace = q => q && (FOOD.has(placeCat(q)) || placeCat(q) === 'grocery');
const isWorkday = date => { const wd = new Date(date + 'T12:00Z').getUTCDay(); return wd >= 1 && wd <= 5 && !swHolidays(+date.slice(0, 4))[date.slice(5)]?.off; };   // Mon–Fri, not a day off
const LUNCH_FROM = '10:45', LUNCH_TO = '13:45';     // when a lunch can start
const isLooseTx = it => it.kind === 'transaction' && !it.pid && it.link !== 'none' && !S.offDay?.has(it.id);   // a purchase not yet at a visit
function visitPurpose(v) {
  if (dayOf(v.s) !== dayOf(v.e)) return 'night';
  if (v.cut) return 'lunch';          // a lunch-time visit that Google made last all afternoon, cut back
  const d = v.d ?? minsBetween(v.s, v.e), st = v.s.slice(11, 16), en = v.e.slice(11, 16);
  if (d >= 240 && st >= '05:30' && st <= '11:00' && isWorkday(dayOf(v.s))) return 'workday';
  if (d >= 15 && d <= 100 && st >= LUNCH_FROM && st <= LUNCH_TO && en <= '14:45') return 'lunch';
  if (d >= 40 && d <= 200 && st >= '16:30' && st <= '21:00') return 'dinner';
  return null;
}
const workNear = new Map();
function nearWork(pid) {   // your most-visited work place within 600 m
  if (workNear.has(pid)) return workNear.get(pid);
  const p = S.places.get(pid); let best = null;
  if (p?.ll) for (const q of S.places.values()) {
    if (q.alias || !isWorkPlace(q) || (q.en ?? q.n ?? 0) < 5) continue;
    const d = hav(p.ll, q.ll); if (d > 600) continue;
    const sc = (q.en ?? q.n) / (1 + d / 100); if (!best || sc > best.sc) best = {id: q.id, sc};
  }
  workNear.set(pid, best?.id || null); return best?.id || null;
}
// The place a visit counts as, with the reason when the time-of-day check changed it.
// Your own per-visit choices always win.
// a midday grocery visit is only lunch when what you paid there that day was under 150 kr
const GROCERY_LUNCH_MAX = 150;
function groceryLunch(pid, v) {
  const tot = (S.byDay.get(dayOf(v.s)) || []).filter(i => i.kind === 'transaction' && i.pid && rootOf(i.pid) === pid).reduce((t, i) => t + sAmt(i), 0);
  return tot > 0 && tot < GROCERY_LUNCH_MAX;
}
function resolveVisit(v) {
  const r = resolveVisit0(v);
  if (r.purpose === 'lunch' && !r.lunchAtWork && !r.note && placeCat(S.places.get(r.pid)) === 'grocery' && !groceryLunch(r.pid, v)) r.purpose = 'errand';
  return r;
}
function resolveVisit0(v) {
  const fix = S.visitFix[visitKey(v)];
  if (fix) return {pid: rootOf(fix), purpose: visitPurpose(v)};
  const base = rootOf(v.pid), p = S.places.get(base), purpose = visitPurpose(v);
  if (purpose === 'workday' && FOOD.has(placeCat(p))) {
    const w = nearWork(base);
    if (w) return {pid: w, from: base, purpose, note: `${fmtDur(v.d ?? minsBetween(v.s, v.e))} on a weekday from the morning looks like work, not ${placeName(base)}`};
  }
  if (purpose === 'lunch' && isWorkPlace(p)) {
    const raw = S.places.get(v.pid);
    if (raw && raw.id !== base && FOOD.has(placeCat(raw))) return {pid: raw.id, from: base, purpose, note: 'a lunch-time visit, kept apart from work'};
    const paid = lunchPlace(dayOf(v.s), p);
    if (paid) return {pid: paid.pid, from: base, purpose, paidTitle: paid.title, note: `lunch: you ${paid.pri === 3 ? 'bought food' : 'paid'} at ${placeName(paid.pid)} that day${paid.amount ? ` (${Math.round(paid.amount)} SEK)` : ''}`};
    return {pid: base, purpose, lunchAtWork: true};
  }
  return {pid: base, purpose};
}
// where you most likely had lunch: the nearest matching shop to where Google put you
function lunchPlace(day, near) {
  if (!near?.ll) return null;
  for (const c of [...(S.lunchByDay.get(day) || [])].sort((a, b) => a.pri - b.pri)) {
    let best = null;
    for (const id of c.pids) {
      const q = S.places.get(rootOf(id)); if (!q?.ll || isWorkPlace(q)) continue;
      if (c.pri === 3 && placeCat(q) !== 'grocery') continue;
      const d = hav(q.ll, near.ll); if (d > (c.pri === 3 ? 800 : 1500)) continue;
      if (!best || d < best.d) best = {pid: q.id, d, pri: c.pri, amount: c.amount, title: c.title};
    }
    if (best) return best;
  }
  return null;
}
const resolvePid = v => resolveVisit(v).pid;
// Your lunch habits, learned from weekday lunches Google did record: when they start, how long they
// last, and how long after arriving you usually pay. Per place when there are enough of them.
async function learnLunch() {
  const all = {s: [], d: [], off: []}, by = {};
  const paid = new Map();
  for (const it of S.items.values()) if (it.kind === 'transaction' && !it.allDay && it.pid) { const k = it.day + rootOf(it.pid); if (!paid.has(k)) paid.set(k, it.t); }
  for (const rec of await dbAll('days')) {
    const wd = new Date(rec.date + 'T12:00Z').getUTCDay(); if (wd < 1 || wd > 5) continue;
    for (const v of rec.v) {
      if (visitPurpose(v) !== 'lunch') continue;
      const r = resolveVisit(v), q = S.places.get(r.pid);
      if (r.lunchAtWork || !isEatPlace(q)) continue;
      const s0 = minOfDay(v.s, rec.date), d = minOfDay(v.e, rec.date) - s0;
      const b = by[r.pid] || (by[r.pid] = {s: [], d: []});
      all.s.push(s0); all.d.push(d); b.s.push(s0); b.d.push(d);
      const t = paid.get(rec.date + r.pid); if (t) { const o = minOfDay(t, rec.date) - s0; if (o >= -5 && o <= d) all.off.push(o); }
    }
  }
  const med = a => a.length ? median(a) : null;
  S.lunchHist = {n: all.s.length, s: med(all.s) ?? 690, d: med(all.d) ?? 30, off: med(all.off) ?? 5, by: {}};
  for (const [pid, b] of Object.entries(by)) if (b.s.length >= 3) S.lunchHist.by[pid] = {s: median(b.s), d: median(b.d), n: b.s.length};
  return S.lunchHist;
}
// A lunch Google missed: a weekday work stay with a lunch purchase near work that day and no lunch
// visit. Returns the times to cut out of the work stay, from the payment time or your habits.
function inferLunch(date, v, vis) {
  if (v.lunchAtWork || v.lunchGuess || S.noLunch?.[date]) return null;
  const w = S.places.get(v.pid); if (!w?.ll) return null;
  const vm0 = minOfDay(v.s, date), vm1 = minOfDay(v.e, date);
  // a work stay: Google called it a workday, or two hours or more at a work place around midday
  const nx0 = vis[vis.indexOf(v) + 1];
  const backAfter = nx0 && nx0.pid === v.pid && vm1 - vm0 >= 120 && vm1 >= 660 && vm1 <= 840 && minOfDay(nx0.s, date) - vm1 <= 90 && minOfDay(nx0.e, date) - minOfDay(nx0.s, date) >= 120;   // morning and afternoon at the same spot
  const longDay = isWorkday(date) && placeCat(w) !== 'home' && vm1 - vm0 >= 300 && vm0 <= 690 && vm1 >= 810;   // a long weekday stay across midday
  if (v.purpose !== 'workday' && !backAfter && !longDay && !(isWorkPlace(w) && vm1 - vm0 >= 120 && vm0 <= 780 && vm1 >= 690)) return null;
  if (vis.some(x => x.purpose === 'lunch' || x.lunchAtWork || x.lunchGuess)) return null;
  let c = lunchPlace(date, w);
  if (c && vis.some(x => x.pid === c.pid && minsBetween(x.s, x.e) >= 2)) return null;
  // a lunch purchase at a shop Google never recorded: still a lunch, at an unknown spot near work
  if (!c) {
    const u = (S.byDay.get(date) || []).find(i => isLooseTx(i) && isLunchTx(i));
    if (!u) return null;
    const amount = parseFloat(String(u.meta?.Amount || '').replace(/[^\d.-]/g, ''));
    c = {pid: v.pid, pri: 1, title: u.title, amount: isFinite(amount) ? Math.abs(amount) : null, unknown: true};
  }
  const H = S.lunchHist || {s: 690, d: 30, off: 5, by: {}}, h = H.by[c.pid] || H;
  const dur = Math.round(Math.min(60, Math.max(15, h.d)));
  const tx = (S.byDay.get(date) || []).find(i => isLooseTx(i) && i.title === c.title);
  let s0 = Math.round(h.s), how = H.by[c.pid] ? `your usual lunch time there (${H.by[c.pid].n} lunches)` : `your usual lunch time${H.n ? ` (${H.n} lunches)` : ''}`;
  if (tx && !tx.allDay) { const pm = minOfDay(tx.t, date); if (pm >= 600 && pm <= 870) { s0 = pm - Math.round(H.off); how = `you paid at ${hm(tx.t)}`; } }
  s0 = Math.round(s0 / 5) * 5;
  const m0 = vm0, m1 = vm1, t = m => `${date}T${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const out = {pid: c.pid, tx, how, paid: c, unknown: c.unknown};
  if (s0 >= m0 + 10 && s0 + dur <= m1 - 10) return {...out, s: t(s0), e: t(s0 + dur)};      // inside the work stay
  // the stay ends around lunch and work goes on soon after (Google split the day in two): lunch fills the break
  const i = vis.indexOf(v), nx = vis[i + 1];
  if (nx && m1 >= 660 && m1 <= 840) {
    const nq = S.places.get(nx.pid), n0 = minOfDay(nx.s, date);
    if ((isWorkPlace(nq) || nx.purpose === 'workday' || nx.pid === v.pid || (nq?.ll && hav(nq.ll, w.ll) < 400)) && n0 - m1 <= 90) {
      const e0 = Math.max(n0, m1), b0 = Math.max(m0 + 10, Math.min(s0, e0 - dur));
      if (e0 - b0 >= 10) return {...out, s: t(b0), e: t(Math.min(e0, b0 + Math.max(dur, 45))), endsStay: true};
    }
  }
  // the stay starts around lunch: you probably ate on the way in
  if (m0 >= 690 && m0 <= 810 && m1 - m0 >= 120) return {...out, s: t(Math.max(m0 - dur, 600)), e: t(m0), before: true};
  return null;
}
// effective visit counts and days per place after merging (p.en, p.edays)
function computeEff() {
  workNear.clear();
  for (const p of S.places.values()) { p.en = 0; p.edays = new Set(); }
  for (const p of S.places.values()) {
    const r = S.places.get(rootOf(p.id)) || p;
    r.en += p.n || 0; for (const d of p.days || []) r.edays.add(d);
  }
  for (const [k, t] of Object.entries(S.visitFix || {})) {
    const [vs, , vpid] = k.split('|'), to = S.places.get(rootOf(t)), from = S.places.get(rootOf(vpid));
    if (!to || to === from) continue;
    to.en++; to.edays.add(dayOf(vs)); if (from) from.en = Math.max(0, from.en - 1);
  }
  for (const p of S.places.values()) p.edays = [...p.edays].sort();
  S.nameCount = new Map();
  for (const p of S.places.values()) if (!p.alias && (p.name || p.g?.name) && (p.en || 0) > 0) { const k = placeName(p.id).toLowerCase(); S.nameCount.set(k, (S.nameCount.get(k) || 0) + 1); }
}
const mergedInto = pid => [...S.places.values()].filter(q => q.alias && q.id !== pid && rootOf(q.id) === pid);
const placeIcon = pid => { const p = S.places.get(pid); const c = cat(placeCat(p)); return c ? c.i : PICON(p?.type); };
function placeSub(pid) {
  const p = S.places.get(pid); if (!p) return '';
  const bits = [];
  if (S.nameCount?.get(placeName(pid).toLowerCase()) > 1) { const st = p.g?.street || (p.g?.display || '').split(',').slice(0, 2).join(',').replace(placeName(pid), '').replace(/^[,\s]+/, ''); if (st) bits.push(st); }
  if ((p.name || p.g?.name) && PTYPE[p.type] && p.type !== 'UNKNOWN') bits.push(PTYPE[p.type]);
  const c = placeCat(p);
  if (c && !/^(home|work)$/.test(c)) bits.push(cat(c).l + (p.cat ? '' : ' (auto)'));
  if (p.g) bits.push([p.g.city, p.g.country].filter(Boolean).join(', '));
  return bits.filter(Boolean).join(' · ');
}

// Reverse geocoding (opt-in) via OpenStreetMap Nominatim, max 1 request/second.
const geo = {q: [], busy: false, stop: false, done: 0, onEach: null};
function queueGeo(pids) {
  for (const id of pids) { const p = S.places.get(id); if (p && !p.g && !p.gFail && !geo.q.includes(id)) geo.q.push(id); }
  runGeo();
}
async function geocodeOne(p) {
  const u = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${p.ll[0]}&lon=${p.ll[1]}&accept-language=${encodeURIComponent(LANG)}`;
  const r = await fetch(u, {headers: {'Accept': 'application/json'}});
  if (r.status === 429 || r.status === 403) throw new Error('rate');
  if (!r.ok) throw new Error('http ' + r.status);
  const j = await r.json(), a = j.address || {};
  const street = [a.road, a.house_number].filter(Boolean).join(' ');
  p.g = {
    name: j.name || street || a.neighbourhood || a.suburb || (j.display_name || '').split(',')[0],
    street, city: a.city || a.town || a.village || a.municipality || a.county || '',
    country: a.country || '', cc: (a.country_code || '').toUpperCase(), display: j.display_name || '',
    osm: (j.category || '') + '/' + (j.type || ''), cat: osmCat(j.category || '', j.type || ''),
  };
}
async function runGeo() {
  if (geo.busy) return;
  geo.busy = true; geo.stop = false;
  while (geo.q.length && !geo.stop) {
    const p = S.places.get(geo.q.shift());
    if (!p || p.g) continue;
    try { await geocodeOne(p); }
    catch (e) { if (e.message === 'rate') { toast('Place lookup paused: the map service asked us to slow down. Try later.'); geo.q = []; break; } p.gFail = true; }
    await dbPut('places', p);
    geo.done++;
    geo.onEach && geo.onEach(p);
    await sleep(1100);
  }
  geo.busy = false;
  geo.onEach && geo.onEach(null);
}

// ---------------------------------------------------------------- timeline import
// Normalises the three Google formats: on-device Android export (semanticSegments),
// iOS export (array), and old Takeout (timelineObjects / Records.json locations).
function normalizeTimeline(d) {
  const out = {visits: [], acts: [], pts: [], trips: []};
  const segs = Array.isArray(d) ? d : d.semanticSegments;
  if (segs) {
    for (const s of segs) {
      const S0 = Date.parse(s.startTime), E0 = Date.parse(s.endTime);
      const hasOff = s.startTimeTimezoneUtcOffsetMinutes != null;
      const off = hasOff ? s.startTimeTimezoneUtcOffsetMinutes : offOf(s.startTime);
      const offE = s.endTimeTimezoneUtcOffsetMinutes ?? (hasOff ? off : offOf(s.endTime));
      if (s.visit) {
        const tc = s.visit.topCandidate || {};
        const ll = parseLL(tc.placeLocation?.latLng ?? tc.placeLocation);
        if (!ll) continue;
        out.visits.push({s:S0, e:E0, off, offE, exp:hasOff || Array.isArray(d), pid: tc.placeId || tc.placeID || ('ll:'+ll.join(',')), ll, type: tc.semanticType || 'UNKNOWN', lvl: +(s.visit.hierarchyLevel || 0)});
      } else if (s.activity) {
        const a = s.activity, tc = a.topCandidate || {};
        out.acts.push({s:S0, e:E0, off, offE, exp:hasOff || Array.isArray(d), mode: String(tc.type || 'UNKNOWN_ACTIVITY_TYPE').toUpperCase().replace(/ /g, '_'),
          m: +(a.distanceMeters || 0), a: parseLL(a.start?.latLng ?? a.start), b: parseLL(a.end?.latLng ?? a.end)});
      } else if (s.timelinePath) {
        for (const p of s.timelinePath) {
          const ll = parseLL(p.point); if (!ll) continue;
          const t = p.time ? Date.parse(p.time) : S0 + (+p.durationMinutesOffsetFromStartTime || 0)*60000;
          out.pts.push({t, ll, fb: p.time ? offOf(p.time) : off});
        }
      } else if (s.timelineMemory?.trip) {
        const tr = s.timelineMemory.trip;
        out.trips.push({s:S0, e:E0, off, offE, km: tr.distanceFromOriginKms, dest: (tr.destinations || []).map(x => x.identifier?.placeId).filter(Boolean)});
      }
    }
  } else if (d.timelineObjects) {
    const tzOff = ms => -new Date(ms).getTimezoneOffset();
    const ts = o => Date.parse(o.startTimestamp || o.startTimestampMs && +o.startTimestampMs);
    const te = o => Date.parse(o.endTimestamp || o.endTimestampMs && +o.endTimestampMs);
    for (const o of d.timelineObjects) {
      if (o.placeVisit) {
        const v = o.placeVisit, L = v.location || {}, s = ts(v.duration), e = te(v.duration);
        const ll = parseLL(L); if (!ll) continue;
        out.visits.push({s, e, off: tzOff(s), offE: tzOff(e), exp: true, pid: L.placeId || 'll:'+ll.join(','), ll,
          type: L.semanticType ? L.semanticType.replace('TYPE_', '') : 'UNKNOWN', name: L.name, addr: L.address});
      } else if (o.activitySegment) {
        const a = o.activitySegment, s = ts(a.duration), e = te(a.duration);
        out.acts.push({s, e, off: tzOff(s), offE: tzOff(e), exp: true, mode: a.activityType || 'UNKNOWN_ACTIVITY_TYPE', m: +(a.distance || 0),
          a: parseLL(a.startLocation), b: parseLL(a.endLocation)});
        for (const p of (a.simplifiedRawPath?.points || [])) out.pts.push({t: Date.parse(p.timestamp || +p.timestampMs), ll: parseLL(p), fb: tzOff(s)});
      }
    }
  } else if (d.locations) {
    let last = null;
    for (const p of d.locations) {
      const t = p.timestamp ? Date.parse(p.timestamp) : +p.timestampMs, ll = parseLL(p);
      if (!ll || !t) continue;
      if (last && t - last.t < 120000 && Math.abs(ll[0]-last.ll[0]) + Math.abs(ll[1]-last.ll[1]) < 0.002) continue;
      out.pts.push(last = {t, ll, fb: -new Date(t).getTimezoneOffset()});
    }
  } else throw new Error('This does not look like a Google Timeline export.');
  return out;
}

async function buildTimeline(text, onProg = () => {}) {
  onProg('Reading file…');
  await sleep(30);
  const n = normalizeTimeline(JSON.parse(text));
  text = null;
  // Google adds broader "parent" places (hierarchy level 1+) on top of the precise visit.
  // Drop a parent visit when a precise visit covers the same time; keep it if it stands alone.
  { const base = n.visits.filter(v => !v.lvl).sort((a, b) => a.s - b.s), starts = base.map(v => v.s);
    const covered = v => { let lo = 0, hi = starts.length - 1, i = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (starts[m] <= v.s) { i = m; lo = m + 1; } else hi = m - 1; }
      for (let j = i; j >= 0 && j > i - 5; j--) if (base[j].e >= v.e) return true; return false; };
    const before = n.visits.length; n.visits = n.visits.filter(v => !v.lvl || !covered(v)); n.parentsDropped = before - n.visits.length; }
  onProg(`Building days from ${n.visits.length.toLocaleString()} visits, ${n.acts.length.toLocaleString()} trips, ${n.pts.length.toLocaleString()} GPS points…`);
  await sleep(30);

  // Offset lookup for path points (their own timestamps use the exporting phone's zone)
  const offIdx = [...n.visits, ...n.acts].filter(x => x.exp).map(x => [x.s, x.off]).sort((a, b) => a[0] - b[0]);
  const offAt = (t, fb) => {
    let lo = 0, hi = offIdx.length - 1, best = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (offIdx[mid][0] <= t) { best = mid; lo = mid + 1; } else hi = mid - 1; }
    return best >= 0 && t - offIdx[best][0] < 3*86400000 ? offIdx[best][1] : fb;
  };

  const days = new Map();
  const D = k => { let x = days.get(k); if (!x) days.set(k, x = {date: k, v: [], a: [], p: []}); return x; };
  const places = new Map();
  for (const [id, p] of S.places) places.set(id, {...p, n: 0, days: []}); // keep names & lookups

  for (const v of n.visits) {
    const ls = localStr(v.s, v.off), le = localStr(v.e, v.offE);
    let p = places.get(v.pid);
    if (!p) places.set(v.pid, p = {id: v.pid, ll: v.ll, type: v.type, n: 0, days: []});
    if (v.type !== 'UNKNOWN') p.type = v.type;
    if (v.name && !p.name) p.name = v.name;
    if (v.addr && !p.g) p.g = {name: v.name || '', display: v.addr, city: '', country: ''};
    p.n++;
    const d0 = dayOf(ls), d1 = dayOf(le);
    for (let d = d0, i = 0; d <= d1 && i < 21; d = addDays(d, 1), i++) D(d).v.push({s: ls, e: le, d: Math.round((v.e - v.s) / 60000), pid: v.pid});
    if (p.days[p.days.length - 1] !== d0) p.days.push(d0);
  }
  for (const a of n.acts) {
    const ls = localStr(a.s, a.off), le = localStr(a.e, a.offE);
    D(dayOf(ls)).a.push({s: ls, e: le, d: Math.round((a.e - a.s) / 60000), mode: a.mode, m: Math.round(a.m), a: a.a, b: a.b});
  }
  for (const p of n.pts) {
    const l = localStr(p.t, offAt(p.t, p.fb));
    D(dayOf(l)).p.push([p.ll[0], p.ll[1], +l.slice(11, 13)*60 + +l.slice(14, 16)]);
  }
  const trips = n.trips.map((t, i) => ({id: 'trip' + i, s: localStr(t.s, t.off), e: localStr(t.e, t.offE), d: Math.round((t.e - t.s) / 60000), km: t.km, dest: t.dest}));

  for (const d of days.values()) {
    d.v.sort((x, y) => x.s < y.s ? -1 : 1);
    d.a.sort((x, y) => x.s < y.s ? -1 : 1);
    d.p.sort((x, y) => x[2] - y[2]);
    d.p = d.p.filter((q, i, arr) => !i || q[2] !== arr[i-1][2] || q[0] !== arr[i-1][0] || q[1] !== arr[i-1][1]);
  }
  for (const p of places.values()) p.days.sort();
  return {n, days, places, trips};
}
// the first import, or "Replace everything": the file becomes the timeline
async function importTimelineText(text, onProg = () => {}) { return saveTimeline(await buildTimeline(text, onProg), onProg); }
async function saveTimeline({n, days, places, trips}, onProg = () => {}) {
  const summary = {}; for (const d of days.values()) summary[d.date] = null;

  { const keep = S.places; S.places = places; for (const d of days.values()) summary[d.date] = summarizeDay(d); S.places = keep; }
  onProg('Saving…');
  await dbClear('days'); await dbClear('trips');
  await dbPutMany('days', [...days.values()]);
  await dbPutMany('places', [...places.values()]);
  await dbPutMany('trips', trips);
  await dbPut('meta', summary, 'summary');
  await dbPut('meta', {at: Date.now(), visits: n.visits.length, acts: n.acts.length, pts: n.pts.length, ...(n.first ? {first: n.first, last: n.last} : {})}, 'timelineInfo');
  await dbDel('meta', 'oldFill'); S.oldFill = null;   // the older history filled in days that are now replaced
  S.summary = summary; S.places = places; S.trips = trips; S.drift = null; S.pat = S.qual = null; S.insp = null;
  computeEff();
  onProg('Checking lunches that Google made last all afternoon…'); await cutAllLongLunches();
  onProg('Checking for GPS jumps Google took as visits…'); await fixAllFlips();
  if (Object.keys(S.shopGeo || {}).length) { onProg('Checking shops you placed on the map…'); await applyGeo(); }
  if (S.rcpt?.size) { onProg('Placing your receipts…'); indexItems(); await applyReceipts(); }
  onProg(`Done: ${days.size.toLocaleString()} days, ${places.size.toLocaleString()} places.`);
  return days.size;
}
// Handy for testing from the console: LL.importTimelineURL('../Tidslinje.json')
async function importTimelineURL(url) { const t = await (await fetch(url)).text(); const n = await importTimelineText(t, m => toast(m, 0)); toast('Imported ' + n + ' days'); route(); }

// Where was I at local time t? -> [lat,lng] or null
async function locationAt(t) {
  const rec = await dbGet('days', dayOf(t)); if (!rec) return null;
  const v = rec.v.find(x => x.s <= t && x.e >= t);
  if (v) return S.places.get(resolvePid(v))?.ll || null;
  const m = +t.slice(11, 13)*60 + +t.slice(14, 16);
  let best = null, bd = 90;
  for (const p of rec.p) { const dd = Math.abs(p[2] - m); if (dd < bd) { bd = dd; best = p; } }
  return best ? [best[0], best[1]] : null;
}

// ---------------------------------------------------------------- file import
const DATE_IN_NAME = /(19\d\d|20\d\d)[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])(?:[ T_\-]*(?:at )?([01]\d|2[0-3])[.:\-h]?([0-5]\d)(?:[.:\-m]?([0-5]\d))?)?/i;
function timeFromName(name) {
  const m = name.match(DATE_IN_NAME); if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4] || '12'}:${m[5] || '00'}`;
}
function guessKind(name, mime) {
  const n = name.toLowerCase();
  if (/^image\//.test(mime) || /\.(jpe?g|png|heic|heif|webp|gif|avif)$/.test(n)) return 'photo';
  if (/^video\//.test(mime) || /\.(mov|mp4|m4v|avi|webm)$/.test(n)) return 'video';
  if (/\.eml$/.test(n)) return 'email';
  if (/\.ics$/.test(n)) return 'ics';
  if (/\.(csv|json)$/.test(n)) return 'table';
  if (/kvitto|receipt|faktura|invoice|order|bekr[äa]ftelse/.test(n)) return 'receipt';
  if (/biljett|ticket|boarding|resa|flight|booking/.test(n)) return 'ticket';
  return 'document';
}
function decodeWords(s) {
  return String(s || '').replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_, cs, enc, txt) => {
    try {
      const bytes = enc.toUpperCase() === 'B' ? Uint8Array.from(atob(txt), c => c.charCodeAt(0))
        : Uint8Array.from(txt.replace(/_/g, ' ').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), c => c.charCodeAt(0));
      return new TextDecoder(cs).decode(bytes);
    } catch { return txt; }
  });
}
function parseEml(raw) {
  const i = raw.search(/\r?\n\r?\n/);
  const head = raw.slice(0, i).replace(/\r?\n[ \t]+/g, ' ');
  const h = {};
  for (const line of head.split(/\r?\n/)) { const m = line.match(/^([\w-]+):\s*(.*)$/); if (m) h[m[1].toLowerCase()] = m[2]; }
  let body = raw.slice(i).trim();
  const bnd = (h['content-type'] || '').match(/boundary="?([^";]+)"?/i);
  const decodePart = (headers, txt) => {
    const cte = (headers.match(/content-transfer-encoding:\s*(\S+)/i) || [])[1] || '';
    const cs = (headers.match(/charset="?([\w-]+)/i) || [])[1] || 'utf-8';
    let bytes;
    if (/base64/i.test(cte)) { try { bytes = Uint8Array.from(atob(txt.replace(/\s+/g, '')), c => c.charCodeAt(0)); } catch { return txt; } }
    else if (/quoted/i.test(cte)) bytes = Uint8Array.from(txt.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, x) => String.fromCharCode(parseInt(x, 16))), c => c.charCodeAt(0));
    else return txt;
    try { return new TextDecoder(cs).decode(bytes); } catch { return txt; }
  };
  const strip = s => s.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n');
  if (bnd) {
    const parts = body.split('--' + bnd[1]);
    let html = null, plain = null;
    const walk = parts2 => { for (const p of parts2) {
      const j = p.search(/\r?\n\r?\n/); if (j < 0) continue;
      const ph = p.slice(0, j), pb = p.slice(j).trim();
      const inner = ph.match(/boundary="?([^";\s]+)"?/i);
      if (inner) walk(pb.split('--' + inner[1]));
      else if (/text\/plain/i.test(ph) && plain == null) plain = decodePart(ph, pb);
      else if (/text\/html/i.test(ph) && html == null) html = strip(decodePart(ph, pb));
    } };
    walk(parts);
    body = plain ?? html ?? '';
  } else {
    body = decodePart(head, body);
    if (/text\/html/i.test(h['content-type'] || '')) body = strip(body);
  }
  const dt = h.date ? new Date(h.date) : null;
  return {subject: decodeWords(h.subject) || '(no subject)', from: decodeWords(h.from), to: decodeWords(h.to),
    t: dt && !isNaN(dt) ? wallFromDate(dt) : null, body: body.trim().slice(0, 20000)};
}
function icsTime(v) {
  if (!v) return null;
  const m = v.match(/(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/); if (!m) return null;
  if (m[7]) return wallFromDate(new Date(Date.UTC(+m[1], m[2]-1, +m[3], +m[4], +m[5])));
  return `${m[1]}-${m[2]}-${m[3]}T${m[4] || '00'}:${m[5] || '00'}`;
}
function parseIcs(txt) {
  const lines = txt.replace(/\r?\n[ \t]/g, '').split(/\r?\n/), evs = [];
  let cur = null;
  const un = s => (s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') cur = {};
    else if (l === 'END:VEVENT' && cur) { evs.push(cur); cur = null; }
    else if (cur) { const i = l.indexOf(':'); if (i > 0) { const k = l.slice(0, i).split(';')[0].toUpperCase(); cur[k] = l.slice(i + 1); } }
  }
  return evs.map(e => ({t: icsTime(e.DTSTART), t2: icsTime(e.DTEND), title: un(e.SUMMARY) || 'Event', text: un(e.DESCRIPTION), place: un(e.LOCATION)})).filter(e => e.t);
}
function parseCsv(txt) {
  const rows = []; let row = [], f = '', q = false;
  const sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i+1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i+1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const hdr = rows.shift() || [];
  return rows.filter(r => r.some(Boolean)).map(r => Object.fromEntries(hdr.map((h, i) => [h.trim(), r[i]])));
}
function rowToItem(o) {
  const keys = Object.keys(o), find = re => keys.find(k => re.test(k));
  const kt = find(/^(time|timestamp|date|datetime|start|created|when|datum|tid)/i);
  const kTitle = find(/^(title|name|summary|subject|rubrik|namn|description)$/i);
  const kText = find(/^(text|note|notes|body|description|content|beskrivning)$/i);
  const kLat = find(/^(lat|latitude)$/i), kLng = find(/^(lng|lon|long|longitude)$/i);
  const kKind = find(/^(kind|type|category|kategori|typ)$/i);
  let t = null;
  if (kt) { const v = String(o[kt]).trim(); if (/^\d{10,13}$/.test(v)) t = wallFromDate(new Date(+v * (v.length === 10 ? 1000 : 1))); else if (/^\d{4}-\d\d-\d\d$/.test(v)) t = v + 'T12:00'; else { const d = new Date(v); if (!isNaN(d)) t = /[zZ]|[+-]\d\d:?\d\d$/.test(v) ? wallFromDate(d) : v.replace(' ', 'T').slice(0, 16); } }
  const meta = {}; for (const k of keys) if (![kt, kTitle, kText, kLat, kLng, kKind].includes(k) && o[k] !== '' && o[k] != null) meta[k] = typeof o[k] === 'object' ? JSON.stringify(o[k]) : String(o[k]);
  const lat = parseFloat(o[kLat]), lng = parseFloat(o[kLng]);
  return {t, title: kTitle ? String(o[kTitle]) : '', text: kText && kText !== kTitle ? String(o[kText]) : '', ll: isFinite(lat) && isFinite(lng) ? [lat, lng] : null,
    kind: kKind ? String(o[kKind]).toLowerCase() : 'data', meta};
}

// Netflix viewing history (NetflixViewingHistory.csv: Title, Date; newest first). "Show: Season 1: Episode" is an
// episode, a title without a season part a film. Dates come as 2016-12-30, 12/30/16 or 30/12/2016.
const hashStr = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };   // FNV-1a
const isNetflix = rows => rows.length && Object.keys(rows[0]).length <= 3 && 'Title' in rows[0] && 'Date' in rows[0] && !('Artist' in rows[0]);
const NF_SEASON = /^(season|s[aä]song(en)?|series|serie|del|part|volume|vol\.|chapter|kapitel|book|bok|limited series|miniserie|collection|samling)\b/i;
function nfDate(v) {
  v = String(v || '').trim(); let m;
  if ((m = v.match(/^(\d{4})-(\d\d?)-(\d\d?)/))) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  if ((m = v.match(/^(\d\d?)[/.](\d\d?)[/.](\d{2,4})$/))) { let [a, b, y] = [+m[1], +m[2], +m[3]]; if (y < 100) y += 2000; const [mo, d] = a > 12 ? [b, a] : [a, b]; return `${y}-${pad(mo)}-${pad(d)}`; }
  return null;
}
function nfParse(title) {
  const unq = x => x.replace(/^["“”]+|["“”]+$/g, '');
  const ps = String(title || '').split(': ').map(x => unq(x.trim()));
  if (ps.length >= 3 && NF_SEASON.test(ps[1])) return {show: ps[0], season: ps[1], ep: unq(ps.slice(2).join(': '))};
  if (ps.length >= 3) return {show: ps[0], season: '', ep: unq(ps.slice(1).join(': '))};
  if (ps.length === 2 && NF_SEASON.test(ps[1])) return {show: ps[0], season: ps[1], ep: ''};
  return {show: unq(String(title || '').trim()), season: '', ep: ''};
}
function netflixToCands(rows) {
  const out = [], seen = new Map(), n = rows.length;
  rows.forEach((r, i) => {
    const day = nfDate(r.Date), t = String(r.Title || '').trim(); if (!day || !t) return;
    const k = day + '|' + t, c = (seen.get(k) || 0) + 1; seen.set(k, c);     // the same episode twice that day: two views
    const x = nfParse(t);
    out.push({id: 'nf-' + day + '-' + hashStr(t) + (c > 1 ? '-' + c : ''), kind: 'watched', t: day + 'T00:00', allDay: true, sure: true, title: x.show, ord: n - i,
      meta: {Service: 'Netflix', ...(x.season ? {Season: x.season} : {}), ...(x.ep ? {Episode: x.ep} : {}), Title: t}});
  });
  return out;
}
// setlist.fm export (Date, Artist, Venue, City, Country, Tour, Songs, Setlist ID, URL):
// one concert per night and venue; the act with the longest set is the headliner
const isSetlistFm = rows => rows.length && ['Artist', 'Venue', 'Setlist ID'].every(k => k in rows[0]);
function setlistToCands(rows) {
  const groups = new Map();
  for (const r of rows) {
    if (!/^\d{4}-\d\d-\d\d$/.test((r.Date || '').trim())) continue;
    const k = r.Date.trim() + '|' + shopKey(r.Venue) + '|' + shopKey(r.City);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return [...groups.values()].map(g => {
    const songs = r => (r.Songs || '').split(';').map(x => x.trim()).filter(Boolean);
    const acts = [...g].reverse().sort((a, b) => songs(b).length - songs(a).length);
    const head = acts[0], others = acts.slice(1).map(r => r.Artist);
    const text = acts.map(r => { const l = songs(r); return `${r.Artist}${r.Tour ? ' · ' + r.Tour : ''}${l.length ? '\n' + l.map((x, i) => `${i + 1}. ${x}`).join('\n') : ''}`; }).join('\n\n');
    const date = head.Date.trim();
    return {id: 'setlist-' + date + '-' + shopKey(head.Venue).replace(/ /g, '-'), kind: 'concert', t: date + 'T00:00', allDay: true, sure: true,
      title: head.Artist + (others.length ? ' (with ' + others.join(', ') + ')' : ''), text, url: head.URL || '', tags: ['concert'],
      meta: {Venue: head.Venue, City: head.City, Country: head.Country, Tour: head.Tour, Artists: acts.map(r => r.Artist).join(', ')}};
  });
}
// a concert belongs to your visit at the venue that day; if no place matches the venue's name,
// the day's only evening outing is used as a guess
async function linkConcert(it) {
  if (it.pid || it.link === 'none' || !it.meta?.Venue) return;
  const rec = await dbGet('days', it.day); if (!rec) return;
  const vis = dayVisitsOf(rec).filter(v => !/^(home|work|family|friends|school)$/.test(placeCat(S.places.get(v.pid)) || '') && !/HOME|WORK/.test(S.places.get(v.pid)?.type || ''));
  const vk = shopKey(it.meta.Venue);
  const known = new Set([...S.items.values()].filter(x => x.kind === 'concert' && x.pid && x.link !== 'none' && x.id !== it.id && shopKey(x.meta?.Venue) === vk).map(x => rootOf(x.pid)));
  const GEN = new Set(['the', 'och', 'and', 'stockholm', 'club', 'klubb', 'bar', 'live', 'hall', 'scen', 'scene', 'stage', 'arena']);
  const vt = shopKey(it.meta.Venue).split(' ').filter(t => t.length > 2 && !GEN.has(t));
  const nameOf = p => shopKey([p?.name, p?.g?.name].join(' ')).split(' ');
  const textOf = p => shopKey([p?.name, p?.g?.name, p?.g?.display].join(' ')).split(' ');
  let v = vt.length && vis.find(v => { const t = new Set(textOf(S.places.get(v.pid))); return vt.every(x => t.has(x)); });
  let why = 'the place matches the venue';
  if (!v) { v = vis.find(v => known.has(v.pid)); if (v) why = 'same place as another concert at this venue'; }
  if (!v && vt.length) v = vis.find(v => { const t = new Set(nameOf(S.places.get(v.pid))); return vt.some(x => x.length >= 5 && t.has(x)); });
  if (!v) {
    const eve = vis.filter(v => v.e > it.day + 'T21:00' && v.s < it.day + 'T23:30' && minsBetween(v.s, v.e) >= 60);
    if (eve.length !== 1) return;
    v = eve[0]; why = 'guess: your only evening outing that day';
  } else if (why === 'the place matches the venue') {
    const p = S.places.get(v.pid);
    if (p && !p.cat) { p.cat = 'music'; await dbPut('places', p); }
  }
  linkItem(it, v.pid, 'auto', vis); it.linkWhy = why;
}

async function resizeImage(file, max, q=0.82) {
  let bmp;
  try { bmp = await createImageBitmap(file, {imageOrientation: 'from-image'}); }
  catch {
    bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); });
  }
  const w = bmp.width, h = bmp.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w*k); c.height = Math.round(h*k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise(r => c.toBlob(r, 'image/jpeg', q));
}

// Turn picked files into reviewable candidates
async function analyzeFiles(files, ctxDay) {
  const out = [];
  const fallback = f => ctxDay ? ctxDay + 'T12:00' : wallFromDate(new Date(f.lastModified));
  for (const f of files) {
    const k = guessKind(f.name, f.type);
    try {
      if (k === 'photo') {
        let ex = null; try { ex = await exifr.parse(f, {tiff: true, exif: true, gps: true}); } catch {}
        const dt = ex && (ex.DateTimeOriginal || ex.CreateDate || ex.ModifyDate);
        const t = dt instanceof Date && !isNaN(dt) ? wallFromDate(dt) : timeFromName(f.name);
        out.push({file: f, kind: 'photo', t: t || fallback(f), sure: !!t, from: dt instanceof Date && !isNaN(dt) ? 'photo' : t ? 'name' : 'file', title: '', ll: ex && isFinite(ex.latitude) ? [ex.latitude, ex.longitude] : null,
          meta: ex ? Object.fromEntries([['Camera', [ex.Make, ex.Model].filter(Boolean).join(' ')]].filter(x => x[1])) : {}});
      } else if (k === 'email') {
        const e = parseEml(await f.text());
        out.push({file: f, kind: 'email', t: e.t || fallback(f), sure: !!e.t, title: e.subject, text: e.body, meta: {From: e.from, To: e.to}});
      } else if (k === 'ics') {
        for (const e of parseIcs(await f.text())) out.push({kind: 'event', t: e.t, t2: e.t2, sure: true, title: e.title, text: e.text, meta: e.place ? {Location: e.place} : {}});
      } else if (k === 'table') {
        const txt = await f.text();
        let rows = /\.json$/i.test(f.name) ? JSON.parse(txt) : parseCsv(txt);
        if (!Array.isArray(rows)) rows = rows.items || rows.data || rows.records || Object.values(rows).find(Array.isArray) || [];
        if (isSetlistFm(rows)) { out.push(...setlistToCands(rows)); continue; }
        if (isNetflix(rows)) { out.push(...netflixToCands(rows)); continue; }
        for (const r of rows) { const it = rowToItem(r); out.push({...it, sure: !!it.t, t: it.t || fallback(f), title: it.title || f.name}); }
      } else {
        const t = timeFromName(f.name);
        out.push({file: f, kind: k, t: t || fallback(f), sure: !!t, title: f.name.replace(/\.[^.]+$/, '')});
      }
    } catch (e) { console.error(e); toast('Could not read ' + f.name); }
  }
  return out;
}

// a photo dropped in the Dropbox Inbox: on the day it was taken (its own date, or a date in its name), kept as a
// small copy (1,600 px and a thumbnail) like one added with "+ Photos". With no date it isn't guessed: not imported.
async function importInboxPhoto(file) {
  const [c] = await analyzeFiles([file], null);
  if (!c?.sure) throw new Error('no date in the photo or its name');
  try { (await createImageBitmap(file)).close(); } catch { throw new Error('this device can’t open this kind of photo (HEIC needs an iPhone or a Mac)'); }
  c.id = 'ph-' + fnv(file.name + '|' + file.size + '|' + c.t);       // the same photo dropped twice is one photo
  const when = fmtDay(dayOf(c.t), {day: 'numeric', month: 'short', year: 'numeric'});
  if (S.items.has(c.id)) return `already on ${when}`;
  await saveCandidates([c], false, () => {});
  return `photo on ${when}`;
}
async function saveCandidates(cands, keepOriginal, onProg) {
  let i = 0;
  for (const c of cands) {
    onProg && onProg(++i, cands.length);
    const it = {id: c.id || uid(), kind: c.kind, t: c.t, t2: c.t2 || null, allDay: !!c.allDay, title: c.title || '', text: c.text || '', tags: c.tags || [], url: c.url || '',
      ll: c.ll || null, llSrc: c.ll ? 'file' : null, meta: c.meta || {}, created: Date.now(), src: 'import'};
    if (c.ord != null) it.ord = c.ord;
    if (c.from) it.dateFrom = c.from;   // where the time came from: the photo itself, its file name, or only the file's date
    const old = S.items.get(it.id);
    if (old && (old.pid || old.link === 'none')) Object.assign(it, {pid: old.pid, link: old.link, linkWhy: old.linkWhy, t: old.t, allDay: old.allDay, ll: old.ll, llSrc: old.llSrc, created: old.created});
    if (old?.rt) Object.assign(it, {rt: old.rt, rcpt: old.rcpt, t: old.pid ? old.t : old.rt, allDay: false});
    const f = c.file;
    if (f) {
      it.fname = f.name; it.mime = f.type || ''; it.size = f.size;
      if (c.kind === 'photo') {
        try {
          const th = await resizeImage(f, 360, 0.75), vw = await resizeImage(f, 1600, 0.85);
          it.thumb = uid(); it.view = uid();
          await dbPut('blobs', th, it.thumb); await dbPut('blobs', vw, it.view);
        } catch { keepOriginal = true; }
      }
      if (c.kind !== 'photo' || keepOriginal) {
        if (!(c.kind === 'video' && f.size > 200e6)) { it.blob = uid(); await dbPut('blobs', f, it.blob); }
      }
    }
    it.day = dayOf(it.t);
    if (it.kind === 'concert') await linkConcert(it);
    if (!it.ll && !it.allDay) { const ll = await locationAt(it.t); if (ll) { it.ll = ll; it.llSrc = 'timeline'; } }
    it.day = dayOf(it.t); S.items.set(it.id, it);
    await dbPut('items', it);
  }
  for (const c of cands) {
    const it = S.items.get(c.id); if (!it || it.kind !== 'concert' || it.pid) continue;
    await linkConcert(it); if (it.pid) await dbPut('items', it);
  }
  indexItems();
}

// ---------------------------------------------------------------- routing
const isPhone = () => matchMedia('(max-width:640px)').matches;
// the phone's year: squares, day after day without breaks, weeks kept in columns; the widest squares that let the whole year fit in two thirds of the screen
// the phone: a year as two strips, January–June and July–December, weeks across and weekdays down.
// Months are set apart by a thin line along their boundary (drawn by monthGaps). --cs (the cell size) is set by fitOverview so two years fit the screen.
function phoneHalves(y, list, mNames, sub) {
  const half = h => {
    const days = list.filter(e => (e.m < 6) === (h === 0)); if (!days.length) return '';
    const lead = (new Date(days[0].ds + 'T12:00:00Z').getUTCDay() + 6) % 7, all = [...Array(lead).fill(null), ...days];
    let cells = '', ml = '';
    all.forEach((e, k) => {
      if (!e) { cells += '<i class="e"></i>'; return; }
      cells += e.cell;
      if (e.dom === 1) ml += `<span class="mlink" data-m="${e.ds.slice(0, 7)}" style="grid-column:${Math.floor(k / 7) + 1}">${mNames[e.m]}</span>`;
    });
    return `<div class="hmonths">${ml}</div><div class="cal hgrid">${cells}</div>`;
  };
  return `<div class="year hyear"><div class="yh"><b data-y="${y}">${y}</b><span class="mute"><small>${sub}</small></span></div>${half(0)}${half(1)}</div>`;
}
// the phone overview is one screen: the largest cells that let everything fit
function fitOverview(el) {
  const W = Math.min(innerWidth, 640) - 24; let cs = Math.max(6, Math.min(16, Math.floor((W - 26 * 2) / 27)));
  for (let n = 0; n < 6; n++) {
    el.style.setProperty('--cs', cs + 'px');
    const over = el.scrollHeight - (innerHeight - el.getBoundingClientRect().top - 6);
    if (over <= 0 || cs <= 6) break;
    cs = Math.max(6, cs - Math.max(1, Math.ceil(over / 30)));
  }
  $$('.cal.hgrid', el).forEach(monthGaps);
}
// where a month begins: one unbroken thin line in the middle of the gap along the boundary (up the column, across
// above the month's first day, up the next column). Soft grey, 1 px, nothing around it: clear without glaring.
function monthGaps(grid) {
  grid.querySelector('svg.mgap')?.remove();
  const cells = [...grid.children], c0 = cells[0]; if (!c0) return;
  const cs = c0.offsetWidth, g = (cells[7]?.offsetLeft ?? c0.offsetLeft + cs + 2) - c0.offsetLeft - cs, h = g / 2;
  const L = c => c0.offsetLeft + c * (cs + g), T = r => c0.offsetTop + r * (cs + g), yt = T(0) - h, yb = T(6) + cs + h;
  let d = '';
  for (let k = 1; k < cells.length; k++) {
    const a = cells[k - 1].dataset.d, b = cells[k].dataset.d; if (!a || !b || a.slice(5, 7) === b.slice(5, 7)) continue;
    const c = Math.floor(k / 7), r = k % 7, x0 = L(c) - h;
    d += r ? `M${x0} ${yb}V${T(r) - h}H${L(c + 1) - h}V${yt}` : `M${x0} ${yb}V${yt}`;
  }
  if (!d) return;
  const ink = getComputedStyle(document.body).getPropertyValue('--mute').trim() || '#8b929c';
  grid.insertAdjacentHTML('beforeend', `<svg class="mgap" width="${grid.offsetWidth}" height="${grid.offsetHeight}" aria-hidden="true"><path d="${d}" fill="none" stroke="${ink}" stroke-opacity=".8" stroke-width="1" stroke-linejoin="miter" stroke-linecap="square"/></svg>`);
}
function phoneSetup() {
  // fixed scale: no pinching or double-tap zoom on the pages (the maps keep theirs)
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => { if (!e.target.closest?.('.leaflet-container')) e.preventDefault(); }, {passive: false});
  const setTop = () => document.documentElement.style.setProperty('--toph', $('#top').offsetHeight + 'px');
  setTop(); addEventListener('resize', setTop);
  let wasPhone = isPhone();
  addEventListener('resize', () => { if (isPhone() !== wasPhone) { wasPhone = isPhone(); route(); } });
  // More: the pages that don't fit the phone's bar
  $('#navMore').onclick = e => { e.preventDefault(); $('#moreMenu').hidden = !$('#moreMenu').hidden; };
  $('#moreMenu').onclick = () => { $('#moreMenu').hidden = true; };
  document.addEventListener('click', e => { if (!e.target.closest('#navMore, #moreMenu')) $('#moreMenu').hidden = true; });
  // the day: Summary (one screen) or Timeline
  $('#dSeg').onclick = e => { const t = e.target.closest('button')?.dataset.t; if (t) setDayTab(t); };
}
function setGraphs(on) {
  S.graphs = on; $('#v-day').classList.toggle('graphs-open', on);
  const b = $('#dGraphs'); if (b) { b.setAttribute('aria-expanded', on); $('span', b).textContent = on ? 'Hide hours and weather' : 'Hours and weather'; }
  if (typeof dMap !== 'undefined' && dMap) setTimeout(() => dMap.invalidateSize(), 30);
  if (HERO.args && $('#v-day .dayhead.hero')) requestAnimationFrame(() => heroStart(...HERO.args));
}
document.addEventListener('click', e => { if (e.target.closest?.('#dGraphs')) setGraphs(!S.graphs); });
function setDayTab(t) {
  S.dayTab = t || S.dayTab || 'sum';
  const vd = $('#v-day'); vd.classList.toggle('tab-sum', S.dayTab === 'sum'); vd.classList.toggle('tab-tl', S.dayTab === 'tl');
  $$('#dSeg button').forEach(b => b.classList.toggle('on', b.dataset.t === S.dayTab));
  lockScroll();
  if (S.dayTab === 'sum' && typeof dMap !== 'undefined' && dMap) setTimeout(() => dMap.invalidateSize(), 30);
  if (HERO.args && S.dayTheme && $('#v-day .dayhead.hero')) requestAnimationFrame(() => heroStart(...HERO.args));
  if (isPhone()) window.scrollTo(0, 0);
}
function lockScroll() {   // the day's summary on the phone is one screen: the page doesn't scroll
  document.documentElement.classList.toggle('lock', isPhone() && (($('#v-day').classList.contains('on') && S.dayTab !== 'tl') || $('#v-overview').classList.contains('on')));
}
function daySegCount() { const n = $$('#dFeed > li').length; $('#dSegN').textContent = n ? ' · ' + n : ''; }
function route() {
  const [v, arg] = location.hash.replace(/^#\/?/, '').split('/');
  const view = ['overview', 'day', 'month', 'places', 'search', 'data', 'review', 'cleanup', 'groceries', 'otd', 'trips', 'spend', 'coverage', 'shops', 'work', 'insights', 'youtube', 'browsing', 'photos', 'placeshops'].includes(v) ? v : 'overview';
  $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + view));
  $$('#top nav a').forEach(a => a.classList.toggle('on', a.dataset.v === (['coverage', 'shops', 'work', 'youtube', 'browsing', 'otd'].includes(view) ? 'insights' : view)));
  if (view === 'overview') renderOverview();
  if (view === 'day') { setDayTab(); S.dayDone = renderDay(arg && /^\d{4}-\d\d-\d\d$/.test(arg) ? arg : (S.day || todayStr())).then(daySegCount); }
  lockScroll();
  $('#navMore')?.classList.toggle('on', ['search', 'data', 'spend', 'coverage', 'shops', 'work', 'insights', 'youtube', 'browsing', 'photos', 'placeshops'].includes(view));
  if (view === 'month') S.monthDone = renderMonth(arg && /^\d{4}-\d\d$/.test(arg) ? arg : (S.day || todayStr()).slice(0, 7));
  if (view === 'places') renderPlaces();
  if (view === 'search') renderSearch();
  if (view === 'data') renderData();
  if (view === 'review') renderReview();
  if (view === 'cleanup') renderCleanup();
  if (view === 'groceries') renderGroceries(arg);
  if (view === 'otd') renderOtd(arg);
  if (view === 'trips') renderTrips();
  if (view === 'coverage') renderCoverage();
  if (view === 'shops') renderShops();
  if (view === 'work') renderWork(arg); else S.workDays = null;   // worked out again when you come back
  if (view === 'spend') renderSpend(arg);
  if (view === 'insights') renderInsights();
  if (view === 'browsing') renderBrowsing(arg && /^\d{4}(-\d\d)?$/.test(arg) ? arg : null);
  if (view === 'photos') renderPhotos(); else PH.sel.clear();
  if (view === 'placeshops') renderPlaceShops();
  if (view === 'youtube') renderYouTube(arg && /^\d{4}$/.test(arg) ? arg : null);
  $$('#top nav a').forEach(a => { if ((view === 'cleanup' || view === 'placeshops') && a.dataset.v === 'places') a.classList.add('on'); if (view === 'groceries' && a.dataset.v === 'month') a.classList.add('on'); if ((view === 'otd' || view === 'trips') && a.dataset.v === 'overview') a.classList.add('on'); });
  window.scrollTo(0, 0);
}
const go = h => { if (location.hash === h) route(); else location.hash = h; };

// ---------------------------------------------------------------- overview
// ---------------------------------------------------------------- travel patterns: similar days, similar colours
// Each day gets a type (decides the hue family) and small variations (shift the hue and lightness a little).
const PAT_TYPES = {
  work:   {l: 'Workday',            h: 200, c: 'at a work place 3 hours or more'},
  home:   {l: 'Home day',           h: 215, c: 'barely left home', grey: true},
  local:  {l: 'Out locally',        h: 140, c: 'within 30 km of home'},
  region: {l: 'Regional trip',      h: 45,  c: '30–150 km from home'},
  long:   {l: 'Long trip',          h: 18,  c: '150–1,000 km from home'},
  far:    {l: 'Far away / flight',  h: 300, c: 'over 1,000 km, or a flight'},
};
const MODE_GROUP = m => /PASSENGER|IN_VEHICLE|TAXI|MOTOR|DRIVING/.test(m) ? 'car' : /BUS|SUBWAY|TRAIN|TRAM|FERRY|BOAT|CABLE/.test(m) ? 'transit' : /WALK|FOOT|RUN|HIK|CYCL/.test(m) ? 'active' : m === 'FLYING' ? 'fly' : 'other';
function homePlaces() {
  return [...S.places.values()].filter(q => !q.alias && q.ll && placeCat(q) === 'home');
}
function dayPattern(rec, homes) {
  const d = rec.date, vis = rec.v.map(v => ({pid: resolvePid(v), m: Math.max(0, minOfDay(v.e, d) - minOfDay(v.s, d))}));
  let work = 0, home = 0, workPid = null, workBest = 0, far = 0;
  for (const v of vis) {
    const q = S.places.get(v.pid); if (!q) continue;
    if (placeCat(q) === 'home') home += v.m;
    if (isWorkPlace(q)) { work += v.m; if (v.m > workBest) { workBest = v.m; workPid = v.pid; } }
    if (q.ll && homes.length) far = Math.max(far, Math.min(...homes.map(h => hav(h.ll, q.ll))) / 1000);
  }
  const P = rec.p || []; for (let i = 0; i < P.length; i += 5) { const pt = P[i]; if (homes.length) far = Math.max(far, Math.min(...homes.map(h => hav(h.ll, [pt[0], pt[1]]))) / 1000); }
  const modes = {}; let km = 0, fly = false;
  for (const a of rec.a) { const g = MODE_GROUP(effMode(a)), x = effDist(a) / 1000; modes[g] = (modes[g] || 0) + x; km += x; if (g === 'fly') fly = true; }
  const mainMode = Object.entries(modes).filter(([g]) => g !== 'fly' && g !== 'other').sort((a, b) => b[1] - a[1])[0]?.[0] || 'none';
  const places = new Set(vis.map(v => v.pid)).size;
  const t = fly || far > 1000 ? 'far' : far > 150 ? 'long' : far > 30 ? 'region' : work >= 180 ? 'work' : km < 3 && places <= 2 ? 'home' : 'local';
  return {t, km: Math.round(km), far: Math.round(far), work, home, places, mode: mainMode, workPid};
}
async function ensurePatterns() {
  if (S.pat) return S.pat;
  const homes = homePlaces(), out = {}, recs = await dbAll('days');
  for (const rec of recs) out[rec.date] = dayPattern(rec, homes);
  const raw = {...out};   // stops hidden in long trips count too (a guessed work visit makes a workday)
  for (const rec of recs) { const r2 = withStops(rec.date, rec, raw); if (r2 !== rec) out[rec.date] = dayPattern(r2, homes); }
  // what's typical for each type: the usual work place, and the usual km
  const typ = {};
  for (const x of Object.values(out)) (typ[x.t] ||= []).push(x);
  const med = a => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)] || 0; };
  const usual = {};
  for (const [t, a] of Object.entries(typ)) {
    const wp = {}, md = {}; a.forEach(x => { if (x.workPid) wp[x.workPid] = (wp[x.workPid] || 0) + 1; md[x.mode] = (md[x.mode] || 0) + 1; });
    usual[t] = {km: med(a.map(x => x.km)), places: med(a.map(x => x.places)), mode: Object.entries(md).sort((a, b) => b[1] - a[1])[0]?.[0],
      works: Object.entries(wp).sort((a, b) => b[1] - a[1]).map(([k]) => k)};
  }
  for (const x of Object.values(out)) {
    const u = usual[x.t], P = PAT_TYPES[x.t];
    let dh = 0, dl = 0, notes = [];
    // a different work place: a clearly shifted shade of blue
    if (x.t === 'work' && x.workPid && x.workPid !== u.works[0]) { const r = u.works.indexOf(x.workPid); dh += r > 0 && r < 4 ? [-22, 22, -38][r - 1] : 30; notes.push('another work place'); }
    if (x.mode !== u.mode && x.mode !== 'none') { dh += x.mode === 'car' ? 10 : x.mode === 'transit' ? -10 : 6; notes.push(x.mode === 'car' ? 'by car' : x.mode === 'transit' ? 'by public transport' : 'on foot / bike'); }
    // more movement or more stops than usual: a bit lighter; less: a bit darker
    const r = (x.km + 1) / (u.km + 1); dl += Math.max(-10, Math.min(14, Math.log2(r) * 6));
    if (x.places > u.places + 2) { dl += 5; notes.push('more stops than usual'); }
    if (Math.abs(Math.log2(r)) > 1) notes.push(r > 1 ? 'more travel than usual' : 'less travel than usual');
    const L = (P.grey ? 34 : 50) + dl, Sat = P.grey ? 10 : x.t === 'work' ? 70 : 75;
    x.col = `hsl(${P.h + dh} ${Sat}% ${Math.max(22, Math.min(74, L))}%)`;
    x.notes = notes;
  }
  S.pat = out; return out;
}

// ---- stops hidden inside long trips: Google stored hours as one trip, but the GPS points stand still in one spot
// (the phone sat near your workplace, say). Shown as a guessed visit ("probably"); yes makes it count as a visit, no hides it.
// Nothing is written to the day: the trip is split and the visit added only where it is shown and in your day patterns.
const STOP_TRIP = 180, STOP_GAP = 90, STOP_GAP_TRIPS = 60, STOP_R = 500;
const minT = (date, m) => date + 'T' + pad(Math.floor(m / 60)) + ':' + pad(m % 60);
function usualWork(date, pat) {   // the work place of most workdays in the six weeks around
  const c = {}; for (let k = -45; k <= 45; k++) { const x = pat?.[addDays(date, k)]; if (x?.t === 'work' && x.workPid) c[x.workPid] = (c[x.workPid] || 0) + 1; }
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}
function stopPlace(date, ll, pat) {   // where a stay was: your workplace then on a workday, else home, else a place you know
  const W = isWorkday(date) ? usualWork(date, pat) : null, wq = W && S.places.get(W);
  if (wq?.ll && hav(wq.ll, ll) <= 1000) return {pid: W, why: 'a workday, near your usual workplace then'};
  const h = homePlaces().find(h => hav(h.ll, ll) <= 500); if (h) return {pid: h.id, why: 'near your home'};   // home before a church or shop next door
  let pid = null, bd = 300; for (const q of S.places.values()) { if (q.alias || !q.ll || (q.n || 0) < 3) continue; const d = hav(q.ll, ll); if (d < bd) { bd = d; pid = q.id; } }
  return pid ? {pid: rootOf(pid), why: 'a place you have been before'} : null;
}
function findStops(date, rec, pat) {
  const out = [], P = (rec.p || []).slice().sort((x, y) => x[2] - y[2]);
  // 1) inside a long trip: Google stored hours as one trip, but the points stand still in one spot
  for (const a of rec.a) {
    if (a.stopPart || dayOf(a.s) !== date || dayOf(a.e) !== date || minsBetween(a.s, a.e) < STOP_TRIP) continue;
    const m0 = minOfDay(a.s, date), m1 = minOfDay(a.e, date), pts = P.filter(p => p[2] >= m0 && p[2] <= m1);
    // the longest stay: points that keep within STOP_R of where it began, for STOP_GAP minutes or more. Two points hours
    // apart (the phone quiet) count, and so do points every few minutes (the older export); a single stray point is skipped
    let g = null;
    for (let i = 0; i < pts.length - 1;) {
      const at = [pts[i][0], pts[i][1]], near = k => k < pts.length && hav(at, [pts[k][0], pts[k][1]]) <= STOP_R;
      let j = i, k = i + 1;
      while (k < pts.length) { if (near(k)) { j = k; k++; } else if (near(k + 1)) k += 2, j = k - 1; else break; }
      if (pts[j][2] - pts[i][2] >= STOP_GAP && (!g || pts[j][2] - pts[i][2] > g.m)) g = {i, j, m: pts[j][2] - pts[i][2]};
      i = Math.max(i + 1, j);
    }
    if (!g) continue;
    const run = pts.slice(g.i, g.j + 1), ll = [run.reduce((t, p) => t + p[0], 0) / run.length, run.reduce((t, p) => t + p[1], 0) / run.length];
    const s = minT(date, pts[g.i][2]), e = minT(date, pts[g.j][2]), key = s, fix = S.stopFix?.[key];
    if (fix === 'no') continue;
    const pl = stopPlace(date, ll, pat); if (!pl) continue;
    out.push({a, s, e, pid: pl.pid, key, ok: fix === 'yes', i0: g.i, i1: g.j, pts,
      note: `not in Google Timeline: inside a ${fmtDur(minsBetween(a.s, a.e))} trip the phone stood still nearby from ${hm(s)} to ${hm(e)}; ${pl.why}`});
  }
  // 2) between two trips: one ends where the next begins, an hour or more later, and Google has no visit in between
  // (the morning drive ends at work, the lunch walk starts there). The points before the first trip ended tell when you arrived.
  const acts = rec.a.filter(a => dayOf(a.s) === date && dayOf(a.e) === date && a.a && a.b).sort((x, y) => x.s < y.s ? -1 : 1);
  for (let k = 0; k + 1 < acts.length; k++) {
    const A = acts[k], B = acts[k + 1]; if (minsBetween(A.e, B.s) < STOP_GAP_TRIPS || hav(A.b, B.a) > STOP_R) continue;
    if (rec.v.some(v => v.s < B.s && v.e > A.e) || out.some(x => x.s < B.s && x.e > A.e)) continue;
    const ll = [(A.b[0] + B.a[0]) / 2, (A.b[1] + B.a[1]) / 2];
    let st = minOfDay(A.e, date); const a0 = minOfDay(A.s, date);
    for (const p of P.filter(p => p[2] > a0 && p[2] < st).reverse()) { if (hav(ll, [p[0], p[1]]) > STOP_R / 2) break; st = p[2]; }
    const s = minT(date, st), e = B.s, key = s, fix = S.stopFix?.[key];
    if (fix === 'no') continue;
    const pl = stopPlace(date, ll, pat); if (!pl) continue;
    out.push({s, e, pid: pl.pid, key, ok: fix === 'yes', cut: s < A.e ? A : null,
      note: `not in Google Timeline: one trip ended here and the next began here ${fmtDur(minsBetween(s, e))} later; ${pl.why}`});
  }
  return out;
}
function withStops(date, rec, pat = S.pat) {
  const st = findStops(date, rec, pat); if (!st.length) return rec;
  const path = pts => pts.reduce((t, p, i) => i ? t + hav([pts[i - 1][0], pts[i - 1][1]], [p[0], p[1]]) : 0, 0);
  const a = rec.a.flatMap(a => {
    const c = st.find(y => y.cut === a); if (c) return [{...a, e: c.s, d: minsBetween(a.s, c.s), stopPart: 1}];   // you arrived before the trip's end
    const x = st.find(y => y.a === a); if (!x) return [a];
    const p1 = x.pts.slice(0, x.i0 + 1), p2 = x.pts.slice(x.i1), l1 = p1[p1.length - 1];
    return [{...a, e: x.s, d: minsBetween(a.s, x.s), m: Math.round(path(p1)), b: [l1[0], l1[1]], stopPart: 1},
      {...a, s: x.e, d: minsBetween(x.e, a.e), m: Math.round(path(p2)), a: [p2[0][0], p2[0][1]], stopPart: 1}].filter(t => t.d >= 1); });   // a stay over the whole trip leaves no trip
  const v = [...rec.v, ...st.map(x => ({s: x.s, e: x.e, pid: x.pid, d: minsBetween(x.s, x.e), stop: {guess: !x.ok, note: x.note, key: x.key}}))].sort((p, q) => p.s < q.s ? -1 : 1);
  return {...rec, v, a};
}
async function setStop(key, yes) {
  S.stopFix = {...(S.stopFix || {}), [key]: yes ? 'yes' : 'no'}; await dbPut('meta', S.stopFix, 'stopFix'); S.pat = S.qual = null;
  route(); toast(yes ? 'Counted as a visit' : 'Guess removed');
}

function dayValue(d, metric) {
  const s = S.summary[d], it = S.byDay.get(d);
  if (metric === 'km') return s ? s.km : 0;
  if (metric === 'places') return s ? s.v : 0;
  if (metric === 'items') return it ? it.length : 0;
  if (metric === 'drift') return S.drift?.get(d)?.fake || 0;
  if (metric === 'rain') return S.wxDays?.[d]?.d?.[2] || 0;
  if (metric === 'snow') return S.wxDays?.[d]?.d?.[3] || 0;
  return 0;
}
function wxYear(y, metric) {
  const ds = Object.entries(S.wxDays || {}).filter(([d]) => d.startsWith(y + '-'));
  if (!ds.length) return '';
  if (metric === 'rain') return `${ds.filter(([, w]) => w.d[2] >= 1).length} rainy days · ${Math.round(ds.reduce((t, [, w]) => t + (w.d[2] || 0), 0))} mm where you were`;
  return `${ds.filter(([, w]) => w.d[3] >= 0.5).length} snowy days · ${Math.round(ds.reduce((t, [, w]) => t + (w.d[3] || 0), 0))} cm`;
}
function driftCard() {
  const worst = [...S.drift.entries()].sort((a, b) => b[1].fake - a[1].fake).slice(0, 15);
  const big = [...S.drift.values()].filter(x => x.fake >= 2000).length;
  return `<div class="card"><h3>GPS drift</h3><p class="mute" style="margin:.2em 0 .6em"><small>Points where the phone's position jumped away: spikes out and back, impossible jumps, or points far from where you were staying. ${S.drift.size.toLocaleString(LANG)} days have some drift; on ${big.toLocaleString(LANG)} it adds 2 km or more of movement that never happened. Darker days = more fake movement. On the day map, drifted points are marked in red and left out of the route.</small></p>
    <ol>${worst.map(([d, x]) => `<li><a href="#/day/${d}"><b>${fmtDay(d, {day: 'numeric', month: 'short', year: 'numeric'})}</b> <span class="mute"><small>· ${fmtKm(x.fake)} of fake movement · ${x.n} points, up to ${fmtKm(x.maxErr)} off</small></span></a></li>`).join('')}</ol></div>`;
}
// ---- Data quality: how well the day's sources agree. 100 minus points for each thing that doesn't add up.
let Q_HIST = null;
const Q_GROUPS = {cover: 'Gaps in the timeline', trips: 'Trips', photo: 'Photos', pay: 'Purchases', event: 'Concerts', habit: 'Unusual for you'};
async function qHistory(recs) {
  const dur = new Map(), habit = new Map(), shop = new Map();
  for (const rec of recs) {
    const wd = new Date(rec.date + 'T12:00Z').getUTCDay(), wk = wd >= 1 && wd <= 5 ? 'w' : 'e';
    for (const v of dayVisitsOf(rec)) {
      if (dayOf(v.s) !== rec.date || dayOf(v.e) !== rec.date) continue;
      const m0 = minOfDay(v.s, rec.date), d = minsBetween(v.s, v.e);
      if (!(v.raws || []).some(x => x.cut || x.back)) { let a = dur.get(v.pid); if (!a) dur.set(v.pid, a = []); a.push(d); }
      for (let h = Math.floor(m0 / 60); h * 60 < m0 + d && h < 24; h++) { const k = wk + h; let m = habit.get(k); if (!m) habit.set(k, m = new Map()); m.set(v.pid, (m.get(v.pid) || 0) + 1); }
    }
  }
  // shops you've paid at that Lifelog has only ever linked to one spot
  for (const it of S.items.values()) {
    if (it.kind !== 'transaction' || !it.pid) continue; const q = S.places.get(rootOf(it.pid)); if (!q?.ll) continue;
    const k = itemShopKey(it); let a = shop.get(k); if (!a) shop.set(k, a = []); a.push(q.ll);
  }
  for (const [k, a] of shop) { const c = [median(a.map(x => x[0])), median(a.map(x => x[1]))]; shop.set(k, a.length >= 2 && a.every(x => hav(x, c) < 300) ? {ll: c, n: a.length} : null); }
  for (const [k, a] of dur) { const b = a.sort((x, y) => x - y); dur.set(k, b.length >= 8 ? {med: b[b.length >> 1], p90: b[Math.floor(b.length * .9)], n: b.length} : null); }
  return Q_HIST = {dur, habit, shop};
}
function qLocAt(vis, P, date, m, to, acts) {
  const v = vis.find(v => minOfDay(v.s, date) <= m && m <= minOfDay(v.e, date)), q = v && S.places.get(v.pid);
  if (q?.ll) return {ll: q.ll, tol: 700, name: placeName(v.pid)};
  // on the move: anywhere along the trip's own GPS points counts
  const a = to && acts?.find(a => minOfDay(a.s, date) - 5 <= m && m <= minOfDay(a.e, date) + 5);
  if (a) { const m0 = minOfDay(a.s, date) - 5, m1 = minOfDay(a.e, date) + 5; let b = null;
    for (const p of P) if (p[2] >= m0 && p[2] <= m1) { const d = hav([p[0], p[1]], to); if (!b || d < b.d) b = {d, p}; }
    if (b) return {ll: [b.p[0], b.p[1]], tol: 1200, name: `your ${mode(effMode(a)).l.toLowerCase()} trip`}; }
  let best = null; for (const p of P) { const dt = Math.abs(p[2] - m); if (dt <= 15 && (!best || dt < best.dt)) best = {dt, p}; }
  return best ? {ll: [best.p[0], best.p[1]], tol: 600 + 700 * best.dt, name: 'your GPS track'} : null;
}
function dayQuality(rec, date) {
  const H = Q_HIST, vis = rec?.v?.length ? dayVisitsOf(rec) : [], P = rec?.p || [], acts = rec?.a || [];
  if (!vis.length && !acts.length && P.length < 3) return null;      // no timeline: nothing to compare against
  const items = S.byDay.get(date) || [], iss = [], ok = {photo: 0, pay: 0, event: 0};
  const add = (g, pen, m, msg) => iss.push({g, pen, m, msg});
  const mm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const today = new Date().toISOString().slice(0, 10), end = date === today ? new Date().getHours() * 60 : 1440;
  // gaps: minutes covered by no visit, trip or GPS point
  const cov = new Uint8Array(1440);
  for (const x of [...vis, ...acts]) { const a = minOfDay(x.s, date), b = minOfDay(x.e, date); cov.fill(1, Math.max(0, a), Math.min(1440, b)); }
  for (const p of P) cov.fill(1, Math.max(0, p[2] - 10), Math.min(1440, p[2] + 10));
  let missing = 0;
  for (let i = 0, g0 = null; i <= end; i++) {
    if (i < end && !cov[i]) { missing++; if (g0 == null) g0 = i; continue; }
    if (g0 != null && i - g0 >= 45) add('cover', Math.round((i - g0) / 15), g0, `No location ${mm(g0)}–${mm(Math.min(i, 1439))} (${fmtDur(i - g0)})`);
    g0 = null;
  }
  // trips that can't be right, and jumps or overlaps between visits
  for (const a of acts) { const c = checkAct(a); if (c) add('trips', 6, minOfDay(a.s, date), `${hm(a.s)} ${c.msg}`); }
  for (let i = 1; i < vis.length; i++) {
    const a = vis[i - 1], b = vis[i], pa = S.places.get(a.pid), pb = S.places.get(b.pid); if (!pa?.ll || !pb?.ll) continue;
    const d = hav(pa.ll, pb.ll), gap = Math.max(1, minsBetween(a.e, b.s));
    if (d > 3000 && !acts.some(x => x.s < b.s && x.e > a.e) && d / 1000 / (gap / 60) > 60) add('trips', 10, minOfDay(b.s, date), `${hm(b.s)} jump of ${fmtKm(d)} from ${placeName(a.pid)} to ${placeName(b.pid)} with no trip`);
    if (minsBetween(b.s, a.e) > 10) add('trips', 5, minOfDay(b.s, date), `${hm(b.s)} ${placeName(b.pid)} overlaps ${placeName(a.pid)}`);
  }
  // photos: taken where the timeline says you were? Agreeing an hour or two off means the camera clock was off
  const seen = new Set(), ph = (S.pp?.[date] || []).filter(x => x[1] != null && !seen.has(x[0] + x[1]) && seen.add(x[0] + x[1])); let phBad = 0, phShift = null;
  for (const x of ph) {
    const m = minOfDay(x[0], date), L = qLocAt(vis, P, date, m, [x[1], x[2]], acts); if (!L) continue;
    const d = hav(L.ll, [x[1], x[2]]); if (d <= L.tol) { ok.photo++; continue; }
    const sh = [-120, -60, 60, 120].find(s => { const L2 = qLocAt(vis, P, date, m + s, [x[1], x[2]], acts); return L2 && hav(L2.ll, [x[1], x[2]]) <= L2.tol; });
    if (sh != null) { phShift = sh; continue; }
    if (++phBad <= 3) add('photo', 10, m, `${x[0].slice(11, 16)} photo taken ${fmtKm(d)} from ${L.name}`);
  }
  if (phBad > 3) add('photo', 0, 1440, `…and ${phBad - 3} more photo${phBad > 4 ? 's' : ''} like that`);
  if (phShift != null) add('photo', 3, 0, `Some photos fit the timeline ${Math.abs(phShift / 60)} h ${phShift > 0 ? 'later' : 'earlier'}: the camera clock may have been off`);
  // purchases: at a shop you placed, or that has only ever been linked to one spot. Was the timeline near?
  const near = ll => Math.min(1e9, ...vis.map(v => S.places.get(v.pid)?.ll ? hav(S.places.get(v.pid).ll, ll) : 1e9), ...P.filter((_, i) => i % 3 === 0).map(p => hav([p[0], p[1]], ll)));
  for (const it of items) {
    if (it.kind !== 'transaction' || S.dupOf?.has(it.id) || S.offDay?.has(it.id) || (it.trip && it.trip !== 'none') || it.link === 'none') continue;
    if (it.pid) { ok.pay++; continue; }
    const st = txMapState(it); if (st === 'online' || st === 'noplace' || st === 'none') continue;
    const g = geoOf(it), h = !g && H.shop.get(itemShopKey(it)), ll = g || h?.ll;
    if (!ll) { if (st === 'open') add('pay', 5, 1440, `${it.title} (${fmtMoney(amountOf(it))}) isn't on the map or linked to a visit, so the timeline can't confirm it`); continue; }
    const d = near(ll);
    if (d <= 1500) ok.pay++; else add('pay', 10, 1440, `Paid at ${it.title}${h ? ` (always at ${placeName(nearestPlace(ll, 300) || '') || 'one spot'} before)` : ''}, but the timeline is never closer than ${fmtKm(d)}`);
  }
  for (const it of items) {
    if (it.kind !== 'concert' || !it.ll) continue;
    const d = Math.min(1e9, ...vis.filter(v => minOfDay(v.e, date) >= 17 * 60).map(v => S.places.get(v.pid)?.ll ? hav(S.places.get(v.pid).ll, it.ll) : 1e9), ...P.filter(p => p[2] >= 17 * 60).map(p => hav([p[0], p[1]], it.ll)));
    if (d <= 1500) ok.event++; else add('event', 15, 1200, `${it.title}: the evening's timeline ${d >= 1e9 ? 'is empty' : 'is ' + fmtKm(d) + ' from the venue'}`);
  }
  // unusual for you (a hint, not an error): much longer than ever at that place, or a rare place right next to your usual one
  const wd = new Date(date + 'T12:00Z').getUTCDay(), wk = wd >= 1 && wd <= 5 ? 'w' : 'e';
  for (const v of vis) {
    if (v.purpose === 'night' || dayOf(v.s) !== dayOf(v.e) || S.visitFix[visitKey(v.raws?.[0] || v)]) continue;
    const q = S.places.get(v.pid), m0 = minOfDay(v.s, date), d = minsBetween(v.s, v.e), u = H.dur.get(v.pid);
    if (u && placeCat(q) !== 'home' && d >= 180 && d > 3 * u.p90) add('habit', 3, m0, `${hm(v.s)} ${fmtDur(d)} at ${placeName(v.pid)}; you're usually there ${fmtDur(u.med)}`);
    const hab = q?.ll && H.habit.get(wk + Math.floor(m0 / 60)); if (!hab || (hab.get(v.pid) || 0) > 2) continue;
    const tot = [...hab.values()].reduce((a, b) => a + b, 0);
    const alt = [...hab].filter(([pid, n]) => pid !== v.pid && n >= Math.max(15, tot * 0.1) && S.places.get(pid)?.ll && hav(S.places.get(pid).ll, q.ll) < 300).sort((a, b) => b[1] - a[1])[0];
    if (alt) add('habit', 3, m0, `${hm(v.s)} ${placeName(v.pid)}: rare for you, but you're often at ${placeName(alt[0])} ${Math.round(hav(S.places.get(alt[0]).ll, q.ll))} m away at this time`);
  }
  // a missing day weighs up to 90; purchases Lifelog can't place up to 20
  const sum = g => iss.filter(x => x.g === g).reduce((t, x) => t + x.pen, 0), open = iss.filter(x => x.g === 'pay' && x.pen === 5).length;
  const pen = Math.min(100, Math.min(90, sum('cover')) + Math.min(20, open * 5) + iss.filter(x => x.g !== 'cover' && !(x.g === 'pay' && x.pen === 5)).reduce((t, x) => t + x.pen, 0));
  return {score: 100 - pen, iss: iss.sort((a, b) => a.m - b.m), ok, missing};
}

const qCol = sc => `hsl(${sc >= 95 ? 140 : sc >= 85 ? 95 : sc >= 70 ? 42 : sc >= 50 ? 20 : 0} ${sc >= 95 ? 45 : 70}% ${sc >= 95 ? 42 : 48}%)`;
async function ensureQuality() {
  if (S.qual) return S.qual;
  const recs = await dbAll('days'); await qHistory(recs);
  const out = {}; for (const r of recs) { const x = dayQuality(r, r.date); if (x) out[r.date] = x; }
  return S.qual = out;
}
async function qualTile(date, rec) {
  const el = $('#dQual'); if (!el) return;
  if (!Q_HIST) await ensureQuality();
  const q = dayQuality(rec, date); if (S.day !== date || !el.isConnected) return;
  if (!q) { el.hidden = true; return; }
  el.innerHTML = `<b>${q.score}</b><span>data quality${q.iss.length ? ` · ${q.iss.length} to check` : ''}</span>`;
  el.style.background = qCol(q.score); el.classList.add('qset');
  el.onclick = () => openQuality(date, q);
}
function openQuality(date, q) {
  const agree = [[q.ok.photo, 'photo'], [q.ok.pay, 'purchase'], [q.ok.event, 'concert']].filter(([n]) => n).map(([n, l]) => `${n} ${l}${n > 1 ? 's' : ''}`);
  const groups = Object.entries(Q_GROUPS).map(([g, l]) => [l, q.iss.filter(x => x.g === g)]).filter(([, a]) => a.length);
  modal(`<div class="mute"><small>${fmtDay(date)}</small></div>
    <h2 class="qhead"><span class="qbig" style="background:${qCol(q.score)}">${q.score}</span> Data quality</h2>
    <p class="mute"><small>How well this day's sources agree: Google Timeline, your GPS track, photos, purchases and concerts, checked against each other and against your usual places and visit lengths. 100 minus points for each thing that doesn't add up.</small></p>
    ${agree.length ? `<p>✓ <small>Agrees with the timeline: ${agree.join(' · ')}</small></p>` : ''}
    ${groups.length ? groups.map(([l, a]) => `<h3>${l}</h3><ul class="qlist">${a.map(x => `<li${x.m < 1440 ? ` data-m="${x.m}"` : ''}><span class="qpen">${x.pen ? '−' + x.pen : ''}</span>${esc(x.msg)}</li>`).join('')}</ul>`).join('')
      : '<p>Nothing that doesn\'t add up.</p>'}
    ${groups.some(([l]) => l === Q_GROUPS.habit) ? '<p class="mute"><small>"Unusual for you" is only a hint: a long Christmas with family is real. The other groups are places where two sources disagree.</small></p>' : ''}`);
  // a line with a time: show that moment in the day's list
  $$('#mBody .qlist li[data-m]').forEach(li => li.onclick = () => {
    const m = +li.dataset.m, rows = $$('#dFeed li.visit, #dFeed li.act').filter(x => x.querySelector('.tm'));
    const t = rows.find(x => { const k = x.querySelector('.tm').textContent.match(/(\d\d):(\d\d)/); return k && +k[1] * 60 + +k[2] >= m - 5; }) || rows[rows.length - 1];
    closeModal(); if (t) { t.scrollIntoView({behavior: 'smooth', block: 'center'}); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1400); }
  });
}
function qualCard() {
  const real = x => x.iss.find(i => i.g !== 'habit' && i.g !== 'cover');
  const worst = Object.entries(S.qual).filter(([, x]) => real(x)).sort((a, b) => a[1].score - b[1].score || (a[0] < b[0] ? 1 : -1)).slice(0, 15);
  const low = Object.values(S.qual).filter(x => x.score < 85).length, n = Object.keys(S.qual).length;
  return `<div class="card"><h3>Data quality</h3><p class="mute" style="margin:.2em 0 .6em"><small>${low.toLocaleString(LANG)} of ${n.toLocaleString(LANG)} days score under 85, mostly from gaps in the older timeline. The days where sources disagree most:</small></p>
    <ol>${worst.map(([d, x]) => `<li><a href="#/day/${d}"><b>${fmtDay(d, {day: 'numeric', month: 'short', year: 'numeric'})}</b> <i class="qdot" style="background:${qCol(x.score)}"></i><small>${x.score}</small> <span class="mute"><small>· ${esc(real(x).msg)}</small></span></a></li>`).join('')}</ol></div>`;
}
async function renderOverview() {
  if (S.metric === 'drift' && !S.drift) await ensureDrift();
  if (S.metric === 'quality' && !S.qual) { $('#v-overview').querySelector('#ovYears')?.classList.add('busy'); await ensureQuality(); }
  if (S.metric === 'pattern' && !S.pat) { $('#v-overview').querySelector('#ovYears')?.classList.add('busy'); await ensurePatterns(); }
  const pat = S.metric === 'pattern' ? S.pat : null;
  const el = $('#v-overview');
  const dates = new Set([...Object.keys(S.summary), ...S.byDay.keys(), ...Object.keys(S.pp || {})]);
  if (!dates.size) {
    el.innerHTML = `<div class="card" style="max-width:640px;margin:2em auto"><h2>Welcome to Lifelog</h2>
      <p>Your personal timeline: Google Timeline data, photos, receipts, tickets, emails and notes, all on one time axis.</p>
      <p>Your data stays on your devices. If you turn on sync, it's also kept in your own Dropbox, encrypted with a passphrase only you know.</p>
      <p><a href="#/data"><button class="primary">Import your Google Timeline</button></a></p></div>`;
    return;
  }
  const sorted = [...dates].sort(), y0 = +sorted[0].slice(0, 4), y1 = Math.max(+(sorted.filter(d => d <= todayStr()).pop() || sorted[0]).slice(0, 4), new Date().getFullYear());
  const phone = isPhone(), vys = [];
  if (S.metric === 'km' || S.metric === 'places') S.metric = 'pattern';   // Distance and Places visited are gone: Travel pattern covers them
  const metric = S.metric;
  const vals = sorted.map(d => dayValue(d, metric)).filter(v => v > 0).sort((a, b) => a - b);
  const qt = [0.2, 0.4, 0.6, 0.8].map(p => vals[Math.floor(p * (vals.length - 1))] || 0);
  const level = v => v <= 0 ? 0 : v <= qt[0] ? 1 : v <= qt[1] ? 2 : v <= qt[2] ? 3 : v <= qt[3] ? 4 : 5;
  const today = todayStr();
  let totKm = 0, totDays = 0;
  for (const s of Object.values(S.summary)) { totKm += s.km; totDays++; }
  const nItems = [...S.items.values()].filter(i => i.kind !== 'diary').length, nDiary = [...S.items.values()].filter(i => i.kind === 'diary').length;

  let years = '';
  const mNames = [...Array(12)].map((_, i) => new Date(Date.UTC(2020, i, 1)).toLocaleDateString(LANG, {month: 'short', timeZone: 'UTC'}));
  for (let y = y1; y >= y0; y--) {
    const jan1 = new Date(Date.UTC(y, 0, 1)), lead = (jan1.getUTCDay() + 6) % 7;
    let cells = '<i class="e"></i>'.repeat(lead), ykm = 0, ydays = 0, ydrift = 0, yph = 0, months = '', vlist = [];
    for (let d = new Date(jan1), doy = 0; d.getUTCFullYear() === y; d.setUTCDate(d.getUTCDate() + 1), doy++) {
      const ds = d.toISOString().slice(0, 10), s = S.summary[ds], it = S.byDay.get(ds);
      if (d.getUTCDate() === 1) months += `<span style="grid-column:${Math.floor((doy + lead) / 7) + 1}" data-m="${ds.slice(0, 7)}" class="mlink" title="Summary of ${mNames[d.getUTCMonth()]} ${y}">${mNames[d.getUTCMonth()]}</span>`;
      if (s) { ykm += s.km; ydays++; } else if (S.ppSum?.[ds]) yph++;
      const dr = S.drift?.get(ds); if (dr && metric === 'drift') ydrift++;
      const v = dayValue(ds, metric);
      const tip = `${fmtDay(ds, {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'})}${s ? ' · ' + fmtKm(s.km) + ' · ' + s.v + ' places' : ''}${it ? ' · ' + it.length + ' items' : ''}${S.ppSum?.[ds] ? ` · 📷 ${S.ppSum[ds].n} photo locations${s ? '' : ' (no Google Timeline)'}` : ''}${metric === 'drift' && dr ? ` · GPS drift: ${fmtKm(dr.fake)} of fake movement (${dr.n} points, up to ${fmtKm(dr.maxErr)} off)` : ''}`;
      const wd = S.wxDays?.[ds]?.d, tcls = metric === 'temp' ? (wd ? 't' + [-10, -5, 0, 5, 10, 15, 20, 25].filter(x => (wd[0] + wd[1]) / 2 > x).length : '') : null;
      const wtip = wd ? ` · ${wxIcon(wd[5])} ${Math.round(wd[0])}°/${Math.round(wd[1])}°${wd[2] >= 0.1 ? ` · ${wd[2].toFixed(1)} mm` : ''}${wd[3] >= 0.1 ? ` · ${wd[3].toFixed(1)} cm snow` : ''}` : '';
      const qd = metric === 'quality' ? S.qual?.[ds] : null, qtip = qd ? ` · data quality ${qd.score}${qd.iss.length ? ' · ' + qd.iss.slice(0, 2).map(x => x.msg).join('; ') : ''}` : '';
      const pt = pat?.[ds], ptip = pt ? ` · ${PAT_TYPES[pt.t].l}${pt.t !== 'work' && pt.t !== 'home' ? ` (${fmtKm(pt.far * 1000)} from home)` : ''}${pt.notes.length ? ' · ' + pt.notes.join(', ') : ''}` : '';

      const cell = `<i data-d="${ds}" title="${esc(tip + ptip + qtip + wtip)}"${pt ? ` style="background:${pt.col}"` : qd ? ` style="background:${qCol(qd.score)}"` : ''} class="${tcls ?? 'l' + level(v)}${ds === today ? ' today' : ''}"></i>`;
      cells += cell; if (phone) vlist.push({m: d.getUTCMonth(), dom: d.getUTCDate(), ds, cell});
    }
    years += `<div class="year"><div class="yh"><b>${y}</b><span class="mute"><small>${metric === 'rain' || metric === 'snow' ? wxYear(y, metric) : metric === 'drift' ? (ydays ? `${ydrift} of ${ydays} days with drift` : '') : (ydays ? ydays + ' days · ' + fmtKm(ykm) : '') + (yph ? `${ydays ? ' · ' : ''}📷 ${yph} more from photos` : '')}</small></span></div>
      <div class="months">${months}</div><div class="cal">${cells}</div></div>`;
    if (phone) vys.push({y, has: ydays || yph || ydrift, html: phoneHalves(y, vlist, mNames, ydays ? ydays + ' days · ' + fmtKm(ykm) : '')});

  }


  // On this day
  const md = today.slice(5);
  let otd = '';
  for (let y = new Date().getFullYear() - 1; y >= y0; y--) {
    const d = `${y}-${md}`, s = S.summary[d], it = S.byDay.get(d);
    if (!s && !it) continue;
    const diary = S.items.get('diary-' + d);
    otd += `<li><a href="#/day/${d}"><b>${y}</b> <span class="mute"><small>${s ? fmtKm(s.km) + ' · ' + s.v + ' places' : ''}${it ? ' · ' + it.length + ' items' : ''}</small></span>${diary ? `<div><small>${esc(diary.text.slice(0, 120))}</small></div>` : ''}</a></li>`;
  }
  const trips = [...S.trips].sort((a, b) => a.s < b.s ? 1 : -1).slice(0, 12).map(t => {
    const names = t.dest.map(id => S.places.has(id) ? placeName(id) : null).filter(Boolean);
    return `<li><a href="#/day/${dayOf(t.s)}"><b>${fmtDay(dayOf(t.s), {day: 'numeric', month: 'short', year: 'numeric'})}</b> <span class="mute"><small>· ${fmtDur(t.d ?? minsBetween(t.s, t.e))} · ${t.km.toLocaleString(LANG)} km away</small></span>${names.length ? `<div><small>${esc(names.join(', '))}</small></div>` : ''}</a></li>`;
  }).join('');
  const recent = [...S.items.values()].filter(i => i.kind !== 'diary').sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, 8)
    .map(i => `<li><a href="#/day/${i.day}">${kind(i.kind).i} <b>${esc(nm(i) || i.fname || kind(i.kind).l)}</b> <span class="mute"><small>${fmtDay(i.day, {day: 'numeric', month: 'short', year: 'numeric'})}</small></span></a></li>`).join('');

  const ykm = new Map(); for (const [d, x] of Object.entries(S.summary)) ykm.set(d.slice(0, 4), (ykm.get(d.slice(0, 4)) || 0) + (x?.km || 0));
  const ymx = Math.max(0, ...ykm.values());
  const perYear = [...ykm].sort((a, b) => b[0] - a[0]).map(([y, m]) => `<a href="#/month/${y}-01">${y}</a><i style="width:${ymx ? (m / ymx * 100).toFixed(1) : 0}%"></i><span>${fmtKm(m)}</span>`).join('');
  const mets = [['pattern', 'Travel pattern'], ['items', 'My items'], ['drift', 'GPS drift'], ['quality', 'Data quality'], ...(Object.keys(S.wxDays || {}).length ? [['temp', 'Temperature'], ['rain', 'Rain'], ['snow', 'Snow']] : [])];
  const legend = `    ${metric === 'pattern' ? `<div class="legend pattern">${Object.entries(PAT_TYPES).map(([k, P]) => `<span title="${esc(P.c)}"><i style="background:hsl(${P.h} ${P.grey ? 10 : 72}% ${P.grey ? 34 : 50}%)"></i> ${P.l}</span>`).join(' ')} <small class="mute">&nbsp;lighter = more travel than usual for that kind of day, shifted shade = another work place or way of travelling</small></div>` :
    metric === 'quality' ? `<div class="legend pattern">${[[100, '95–100'], [90, '85–94'], [75, '70–84'], [60, '50–69'], [30, 'under 50']].map(([v, l]) => `<span><i style="background:${qCol(v)}"></i> ${l}</span>`).join(' ')} <small class="mute">&nbsp;how well the day's sources agree; empty = no timeline</small></div>` :
    metric === 'temp' ? `<div class="legend temp">−10° <span class="cal" style="display:inline-flex;gap:3px">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<i class="t${i}"></i>`).join('')}</span> 25°+ <small>&nbsp;average of the day's high and low</small></div>` : `
    <div class="legend ${['drift', 'rain', 'snow'].includes(metric) ? metric : ''}">${metric === 'drift' ? 'no drift' : metric === 'rain' ? 'dry' : metric === 'snow' ? 'no snow' : 'less'} <span class="cal" style="display:inline-flex;gap:3px"><i class="e" style="background:var(--h0)"></i>${[1, 2, 3, 4, 5].map(i => `<i class="l${i}"></i>`).join('')}</span> ${metric === 'drift' ? 'lots of drift' : 'more'}</div>`}`;
  if (phone) {   // two years on one screen, no scrolling; On this day and Trips on pages of their own
    const ys = vys.filter(v => v.has || v.y === y1);
    let i = Math.max(0, ys.findIndex(v => v.y === S.ovYear)); i -= i % 2; S.ovYear = ys[i]?.y;
    const lab = k => !ys[k + 1] ? `${ys[k].y}` : ys[k + 1].y === ys[k].y - 1 ? `${ys[k + 1].y}–${String(ys[k].y).slice(2)}` : `${ys[k + 1].y}, ${ys[k].y}`;
    const nOtd = (otd.match(/<li>/g) || []).length, last = [...S.trips].sort((a, b) => a.s < b.s ? 1 : -1)[0];
    const lastName = last ? S.tripNames?.get(last.id)?.[0] || '' : '';
    if (last && !S.tripNames?.has(last.id)) tripPlaces(last).then(n => { const sm = $('#ovTrip', el); if (sm && n[0]) sm.textContent = n[0]; });
    const third = metric === 'drift' ? '<a href="#" id="ovMore"><b>📡 Drift days</b><small>the worst ones</small></a>' : metric === 'quality' ? '<a href="#" id="ovMore"><b>🩺 Quality</b><small>the worst days</small></a>'
      : totDays ? '<a href="#/review"><b>🚦 Transport</b><small>check the modes</small></a>' : '';
    el.innerHTML = `
    <div class="ovline mute"><small>${y1 - y0 + 1} years · ${totDays.toLocaleString(LANG)} days · ${S.places.size.toLocaleString(LANG)} places</small></div>
    <div class="ovctl"><select id="ovMetric" aria-label="Colour the days by">${mets.map(([k, l]) => `<option value="${k}"${k === metric ? ' selected' : ''}>${l}</option>`).join('')}</select><span class="sp"></span>
      <button id="ovOlder" aria-label="Earlier years"${i + 2 >= ys.length ? ' disabled' : ''}>‹</button><select id="ovPair" aria-label="Years">${ys.map((v, k) => k % 2 ? '' : `<option value="${v.y}"${k === i ? ' selected' : ''}>${lab(k)}</option>`).join('')}</select><button id="ovNewer" aria-label="Later years"${i ? '' : ' disabled'}>›</button>
      <button id="ovToday">Today</button></div>
    <div id="ovYears" class="${['drift', 'temp', 'rain', 'snow'].includes(metric) ? metric : ''}">${ys.slice(i, i + 2).map(v => v.html).join('')}</div>
    ${legend}
    <div class="ovtiles"><a href="#/otd"><b>📅 On this day</b><small>${esc(fmtDay(today, {day: 'numeric', month: 'short'}))}${nOtd ? ` · ${nOtd} year${nOtd > 1 ? 's' : ''}` : ''}</small></a><a href="#/trips"><b>✈️ Trips</b><small id="ovTrip">${last ? esc(lastName || fmtDay(dayOf(last.s), {month: 'short', year: 'numeric'})) : 'none yet'}</small></a><a href="#/work"><b>💼 Work</b><small>hours and lunch</small></a>${third}</div>`;
    $('#ovYears', el).onclick = e => { const d = e.target.dataset?.d, m = e.target.dataset?.m; if (d) go('#/day/' + d); else if (m) go('#/month/' + m); };
    $('#ovMetric', el).onchange = e => { S.metric = e.target.value; renderOverview(); };
    $('#ovPair', el).onchange = e => { S.ovYear = +e.target.value; renderOverview(); };
    $('#ovOlder', el).onclick = () => { S.ovYear = ys[i + 2]?.y ?? S.ovYear; renderOverview(); };
    $('#ovNewer', el).onclick = () => { S.ovYear = ys[Math.max(0, i - 2)].y; renderOverview(); };
    $('#ovToday', el).onclick = () => go('#/day/' + todayStr());
    $('#ovMore', el)?.addEventListener('click', e => { e.preventDefault(); modal(metric === 'drift' ? driftCard() : qualCard(), b => $$('a[href^="#/"]', b).forEach(a => a.onclick = ev => { ev.preventDefault(); closeModal(); location.hash = a.getAttribute('href'); })); });
    requestAnimationFrame(() => fitOverview(el));
    return;
  }
  el.innerHTML = `
    <div class="totals">
      <div title="From your earliest dated item to today"><b>${(y1 - y0 + 1)}</b><span class="mute">years · since ${y0}</span></div>
      <div><b>${totDays.toLocaleString(LANG)}</b><span class="mute">days tracked</span></div>
      <div><b>${fmtKm(totKm)}</b><span class="mute">travelled</span></div>
      <div><b>${S.places.size.toLocaleString(LANG)}</b><span class="mute">places</span></div>
      <div><b>${nItems.toLocaleString(LANG)}</b><span class="mute">items</span></div>
      <div><b>${nDiary.toLocaleString(LANG)}</b><span class="mute">diary days</span></div>
    </div>
    <div class="metric">${mets.map(([k, l]) => `<button data-m="${k}" class="${k === metric ? 'on' : ''}">${l}</button>`).join('')}
      <button id="ovToday">Today →</button></div>
    ${legend}
    <div class="ovgrid">
      <div id="ovYears" class="${['drift', 'temp', 'rain', 'snow'].includes(metric) ? metric : ''}">${years}</div>
      <div class="side">
        ${perYear ? `<div class="card"><h3>Distance per year</h3><div class="ybars">${perYear}</div><p class="mute" style="margin:.6em 0 0"><small>From Google Timeline, your corrections included. Click a year to see its months.</small></p></div>` : ''}
        ${metric === 'drift' ? driftCard() : ''}
        ${metric === 'quality' && S.qual ? qualCard() : ''}
        ${totDays ? `<div class="card"><h3>Transport check</h3><p class="mute" style="margin:.2em 0 .6em"><small>Find trips where Google probably got the transport mode wrong, like a flight inside a city or walking at car speed.</small></p><a href="#/review"><button>Review transport modes →</button></a></div>` : ''}
        ${totDays ? `<div class="card"><h3>Work and lunch <a class="more" href="#/work">Open →</a></h3><p class="mute" style="margin:.2em 0 0"><small>Hours at work, when you arrive and leave, lunches and what changed, by year and month.</small></p></div>` : ''}
        ${otd ? `<div class="card"><h3>On this day <a class="more" href="#/otd">More →</a></h3><ol>${otd}</ol></div>` : ''}
        ${recent ? `<div class="card"><h3>Recently added</h3><ol>${recent}</ol></div>` : ''}
        ${trips ? `<div class="card"><h3>Trips <a class="more" href="#/trips">All ${S.trips.length} →</a></h3><ol>${trips}</ol></div>` : ''}
      </div>
    </div>`;
  $('#ovYears', el).onclick = e => { const d = e.target.dataset?.d, m = e.target.dataset?.m, y = e.target.dataset?.y; if (y) { S.ovYear = +y; renderOverview(); } else if (d) go('#/day/' + d); else if (m) go('#/month/' + m); };
  $('#ovEarlier', el)?.addEventListener('change', e => { if (e.target.value) { S.ovYear = +e.target.value; renderOverview(); } });
  $$('.metric button[data-m]', el).forEach(b => b.onclick = () => { S.metric = b.dataset.m; renderOverview(); });
  $('#ovToday', el).onclick = () => go('#/day/' + todayStr());
}

// ---------------------------------------------------------------- On this day and Trips
// the same date in every earlier year: where you were, photos, your diary
async function renderOtd(md) {
  const today = todayStr(); md = /^\d\d-\d\d$/.test(md || '') ? md : today.slice(5);
  if (!S.pat) await ensurePatterns();
  const el = $('#v-otd'), step = k => { const d = new Date(Date.UTC(2024, +md.slice(0, 2) - 1, +md.slice(3) + k)); return d.toISOString().slice(5, 10); };
  const first = [...Object.keys(S.summary), ...S.byDay.keys()].sort()[0] || today, rows = [];
  for (let y = +today.slice(0, 4); y >= +first.slice(0, 4); y--) {
    const d = `${y}-${md}`; if (d >= today || dayOf(d + 'T12:00') !== d) continue;
    const s = S.summary[d], its = S.byDay.get(d) || []; if (!s && !its.length) continue;
    const rec = s ? await dbGet('days', d) : null, home = new Set(homePlaces().map(q => q.id));
    const names = rec ? [...new Map(dayVisitsOf(rec).filter(v => !home.has(v.pid)).sort((a, b) => minsBetween(b.s, b.e) - minsBetween(a.s, a.e)).map(v => [v.pid, placeName(v.pid)])).values()].slice(0, 4) : [];
    const ph = its.filter(i => (i.kind === 'photo' || i.kind === 'video') && i.thumb).slice(0, 4), diary = S.items.get('diary-' + d), pt = S.pat?.[d];
    const th = (await Promise.all(ph.map(async i => `<img src="${await blobURL(i.thumb)}" alt="">`))).join('');
    rows.push(`<li><a href="#/day/${d}"><b>${y}</b> <span class="mute"><small>${esc(fmtDay(d, {weekday: 'long'}))}${pt ? ` · <i class="qdot" style="background:${pt.col}"></i>${PAT_TYPES[pt.t].l}` : ''}${s?.km >= 100 ? ' · ' + fmtKm(s.km) : ''}${its.length ? ` · ${its.length} item${its.length > 1 ? 's' : ''}` : ''}</small></span>
      ${names.length ? `<div><small>${names.map(esc).join(' · ')}</small></div>` : ''}${diary ? `<div class="mute"><small>${esc(diary.text.slice(0, 160))}</small></div>` : ''}${th ? `<div class="th">${th}</div>` : ''}</a></li>`);
  }
  el.innerHTML = `<div class="otdhead"><a class="pill" href="#/otd/${step(-1)}" aria-label="Day before">‹</a><h2>${esc(fmtDay('2024-' + md, {day: 'numeric', month: 'long'}))}</h2><a class="pill" href="#/otd/${step(1)}" aria-label="Day after">›</a></div>
    ${md !== today.slice(5) ? `<p class="mute" style="text-align:center"><small><a href="#/otd">Back to today</a></small></p>` : ''}
    ${rows.length ? `<ol class="otd">${rows.join('')}</ol>` : '<p class="mute">Nothing on this date in earlier years.</p>'}`;
}
// ---------------------------------------------------------------- trip sheets: your own timetable of a trip (a spreadsheet, made into a
// lifelog-tripsheet file) adds the stops Google missed, names the visits Google got wrong, gives purchases their time and stop, and names
// the trip. Everything it changes is marked with the sheet, so importing it again first takes the earlier import away.
const sheetFold = t => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const sheetSame = (a, b) => { const x = sheetFold(a), y = sheetFold(b); return !!x && !!y && (x.startsWith(y) || y.startsWith(x)); };
function tripSheetFor(date) { for (const t of Object.values(S.tripSheets || {})) if (t.s <= date && date <= t.e) return t; return null; }
async function undoTripSheet(src) {
  const old = S.tripSheets?.[src]; if (!old) return;
  for (const k of old.fix || []) delete S.visitFix[k];
  for (const it of S.items.values()) if (it.sheet === src) {
    if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; }
    it.pid = null; delete it.link; delete it.linkWhy; delete it.sheet; txReset(it);
    if (it.bookDay) { it.t = it.bookDay + 'T00:00'; it.allDay = true; delete it.bookDay; }
    it.day = dayOf(it.t); it.updated = Date.now(); await dbPut('items', it);
  }
  for (let d = addDays(old.s, -1); d <= addDays(old.e, 1); d = addDays(d, 1)) {
    const rec = await dbGet('days', d); if (!rec?.v) continue; let ch = false;
    rec.v = rec.v.filter(v => { if (v.sheet?.src !== src) return true; ch = true; if (v.sheet.add) { const q = S.places.get(v.pid); if (q) { q.n = Math.max(0, (q.n || 1) - 1); q.days = (q.days || []).filter(x => x !== d); } return false; }
      if (v.sheet.cutFrom) v.e = v.sheet.cutFrom; delete v.sheet; return true; });
    if (ch) { await dbPut('days', rec); S.summary[d] = summarizeDay(rec); }
  }
  // the places the sheet made go too, unless something else now uses them
  const used = new Set([...Object.values(S.visitFix), ...[...S.items.values()].map(i => i.pid).filter(Boolean)]);
  for (const q of [...S.places.values()]) if (q.sheet === src && !used.has(q.id) && !(q.days || []).length) { S.places.delete(q.id); await dbDel('places', q.id); }
  delete S.tripSheets[src];
}
async function importTripSheet(d) {
  const src = d.source || d.name, stops = (d.stops || []).filter(x => x.d && x.s && x.name); if (!src || !stops.length) throw new Error('no stops in this trip sheet');
  S.tripSheets ||= {};
  await undoTripSheet(src);
  const days = [...new Set(stops.map(x => x.d))].sort(), rec0 = {src, name: d.name || src, s: days[0], e: days[days.length - 1], fix: []};
  const r = {added: 0, named: 0, linked: 0, moved: 0, skipped: []};
  const T = (day, hm) => hm.length > 5 ? hm : day + 'T' + hm;
  const placeFor = async (x, ll, split) => {      // a place you already have with that name nearby, or a new one
    let best = null;
    for (const q of S.places.values()) { if (q.alias || !q.ll) continue; const dd = hav(q.ll, ll); if (dd <= 400 && (x.rename ? sheetFold(placeName(q.id)) === sheetFold(x.name) : sheetSame(placeName(q.id), x.name)) && (!best || dd < best.d)) best = {q, d: dd}; }
    if (best) return rootOf(best.q.id);
    const q = {id: 'own-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: x.name, ll, cat: x.cat || undefined, n: 0, days: [], type: 'UNKNOWN', sheet: src, ...(split ? {split} : {})};
    S.places.set(q.id, q); await dbPut('places', q); return q.id;
  };
  const renames = [];
  for (const day of days) {
    const rec = await dbGet('days', day); if (!rec) { r.skipped.push(...stops.filter(x => x.d === day).map(x => `${day} ${x.name}: no timeline that day`)); continue; }
    const acts = rec.a || [];
    for (const x of stops.filter(x => x.d === day).sort((a, b) => a.s < b.s ? -1 : 1)) {
      const s = T(day, x.s), bound = x.e ? T(day, x.e) : addMin(s, 60), note = `from your trip sheet “${rec0.name}”`;
      let pid = null, at = null;
      if (x.g) {      // Google saw you there: name the visit from the sheet if Google got it wrong
        const v = rec.v.find(v => v.s === T(day, x.g)); if (!v) { r.skipped.push(`${day} ${x.s} ${x.name}: Google's visit at ${x.g} not found`); continue; }
        const gp = resolvePid(v), gname = placeName(gp);
        const same = !x.rename && sheetSame(gname, x.name);
        v.sheet = {src, note: x.note ? `${x.note} · ${note}` : same ? note : `Google said “${gname}” · ${note}`};
        if (!same) { pid = await placeFor(x, x.ll || S.places.get(gp)?.ll, gp); renames.push([v, pid, day]); r.named++; } else pid = rootOf(gp);
        at = v.s < s && v.e > s ? s : v.s;
      } else {        // a stop Google missed: from its time in the sheet to the next stop, a visit Google has, or a ride
        let e = bound;
        const inV = rec.v.find(v => !v.sheet?.add && v.s < s && s < v.e && dayOf(v.s) === day && dayOf(v.e) === day);
        if (inV) { if (!inV.sheet || !inV.sheet.cutFrom) inV.sheet = {...(inV.sheet || {src, note: ''}), src, cutFrom: inV.e}; inV.e = s; inV.d = minsBetween(inV.s, inV.e); }
        let s1 = s; const prev = rec.v.filter(v => !v.sheet?.add && v.s < s1 && v.e > s1 && v !== inV); if (prev.length) s1 = prev.reduce((m, v) => v.e > m ? v.e : m, s1);
        for (const v of rec.v) if (v !== inV && v.s >= s1 && v.s < e) e = v.s;
        for (const a of acts) if (a.s > addMin(s1, 15) && a.s < e && effMode(a) !== 'WALKING') e = a.s;
        if (minsBetween(s1, e) < 3) { r.skipped.push(`${day} ${x.s} ${x.name}: no room between Google's visits`); continue; }
        let ll = x.ll;
        if (!ll) { const m0 = minOfDay(s1, day), m1 = minOfDay(e, day), pts = (rec.p || []).filter(p => p[2] >= m0 && p[2] <= m1);
          const near = pts.length ? pts : (rec.p || []).filter(p => Math.abs(p[2] - m0) <= 30).sort((a, b) => Math.abs(a[2] - m0) - Math.abs(b[2] - m0)).slice(0, 1);
          if (near.length) ll = [median(near.map(p => p[0])), median(near.map(p => p[1]))]; }
        if (!ll) { r.skipped.push(`${day} ${x.s} ${x.name}: no position`); continue; }
        pid = await placeFor(x, ll);
        rec.v.push({s: s1, e, pid, d: minsBetween(s1, e), sheet: {src, add: true, note: (x.note ? x.note + ' · ' : '') + (x.ll ? note : note + ', placed from your GPS track')}});
        const q = S.places.get(pid); q.n = (q.n || 0) + 1; q.days = [...new Set([...(q.days || []), day])].sort(); await dbPut('places', q);
        at = s1; r.added++;
      }
      for (const t of x.tx || []) {     // the purchases made there, by their booked day and amount
        const it = [...S.items.values()].find(i => i.kind === 'transaction' && i.day === t.d && Math.abs(amountOf(i) - t.a) < 1 && !S.dupOf?.has(i.id));
        if (!it) { r.skipped.push(`${day} ${x.name}: no purchase of ${t.a} booked ${t.d}`); continue; }
        if (it.pid && !['auto', 'geo', 'script', 'receipt'].includes(it.link)) continue;    // you linked it yourself
        if (it.day !== day) { it.bookDay ||= it.day; r.moved++; }
        it.t = at; it.allDay = false; it.day = day; it.pid = rootOf(pid); it.link = 'sheet'; it.linkWhy = `${x.name} at ${x.s}, ${note}`; it.sheet = src;
        const p = S.places.get(it.pid); if (p?.ll && (!it.ll || it.llSrc === 'timeline')) { it.ll = p.ll; it.llSrc = 'timeline'; }
        it.updated = Date.now(); await dbPut('items', it); r.linked++;
      }
    }
    rec.v.sort((a, b) => a.s < b.s ? -1 : 1); await dbPut('days', rec); S.summary[day] = summarizeDay(rec);
  }
  for (const [v, pid] of renames) { const k = visitKey(v); S.visitFix[k] = pid; rec0.fix.push(k); }
  S.tripSheets[src] = rec0; await dbPut('meta', S.tripSheets, 'tripSheets'); await dbPut('meta', S.visitFix, 'visitFix'); await dbPut('meta', S.summary, 'summary');
  S.tripNames = new Map(); computeEff(); S.pat = S.qual = null; indexItems();
  return `Trip sheet “${rec0.name}”: ${r.added} stops added, ${r.named} visits named from the sheet, ${r.linked} purchases linked${r.moved ? ` (${r.moved} moved to the day you were there)` : ''}${r.skipped.length ? ` · ${r.skipped.length} left out: ${r.skipped.join('; ')}` : ''}`;
}
// where a trip went: the towns you spent most time in, by your visits during it (or the name your trip sheet gives it)
async function tripPlaces(t) {
  if (S.tripNames?.has(t.id)) return S.tripNames.get(t.id);
  const sh = Object.values(S.tripSheets || {}).find(x => x.s <= dayOf(t.e) && x.e >= dayOf(t.s));
  if (sh) { (S.tripNames ||= new Map()).set(t.id, [sh.name]); return [sh.name]; }
  const home = new Set(homePlaces().map(q => q.id)), mins = new Map();
  for (let d = dayOf(t.s); d <= dayOf(t.e); d = addDays(d, 1)) {
    const rec = await dbGet('days', d); if (!rec?.v) continue;
    for (const v of dayVisitsOf(rec)) { if (home.has(v.pid)) continue; const q = S.places.get(v.pid), k = q?.g?.city || q?.g?.country || (q ? placeName(v.pid) : '');
      const a = v.s < t.s ? t.s : v.s, b = v.e > t.e ? t.e : v.e; if (k && b > a) mins.set(k, (mins.get(k) || 0) + minsBetween(a, b)); }
  }
  const names = [...mins].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
  (S.tripNames ||= new Map()).set(t.id, names); return names;
}
// every trip away from home, by year
// ---------------------------------------------------------------- coverage: how complete each kind of data is, month by month
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monKey = d => d.slice(0, 7), monLabel = m => MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
const daysInMon = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
const nextMon = m => { const y = +m.slice(0, 4), n = +m.slice(5); return n === 12 ? `${y + 1}-01` : `${y}-${pad(n + 1)}`; };
const monRange = (a, b) => { const out = []; for (let m = a; m <= b; m = nextMon(m)) out.push(m); return out; };
// Each row: per month a value 0–1 (share of days, or whether the month has what it should), plus counts for the detail.
// kind 'day': share of the month's days; 'month': the month has it or not (purchases: compared with a normal month).
async function coverageRows() {
  const today = todayStr(), thisM = monKey(today), lastM = (() => { const d = new Date(today + 'T12:00Z'); d.setUTCDate(0); return monKey(d.toISOString()); })();
  const cnt = () => new Map(), add = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
  const loc = cnt(), good = cnt(), wx = cnt(), pp = cnt(), tx = cnt(), bill = cnt(), sal = cnt(), rc = cnt(), park = cnt(), ph = cnt(), diary = cnt();
  for (const d of Object.keys(S.summary)) add(loc, monKey(d));
  const Q = await ensureQuality();
  for (const [d, q] of Object.entries(Q)) if (S.summary[d] && q.score >= 70) add(good, monKey(d));
  for (const d of Object.keys(S.wxDays || {})) if (S.summary[d]) add(wx, monKey(d));
  for (const d of Object.keys(S.ppSum || {})) add(pp, monKey(d));
  const phDays = new Set(), diaryDays = new Set();
  for (const it of S.items.values()) {
    if (!it.day || S.dupOf?.has(it.id)) continue;
    const m = monKey(it.day);
    if (it.kind === 'transaction' && ['transactions', 'bank', 'archive'].includes(it.src)) { add(tx, m); if (S.recurring?.has(it.id)) add(bill, m); }
    else if (it.kind === 'income' && it.meta?.Kind === 'Salary') add(sal, m);
    else if (it.kind === 'receipt') add(rc, m);
    else if (it.kind === 'parking') add(park, m);
    else if (it.kind === 'photo' && !phDays.has(it.day)) { phDays.add(it.day); add(ph, m); }
    else if (it.kind === 'diary' && !diaryDays.has(it.day)) { diaryDays.add(it.day); add(diary, m); }
  }
  for (const r of S.rcpt?.values() || []) if (r.date) add(rc, monKey(r.date));
  const first = m => [...m.keys()].sort()[0], last = m => [...m.keys()].sort().at(-1);
  const locA = first(loc), txMed = (() => { const v = [...tx.values()].sort((a, b) => a - b); return v[Math.floor(v.length / 2)] || 1; })();
  const daysOf = m => m === thisM ? +today.slice(8) : m === locA ? daysInMon(m) - +Object.keys(S.summary).sort()[0].slice(8) + 1 : daysInMon(m);
  const rows = [
    {k: 'loc', l: 'Location days', icon: '📍', kind: 'day', a: locA, b: thisM, num: m => loc.get(m) || 0, den: daysOf, n: m => `${loc.get(m) || 0} of ${daysOf(m)} days`,
      hint: 'Add an older Google export (Records.json) on the Data page: it can fill days the phone export lacks.'},
    {k: 'qual', l: 'Location quality', icon: '✓', kind: 'day', a: locA, b: thisM, num: m => good.get(m) || 0, den: m => loc.get(m) || 0, n: m => `${good.get(m) || 0} of ${loc.get(m) || 0} days score 70 or more`,
      hint: 'Open a poor day to see what is missing; photo locations and receipts can fill gaps.'},
    {k: 'wx', l: 'Weather', icon: '⛅', kind: 'day', a: locA, b: thisM, num: m => Math.min(wx.get(m) || 0, loc.get(m) || 0), den: m => loc.get(m) || 0, n: m => `${wx.get(m) || 0} of ${loc.get(m) || 0} days with a location`,
      hint: 'Fetch missing weather on the Data page.'},
    {k: 'pp', l: 'Photo locations', icon: '📷', kind: 'month', a: first(pp), b: last(pp), v: m => pp.get(m) ? 1 : 0, n: m => `${pp.get(m) || 0} days with geotagged photos`,
      hint: 'Run the photo tool on that period\'s photos and add photo-points.json on the Data page.'},
    {k: 'tx', l: 'Purchases', icon: '💳', kind: 'month', a: first(tx), b: thisM, v: m => Math.min(1, (tx.get(m) || 0) / (txMed * 0.5)), n: m => `${tx.get(m) || 0} purchases (a usual month has ${txMed})`,
      hint: 'Add a bank export, or the spreadsheet for that period.'},
    {k: 'bill', l: 'Bills', icon: '🧾', kind: 'month', a: first(bill), b: lastM, v: m => bill.get(m) ? 1 : 0, n: m => `${bill.get(m) || 0} bills`,
      hint: 'Bills come with the purchases: add the bank export or archive for that period.'},
    {k: 'sal', l: 'Salary', icon: '💰', kind: 'month', a: first(sal), b: lastM, v: m => sal.get(m) ? 1 : 0, n: m => sal.get(m) ? 'salary paid' : 'no salary',
      hint: 'Add payslips or salary-account deposits to the finance archive.'},
    {k: 'rc', l: 'Receipts', icon: '🧾', kind: 'month', a: first(rc), b: thisM, v: m => rc.get(m) ? 1 : 0, n: m => `${rc.get(m) || 0} receipts`,
      hint: 'Add receipt PDFs (Kivra, ICA, Willys) on the Data page or in the Dropbox Inbox.'},
    {k: 'park', l: 'Parking receipts', icon: '🅿️', kind: 'month', a: first(park), b: thisM, v: m => park.get(m) ? 1 : 0, n: m => `${park.get(m) || 0} parkings`,
      hint: 'Parking receipts come from your email.'},
    {k: 'ph', l: 'Photos', icon: '🖼', kind: 'month', a: first(ph), b: thisM, v: m => ph.get(m) ? 1 : 0, n: m => `${ph.get(m) || 0} days with photos`,
      hint: 'Add a Flickr album on the Data page.'},
    {k: 'diary', l: 'Diary', icon: '✎', kind: 'month', a: first(diary), b: thisM, v: m => diary.get(m) ? 1 : 0, n: m => `${diary.get(m) || 0} days written`, hint: ''},
  ].filter(r => r.a);
  for (const r of rows) { if (r.b < r.a) r.b = r.a; if (r.num) r.v = m => r.den(m) ? r.num(m) / r.den(m) : 0; r.mons = new Map(monRange(r.a, r.b).map(m => [m, r.v(m)])); }
  return rows;
}
// the gaps worth knowing about, per row, in the years shown
function coverageGaps(rows, from) {
  const out = [], fmtRun = (a, b) => a === b ? monLabel(a) : `${monLabel(a)} – ${monLabel(b)}`;
  for (const r of rows) {
    const ms = [...r.mons].filter(([m]) => +m.slice(0, 4) >= from); if (!ms.length) continue;
    const t = [];
    if (r.kind === 'day') {
      const by = new Map(); for (const [m] of ms) { const y = m.slice(0, 4), o = by.get(y) || {s: 0, n: 0}; o.s += r.num(m); o.n += r.den(m); by.set(y, o); }
      const bad = [...by].filter(([, o]) => o.n >= 30 && o.s / o.n < 0.8).map(([y, o]) => `${y} (${Math.round(100 - 100 * o.s / o.n)}%)`);
      if (bad.length) t.push((r.k === 'loc' ? 'days with no timeline in ' : r.k === 'qual' ? 'poor days in ' : 'days missing in ') + bad.join(', '));
    } else if (r.k !== 'diary' && r.k !== 'park') {
      // runs of empty months; one reaching today means the data stops
      const runs = []; let st = null;
      ms.forEach(([m, v], i) => { if (v < 0.25) { st ??= m; if (i === ms.length - 1) runs.push([st, m, true]); } else if (st) { runs.push([st, ms[i - 1][0], false]); st = null; } });
      const lastWith = [...ms].reverse().find(([, v]) => v >= 0.25)?.[0];
      const long = runs.filter(([a, b, end]) => (end && lastWith) || monRange(a, b).length >= 3), short = runs.filter(x => !long.includes(x));
      for (const [a, b, end] of long.reverse()) t.push(end ? `nothing after ${monLabel(lastWith)}` : `missing ${fmtRun(a, b)} (${monRange(a, b).length} months)`);
      if (short.length) { const ys = [...new Set(short.map(([a]) => a.slice(0, 4)))]; const n = short.reduce((x, [a, b]) => x + monRange(a, b).length, 0);
        t.push(`${n} single month${n > 1 ? 's' : ''} missing in ${ys.length > 6 ? ys.slice(0, 6).join(', ') + '…' : ys.join(', ')}`); }
    }
    if (t.length) out.push({r, t});
  }
  return out;
}
async function renderCoverage() {
  const el = $('#v-coverage');
  el.innerHTML = '<h2>Coverage</h2><p class="mute">Measuring…</p>';
  const rows = await coverageRows(), all = S.covAll;
  const y0 = Math.min(...rows.map(r => +r.a.slice(0, 4))), y1 = +todayStr().slice(0, 4), from = all ? y0 : Math.max(y0, 2006);
  const years = []; for (let y = from; y <= y1; y++) years.push(y);
  const yearVal = (r, y) => { const ms = [...r.mons].filter(([m]) => +m.slice(0, 4) === y); if (!ms.length) return null;
    if (r.kind === 'day') { const n = ms.reduce((t, [m]) => t + daysInMon(m), 0); return ms.reduce((t, [m, v]) => t + v * daysInMon(m), 0) / n; }
    return ms.reduce((t, [, v]) => t + v, 0) / ms.length; };
  const cell = (v, attrs) => v == null ? '<span class="cv0"></span>' : v < 0.05 ? `<span class="cvx" ${attrs}></span>` : `<span class="cv" style="--v:${(0.25 + 0.75 * Math.min(1, v)).toFixed(2)}" ${attrs}></span>`;
  const gaps = coverageGaps(rows, from);
  el.innerHTML = `<h2>Coverage</h2>
    <p class="mute"><small><a href="#/data">← Data</a> · How complete each kind of data is, year by year, on this device. Tap a square for its months; tap a month to open it.</small></p>
    <div class="card"><div class="covtop"><span class="mute"><small>${all ? `<a href="#" id="covAll">From 2006</a> · <b>All years</b>` : `<b>From 2006</b> · <a href="#" id="covAll">All years</a>`}</small></span></div>
      <div class="covwrap"><div class="covg" style="grid-template-columns:var(--covl,9.5em) repeat(${years.length},minmax(var(--covc,.75em),1fr))">
        <span></span>${years.map(y => `<span class="cvy">${years.length > 14 && y % 4 !== 2 ? '' : "'" + String(y).slice(2)}</span>`).join('')}
        ${rows.map((r, ri) => `<span class="cvl">${r.icon} ${esc(r.l)}</span>${years.map(y => cell(yearVal(r, y), `data-cr="${ri}" data-cy="${y}" title="${esc(r.l)} ${y}"`)).join('')}`).join('')}
      </div></div>
      <div class="covkey mute"><small><i class="cv" style="--v:1"></i> Complete <i class="cv" style="--v:.5"></i> Partly <i class="cvx"></i> Missing · blank: before the source started</small></div>
      <div id="covDet"></div></div>
    <div class="card"><h3>Blind spots</h3>${gaps.length ? `<ol class="covgaps">${gaps.map(g => `<li><span>${g.r.icon}</span><div><b>${esc(g.r.l)}</b>: ${g.t.map(esc).join('; ')}.${g.r.hint ? ` <span class="mute"><small>${esc(g.r.hint)}</small></span>` : ''}</div></li>`).join('')}</ol>` : '<p class="mute">No gaps found.</p>'}</div>`;
  const cw = el.querySelector('.covwrap'); cw.scrollLeft = cw.scrollWidth;   // the latest years first in view
  $('#covAll').onclick = e => { e.preventDefault(); S.covAll = !S.covAll; renderCoverage(); };
  el.querySelector('.covg').onclick = e => {
    const c = e.target.closest('[data-cr]'); if (!c) return;
    el.querySelectorAll('.covg .sel').forEach(x => x.classList.remove('sel')); c.classList.add('sel');
    const r = rows[+c.dataset.cr], y = c.dataset.cy, yv = yearVal(r, +y);
    $('#covDet').innerHTML = `<div class="covdet"><b>${esc(r.l)} · ${y}</b> <span class="mute"><small>— ${r.kind === 'day' ? Math.round(100 * yv) + '% of days' : [...r.mons].filter(([m, v]) => m.startsWith(y) && v >= 0.25).length + ' of ' + [...r.mons].filter(([m]) => m.startsWith(y)).length + ' months'}</small></span>
      <div class="covm">${MON.map((mn, i) => { const m = `${y}-${pad(i + 1)}`, v = r.mons.get(m); return v == null ? `<span class="cv0">${mn[0]}</span>` : `<a href="#/month/${m}" class="${v < 0.05 ? 'cvx' : 'cv'}" style="--v:${(0.25 + 0.75 * Math.min(1, v)).toFixed(2)}" title="${esc(monLabel(m) + ': ' + r.n(m))}">${mn[0]}</a>`; }).join('')}</div>
      <p class="mute"><small>${[...r.mons].filter(([m]) => m.startsWith(y)).map(([m]) => `${MON[+m.slice(5) - 1]}: ${esc(r.n(m))}`).join(' · ')}</small></p></div>`;
  };
}

// ---------------------------------------------------------------- thrift and record shops: when you were there last, and how often a visit paid off
const SHOP_CATS = new Set(['secondhand', 'records']);
let shopMap;
async function shopStats() {
  const P = new Map();
  for (const p of S.places.values()) if (rootOf(p.id) === p.id && SHOP_CATS.has(placeCat(p)) && p.ll) P.set(p.id, {p, id: p.id, cat: placeCat(p), days: new Map(), kr: 0, nTx: 0, txDays: new Set()});
  for (const d of Object.keys(S.summary).sort()) { const rec = await dbGet('days', d); if (!rec?.v) continue;
    for (const v of dayVisitsOf(rec)) { const o = P.get(rootOf(v.pid)); if (o && minsBetween(v.s, v.e) >= 3) o.days.set(d, (o.days.get(d) || 0) + minsBetween(v.s, v.e)); } }
  for (const it of S.items.values()) if (it.kind === 'transaction' && it.pid && !S.dupOf?.has(it.id) && !S.offDay?.has(it.id)) {
    const o = P.get(rootOf(it.pid)); if (o) { o.kr += amountOf(it); o.nTx++; o.txDays.add(it.day); } }
  const homes = homePlaces().filter(h => h.ll), today = todayStr();
  // the same shop saved twice (a pin with no visits next to one with the same name): keep one
  const L0 = [...P.values()].sort((a, b) => b.days.size - a.days.size || b.nTx - a.nTx), keep = [];
  for (const o of L0) if (!keep.some(k => !o.days.size && !o.nTx && shopKey(placeName(k.id)) === shopKey(placeName(o.id)) && hav(k.p.ll, o.p.ll) < 300)) keep.push(o);
  return keep.map(o => {
    const ds = [...o.days.keys()].sort(), mins = [...o.days.values()].sort((a, b) => a - b);
    return {...o, n: ds.length, first: ds[0], last: ds.at(-1), bought: ds.filter(d => o.txDays.has(d)).length, mins: mins[Math.floor(mins.length / 2)] || 0,
      away: ds.length ? Math.round((toDate(today) - toDate(ds.at(-1))) / 864e5) : null, home: homes.length ? Math.min(...homes.map(h => hav(h.ll, o.p.ll))) : 0};
  });
}
const agoText = days => days == null ? 'never' : days < 1 ? 'today' : days < 45 ? `${days} days` : days < 548 ? `${Math.round(days / 30.4)} mo` : `${Math.round(days / 365.25)} yrs`;
// shops you haven't been to for a while (or never) that lie close together: a round of two to four, nearest next
function shopRounds(stale) {
  const C = stale.filter(o => o.home <= 60000), out = [], used = new Set();
  const build = start => { const r = [start], left = new Set(C.filter(o => o !== start && !used.has(o.id))); let km = 0;
    while (r.length < 4) { const last = r.at(-1); let best = null, bd = 4000; for (const o of left) { const d = hav(last.p.ll, o.p.ll); if (d < bd) { bd = d; best = o; } }
      if (!best) break; r.push(best); left.delete(best); km += bd; }
    return {r, km}; };
  for (let k = 0; k < 2; k++) {
    const best = C.filter(o => !used.has(o.id)).map(build).filter(x => x.r.length >= 2).sort((a, b) => b.r.length - a.r.length || a.km - b.km)[0];
    if (!best) break; best.r.forEach(o => used.add(o.id)); out.push(best);
  }
  return out;
}
async function renderShops() {
  const el = $('#v-shops');
  el.innerHTML = '<h2>Thrift and records</h2><p class="mute">Working it out…</p>';
  const all = await shopStats(), y = todayStr().slice(0, 4);
  S.shopSort ??= 'last'; S.shopKind ??= '';
  const nT = all.filter(o => o.cat === 'secondhand').length, nR = all.length - nT;
  // you used to go there: more than one visit, or one visit near home (a shop on a trip is left out); over a year ago
  const stale = all.filter(o => o.n && o.away > 365 && (o.home <= 60000 || (o.n >= 2 && o.home <= 150000) || o.n >= 3)).sort((a, b) => b.away - a.away);
  const never = all.filter(o => !o.n && o.home <= 60000);
  const rounds = shopRounds([...stale, ...never]);
  const osm = S.shopOsm || {};
  const tag = o => `<span class="shtag">${o.cat === 'records' ? '💿 records' : '🔄 thrift'}</span>`;
  const hit = o => o.n ? `<i class="shhit" style="width:${Math.max(2, Math.round(30 * o.bought / o.n))}px"></i>${o.bought} of ${o.n}` : '–';
  const osmTxt = o => osm[o.id] == null ? '' : osm[o.id] ? ' <small class="mute">· on OpenStreetMap</small>' : ' <small class="warn">· not on OpenStreetMap: may have closed</small>';
  const name = o => `<a href="#" data-shop="${esc(o.id)}">${esc(placeName(o.id))}</a>${o.p.g?.city ? ` <small class="mute">${esc(o.p.g.city)}</small>` : ''}`;
  const sorts = {last: (a, b) => (b.last || '') < (a.last || '') ? -1 : 1, visits: (a, b) => b.n - a.n, spent: (a, b) => b.kr - a.kr};
  const list = all.filter(o => !S.shopKind || o.cat === S.shopKind).sort(sorts[S.shopSort]);
  const spent = all.reduce((t, o) => t + o.kr, 0);
  el.innerHTML = `<h2>Thrift and records</h2>
    <p class="mute"><small>Second-hand shops and record shops you have visited or placed on the map, from your timeline and the purchases linked to them. Tap a shop to see it, rename it or change its kind.</small></p>
    <div class="gtiles"><div><b>${all.length}</b><span>shops · ${nT} thrift, ${nR} records</span></div><div><b>${all.filter(o => o.last?.startsWith(y)).length}</b><span>visited in ${y}</span></div>
      <div><b>${fmtMoney(spent)}</b><span>spent at them</span></div><div><b>${stale.length}</b><span>not visited for over a year</span></div></div>
    <div class="datagrid">
    <div class="card"><h3>Not been for a while</h3><p class="mute"><small>Shops you used to visit, longest ago first. Shops on trips far from home are left out.</small></p>
      ${stale.length ? `<table class="gtab shtab"><tr><th>Shop</th><th>Last visit</th><th>Visits</th><th>Bought</th></tr>${stale.map(o => `<tr><td>${name(o)} ${tag(o)}${osmTxt(o)}</td><td class="warn">${esc(fmtDay(o.last, {month: 'short', year: 'numeric'}))} · ${agoText(o.away)}</td><td>${o.n}</td><td>${hit(o)}</td></tr>`).join('')}</table>` : '<p class="mute">You have been to all of them this year.</p>'}
      ${never.length ? `<p><small>📍 Never visited: ${never.map(o => name(o) + osmTxt(o)).join(', ')}</small></p>` : ''}
      ${stale.length || never.length ? `<div class="btns"><button id="shOsm">Check which are still open</button></div><p class="mute" id="shOsmP"><small>Optional: asks OpenStreetMap (overpass-api.de) which shops are mapped at each shop's position. It sends those positions, nothing else.</small></p>` : ''}</div>
    <div class="card"><h3>A thrift round</h3>${rounds.length ? rounds.map((x, i) => `<p><b>${x.r.map(o => esc(placeName(o.id))).join(' → ')}</b><br><small class="mute">${x.r.length} shops you haven't visited for a while, about ${fmtKm(x.km).replace('.', ',')} between them in a straight line. <a href="#" data-round="${i}">Show on the map</a></small></p>`).join('')
      : '<p class="mute">No shops you haven\'t visited for a while lie close together.</p>'}
      <div id="shMap" class="shmap"></div></div>
    </div>
    <div class="card"><h3>All shops</h3>
      <div class="chips shchips">${[['', 'All'], ['secondhand', 'Thrift'], ['records', 'Records']].map(([k, l]) => `<button data-kind="${k}" class="${S.shopKind === k ? 'on' : ''}">${l}</button>`).join('')}<span class="mute"> · </span>${[['last', 'Last visit'], ['visits', 'Most visits'], ['spent', 'Most spent']].map(([k, l]) => `<button data-sort="${k}" class="${S.shopSort === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <table class="gtab shtab"><tr><th>Shop</th><th>Last visit</th><th>Visits</th><th>Bought</th><th>Spent</th><th>Usual stay</th></tr>
      ${list.map(o => `<tr><td>${name(o)} ${tag(o)}</td><td class="${o.away > 365 ? 'warn' : ''}">${o.last ? esc(fmtDay(o.last, {day: 'numeric', month: 'short', year: 'numeric'})) : '–'}</td><td>${o.n || '–'}</td><td>${hit(o)}</td><td>${o.kr ? fmtMoney(o.kr) : '–'}</td><td>${o.mins ? fmtDur(o.mins) : '–'}</td></tr>`).join('')}</table>
      <p class="mute"><small>Bought: visits on a day with a purchase linked to the shop. Spent: every purchase linked to it.</small></p></div>`;
  // the map: every shop, coloured by how long since you were there
  if (shopMap) { shopMap.remove(); shopMap = null; }
  const pts = all.filter(o => o.home <= 60000);
  if (pts.length && typeof L !== 'undefined') {
    shopMap = L.map('shMap', {zoomControl: true}); tiles().addTo(shopMap);
    const col = o => o.away == null ? '#888780' : o.away <= 90 ? '#1d9e75' : o.away <= 365 ? '#ba7517' : '#d85a30';
    for (const o of pts) L.circleMarker(o.p.ll, {radius: 6, color: '#fff', weight: 1, fillColor: col(o), fillOpacity: .9}).bindTooltip(`${placeName(o.id)} · ${o.last ? agoText(o.away) + ' ago' : 'never visited'}`).addTo(shopMap);
    shopMap.fitBounds(L.latLngBounds(pts.map(o => o.p.ll)), {padding: [20, 20]});
    S.shopRoundLayer = null;
  }
  el.onclick = async e => {
    const s = e.target.closest('[data-shop]'); if (s) { e.preventDefault(); return openPlace(s.dataset.shop); }
    const k = e.target.closest('[data-kind]'); if (k) { S.shopKind = k.dataset.kind; return renderShops(); }
    const so = e.target.closest('[data-sort]'); if (so) { S.shopSort = so.dataset.sort; return renderShops(); }
    const r = e.target.closest('[data-round]'); if (r && shopMap) { e.preventDefault(); const x = rounds[+r.dataset.round];
      S.shopRoundLayer?.remove(); S.shopRoundLayer = L.polyline(x.r.map(o => o.p.ll), {color: '#d85a30', weight: 3, dashArray: '6 6'}).addTo(shopMap);
      shopMap.fitBounds(S.shopRoundLayer.getBounds(), {padding: [30, 30]}); $('#shMap').scrollIntoView({block: 'nearest'}); }
    if (e.target.id === 'shOsm') { e.target.disabled = true; await shopOsmCheck([...stale, ...never], m => { const p = $('#shOsmP'); if (p) p.textContent = m; }); renderShops(); }
  };
}
// is there still a shop at that spot on OpenStreetMap? Sends only the shop's position.
async function shopOsmCheck(list, pr) {
  S.shopOsm ||= (await dbGet('meta', 'shopOsm')) || {};
  let i = 0;
  for (const o of list) {
    pr(`Checking ${++i} of ${list.length}: ${placeName(o.id)}…`);
    const q = `[out:json][timeout:20];nwr(around:80,${o.p.ll[0].toFixed(5)},${o.p.ll[1].toFixed(5)})[shop];out tags;`;
    try {
      const r = await fetch('https://overpass-api.de/api/interpreter', {method: 'POST', body: 'data=' + encodeURIComponent(q), headers: {'Content-Type': 'application/x-www-form-urlencoded'}});
      if (!r.ok) throw new Error(r.status);
      const els = (await r.json()).elements || [], nm = shopKey(placeName(o.id)).split(' ').filter(w => w.length >= 4);
      S.shopOsm[o.id] = els.some(x => /second_hand|charity|music|antiques/.test(x.tags?.shop || '') || nm.some(w => shopKey(x.tags?.name || '').includes(w)));
    } catch { pr('OpenStreetMap did not answer. Try again later.'); break; }
    await sleep(1100);
  }
  await dbPut('meta', S.shopOsm, 'shopOsm');
}
// ---------------------------------------------------------------- work and lunch: hours, times, commute and lunches, by year and month, with trend shifts
// one row per workday: a weekday that is not a day off, with 3 h or more at work (the day page's rules, guessed stays included)
async function workDays() {
  if (S.workDays) return S.workDays;
  if (!S.pat) await ensurePatterns();
  const homes = new Set(homePlaces().map(h => h.id)), out = [];
  for (const d of Object.keys(S.summary).sort()) {
    if (!isWorkday(d)) continue;
    let rec = await dbGet('days', d); if (!rec?.v?.length) continue;
    if (rec.a?.length) rec = withStops(d, rec);
    const vis = dayVisitsOf(rec), span = v => Math.max(0, minOfDay(v.e, d) - minOfDay(v.s, d));
    const work = vis.filter(v => isWorkPlace(S.places.get(v.pid)) || resolveVisit(v).purpose === 'workday');
    const wm = work.reduce((t, v) => t + span(v), 0); if (wm < 180) continue;
    // one lunch a day: the first lunch-time stay away from work and home
    const lv = vis.find(v => { const r = resolveVisit(v); return r.purpose === 'lunch' && !r.lunchAtWork && !homes.has(v.pid) && !isWorkPlace(S.places.get(v.pid)); });
    const hv = vis.filter(v => homes.has(v.pid) && v.e <= work[0].s).at(-1), tr = hv ? rec.a.filter(a => a.s >= hv.e && a.e <= work[0].s) : [];
    out.push({d, wm, arr: minOfDay(work[0].s, d), dep: minOfDay(work.at(-1).e, d), lunch: lv ? {pid: lv.pid, m: span(lv)} : null,
      com: tr.length ? minsBetween(hv.e, work[0].s) : null, comKm: tr.length ? tr.reduce((t, a) => t + effDist(a), 0) / 1000 : null});
  }
  return S.workDays = out;
}
const WK_MIN_DAYS = 12;   // fewer workdays than this in a month (holidays), and every July: shown, never compared
const wkFull = o => o.n >= WK_MIN_DAYS && !o.m.endsWith('-07');
// figures for a set of workdays
function workAgg(days, lunchTx) {
  const md = a => a.length ? median(a) : null, ls = days.filter(x => x.lunch), pl = new Map();
  for (const x of ls) pl.set(x.lunch.pid, (pl.get(x.lunch.pid) || 0) + 1);
  const places = [...pl].sort((a, b) => b[1] - a[1]), prices = lunchTx.map(amountOf).filter(a => a > 20);
  return {n: days.length, min: days.reduce((t, x) => t + x.wm, 0), day: days.length ? days.reduce((t, x) => t + x.wm, 0) / days.length : null,
    arr: md(days.map(x => x.arr)), dep: md(days.map(x => x.dep)), long: days.filter(x => x.wm >= 600).length, longest: [...days].sort((a, b) => b.wm - a.wm)[0],
    lunch: ls.length, share: days.length ? ls.length / days.length : null, lmin: md(ls.map(x => x.lunch.m)), places, top: places[0]?.[1] >= 4 ? places[0][0] : null,
    price: prices.length >= 4 ? md(prices) : null, spent: prices.reduce((t, a) => t + a, 0), nTx: prices.length,
    com: md(days.map(x => x.com).filter(x => x != null)), comKm: md(days.map(x => x.comKm).filter(x => x != null))};
}
const WK_METRICS = [   // what is compared, how big a change must be, and how it is said
  {k: 'arr', th: 20, f: v => hmOf(v), say: (v, b) => `You arrive about ${Math.round(Math.abs(v - b))} min ${v > b ? 'later' : 'earlier'} (${hmOf(v)}, was ${hmOf(b)})`},
  {k: 'dep', th: 20, f: v => hmOf(v), say: (v, b) => `You leave about ${Math.round(Math.abs(v - b))} min ${v > b ? 'later' : 'earlier'} (${hmOf(v)}, was ${hmOf(b)})`},
  {k: 'day', th: 30, f: v => fmtDur(v), say: (v, b) => `Workdays about ${Math.round(Math.abs(v - b))} min ${v > b ? 'longer' : 'shorter'} (${fmtDur(v)}, was ${fmtDur(b)})`},
  {k: 'share', th: 0.25, f: v => Math.round(v * 100) + ' %', say: (v, b) => `Lunch out on ${Math.round(v * 100)} % of workdays, ${v > b ? 'up' : 'down'} from ${Math.round(b * 100)} %`},
  {k: 'price', th: 0.08, rel: true, f: v => Math.round(v) + ' kr', say: (v, b) => `A lunch costs ${Math.round(v)} kr, ${v > b ? 'up' : 'down'} from ${Math.round(b)} kr`},
  {k: 'com', th: 6, f: v => fmtDur(v), say: (v, b) => `The commute takes about ${Math.round(Math.abs(v - b))} min ${v > b ? 'longer' : 'less'} (${fmtDur(v)}, was ${fmtDur(b)})`},
];
const addMonths = (m, n) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const hmOf = m => m == null ? '–' : `${pad(Math.floor(m / 60))}:${pad(Math.round(m % 60) % 60)}`;
const wkBeyond = (M, v, b) => v != null && b != null && Math.abs(M.rel ? v / b - 1 : v - b) >= M.th;
// months in order with their figures; shifts: a change against the three full months before that holds the next full month too
function workMonths(days) {
  const by = new Map(); for (const x of days) { const m = x.d.slice(0, 7); if (!by.has(m)) by.set(m, []); by.get(m).push(x); }
  const tx = new Map(); for (const it of S.items.values()) if (isLunchTx(it) && !S.dupOf?.has(it.id) && !S.offDay?.has(it.id)) { const m = it.day.slice(0, 7); if (!tx.has(m)) tx.set(m, []); tx.get(m).push(it); }
  const ms = [...by.keys()].sort().map(m => ({m, ...workAgg(by.get(m), tx.get(m) || [])}));
  const full = ms.filter(wkFull), shifts = [];
  full.forEach((o, i) => {
    const prev = full.slice(Math.max(0, i - 3), i); if (prev.length < 3) return;
    o.base = {}; for (const M of WK_METRICS) { const vs = prev.map(p => p[M.k]).filter(v => v != null); o.base[M.k] = vs.length >= 2 ? median(vs) : null; }
    const nx = full[i + 1];
    for (const M of WK_METRICS) {
      const b = o.base[M.k]; if (!wkBeyond(M, o[M.k], b)) continue;
      const up = o[M.k] > b, holds = nx && wkBeyond(M, nx[M.k], b) && (nx[M.k] > b) === up;
      const last = shifts.findLast(s => s.k === M.k);
      if (last && last.up === up && full.indexOf(last.o) >= i - 2) continue;      // the same shift going on
      if (holds) shifts.push({o, k: M.k, up, text: M.say(o[M.k], b), level: true});
    }
    const p1 = full[i - 1];
    if (o.top && p1?.top && o.top !== p1.top && nx?.top === o.top) shifts.push({o, k: 'place', text: `Usual lunch place: ${placeName(o.top)}, after ${placeName(p1.top)}`});
  });
  return {ms, full, shifts: shifts.reverse()};
}
function workYears(days) {
  const by = new Map(); for (const x of days) { const y = x.d.slice(0, 4); if (!by.has(y)) by.set(y, []); by.get(y).push(x); }
  const tx = new Map(); for (const it of S.items.values()) if (isLunchTx(it) && !S.dupOf?.has(it.id) && !S.offDay?.has(it.id)) { const y = it.day.slice(0, 4); if (!tx.has(y)) tx.set(y, []); tx.get(y).push(it); }
  return [...by.keys()].sort().map(y => ({y, ...workAgg(by.get(y), tx.get(y) || [])}));
}
// a small line chart: series [{l, c, v: [...]}], one point per label; dashed marks at shift indexes; pale points at weak indexes
function wkLines(labels, series, {marks = [], weak = new Set(), fmt = v => v, lo, hi} = {}) {
  const W = 520, H = 200, P = {l: 70, r: 8, t: 22, b: 22}, all = series.flatMap(s => s.v).filter(v => v != null);
  if (!all.length) return '';
  const a = lo ?? Math.min(...all), b = hi ?? Math.max(...all), span = b - a || 1;
  const X = i => P.l + (labels.length < 2 ? 0 : i * (W - P.l - P.r) / (labels.length - 1)), Y = v => P.t + (1 - (v - a) / span) * (H - P.t - P.b);
  const ticks = [a, a + span / 2, b];
  return `<svg class="wkchart" viewBox="0 0 ${W} ${H}" role="img">${ticks.map(t => `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(t)}" y2="${Y(t)}" class="wkgrid"/><text x="${P.l - 6}" y="${Y(t) + 4}" text-anchor="end" class="wkax">${esc(fmt(t))}</text>`).join('')}
    ${marks.map(i => `<line x1="${X(i)}" x2="${X(i)}" y1="${P.t}" y2="${H - P.b}" class="wkmark"/>`).join('')}
    ${series.map(s => { const pts = s.v.map((v, i) => v == null ? null : [X(i), Y(v), i]).filter(Boolean);
      return `<polyline points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="none" stroke="${s.c}" stroke-width="2"/>${pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="${s.c}" opacity="${weak.has(p[2]) ? .3 : 1}"><title>${esc(labels[p[2]] + ' · ' + s.l + ' ' + fmt(s.v[p[2]]))}</title></circle>`).join('')}`; }).join('')}
    ${labels.map((l, i) => i % Math.ceil(labels.length / 12) ? '' : `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" class="wkax">${esc(l)}</text>`).join('')}
    ${series.length > 1 ? series.map((s, k) => `<text x="${W - P.r - 4 - k * 70}" y="12" text-anchor="end" class="wkax" fill="${s.c}">● ${esc(s.l)}</text>`).join('') : ''}</svg>`;
}
const wkBars = (labels, vals, {weak = new Set(), fmt = v => v, sel} = {}) => { const mx = Math.max(...vals, 1);
  return `<div class="wkbars">${vals.map((v, i) => `<div class="${weak.has(i) ? 'weak' : ''}${i === sel ? ' sel' : ''}" title="${esc(labels[i] + ': ' + fmt(v))}"><i style="height:${(v / mx * 100).toFixed(1)}%"></i><span>${esc(labels[i])}</span></div>`).join('')}</div>`; };
async function renderWork(arg) {
  const el = $('#v-work');
  el.innerHTML = '<h2>Work and lunch</h2><p class="mute">Working it out…</p>';
  const days = await workDays();
  if (!days.length) { el.innerHTML = '<h2>Work and lunch</h2><p class="mute">No workdays found yet: Lifelog finds them from long weekday stays at a place you marked as work.</p>'; return; }
  const {ms, full, shifts} = workMonths(days), ys = workYears(days);
  const mode = /^\d{4}-\d\d$/.test(arg || '') ? 'month' : 'year';
  const cur = mode === 'month' ? (ms.find(o => o.m === arg) || ms.at(-1)) : (ys.find(o => o.y === arg) || ys.at(-1));
  const em = (cls, t) => `<em class="${cls}">${t}</em>`;
  const cmp = (M, v, b, label) => b == null || v == null ? '' : wkBeyond(M, v, b) ? em(v > b ? 'up' : 'dn', `${v > b ? '▲' : '▼'} ${label}: ${M.f(b)}`) : em('eq', `about as ${label}`);
  let head, tiles, charts, lunchO;
  if (mode === 'month') {
    const i = ms.indexOf(cur), prevM = ms[i - 1]?.m, nextM = ms[i + 1]?.m, b = cur.base || {};
    const weakNote = !wkFull(cur) ? `<p class="mute"><small>${cur.m.endsWith('-07') ? 'July, the holiday month' : `Only ${cur.n} workday${cur.n === 1 ? '' : 's'} this month`}: not compared with other months.</small></p>` : '';
    const was = wkFull(cur) && cur.base ? 'the 3 months before' : null;
    // a shift in your times within the last year: said on the tile even once it is the new normal
    const inYear = s => s.o.m <= cur.m && s.o.m > addMonths(cur.m, -12), tShift = shifts.find(s => s.k === 'arr' && inYear(s)) || shifts.find(s => s.k === 'dep' && inYear(s));
    head = `<div class="wknav"><a href="#/work/${cur.m.slice(0, 4)}">Year</a><a class="on">Month</a><span>${prevM ? `<a href="#/work/${prevM}" aria-label="Month before">‹</a>` : ''} <b>${esc(monLabel(cur.m))}</b> ${nextM ? `<a href="#/work/${nextM}" aria-label="Month after">›</a>` : ''}</span></div>${weakNote}`;
    tiles = [[Math.round(cur.min / 60) + ' h', `at work · ${cur.n} days`, ''],
      [fmtDur(cur.day), 'a typical workday', was ? cmp(WK_METRICS[2], cur.day, b.day, was) : ''],
      [`${hmOf(cur.arr)}–${hmOf(cur.dep)}`, 'arrival and leaving', was && (wkBeyond(WK_METRICS[0], cur.arr, b.arr) || wkBeyond(WK_METRICS[1], cur.dep, b.dep)) ? em(cur.arr > b.arr ? 'up' : 'dn', `the 3 months before: ${hmOf(b.arr)}–${hmOf(b.dep)}`) : tShift ? em('up', `${tShift.up ? 'later' : 'earlier'} since ${monLabel(tShift.o.m)}: was ${hmOf(tShift.o.base.arr)}–${hmOf(tShift.o.base.dep)}`) : was ? em('eq', 'about as the 3 months before') : ''],
      [`${cur.lunch} of ${cur.n}`, 'days with lunch out', was ? cmp(WK_METRICS[3], cur.share, b.share, was) : '']];
    const last = ms.slice(Math.max(0, i - 23), i + 1), idx = new Map(last.map((o, k) => [o.m, k]));
    const marks = shifts.filter(s => ['arr', 'dep'].includes(s.k) && idx.has(s.o.m)).map(s => idx.get(s.o.m));
    const lab = last.map(o => MON[+o.m.slice(5) - 1].slice(0, 1) + (o.m.endsWith('-01') ? " '" + o.m.slice(2, 4) : ''));
    charts = `<div class="datagrid"><div class="card"><h3>Arrival and leaving, month by month</h3>${wkLines(lab, [{l: 'Arrive', c: '#1d9e75', v: last.map(o => o.arr)}, {l: 'Leave', c: '#d85a30', v: last.map(o => o.dep)}], {marks: [...new Set(marks)], weak: new Set(last.map((o, k) => wkFull(o) ? -1 : k)), fmt: hmOf})}
      <p class="mute"><small>Dashed lines: where a shift starts. Pale points: July and months with fewer than ${WK_MIN_DAYS} workdays.</small></p></div>
      <div class="card"><h3>Hours per workday, month by month</h3>${wkLines(lab, [{l: 'Typical day', c: '#7f77dd', v: last.map(o => o.day)}], {weak: new Set(last.map((o, k) => wkFull(o) ? -1 : k)), fmt: v => hmOf(v).replace(/^0/, '') + ' h'})}</div></div>`;
    lunchO = cur;
  } else {
    const i = ys.indexOf(cur), prev = ys[i - 1], early = ys.slice(0, i).filter(o => o.n >= 100).slice(-5);
    const avg = k => { const vs = early.map(o => o[k]).filter(v => v != null); return vs.length ? vs.reduce((t, v) => t + v, 0) / vs.length : null; };
    const rng = early.length ? (early.length === 1 ? early[0].y : `${early[0].y}–${early.at(-1).y.slice(2)}`) : null;
    const earlier = (M, k) => { if (!rng || cur.n < 100) return ''; const a = avg(k), p = prev?.n >= 100 ? prev[k] : null;
      const parts = [p != null ? `${prev.y}: ${M.f(p)}` : null, early.length > 1 || !p ? `${rng}: ${M.f(a)}` : null].filter(Boolean).join(' · ');
      return em(wkBeyond(M, cur[k], a) ? (cur[k] > a ? 'up' : 'dn') : 'eq', (wkBeyond(M, cur[k], a) ? (cur[k] > a ? '▲ ' : '▼ ') : '') + parts); };
    const H = {f: v => Math.round(v / 60).toLocaleString(LANG) + ' h', th: 9e9};
    head = `<div class="wknav"><a class="on">Year</a><a href="#/work/${ms.filter(o => o.m.startsWith(cur.y)).at(-1)?.m || ms.at(-1).m}">Month</a><span>${prev ? `<a href="#/work/${prev.y}" aria-label="Year before">‹</a>` : ''} <b>${cur.y}</b> ${ys[i + 1] ? `<a href="#/work/${ys[i + 1].y}" aria-label="Year after">›</a>` : ''}</span></div>
      ${cur.n < 100 ? `<p class="mute"><small>Only ${cur.n} workdays found in ${cur.y} (gaps in the timeline): not compared with other years.</small></p>` : ''}`;
    tiles = [[Math.round(cur.min / 60).toLocaleString(LANG) + ' h', `at work · ${cur.n} days`, rng && cur.n >= 100 ? em('eq', `${rng}: ${Math.round(avg('min') / 60).toLocaleString(LANG)} h a year`) : ''],
      [fmtDur(cur.day), 'a typical workday', earlier(WK_METRICS[2], 'day')],
      [`${hmOf(cur.arr)}–${hmOf(cur.dep)}`, 'arrival and leaving', rng && cur.n >= 100 ? em(wkBeyond(WK_METRICS[0], cur.arr, avg('arr')) || wkBeyond(WK_METRICS[1], cur.dep, avg('dep')) ? (cur.arr > avg('arr') ? 'up' : 'dn') : 'eq', [prev?.n >= 100 ? `${prev.y}: ${hmOf(prev.arr)}–${hmOf(prev.dep)}` : null, `${rng}: ${hmOf(avg('arr'))}–${hmOf(avg('dep'))}`].filter(Boolean).join(' · ')) : ''],
      [cur.com != null ? fmtDur(cur.com) : '–', `commute${cur.comKm ? ', ' + cur.comKm.toFixed(1).replace('.', ',') + ' km' : ''}`, earlier(WK_METRICS[5], 'com')]];
    const lab = ys.map(o => "'" + o.y.slice(2)), weak = new Set(ys.map((o, k) => o.n < 100 ? k : -1));
    charts = `<div class="datagrid"><div class="card"><h3>Hours at work per year</h3>${wkBars(lab, ys.map(o => o.min / 60), {weak, sel: i, fmt: v => Math.round(v) + ' h'})}<p class="mute"><small>Pale: years with gaps in the timeline.</small></p></div>
      <div class="card"><h3>When you arrive and leave</h3>${wkLines(lab, [{l: 'Arrive', c: '#1d9e75', v: ys.map(o => o.arr)}, {l: 'Leave', c: '#d85a30', v: ys.map(o => o.dep)}], {weak, fmt: hmOf})}<p class="mute"><small>The middle arrival and leaving time each year.</small></p></div></div>
      <div class="card"><h3>Long days</h3><p>${cur.long} day${cur.long === 1 ? '' : 's'} of 10 hours or more in ${cur.y}${(() => { const mx = [...ys].sort((a, b) => b.long - a.long)[0]; return mx && mx.long > cur.long ? ` · most in ${mx.y} (${mx.long})` : ''; })()}.${cur.longest ? ` Longest: <a href="#/day/${cur.longest.d}">${fmtDur(cur.longest.wm)}, ${esc(fmtDay(cur.longest.d, {day: 'numeric', month: 'short', year: 'numeric'}))}</a>.` : ''}</p></div>`;
    lunchO = cur;
  }
  // lunch
  const L = lunchO, pmax = L.places[0]?.[1] || 1, when = mode === 'month' ? monLabel(L.m) : L.y;
  const yTop = ys.map(o => [o.y, o.top]).filter(x => x[1]), runs = [];
  for (const [y, p] of yTop) { const r = runs.at(-1); if (r && r.p === p) r.b = y; else runs.push({p, a: y, b: y}); }
  const lunch = `<div class="card"><h3>Lunch in ${esc(when)}</h3>
    <div class="gtiles"><div><b>${L.lunch}</b><span>lunches out of ${L.n} workdays</span></div><div><b>${L.lmin ? L.lmin + ' min' : '–'}</b><span>a typical lunch break</span></div><div><b>${L.price ? Math.round(L.price) + ' kr' : '–'}</b><span>a typical lunch${L.nTx ? ` · ${fmtMoney(L.spent)} for ${L.nTx}` : ''}</span></div></div>
    ${L.places.slice(0, 5).map(([pid, n]) => `<div class="grow"><span><a href="#" data-wkp="${esc(pid)}">${esc(placeName(pid))}</a></span><div class="gbar"><i style="width:${(n / pmax * 100).toFixed(1)}%"></i></div><span class="r">${n}</span></div>`).join('')}
    ${L.places.length > 5 ? `<p class="mute"><small>and ${L.places.length - 5} other places (${L.places.slice(5).reduce((t, x) => t + x[1], 0)} lunches)</small></p>` : ''}
    ${runs.length > 1 ? `<p class="mute"><small>Your usual place over the years: ${runs.map(r => `${esc(placeName(r.p))} (${r.a === r.b ? r.a : r.a + '–' + r.b.slice(2)})`).join(' → ')}</small></p>` : ''}
    <p class="mute"><small>A lunch: the first lunch-time stay at a place away from work and home, one a day. Prices: purchases tagged lunch.</small></p></div>`;
  const shiftCard = `<div class="card"><h3>Trend shifts</h3><p class="mute"><small>When something changed and stayed that way the next month too, compared with the three months before. July and months with fewer than ${WK_MIN_DAYS} workdays (holidays) don't count.</small></p>
    ${shifts.length ? `<ol class="wkshifts">${shifts.slice(0, mode === 'month' ? 12 : 30).map(s => `<li class="${mode === 'month' && s.o.m === cur.m ? 'on' : ''}"><a href="#/work/${s.o.m}"><b>${esc(monLabel(s.o.m))}</b></a><span>${esc(s.text)}.${s.level ? ' <span class="wkpill">new level</span>' : ''}</span></li>`).join('')}</ol>` : '<p class="mute">No lasting changes found.</p>'}</div>`;
  el.innerHTML = `<h2>Work and lunch</h2>
    <p class="mute"><small>From your timeline: workdays are weekdays (not holidays) with 3 hours or more at work, including the stays marked “Work · probably”.</small></p>
    ${head}
    <div class="gtiles wktiles">${tiles.map(([v, l, c]) => `<div><b>${v}</b><span>${l}</span>${c}</div>`).join('')}</div>
    ${mode === 'month' ? shiftCard + charts : charts}
    ${lunch}
    ${mode === 'year' ? shiftCard : ''}`;
  el.onclick = e => { const p = e.target.closest('[data-wkp]'); if (p) { e.preventDefault(); openPlace(p.dataset.wkp); } };
}
// ---------------------------------------------------------------- Insights: every analysis page in one place
function renderInsights() {
  const el = $('#v-insights'), yi = YT.rows?.length ? ytInsights() : null;
  const card = (href, h, sub, body) => `<a class="card inscard" href="${href}"><h3>${h}</h3><p>${sub}</p>${body ? `<p class="mute"><small>${body}</small></p>` : ''}</a>`;
  el.innerHTML = `<h2>Insights</h2><p class="mute"><small>Pages that look across your years: what changed, what stayed the same.</small></p>
    <div class="insgrid">
      ${yi ? card('#/youtube', '▶️ YouTube', `${YT.rows.length.toLocaleString(LANG)} videos since ${yi.years[0].y}`, yi.shifts[0] ? (x => esc(`${x.y}: ${x.text}`))(yi.shifts.slice().sort((a, b) => b.size - a.size)[0]) : '') : ''}
      ${WEB.rows?.length ? (wi => { const top = [...wi.yShifts, ...wi.mShifts.map(x => ({...x, size: x.size * .8}))].sort((a, b) => b.size - a.size)[0];
        return card('#/browsing', '🌐 Browsing', `${WEB.rows.length.toLocaleString(LANG)} searches and pages since ${wi.years[0].y}`, top ? esc(`${top.y || MONL(top.m)}: ${top.text}`) : ''); })(webInsights()) : ''}
      ${card('#/work', '💼 Work and lunch', 'Hours at work, lunches out, and trend shifts by month and year', '')}
      ${card('#/shops', '💿 Thrift and records', 'Second hand and record shops: visits and what you bought', '')}
      ${card('#/otd', '📅 On this day', 'The same date in earlier years', '')}
      ${card('#/coverage', '🧭 Coverage', 'How complete each kind of data is, year by year, and the blind spots', '')}
    </div>`;
}
// ---- YouTube over the years. Topics come from general words in titles and channel names (no names of yours in here);
// a channel mostly about one topic counts its other videos there too.
const YT_TOPICS = [
  ['war', 'War in Ukraine', '#A32D2D', /ukrain|russia|putin|kyiv|kiev|zelensk|kremlin|front ?line|\bdrones?\b|bakhmut|crimea|wagner|\bnato\b|invasion|troops|soldiers?\b|military|missiles?\b|звезда|россия/i],
  ['news', 'News and politics', '#D85A30', /\bnews\b|\bcnn\b|\bbbc\b|\bnbc\b|msnbc|\bfox\b|trump|biden|harris|election|congress|senate|republican|democrat|\bgop\b|white house|politic|president|supreme court|impeach|\bmaga\b|tariff/i],
  ['space', 'Space and science', '#1D9E75', /\bspace\b|nasa|galax|planet|black hole|telescope|physics|quantum|science|universe|comet|asteroid|\bmars\b|\bmoon\b|cosmic|astronom|spacex|rocket|james webb|dark matter|evolution|biology|chemistry/i],
  ['music', 'Music and hi-fi', '#7F77DD', /synth|modular|eurorack|vinyl|turntable|hi-?fi|audiophil|speakers?\b|amplifier|\brecords?\b|album|concert|\bdj\b|techno|electro|cassette|headphone|\bsong\b|music|\bband\b|guitar|drum|remix|\blive at\b/i],
  ['tech', 'Tech and making', '#BA7517', /\btech\b|computer|\bpc\b|iphone|apple|laptop|\bgpu\b|\bcpu\b|repair|restor|\bdiy\b|\bbuild|tools?\b|3d print|workshop|camera|\blens\b|gadget|\bai\b|chatgpt|software|electronics|solder/i],
  ['travel', 'Travel and places', '#378ADD', /travel|japan|tokyo|china|walk(ing)? tour|abandoned|\bcity\b|village|street interview|india|africa|north korea|soviet/i],
  ['history', 'History', '#854F0B', /history|historic|ancient|medieval|\bwwii?\b|world war|\bnazi|empire|\broman\b|archaeolog/i],
  ['fun', 'Comedy and film', '#D4537E', /comedy|stand-?up|\bsnl\b|saturday night|late show|kimmel|colbert|funny|prank|movie|trailer|\bfilm\b/i],
  ['cars', 'Cars and roads', '#5E5E5E', /\bcars?\b|truck|tesla|\bev\b|engine|vehicle|driving|dashcam|crash/i],
  ['food', 'Food', '#639922', /\bfood\b|cook|recipe|restaurant|\bchef\b|kitchen|eating/i]];
const YT_STOP = new Set(('this that with from what have your will they their about when just more than into been were there here which would after over only like these those them then some does make made best most very first time years year video videos episode part full official review shorts short live news world people really could should every still back know take down going new ever things thing much doing look watch inside life most need dont youre theyre heres whats cant wont how why who where official music trailer reaction '
  + 'och att det som för med den till har inte ett var jag från eller kan när hur vad alla').split(' '));
function ytTopicOf() {
  if (YT.topicOf) return YT.topicOf;
  const raw = r => { const s = r[2] + ' | ' + r[3]; for (const t of YT_TOPICS) if (t[3].test(s)) return t[0]; return null; };
  const per = new Map(), by = new Map();
  for (const r of YT.rows) { const t = raw(r); per.set(r, t); if (!r[3]) continue; let c = by.get(r[3]); if (!c) by.set(r[3], c = new Map()); c.set(t || '', (c.get(t || '') || 0) + 1); }
  const chTop = new Map();
  for (const [ch, c] of by) { let best = null, n = 0, tot = 0; for (const [t, k] of c) { tot += k; if (t && k > n) { best = t; n = k; } } if (best && n >= .3 * tot) chTop.set(ch, best); }
  const f = new Map(); for (const r of YT.rows) f.set(r, per.get(r) || chTop.get(r[3]) || 'other');
  return YT.topicOf = f;
}
function ytWords(rows, all, allN, min = 12) {
  const c = new Map(); let n = 0;
  for (const r of rows) for (const w of new Set((r[2].toLowerCase().match(/[a-zåäöéü]{4,}/g) || []).filter(w => !YT_STOP.has(w)))) { c.set(w, (c.get(w) || 0) + 1); n++; }
  if (!all) return {c, n};
  return [...c].filter(([w, k]) => k >= min).map(([w, k]) => [w, (k / n) / (((all.get(w) || 0) - k + 5) / Math.max(1, allN - n)) * Math.log(k + 1)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function ytInsights() {
  if (YT.ins) return YT.ins;
  const tOf = ytTopicOf(), rows = YT.rows, ys = [...new Set(rows.map(r => r[0].slice(0, 4)))].sort();
  const firstY = new Map(), yrsOf = new Map(), chN = new Map();
  for (const r of rows) { if (!r[3]) continue; const y = r[0].slice(0, 4); if (!firstY.has(r[3]) || y < firstY.get(r[3])) firstY.set(r[3], y); (yrsOf.get(r[3]) || yrsOf.set(r[3], new Set()).get(r[3])).add(y); chN.set(r[3], (chN.get(r[3]) || 0) + 1); }
  const allW = ytWords(rows), byY = new Map(ys.map(y => [y, []])); for (const r of rows) byY.get(r[0].slice(0, 4)).push(r);
  const years = ys.map(y => {
    const l = byY.get(y), days = new Map(); for (const r of l) days.set(r[0].slice(0, 10), (days.get(r[0].slice(0, 10)) || 0) + 1);
    const hours = Array(24).fill(0), topics = {}; let eve = 0, wkend = 0, nw = 0, withCh = 0;
    for (const r of l) { const h = +r[0].slice(11, 13); hours[h]++; if (h >= 18) eve++; const wd = new Date(r[0].slice(0, 10) + 'T12:00Z').getUTCDay(); if (wd === 0 || wd === 6) wkend++; const t = tOf.get(r); topics[t] = (topics[t] || 0) + 1; if (r[3]) { withCh++; if (firstY.get(r[3]) === y) nw++; } }
    const dv = [...days.values()].sort((a, b) => a - b), ch = ytChannels(l, 10);
    return {y, l, n: l.length, days: days.size, median: dv[dv.length >> 1] || 0, perDay: l.length / Math.max(1, days.size), hours: hours.map(k => k / l.length), eve: eve / l.length, wkend: wkend / l.length,
      topics: Object.fromEntries(Object.entries(topics).map(([k, v]) => [k, v / l.length])), ch, newShare: withCh ? nw / withCh : 0, words: ytWords(l, allW.c, allW.n).slice(0, 12), months: [...Array(12)].map((_, i) => l.filter(r => +r[0].slice(5, 7) === i + 1).length)};
  });
  // a full year is one with views in at least 10 months: partial years at the ends don't count in shifts
  const full = years.filter(o => o.months.filter(Boolean).length >= 10), shifts = [], pct = x => Math.round(x * 100) + '%', TL = Object.fromEntries(YT_TOPICS.map(t => [t[0], t[1]]));
  for (let i = 1; i < full.length; i++) {
    const a = full[i - 1], b = full[i];
    for (const t of YT_TOPICS.map(t => t[0])) { const x = a.topics[t] || 0, z = b.topics[t] || 0; if (Math.abs(z - x) >= .07 && (z >= 1.6 * x || x >= 1.6 * z)) shifts.push({y: b.y, size: Math.abs(z - x), text: `${TL[t][0].toLowerCase() + TL[t].slice(1)} ${z > x ? 'up' : 'down'} from ${pct(x)} to ${pct(z)} of what you watched`}); }
    if (Math.abs(b.perDay / a.perDay - 1) >= .2) shifts.push({y: b.y, size: Math.abs(b.perDay / a.perDay - 1) / 3, text: `videos a day ${b.perDay > a.perDay ? 'up' : 'down'} from ${Math.round(a.perDay)} to ${Math.round(b.perDay)}`});
    if (Math.abs(b.eve - a.eve) >= .08) shifts.push({y: b.y, size: Math.abs(b.eve - a.eve), text: `evening viewing ${b.eve > a.eve ? 'up' : 'down'} from ${pct(a.eve)} to ${pct(b.eve)}`});
    if (i > 1 && Math.abs(b.newShare - a.newShare) >= .12) shifts.push({y: b.y, size: Math.abs(b.newShare - a.newShare) / 2, text: `views of channels new to you ${b.newShare > a.newShare ? 'up' : 'down'} from ${pct(a.newShare)} to ${pct(b.newShare)}`});
  }
  // what stayed the same: a measure whose full years all lie within a narrow band
  const same = [], band = (f, w) => { const v = full.map(f); return v.length >= 3 && Math.max(...v) - Math.min(...v) <= w ? [Math.min(...v), Math.max(...v)] : null; };
  let b;
  if ((b = band(o => o.eve, .1))) same.push(`evenings, 18–24, carry ${pct(b[0])}–${pct(b[1])} of your viewing every year`);
  if ((b = band(o => o.wkend, .08))) same.push(`weekends carry ${pct(b[0])}–${pct(b[1])}`);
  const tail = full.slice(-Math.max(3, full.length - 2)); { const v = tail.map(o => o.median); if (Math.max(...v) - Math.min(...v) <= 6) same.push(`a typical day has ${Math.min(...v)}–${Math.max(...v)} videos, every year since ${tail[0].y}`); }
  const along = [...yrsOf].filter(([, s]) => s.size >= Math.max(3, ys.length - 1)).map(([c]) => c).sort((a, c) => chN.get(c) - chN.get(a));
  return YT.ins = {years, full, shifts, same, along, chN, firstY};
}
// ---------------------------------------------------------------- Photos: every photo and video you added, to check and fix many at once
const PH = {src: 'all', y: null, chk: null, sel: new Set(), selMode: false, more: 0, clock: new Map(), clockDone: false, clockRun: false};
const phAll = () => [...S.items.values()].filter(i => i.kind === 'photo' || i.kind === 'video').sort((a, b) => a.t < b.t ? 1 : a.t > b.t ? -1 : 0);
const phOwn = i => i.src !== 'flickr';
const phUnsent = i => typeof SY !== 'undefined' && SY.on && SY.st && phOwn(i) && ['thumb', 'view', 'blob'].some(f => i[f] && !SY.st.sent?.[i[f]]);
function phDupes(all) {   // the same photo twice: same minute and same file size, or the same minute from your files and from Flickr
  const by = new Map(), out = new Set();
  for (const i of all) if (i.kind === 'photo' && !i.allDay) { const k = i.t.slice(0, 16); by.has(k) ? by.get(k).push(i) : by.set(k, [i]); }
  for (const g of by.values()) if (g.length > 1) for (const a of g) if (g.some(b => b !== a && ((a.size && a.size === b.size) || phOwn(a) !== phOwn(b)))) out.add(a.id);
  return out;
}
const PH_CHK = [
  ['noll', 'No location', i => !i.ll],
  ['name', 'Date not from the camera', i => phOwn(i) && i.kind === 'photo' && (i.dateFrom ? i.dateFrom !== 'photo' : !i.meta?.Camera)],
  ['clock', 'Camera clock off', i => PH.clock.has(i.id)],
  ['unsent', 'Not in Dropbox yet', phUnsent],
  ['dupe', 'Possible duplicates', (i, d) => d.has(i.id)]];
async function phClockScan() {   // where each photo was taken against where the timeline has you then: once, in the background
  if (PH.clockRun || PH.clockDone) return; PH.clockRun = true;
  try { for (const i of phAll()) if (i.ll && !i.allDay && !i.clockOk && (i.src === 'flickr' || i.llSrc === 'file')) { const c = await flickrClock(i); if (c) PH.clock.set(i.id, c); } }
  finally { PH.clockRun = false; PH.clockDone = true; }
  if (location.hash.startsWith('#/photos')) renderPhotos(true);
}
function renderPhotos(keep) {
  const el = $('#v-photos'), all = phAll();
  if (!all.length) { el.innerHTML = `<h2>Photos</h2><p class="mute">No photos yet. Add them with + on a day, put them in the Dropbox Inbox, or add a Flickr album on the Data page.</p>`; return; }
  const y0 = keep ? window.scrollY : 0;
  const dup = phDupes(all), own = all.filter(phOwn), fl = all.length - own.length;
  const bySrc = i => PH.src === 'all' || (PH.src === 'own' ? phOwn(i) : PH.src === 'flickr' ? !phOwn(i) : i.kind === 'video');
  const pool = all.filter(bySrc), years = [...new Set(pool.map(i => i.day.slice(0, 4)))];
  if (PH.y && !years.includes(PH.y)) PH.y = null;
  const inY = pool.filter(i => !PH.y || i.day.startsWith(PH.y));
  const chk = PH_CHK.find(c => c[0] === PH.chk), list = chk ? inY.filter(i => chk[2](i, dup)) : inY;
  const months = []; for (const i of list) { const m = i.day.slice(0, 7); if (months.at(-1)?.m !== m) months.push({m, l: []}); months.at(-1).l.push(i); }
  const chip = (on, attr, txt) => `<a class="${on ? 'on' : ''}" ${attr}>${txt}</a>`;
  const shown = months.slice(0, PH.more || 24);
  const tile = i => {
    const b = [i.kind === 'video' ? '<i title="Video">▶</i>' : '', !phOwn(i) ? '<i title="From Flickr">f</i>' : '', !i.ll ? '<i title="No location">⌀</i>' : '',
      PH.clock.has(i.id) ? '<i title="Camera clock off">🕒</i>' : PH_CHK[1][2](i) ? '<i title="Date not from the camera">?</i>' : ''].join('');
    return `<button class="phT${PH.sel.has(i.id) ? ' sel' : ''}" data-ph="${esc(i.id)}" title="${esc(fmtDay(i.day, {day: 'numeric', month: 'short', year: 'numeric'}) + (i.allDay ? '' : ' ' + hm(i.t)) + (nm(i) ? ' · ' + nm(i) : ''))}">${i.thumb ? `<img data-th="${esc(i.thumb)}" alt="">` : `<span class="phNo">${i.kind === 'video' ? '🎬' : '📷'}</span>`}${b ? `<span class="phB">${b}</span>` : ''}${PH.sel.has(i.id) ? '<span class="phOk">✓</span>' : ''}</button>`; };
  el.innerHTML = `<h2>Photos</h2>
    <p class="mute"><small>${all.length.toLocaleString(LANG)} ${all.length === 1 ? (all[0].kind === 'video' ? 'video' : 'photo') : all.some(i => i.kind === 'video') ? 'photos and videos' : 'photos'}${fl ? ` · ${own.length.toLocaleString(LANG)} added by you` : ''}<span id="phMB"></span>${fl ? ` · ${fl.toLocaleString(LANG)} from Flickr` : ''}</small></p>
    <div class="wknav">${chip(PH.src === 'all', 'data-src="all"', 'All')}${fl ? chip(PH.src === 'own', 'data-src="own"', 'Added by you') + chip(PH.src === 'flickr', 'data-src="flickr"', 'Flickr') : ''}${all.some(i => i.kind === 'video') ? chip(PH.src === 'video', 'data-src="video"', 'Videos') : ''}<span class="phSp"></span>${years.length > 1 ? chip(!PH.y, 'data-y=""', 'All years') + years.map(y => chip(PH.y === y, `data-y="${y}"`, y)).join('') : ''}</div>
    <div class="wknav phChk"><span class="mute"><small>Needs a look:</small></span>${PH_CHK.map(c => { const n = c[0] === 'clock' && !PH.clockDone ? null : inY.filter(i => c[2](i, dup)).length;
      return n === 0 && PH.chk !== c[0] ? '' : chip(PH.chk === c[0], `data-chk="${c[0]}"`, `${esc(c[1])} ${n == null ? '…' : n.toLocaleString(LANG)}`); }).join('') || '<span class="mute"><small>nothing</small></span>'}</div>
    <div class="phBar0"><span class="mute"><small>${list.length.toLocaleString(LANG)} shown${PH.selMode || PH.sel.size ? ' · tap photos to select them' : ''}</small></span><button id="phSelM" class="${PH.selMode ? 'on' : ''}">${PH.selMode ? 'Done selecting' : 'Select'}</button></div>
    ${shown.map(g => `<div class="phM"><a href="#/month/${g.m}">${esc(fmtDay(g.m + '-01', {month: 'long', year: 'numeric'}))}</a> <span class="mute">${g.l.length}</span>${PH.selMode ? `<button class="lnk" data-selm="${g.m}">${g.l.every(i => PH.sel.has(i.id)) ? 'Clear month' : 'Select month'}</button>` : ''}</div>
      <div class="phG">${g.l.map(tile).join('')}</div>`).join('')}
    ${months.length > shown.length ? `<p><button id="phMore">Show more months (${months.length - shown.length} left)</button></p>` : ''}
    ${PH.sel.size ? `<div class="phBar"><b>${PH.sel.size} selected</b><button id="phTime">Move time…</button><button id="phLoc">Location from timeline</button><button id="phTag">Add tag…</button>${PH.sel.size === 1 ? '<button id="phDay">Open day</button>' : ''}<button class="lnk" id="phClr">Clear</button><span class="phSp"></span><button class="danger" id="phDel">Delete</button></div>` : ''}`;
  const io = new IntersectionObserver(async es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); e.target.src = await blobURL(e.target.dataset.th) || ''; } }, {rootMargin: '400px'});
  $$('img[data-th]', el).forEach(im => io.observe(im));
  (async () => { let b = 0; for (const i of own) for (const f of ['thumb', 'view', 'blob']) if (i[f] && !/^https/.test(i[f])) b += (await dbGet('blobs', i[f]))?.size || 0;
    const s = $('#phMB', el); if (s && b) s.textContent = ` (${b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB'} on this device)`; })();
  if (keep) window.scrollTo(0, y0);
  phClockScan();
  el.onclick = async e => {
    const a = e.target.closest('[data-src],[data-y],[data-chk]');
    if (a) { if (a.dataset.src) PH.src = a.dataset.src; if (a.dataset.y != null) PH.y = a.dataset.y || null; if (a.dataset.chk) PH.chk = PH.chk === a.dataset.chk ? null : a.dataset.chk; PH.more = 0; return renderPhotos(); }
    const t = e.target.closest('[data-ph]');
    if (t) { const id = t.dataset.ph;
      if (!PH.selMode && !PH.sel.size) return openItem(id);
      PH.sel.has(id) ? PH.sel.delete(id) : PH.sel.add(id); return renderPhotos(true); }
    const m = e.target.closest('[data-selm]');
    if (m) { const g = months.find(x => x.m === m.dataset.selm), on = g.l.every(i => PH.sel.has(i.id)); g.l.forEach(i => on ? PH.sel.delete(i.id) : PH.sel.add(i.id)); return renderPhotos(true); }
    const sel = () => [...PH.sel].map(id => S.items.get(id)).filter(Boolean);
    switch (e.target.id) {
      case 'phSelM': PH.selMode = !PH.selMode; if (!PH.selMode) PH.sel.clear(); return renderPhotos(true);
      case 'phMore': PH.more = (PH.more || 24) + 24; return renderPhotos(true);
      case 'phClr': PH.sel.clear(); return renderPhotos(true);
      case 'phDay': return go('#/day/' + sel()[0].day);
      case 'phTime': return phMoveTime(sel());
      case 'phTag': { const tg = prompt(`Tag for ${PH.sel.size} photo${PH.sel.size > 1 ? 's' : ''}:`)?.trim(); if (!tg) return;
        for (const i of sel()) if (!(i.tags || []).includes(tg)) { i.tags = [...(i.tags || []), tg]; await saveItem(i); }
        toast(`Tagged ${PH.sel.size} with "${tg}"`); return renderPhotos(true); }
      case 'phLoc': { const its = sel(), had = its.filter(i => i.ll).length;
        if (had && !confirm(`${had} of these already ${had > 1 ? 'have a location' : 'has a location'}. Replace ${had > 1 ? 'them' : 'it'} with where your timeline has you at that moment?`)) return;
        let n = 0, none = 0; for (const i of its) { const ll = i.allDay ? null : await locationAt(i.t); if (!ll) { none++; continue; } i.ll = ll; i.llSrc = 'timeline'; PH.clock.delete(i.id); await saveItem(i); n++; }
        if (its.some(i => !phOwn(i))) flickrPts();
        toast(`${n} placed from your timeline${none ? ` · ${none} with no timeline at that time` : ''}`); return renderPhotos(true); }
      case 'phDel': { const its = sel(), f = its.filter(i => !phOwn(i)).length;
        if (!confirm(`Delete ${its.length} photo${its.length > 1 ? 's' : ''} from Lifelog?${its.length - f ? ` Your own photos are removed from this device${typeof SY !== 'undefined' && SY.on ? ' and from your other devices at the next sync' : ''}. This can't be undone.` : ''}${f ? ` ${f} from Flickr stay on Flickr and won't come back when the album is added again.` : ''}`)) return;
        if (f) { S.flickr.gone = {...(S.flickr.gone || {})}; for (const i of its) if (!phOwn(i)) S.flickr.gone[i.fid] = 1; await dbPut('meta', S.flickr, 'flickr'); }
        for (const i of its) { await deleteItem(i); PH.clock.delete(i.id); }
        if (f) flickrPts();
        PH.sel.clear(); toast(`Deleted ${its.length}`); return renderPhotos(true); }
    }
  };
}
function phMoveTime(its) {
  modal(`<h2>Move time</h2><p class="mute"><small>For ${its.length} photo${its.length > 1 ? 's' : ''}: how far off the camera's clock was. A photo moves to another day if its new time crosses midnight.</small></p>
    <div class="form"><label>Move</label><div><select id="mtDir"><option value="1">later</option><option value="-1">earlier</option></select> by <input id="mtH" type="number" min="0" max="240" value="1" style="width:5em"> h <input id="mtM" type="number" min="0" max="59" value="0" style="width:4em"> min</div></div>
    <p id="mtEx" class="mute"><small></small></p>
    <div class="btns"><button class="primary" id="mtGo">Move</button><button id="mtNo">Cancel</button></div>`, b => {
    const mins = () => (+$('#mtDir', b).value) * ((+$('#mtH', b).value || 0) * 60 + (+$('#mtM', b).value || 0));
    const shift = (t, m) => { const d = new Date(t + ':00Z'); d.setUTCMinutes(d.getUTCMinutes() + m); return d.toISOString().slice(0, 16); };
    const ex = () => { const i = its.find(x => !x.allDay); $('#mtEx small', b).textContent = i ? `${i.t.replace('T', ' ')} → ${shift(i.t, mins()).replace('T', ' ')}` : 'These have no time of day.'; };
    ['#mtDir', '#mtH', '#mtM'].forEach(s => $(s, b).oninput = ex); ex();
    $('#mtNo', b).onclick = closeModal;
    $('#mtGo', b).onclick = async () => { const m = mins(); if (!m) return closeModal();
      for (const i of its) { if (i.allDay) continue; i.t = shift(i.t, m); if (i.t2) i.t2 = shift(i.t2, m); if (!phOwn(i)) i.tFix = i.t; i.clockOk = true; i.day = dayOf(i.t); PH.clock.delete(i.id); await saveItem(i); }
      if (its.some(i => !phOwn(i))) flickrPts();
      closeModal(); toast(`Moved ${its.length} by ${m > 0 ? '+' : '−'}${Math.floor(Math.abs(m) / 60)} h ${Math.abs(m) % 60} min`); renderPhotos(true); };
  });
}

// ---------------------------------------------------------------- Place your shops: one decision per shop places all its purchases
// Payments have a date but no time, so a purchase links only when a visit that day has the shop's name. Here the days you paid a shop
// are compared with the places you were on them: a place you were at far more often than usual on those days is most likely the shop.
const SQ = {tab: 'todo', more: 0, data: null, busy: false};
const sqKey = it => geoKeyFor(it.title) || shopKey(it.title);
const sqAddr = (name, key) => /\d/.test(name) && !shopKey(name).split(' ').some(w => w.length >= 3 && key.split(' ').includes(w));
const sqPerson = g => /^[A-ZÅÄÖ][a-zåäöé]+ (?:[A-ZÅÄÖ][a-zåäöé]+ )?[A-ZÅÄÖ][a-zåäöé]+$/.test(g.title.trim()) && g.n >= 3 && g.round >= .8 && !g.shopCat;   // a name, round sums, never a shop's category
async function sqBuild(onProg) {
  const groups = new Map();
  for (const it of S.items.values()) {
    const st = txMapState(it, null); if (!['open', 'notrack', 'placed', 'none'].includes(st) || (st === 'none' && !S.shopGeo?.[sqKey(it)]?.none)) continue;
    if (S.offDay?.has(it.id)) continue;
    const k = sqKey(it); if (!k) continue;
    const g = groups.get(k) || groups.set(k, {k, title: nm(it), n: 0, open: 0, kr: 0, days: new Set(), y0: it.day, y1: it.day}).get(k);
    g.n++; g.kr += amountOf(it); g.rn = (g.rn || 0) + (amountOf(it) % 10 === 0 ? 1 : 0); g.round = g.rn / g.n;
    if (/livsmedel|restaurang|lunch|café|kläder|bil|apotek|hem|elektronik|musik|bok|sport|kultur/i.test(it.meta?.Category || '')) g.shopCat = true; if (st === 'open') { g.open++; g.days.add(it.day); } if (it.day < g.y0) g.y0 = it.day; if (it.day > g.y1) g.y1 = it.day;
  }
  // where you were on each of those days, and how often each place turns up on days in general
  const days = [...new Set([...groups.values()].flatMap(g => [...g.days]))], at = new Map(), base = new Map();
  let i = 0;
  for (const d of days) { const rec = await dbGet('days', d); if (++i % 400 === 0) onProg?.(i, days.length);
    const ps = rec ? [...new Set(dayVisitsOf(rec).map(v => rootOf(v.pid)))].filter(p => { const c = placeCatOwn(S.places.get(p)); return c !== 'home' && c !== 'work'; }) : [];
    at.set(d, ps); for (const p of ps) base.set(p, (base.get(p) || 0) + 1); }
  const N = Math.max(1, days.length);
  for (const g of groups.values()) {
    const c = new Map(); for (const d of g.days) for (const p of at.get(d) || []) c.set(p, (c.get(p) || 0) + 1);
    const m = g.days.size;
    g.cands = [...c].map(([p, x]) => ({p, x, share: x / m, lift: (x / m) / ((base.get(p) || 1) / N)})).filter(o => o.x >= Math.max(2, m * .15) && o.lift > 2.5).sort((a, b) => b.lift * b.x - a.lift * a.x).slice(0, 4);
    g.named = [...S.places.values()].filter(q => !q.alias && q.ll && rootOf(q.id) === q.id && shopKey(placeName(q.id)).startsWith(g.k.split(' ')[0]) && g.k.split(' ')[0].length >= 3).map(q => q.id);
  }
  return [...groups.values()];
}
function sqState(g) { const s = S.shopGeo?.[g.k]; return s?.none ? 'none' : s?.many ? 'many' : s?.ll ? 'done' : 'todo'; }
async function renderPlaceShops(refresh) {
  const el = $('#v-placeshops');
  if (!SQ.data || refresh) { if (SQ.busy) return; SQ.busy = true; el.innerHTML = '<h2>Place your shops</h2><p class="mute">Comparing the days you paid each shop with where you were…</p>';
    try { SQ.data = await sqBuild((a, b) => { const p = $('#v-placeshops p'); if (p) p.textContent = `Comparing the days you paid each shop with where you were… ${Math.round(a / b * 100)} %`; }); } finally { SQ.busy = false; } }
  const all = SQ.data, cnt = {todo: 0, many: 0, none: 0, done: 0}; for (const g of all) cnt[sqState(g)]++;
  const tot = all.filter(g => sqState(g) === 'todo').reduce((t, g) => t + g.n, 0);
  const list = all.filter(g => sqState(g) === SQ.tab).sort((a, b) => b.n - a.n), lim = 20 + SQ.more;
  const tab = (k, l) => `<a class="${SQ.tab === k ? 'on' : ''}" data-tab="${k}">${l} ${cnt[k].toLocaleString(LANG)}</a>`;
  const yrs = g => g.y0.slice(0, 4) === g.y1.slice(0, 4) ? g.y0.slice(0, 4) : g.y0.slice(0, 4) + '–' + g.y1.slice(0, 4);
  const top = new Map(); for (const x of all) if (x.cands[0]) (top.get(x.cands[0].p) || top.set(x.cands[0].p, []).get(x.cands[0].p)).push(x.title);   // one address the best match for several shops: a shopping centre
  const card = g => {
    const c = g.cands[0], cn = c && placeName(c.p), others = c ? (top.get(c.p) || []).filter(t => t !== g.title) : [], addr = c && !others.length && sqAddr(cn, g.k), many = g.named.length >= 2 && g.named.some(a => g.named.some(b => hav(S.places.get(a).ll, S.places.get(b).ll) > 1500));
    const st = sqState(g), s = S.shopGeo?.[g.k];
    let ev, btns;
    if (st === 'done') { ev = `Placed${s.name ? ' at ' + esc(s.name) : ''}. Its purchases are linked to your visits there, or shown at that spot on days without one.`; btns = `<button data-act="map">Move…</button><button data-act="many">Several branches…</button><button data-act="none">Not a place</button>`; }
    else if (st === 'none') { ev = 'Marked as not a place: online, a bill or a person.'; btns = `<button data-act="undo">It is a place</button>`; }
    else if (st === 'many') { ev = `Several branches${s.branches?.length ? ': ' + s.branches.map(p => esc(placeName(p))).join(', ') : ''}. Each purchase goes to the branch you were at, or passed, that day.`; btns = `<button class="primary" data-act="many">Branches…</button><button data-act="undo">One place after all</button>`; }
    else if (c) { ev = `On ${Math.round(c.share * 100)} % of the days you paid ${esc(g.title)} you were at <b>${esc(cn)}</b>, ${c.lift >= 10 ? Math.round(c.lift) : c.lift.toFixed(1)}× more often than usual.${addr ? ' Google only knows it by its address.' : others.length && sqAddr(cn, g.k) ? ` It's also where you paid ${others.slice(0, 3).map(esc).join(', ')}${others.length > 3 ? ' and more' : ''}: probably a shopping centre, so it keeps its name.` : ''}${g.cands.length > 1 ? ` <span class="mute">Also: ${g.cands.slice(1).map(o => esc(placeName(o.p)) + ' ' + Math.round(o.share * 100) + ' %').join(', ')}.</span>` : ''}`;
      btns = `<button class="primary" data-act="take" data-p="${esc(c.p)}" data-ren="${addr ? 1 : ''}">${addr ? `Rename to ${esc(g.title)} and place here` : `It's ${esc(cn)}`}</button><button data-act="map">Another place…</button>${many ? '<button data-act="many">Several branches…</button>' : ''}<button data-act="none">Not a place</button>`; }
    else if (sqPerson(g)) { ev = 'Looks like payments to a person, with no pattern in where you were.'; btns = `<button class="primary" data-act="none">Not a place</button><button data-act="map">Place on map…</button>`; }
    else { ev = !g.open ? 'All on days without a timeline. Place the shop once and every purchase goes to that spot.' : many ? `You've been at ${g.named.length} places with this name. If they're branches, each purchase can go to the one you were at that day.` : 'No visit stands out on those days: Google may never have seen you stop. Place the shop once and every purchase goes to that spot.';
      btns = `<button class="primary" data-act="${many ? 'many' : 'map'}">${many ? 'Several branches…' : 'Place on map…'}</button>${many ? '<button data-act="map">One place…</button>' : ''}<button data-act="none">Not a place</button>`; }
    const pts = [...g.cands.map(o => o.p), ...(st === 'todo' && !c ? g.named : [])].filter((p, i, a) => a.indexOf(p) === i && S.places.get(p)?.ll).slice(0, 8);
    return `<div class="sqC" data-k="${esc(g.k)}"><div><div class="sqT"><b>${esc(g.title)}</b> <span class="mute">· ${g.n.toLocaleString(LANG)} purchase${g.n > 1 ? 's' : ''} · ${yrs(g)} · ${Math.round(g.kr).toLocaleString(LANG)} kr</span></div>
      <p class="sqE">${ev}</p><div class="btns">${btns}</div></div><div class="sqM" data-pts="${esc(JSON.stringify(pts.map(p => [S.places.get(p).ll, placeName(p), p === c?.p ? 1 : 0])))}"></div></div>`; };
  el.innerHTML = `<h2>Place your shops</h2>
    <p class="mute"><small>${tot.toLocaleString(LANG)} purchases still without a place, from ${cnt.todo.toLocaleString(LANG)} shops. One decision places all of a shop's purchases: they're linked to your visits there, and stops in your GPS track near it become visits. Biggest first.</small></p>
    <div class="wknav">${tab('todo', 'To place')}${tab('many', 'Several branches')}${tab('none', 'Not a place')}${tab('done', 'Placed')}<span class="phSp"></span><a data-act="refresh">Refresh</a></div>
    ${list.slice(0, lim).map(card).join('') || '<p class="mute">Nothing here.</p>'}
    ${list.length > lim ? `<p><button data-act="more">Show more (${list.length - lim} left)</button></p>` : ''}`;
  // small maps, drawn as they come into view
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); const pts = JSON.parse(e.target.dataset.pts || '[]');
    if (!pts.length) { e.target.innerHTML = '<span class="mute"><small>no place to show</small></span>'; continue; }
    const acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#2563eb';
    const m = L.map(e.target, {zoomControl: false, attributionControl: false, dragging: true, scrollWheelZoom: false}); tiles().addTo(m);
    for (const [ll, n, hit] of pts) L.circleMarker(ll, {radius: hit ? 8 : 5, color: hit ? acc : '#888', weight: 2, fillOpacity: hit ? .8 : .4}).bindTooltip(esc(n)).addTo(m);
    pts.length > 1 ? m.fitBounds(pts.map(x => x[0]), {padding: [18, 18], maxZoom: 15}) : m.setView(pts[0][0], 15); } }, {rootMargin: '300px'});
  $$('.sqM', el).forEach(x => io.observe(x));
  el.onclick = async e => {
    const t = e.target.closest('[data-tab]'); if (t) { SQ.tab = t.dataset.tab; SQ.more = 0; return renderPlaceShops(); }
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'refresh') return renderPlaceShops(true);
    if (b.dataset.act === 'more') { SQ.more += 20; return renderPlaceShops(); }
    const g = SQ.data.find(x => x.k === b.closest('[data-k]')?.dataset.k); if (!g) return;
    const its = () => [...S.items.values()].filter(o => o.kind === 'transaction' && sqKey(o) === g.k);
    const saveMeta = async () => { geoKeyCache.clear(); await dbPut('meta', S.shopGeo, 'shopGeo'); indexItems(); };
    switch (b.dataset.act) {
      case 'take': { const p = S.places.get(b.dataset.p); if (!p?.ll) return;
        if (b.dataset.ren) { p.name = g.title; await dbPut('places', p); nameCatCache.clear(); computeEff(); }
        b.disabled = true; b.textContent = 'Placing…';
        const [msg] = await saveShopGeo({title: g.title, key: g.k, pick: p.ll}); const n = await applyGeo(o => geoKeyFor(o.title) === g.k);
        toast(`${b.dataset.ren ? `Renamed to ${g.title} · ` : ''}${msg}${n ? ` · ${n} purchase${n > 1 ? 's' : ''} linked to visits` : ''}`, 6000); return renderPlaceShops(); }
      case 'map': return openGeoPicker({title: g.title, key: g.k, n: g.n, near: g.cands.map(o => S.places.get(o.p)?.ll).filter(Boolean)});
      case 'none': S.shopGeo[g.k] = {none: true}; await saveMeta(); toast(`${g.title}: not a place`); return renderPlaceShops();
      case 'undo': { const r = S.shopGeo[g.k]; if (r?.many) await sqBranchUndo(g); delete S.shopGeo[g.k]; await saveMeta(); return renderPlaceShops(); }
      case 'many': return sqBranches(g);
    }
  };
}
// a chain: you tick its branches once; each purchase then goes to the branch you were at that day, or the one your track passed closest
function sqBranches(g) {
  const cur = new Set(S.shopGeo?.[g.k]?.branches || []), opts = [...new Set([...g.cands.map(o => o.p), ...g.named, ...cur])].filter(p => S.places.get(p)?.ll);
  modal(`<h2>Branches of “${esc(g.title)}”</h2><p class="mute"><small>Tick the places that are ${esc(g.title)}. Each purchase goes to the branch you visited that day; with no visit, to one your GPS track passed within ${SQ_PASS} m. A branch missing here: find it on the map with “Place on map” for a single purchase.</small></p>
    <div class="sqBr">${opts.map(p => `<label class="chk"><input type="checkbox" value="${esc(p)}" ${cur.has(p) || (!cur.size && shopKey(placeName(p)).startsWith(g.k.split(' ')[0])) ? 'checked' : ''}> ${esc(placeName(p))} <span class="mute"><small>${esc(S.places.get(p).g?.street || '')} · ${(S.places.get(p).days?.length || 0)} days</small></span></label>`).join('') || '<p class="mute">No places with this name yet.</p>'}</div>
    <div class="btns"><button class="primary" id="sbGo">Save and place purchases</button><button id="sbNo">Cancel</button></div>`, b => {
    $('#sbNo', b).onclick = closeModal;
    $('#sbGo', b).onclick = async () => { const br = $$('input:checked', b).map(x => x.value); if (!br.length) return toast('Tick at least one branch');
      $('#sbGo', b).disabled = true; $('#sbGo', b).textContent = 'Placing…';
      if (S.shopGeo[g.k]?.ll) await unplaceGeo(o => o.llSrc !== 'manual' && geoKeyFor(o.title) === g.k);
      S.shopGeo[g.k] = {many: true, branches: br, name: ''}; geoKeyCache.clear(); await dbPut('meta', S.shopGeo, 'shopGeo');
      const r = await sqBranchApply(g); indexItems(); closeModal(); toast(`${g.title}: ${r.link} linked to a branch visit${r.pass ? ` · ${r.pass} placed at a branch your track passed` : ''}${r.left ? ` · ${r.left} left` : ''}`, 7000); renderPlaceShops(); };
  });
}
const SQ_PASS = 300;
async function sqBranchApply(g) {
  const br = (S.shopGeo[g.k]?.branches || []).map(p => S.places.get(p)).filter(p => p?.ll), r = {link: 0, pass: 0, left: 0};
  for (const it of [...S.items.values()].filter(o => o.kind === 'transaction' && sqKey(o) === g.k && !o.pid && o.link !== 'none' && !(o.llSrc === 'manual' && o.ll))) {
    const rec = await dbGet('days', it.day); if (!rec) { r.left++; continue; }
    const vis = dayVisitsOf(rec), v = vis.find(v => br.some(p => rootOf(v.pid) === rootOf(p.id) || (S.places.get(v.pid)?.ll && hav(S.places.get(v.pid).ll, p.ll) <= GEO_R)));
    if (v) { linkItem(it, rootOf(v.pid), 'geo', vis); it.linkWhy = `a branch of ${g.title} you were at that day`; it.updated = Date.now(); await dbPut('items', it); r.link++; continue; }
    let best = null; for (const p of br) for (const q of rec.p || []) { const d = hav([q[0], q[1]], p.ll); if (d <= SQ_PASS && (!best || d < best.d)) best = {p, d}; }
    if (best) { it.ll = best.p.ll; it.llSrc = 'manual'; it.brOf = g.k; it.updated = Date.now(); await dbPut('items', it); r.pass++; } else r.left++;
  }
  if (r.pass) await applyGeo(o => o.brOf === g.k);
  return r;
}
async function sqBranchUndo(g) {   // back to one place: the purchases placed from the branches lose that spot
  await unplaceGeo(o => o.brOf === g.k);
  for (const it of S.items.values()) if (it.brOf === g.k) { if (it.llSrc === 'manual') { it.ll = null; it.llSrc = null; } delete it.brOf; await dbPut('items', it); }
  for (const it of S.items.values()) if (it.kind === 'transaction' && sqKey(it) === g.k && it.link === 'geo' && /a branch of/.test(it.linkWhy || '')) { unlinkItem(it); delete it.link; await dbPut('items', it); }
}

function renderYouTube(arg) {
  const el = $('#v-youtube');
  if (!YT.rows?.length) { el.innerHTML = `<h2>YouTube</h2><p class="mute">No YouTube history yet. Put the watch history from a Google Takeout (YouTube → history → watch history, HTML or JSON) in the Dropbox Inbox, or choose it on the Data page.</p>`; return; }
  const I = ytInsights(), Y = arg && I.years.find(o => o.y === arg), pct = x => Math.round(x * 100) + '%';
  const tBar = o => `<div class="ytst">${YT_TOPICS.map(t => (o.topics[t[0]] || 0) >= .005 ? `<i style="width:${(o.topics[t[0]] * 100).toFixed(1)}%;background:${t[2]}" title="${esc(t[1])} ${pct(o.topics[t[0]])}"></i>` : '').join('')}<i class="oth" style="flex:1" title="Other topics ${pct(o.topics.other || 0)}"></i></div>`;
  const legend = `<div class="ytkey">${YT_TOPICS.map(t => `<span><i style="background:${t[2]}"></i>${esc(t[1])}</span>`).join('')}<span><i class="oth"></i>Other topics</span></div>`;
  const hourRow = o => { const mx = Math.max(...I.years.flatMap(x => x.hours)); return `<div class="ythr"><a href="#/youtube/${o.y}">${o.y}</a>${o.hours.map((h, i) => `<i style="opacity:${(0.06 + .94 * h / mx).toFixed(2)}" title="${pad(i)}:00 · ${pct(h)}"></i>`).join('')}</div>`; };
  const hourHead = `<div class="ythr ythd"><span></span>${[...Array(24)].map((_, i) => `<span>${i % 6 === 0 ? i : ''}</span>`).join('')}</div>`;
  const nav = `<div class="wknav"><a href="#/youtube" class="${Y ? '' : 'on'}">All years</a>${I.years.map(o => `<a href="#/youtube/${o.y}" class="${Y === o ? 'on' : ''}">${o.y}</a>`).join('')}</div>`;
  if (!Y) {
    const sh = I.shifts.slice().sort((a, b) => a.y < b.y ? -1 : a.y > b.y ? 1 : b.size - a.size), byYs = [...new Set(sh.map(s => s.y))];
    const favs = I.years.map(o => [o.y, o.ch[0]?.[0]]).filter(x => x[1]);
    el.innerHTML = `<h2>YouTube over the years</h2>
      <p class="mute"><small>${YT.rows.length.toLocaleString(LANG)} videos from ${esc(fmtDay(S.ytInfo.first.slice(0, 10), {day: 'numeric', month: 'short', year: 'numeric'}))} to ${esc(fmtDay(S.ytInfo.last.slice(0, 10), {day: 'numeric', month: 'short', year: 'numeric'}))}, from your Google Takeout. Topics come from words in titles and channel names; about ${pct(YT.rows.filter(r => ytTopicOf().get(r) === 'other').length / YT.rows.length)} fit none of them.</small></p>
      ${nav}
      <div class="card"><h3>Topics by year</h3>${I.years.map(o => `<div class="ytyr"><a href="#/youtube/${o.y}">${o.y}</a>${tBar(o)}<span class="mute">${o.n.toLocaleString(LANG)}</span></div>`).join('')}${legend}</div>
      <div class="card"><h3>Shifts</h3><p class="mute"><small>Each full year against the year before. ${I.full.length < I.years.length ? `${I.years.filter(o => !I.full.includes(o)).map(o => o.y).join(' and ')} ${I.years.length - I.full.length > 1 ? 'are' : 'is'} left out: fewer than ten months.` : ''}</small></p>
        ${byYs.length ? `<ol class="wkshifts">${byYs.map(y => `<li><a href="#/youtube/${y}"><b>${y}</b></a><span>${sh.filter(s => s.y === y).map(s => esc(s.text)).join(' · ')}</span></li>`).join('')}</ol>` : '<p class="mute">No large shifts.</p>'}
        ${I.same.length ? `<p><b>What hasn't changed:</b> ${I.same.map(esc).join('; ')}.</p>` : ''}</div>
      <div class="card"><h3>Words of the year</h3><p class="mute"><small>Words in titles that year far more than in other years.</small></p>${I.years.map(o => `<div class="ytw"><a href="#/youtube/${o.y}">${o.y}</a><span>${o.words.slice(0, 8).map(esc).join(', ') || '–'}</span></div>`).join('')}</div>
      <div class="card"><h3>Channels</h3>
        <p><b>${I.along.length}</b> channel${I.along.length === 1 ? '' : 's'} you watched in ${I.years.length - 1} or all ${I.years.length} years${I.along.length ? ': ' + I.along.slice(0, 12).map(esc).join(', ') + (I.along.length > 12 ? '…' : '') : ''}.</p>
        <div class="ytw"><span class="mute">New</span><span>Share of each year's views from channels new to you that year: ${I.years.slice(1).map(o => `${o.y} ${pct(o.newShare)}`).join(' · ')}</span></div>
        <div class="ytw"><span class="mute">Top</span><span>${favs.map(([y, c]) => `${y} ${esc(c)}`).join(' · ')}</span></div></div>
      <div class="card"><h3>When you watch</h3><p class="mute"><small>Share of each year's videos by hour of day; darker is more.</small></p>${hourHead}${I.years.map(hourRow).join('')}
        <div class="gtiles">${I.years.map(o => `<div><b>${Math.round(o.perDay)}</b><span>${o.y}: videos a day you watched · ${pct(o.eve)} evenings · ${pct(o.wkend)} weekends</span></div>`).join('')}</div></div>`;
    return;
  }
  const avg = {}; for (const t of YT_TOPICS) avg[t[0]] = I.years.reduce((s, o) => s + (o.topics[t[0]] || 0), 0) / I.years.length;
  const newCh = [...new Set(Y.l.map(r => r[3]).filter(c => c && I.firstY.get(c) === Y.y))].map(c => [c, Y.l.filter(r => r[3] === c).length]).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const mmax = Math.max(1, ...Y.months), cmax = Y.ch[0]?.[1] || 1, ysh = I.shifts.filter(s => s.y === Y.y);
  el.innerHTML = `<h2>YouTube in ${Y.y}</h2>${nav}
    <div class="gtiles"><div><b>${Y.n.toLocaleString(LANG)}</b><span>videos on ${Y.days} days</span></div><div><b>${Y.median}</b><span>on a typical day</span></div><div><b>${pct(Y.eve)}</b><span>in the evening</span></div><div><b>${pct(Y.newShare)}</b><span>from channels new to you</span></div></div>
    ${ysh.length ? `<div class="card"><h3>Shifts from ${+Y.y - 1}</h3><p>${ysh.map(s => esc(s.text)).join(' · ')}</p></div>` : ''}
    <div class="card"><h3>Month by month</h3><div class="wkbars">${Y.months.map((n, i) => `<div title="${MON[i]} ${n}"><i style="height:${(n / mmax * 100).toFixed(1)}%"></i><small>${MON[i].slice(0, 1)}</small></div>`).join('')}</div></div>
    <div class="card"><h3>Topics</h3>${tBar(Y)}${YT_TOPICS.filter(t => (Y.topics[t[0]] || 0) >= .01).map(t => `<div class="grow"><span>${esc(t[1])}</span><div class="gbar"><i style="width:${(Y.topics[t[0]] * 100).toFixed(1)}%;background:${t[2]}"></i></div><span class="r">${pct(Y.topics[t[0]])} <small class="mute">· usually ${pct(avg[t[0]])}</small></span></div>`).join('')}</div>
    <div class="card"><h3>Channels</h3>${Y.ch.map(([c, n]) => `<div class="grow"><span>${esc(c)}</span><div class="gbar"><i style="width:${(n / cmax * 100).toFixed(1)}%;background:#D85A30"></i></div><span class="r">${n}</span></div>`).join('')}
      ${newCh.length ? `<p class="mute"><small>New to you this year: ${newCh.map(([c, n]) => `${esc(c)} (${n})`).join(', ')}</small></p>` : ''}</div>
    <div class="card"><h3>Words of ${Y.y}</h3><p>${Y.words.map(esc).join(', ') || '–'}</p></div>
    <div class="card"><h3>When you watched</h3>${hourHead}${hourRow(Y)}</div>`;
}
// ---- Browsing over the months. Topics come from general site names (nothing of yours in here).
const WEB_TOPICS = [
  ['mail', 'Mail', '#378ADD', /^mail\.google\.|outlook\.|(^|\.)kivra\.|mail\.yahoo/],
  ['search', 'Searching', '#888780', /^google\.[a-z.]+$|(^|\.)bing\.com$|duckduckgo/],
  ['music', 'Music and records', '#7F77DD', /discogs|setlist|bandcamp|whosampled|(^|\.)hhv\.|(^|\.)ra\.co$|last\.fm|musicbrainz|allmusic|spotify|tidal|soundcloud|juno\.co|boomkat|rateyourmusic|songkick|genius\.com|recordmania|bengans|waxtrax|lighthouserecords|soundiiz|hifiklubben|referenceaudio/],
  ['ref', 'Wikipedia and reference', '#1D9E75', /wikipedia|wikidata|wiktionary|korsord|krysslexikon|kryssakuten|synonymer|translate\.|ordbok|britannica|archive\.org|color-name|kalender|digitaltmuseum/],
  ['news', 'News', '#D85A30', /(^|\.)svt\.se|expressen|(^|\.)dn\.se|(^|\.)svd\.se|aftonbladet|(^|\.)vlt\.se|dagensps|(^|\.)gp\.se|(^|\.)di\.se|omni\.se|mitti\.se|sverigesradio|bbc\.|nytimes|theguardian|reuters/],
  ['shop', 'Shopping', '#BA7517', /amazon\.|webhallen|(^|\.)ica\.se|willys|systembolaget|tradera|blocket|ikea|prisjakt|clasohlson|elgiganten|apotek|paypal|klarna|postnord|fedex|dhl\.|(^|\.)ups\.com|nordiskagalleriet|dyrgripen|hembiobutiken/],
  ['social', 'Social and video', '#D4537E', /instagram|facebook|youtube|reddit|twitter|(^|\.)x\.com$|threads\.net|tiktok|flickr|vimeo/],
  ['people', 'People and family history', '#854F0B', /ancestry|ratsit|eniro|hitta\.se|merinfo|myheritage|familysearch|arkivdigital|riksarkivet|(^|\.)raa\.se|geni\.com/],
  ['maps', 'Maps and places', '#639922', /esri|arcgis|(^|\.)maps\.|lantmateriet|marinetraffic|openstreetmap|firms\./],
  ['travel', 'Travel and events', '#0F6E56', /booking\.com|bahn\.|(^|\.)sj\.se|(^|\.)sas\.se|airbnb|scandichotels|hotels\.com|flygresor|skyscanner|norwegian|ryanair|billetto|tickster|livenation|ticketmaster/],
  ['ai', 'AI tools', '#5DCAA5', /chatgpt|openai|gemini\.google|claude\.ai|anthropic|midjourney|perplexity/],
  ['tech', 'Tech and tools', '#5F5E5A', /github|dropbox|adobe|docs\.google|drive\.google|apple\.com|microsoft|stackoverflow/]];
const webTopicOf = h => { for (const t of WEB_TOPICS) if (t[3].test(h)) return t[0]; return 'other'; };
const WEB_KEEP_SUB = /^(mail|maps|translate|docs|drive|gemini|sora|open|music|news|shop)\./;
const webSiteName = h => { h = h.replace(/^(sv|en|de|fr|m|mobile|www\d*)\./, ''); if (WEB_KEEP_SUB.test(h)) return h; const p = h.split('.'), k = p.length >= 3 && /^(co|com|org|net)$/.test(p.at(-2)) ? 3 : 2; return p.slice(-k).join('.'); };
const MONL = m => toDate(m + '-15').toLocaleDateString(LANG, {month: 'short', year: '2-digit', timeZone: 'UTC'});
// a month or a year counts as Chrome when it has at least this many pages that aren't Google searches
const WEB_CHROME_MIN = 100;
function webStats(key, l, firstSite, allW, minW) {
  const days = new Map(), topics = {}, hours = Array(24).fill(0), bySite = new Map(), topSites = {}; let q = 0, wk = 0, nw = 0;
  for (const r of l) {
    const d = r[0].slice(0, 10); days.set(d, (days.get(d) || 0) + 1); const t = webTopicOf(r[1]), s = webSiteName(r[1]);
    topics[t] = (topics[t] || 0) + 1; hours[+r[0].slice(11, 13)]++; if (r[3]) q++;
    const wd = new Date(d + 'T12:00Z').getUTCDay(); if (wd === 0 || wd === 6) wk++;
    if (r[3]) continue;
    bySite.set(s, (bySite.get(s) || 0) + 1); ((topSites[t] ||= new Map()).set(s, (topSites[t].get(s) || 0) + 1)); if (firstSite.get(s) === key.slice(0, firstSite.size ? 7 : 7)) nw++;
  }
  const dv = [...days.values()].sort((a, b) => a - b), pages = l.length - q;
  return {l, n: l.length, pages, q, days: days.size, median: dv[dv.length >> 1] || 0, perDay: l.length / Math.max(1, days.size), qDay: q / Math.max(1, days.size), qShare: q / l.length, wk: wk / l.length,
    chrome: pages >= WEB_CHROME_MIN, newN: nw, topics: Object.fromEntries(Object.entries(topics).map(([k, v]) => [k, v / l.length])),
    topSites: Object.fromEntries(Object.entries(topSites).map(([k, mp]) => [k, [...mp].sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0])])),
    hours: hours.map(k => k / l.length), sites: [...bySite].sort((a, b) => b[1] - a[1]),
    words: ytWords(l.filter(r => r[3]).map(r => [0, 0, r[3]]), allW.c, allW.n, minW).slice(0, 10)};
}
function webInsights() {
  if (WEB.ins) return WEB.ins;
  const rows = WEB.rows, byM = new Map(), firstSite = new Map(), siteN = new Map();
  for (const r of rows) { const m = r[0].slice(0, 7); if (!byM.has(m)) byM.set(m, []); byM.get(m).push(r); }
  const ms = [...byM.keys()].sort();
  for (const m of ms) for (const r of byM.get(m)) { if (r[3]) continue; const s = webSiteName(r[1]); if (!firstSite.has(s)) firstSite.set(s, m); siteN.set(s, (siteN.get(s) || 0) + 1); }
  const allW = ytWords(rows.filter(r => r[3]).map(r => [0, 0, r[3]])), firstChrome = ms.find(m => byM.get(m).filter(r => !r[3]).length >= WEB_CHROME_MIN);
  const months = ms.map(m => { const o = webStats(m, byM.get(m), firstSite, allW, 4); o.m = o.key = m;
    o.newSites = m === firstChrome ? [] : [...o.sites].filter(([s]) => firstSite.get(s) === m).sort((a, b) => b[1] - a[1]).slice(0, 8);
    o.newShare = o.pages ? o.newSites.length && m !== firstChrome ? o.sites.filter(([s]) => firstSite.get(s) === m).reduce((t, x) => t + x[1], 0) / o.pages : 0 : 0; return o; });
  const ys = [...new Set(ms.map(m => m.slice(0, 4)))];
  const years = ys.map(y => { const mm = months.filter(o => o.m.startsWith(y)), o = webStats(y, mm.flatMap(x => x.l), firstSite, allW, 8); o.y = o.key = y; o.months = mm;
    const cm = mm.filter(x => x.chrome); o.chromeFrom = cm[0]?.m; o.chromeTo = cm.at(-1)?.m; o.chromeN = cm.length; return o; });
  const pct = x => Math.round(x * 100) + '%', TL = Object.fromEntries(WEB_TOPICS.map(t => [t[0], t[1]]));
  const topicShifts = (b, prev, key) => { const out = [], avg = f => prev.reduce((t, o) => t + f(o), 0) / prev.length;
    for (const t of WEB_TOPICS.map(t => t[0]).filter(t => t !== 'search')) { const x = avg(o => o.topics[t] || 0), z = b.topics[t] || 0; if (Math.abs(z - x) >= .06 && (z >= 1.8 * x || x >= 1.8 * z)) out.push({[key]: b[key], size: Math.abs(z - x), text: `${TL[t]} ${z > x ? 'up' : 'down'} from ${pct(x)} to ${pct(z)}${z > x && b.topSites[t]?.length ? ` (${b.topSites[t].join(', ')})` : ''}`}); }
    return out; };
  // month shifts: Chrome months against up to three Chrome months before, at most four months back
  const mShifts = [], cms = months.filter(o => o.chrome && o.days >= 10), mIdx = m => +m.slice(0, 4) * 12 + +m.slice(5, 7);
  for (let i = 1; i < cms.length; i++) {
    const b = cms[i], prev = cms.slice(Math.max(0, i - 3), i).filter(o => mIdx(b.m) - mIdx(o.m) <= 4); if (prev.length < 2) continue;
    mShifts.push(...topicShifts(b, prev, 'm'));
    const x = prev.reduce((t, o) => t + o.perDay, 0) / prev.length; if (Math.abs(b.perDay / x - 1) >= .35) mShifts.push({m: b.m, size: Math.abs(b.perDay / x - 1) / 8, text: `Pages a day ${b.perDay > x ? 'up' : 'down'} from ${Math.round(x)} to ${Math.round(b.perDay)}`});
  }
  // year shifts: searches a day between whole years; topics only between years with Chrome most of the year
  const yShifts = [], whole = years.filter(o => o.days >= 150);
  for (let i = 1; i < whole.length; i++) { const a = whole[i - 1], b = whole[i]; if (Math.abs(b.qDay / a.qDay - 1) >= .3) yShifts.push({y: b.y, size: Math.abs(b.qDay / a.qDay - 1) / 4, text: `Searches a day ${b.qDay > a.qDay ? 'up' : 'down'} from ${a.qDay.toFixed(1)} to ${b.qDay.toFixed(1)}`}); }
  const cys = years.filter(o => o.chromeN >= 6);
  for (let i = 1; i < cys.length; i++) yShifts.push(...topicShifts(cys[i], [cys[i - 1]], 'y').map(s => ({...s, text: s.text + ` against ${cys[i - 1].y}`})));
  const tot = {}; for (const r of rows) { const t = webTopicOf(r[1]); tot[t] = (tot[t] || 0) + 1; }
  return WEB.ins = {months, years, mShifts, yShifts, firstSite, sites: [...siteN].sort((a, b) => b[1] - a[1]), tot: Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, v / rows.length]))};
}
function renderBrowsing(arg) {
  const el = $('#v-browsing');
  if (!WEB.rows?.length) { el.innerHTML = `<h2>Browsing</h2><p class="mute">No browsing history yet. Put Chrome's history from a Google Takeout (Chrome → History.json) in the Dropbox Inbox.</p>`; return; }
  const I = webInsights(), pct = x => Math.round(x * 100) + '%', num = n => n.toLocaleString(LANG), qOn = webQ();
  const M = /^\d{4}-\d\d$/.test(arg || '') && I.months.find(o => o.m === arg), Y = M ? I.years.find(o => o.y === M.m.slice(0, 4)) : /^\d{4}$/.test(arg || '') && I.years.find(o => o.y === arg);
  const tBar = o => `<div class="ytst">${WEB_TOPICS.map(t => (o.topics[t[0]] || 0) >= .005 ? `<i style="width:${(o.topics[t[0]] * 100).toFixed(1)}%;background:${t[2]}" title="${esc(t[1])} ${pct(o.topics[t[0]])}"></i>` : '').join('')}<i class="oth" style="flex:1" title="Other ${pct(o.topics.other || 0)}"></i></div>`;
  const legend = `<div class="ytkey">${WEB_TOPICS.map(t => `<span><i style="background:${t[2]}"></i>${esc(t[1])}</span>`).join('')}<span><i class="oth"></i>Other</span></div>`;
  const hourHead = `<div class="ythr ythd"><span></span>${[...Array(24)].map((_, i) => `<span>${i % 6 === 0 ? i : ''}</span>`).join('')}</div>`;
  const hourRows = (list, lab, href) => { const mx = Math.max(...list.flatMap(x => x.hours)); return list.map(o => `<div class="ythr"><a href="${href(o)}">${esc(lab(o))}</a>${o.hours.map((h, i) => `<i style="opacity:${(0.06 + .94 * h / mx).toFixed(2)}" title="${pad(i)}:00 · ${pct(h)}"></i>`).join('')}</div>`).join(''); };
  const siteRows = (list, k) => { const top = list[0]?.[1] || 1; return list.slice(0, k).map(([s, n]) => `<div class="grow"><span>${esc(s)}</span><div class="gbar"><i style="width:${(n / top * 100).toFixed(1)}%;background:#D85A30"></i></div><span class="r">${num(n)}</span></div>`).join(''); };
  const buysIn = pre => [...S.items.values()].filter(i => i.kind === 'transaction' && (i.day || i.t.slice(0, 10)) >= S.webInfo.first.slice(0, 10) && (!pre || (i.day || i.t).startsWith(pre))).map(i => [i, webBuy(i)]).filter(x => x[1]).sort((a, b) => a[1].t1 < b[1].t1 ? 1 : -1);
  const buyCard = pre => { const b = buysIn(pre); return b.length ? `<div class="card"><h3>Bought online</h3><p class="mute"><small>Purchases found on a site you visited that day or up to two days before.</small></p><ol class="wkshifts">${b.slice(0, 30).map(([i, x]) => `<li><a href="#/day/${x.t1.slice(0, 10)}"><b>${esc(shortDay(x.t1.slice(0, 10)))}${pre && pre.length === 7 ? '' : ' ' + x.t1.slice(0, 4)}</b></a><span>${esc(nm(i))} ${esc(i.meta?.Amount || '')} · ${esc(x.host)}${x.title ? ` · “${esc(x.title)}”` : ''}</span></li>`).join('')}</ol></div>` : ''; };
  const shiftList = (list, key, lab, href) => { const ks = [...new Set(list.map(s => s[key]))].sort(); return ks.length ? `<ol class="wkshifts">${ks.map(k => `<li><a href="${href(k)}"><b>${esc(lab(k))}</b></a><span>${list.filter(s => s[key] === k).sort((a, b) => b.size - a.size).map(s => esc(s.text)).join(' · ')}</span></li>`).join('')}</ol>` : '<p class="mute">No large shifts.</p>'; };
  const cover = o => !o.chromeN ? 'searches only' : o.chromeN >= 11 ? 'Chrome' : (+o.chromeTo.slice(5) - +o.chromeFrom.slice(5) + 1 !== o.chromeN) ? `Chrome ${o.chromeN} months` : `Chrome ${MON[+o.chromeFrom.slice(5) - 1].slice(0, 3)}${o.chromeTo !== o.chromeFrom ? '–' + MON[+o.chromeTo.slice(5) - 1].slice(0, 3) : ''}`;
  const yNav = `<div class="wknav"><a href="#/browsing" class="${Y ? '' : 'on'}">All years</a>${I.years.map(o => `<a href="#/browsing/${o.y}" class="${Y === o ? 'on' : ''}">${o.y}</a>`).join('')}</div>`;
  const tiles = o => `<div class="gtiles"><div><b>${num(o.q)}</b><span>Google searches on ${num(o.days)} days</span></div><div><b>${o.qDay.toFixed(1)}</b><span>searches a day you searched</span></div>${o.pages ? `<div><b>${num(o.pages)}</b><span>Chrome pages</span></div><div><b>${pct(o.wk)}</b><span>on weekends</span></div>` : ''}</div>`;
  if (!Y) {
    const qmax = Math.max(...I.years.map(o => o.q)), pmax = Math.max(1, ...I.years.map(o => o.pages)), all = I.years.reduce((t, o) => ({q: t.q + o.q, pages: t.pages + o.pages, days: t.days + o.days}), {q: 0, pages: 0, days: 0});
    el.innerHTML = `<h2>Browsing</h2>
      <p class="mute"><small>${num(WEB.rows.length)} searches and pages from ${esc(fmtDay(S.webInfo.first.slice(0, 10), {day: 'numeric', month: 'short', year: 'numeric'}))} to ${esc(fmtDay(S.webInfo.last.slice(0, 10), {day: 'numeric', month: 'short', year: 'numeric'}))}. Searches come from Google, pages from Chrome, which Google keeps for about a year: some years have searches only.</small></p>
      ${yNav}
      <div class="gtiles"><div><b>${num(all.q)}</b><span>Google searches</span></div><div><b>${num(all.pages)}</b><span>Chrome pages</span></div><div><b>${I.years.length}</b><span>years</span></div><div><b>${num(all.days)}</b><span>days</span></div></div>
      <div class="card"><h3>Year by year</h3><p class="mute"><small>Searches in grey, Chrome pages in purple, each against its busiest year.</small></p>
        ${I.years.map(o => `<div class="wbyr"><a href="#/browsing/${o.y}">${o.y}</a><div class="gbar"><i style="width:${(o.q / qmax * 100).toFixed(1)}%;background:#888780"></i></div><div class="gbar">${o.pages ? `<i style="width:${(o.pages / pmax * 100).toFixed(1)}%;background:#7F77DD"></i>` : ''}</div><span class="mute">${esc(cover(o))}</span></div>`).join('')}</div>
      <div class="card"><h3>Shifts between years</h3><p class="mute"><small>Searches a day between whole years; topics only between years with Chrome history for six months or more.</small></p>${shiftList(I.yShifts, 'y', y => y, y => '#/browsing/' + y)}</div>
      ${qOn ? `<div class="card"><h3>What you searched for</h3><p class="mute"><small>Words in your Google searches that year far more than in other years.</small></p>${I.years.map(o => `<div class="ytw"><a href="#/browsing/${o.y}">${o.y}</a><span>${o.words.slice(0, 8).map(esc).join(', ') || '–'}</span></div>`).join('')}</div>` : ''}
      <div class="card"><h3>Sites</h3>${siteRows(I.sites, 12)}<p class="mute"><small>${num(I.sites.length)} sites in Chrome history; Google searches not counted here.</small></p></div>
      ${buyCard('')}
      <div class="card"><h3>When you browse</h3><p class="mute"><small>Share of each year's searches and pages by hour of day; darker is more.</small></p>${hourHead}${hourRows(I.years, o => o.y, o => '#/browsing/' + o.y)}</div>`;
    return;
  }
  const mNav = `<div class="wknav"><a href="#/browsing/${Y.y}" class="${M ? '' : 'on'}">All of ${Y.y}</a>${Y.months.map(o => `<a href="#/browsing/${o.m}" class="${M === o ? 'on' : ''}">${esc(MON[+o.m.slice(5) - 1].slice(0, 3))}</a>`).join('')}</div>`;
  const mLab = o => MON[+o.m.slice(5) - 1].slice(0, 3);
  if (!M) {
    const ysh = I.yShifts.filter(s => s.y === Y.y), msh = I.mShifts.filter(s => s.m.startsWith(Y.y)), mmax = Math.max(1, ...Y.months.map(o => o.n));
    el.innerHTML = `<h2>Browsing in ${Y.y}</h2>${yNav}${mNav}
      <p class="mute"><small>${esc(cover(Y)[0].toUpperCase() + cover(Y).slice(1))}${Y.chromeN && Y.chromeN < 11 ? ': Chrome history for part of the year' : ''}.</small></p>
      ${tiles(Y)}
      ${ysh.length || msh.length ? `<div class="card"><h3>Shifts</h3>${ysh.length ? `<p>${ysh.map(s => esc(s.text)).join(' · ')}</p>` : ''}${msh.length ? shiftList(msh, 'm', m => mLab({m}), m => '#/browsing/' + m) : ''}</div>` : ''}
      ${Y.chromeN ? `<div class="card"><h3>Topics by month</h3>${Y.months.map(o => `<div class="ytyr"><a href="#/browsing/${o.m}">${esc(mLab(o))}</a>${tBar(o)}<span class="mute">${num(o.n)}</span></div>`).join('')}${legend}</div>`
        : `<div class="card"><h3>Searches by month</h3><div class="wkbars">${[...Array(12)].map((_, i) => { const o = Y.months.find(x => +x.m.slice(5) === i + 1); return `<div title="${MON[i]} ${o?.q || 0}"><i style="height:${((o?.n || 0) / mmax * 100).toFixed(1)}%"></i><small>${MON[i].slice(0, 1)}</small></div>`; }).join('')}</div></div>`}
      ${qOn ? `<div class="card"><h3>What you searched for</h3><p class="mute"><small>The words of the year, then of each month.</small></p><p>${Y.words.map(esc).join(', ') || '–'}</p>${Y.months.map(o => `<div class="ytw"><a href="#/browsing/${o.m}">${esc(mLab(o))}</a><span>${o.words.slice(0, 8).map(esc).join(', ') || '–'}</span></div>`).join('')}</div>` : ''}
      ${Y.pages ? `<div class="card"><h3>Sites</h3>${siteRows(Y.sites, 12)}</div>` : ''}
      ${buyCard(Y.y)}
      <div class="card"><h3>When you browsed</h3>${hourHead}${hourRows(Y.months, mLab, o => '#/browsing/' + o.m)}</div>`;
    return;
  }
  const avg = {}; for (const t of WEB_TOPICS) avg[t[0]] = I.tot[t[0]] || 0;
  const msh = I.mShifts.filter(s => s.m === M.m), dayN = new Map(); for (const r of M.l) dayN.set(r[0].slice(0, 10), (dayN.get(r[0].slice(0, 10)) || 0) + 1);
  const [yy, mm] = M.m.split('-').map(Number), nd = new Date(Date.UTC(yy, mm, 0)).getUTCDate(), dmax = Math.max(1, ...dayN.values());
  el.innerHTML = `<h2>Browsing in ${esc(toDate(M.m + '-15').toLocaleDateString(LANG, {month: 'long', year: 'numeric', timeZone: 'UTC'}))}</h2>${yNav}${mNav}
    ${tiles(M)}${M.pages ? `<p class="mute"><small>${pct(M.newShare)} of the month's pages were on sites new to you.</small></p>` : ''}
    ${msh.length ? `<div class="card"><h3>Shifts</h3><p>${msh.map(s => esc(s.text)).join(' · ')}</p></div>` : ''}
    <div class="card"><h3>Day by day</h3><div class="wkbars">${[...Array(nd)].map((_, i) => { const d = `${M.m}-${pad(i + 1)}`, n = dayN.get(d) || 0; return `<div title="${d} · ${n}"><a href="#/day/${d}" style="display:contents"><i style="height:${(n / dmax * 100).toFixed(1)}%"></i></a><small>${(i + 1) % 5 === 0 || !i ? i + 1 : ''}</small></div>`; }).join('')}</div></div>
    ${M.pages ? `<div class="card"><h3>Topics</h3>${tBar(M)}${WEB_TOPICS.filter(t => (M.topics[t[0]] || 0) >= .01).map(t => `<div class="grow"><span>${esc(t[1])}</span><div class="gbar"><i style="width:${(M.topics[t[0]] * 100).toFixed(1)}%;background:${t[2]}"></i></div><span class="r">${pct(M.topics[t[0]])} <small class="mute">· usually ${pct(avg[t[0]])}</small></span></div>`).join('')}</div>
    <div class="card"><h3>Sites</h3>${siteRows(M.sites, 10)}${M.newSites.length ? `<p class="mute"><small>New to you this month: ${M.newSites.map(([s, n]) => `${esc(s)} (${n})`).join(', ')}</small></p>` : ''}</div>` : ''}
    ${qOn && M.words.length ? `<div class="card"><h3>What you searched for</h3><p>${M.words.map(esc).join(', ')}</p></div>` : ''}
    ${buyCard(M.m)}
    <div class="card"><h3>When you browsed</h3>${hourHead}${hourRows([M], mLab, o => '#/browsing/' + o.m)}</div>`;
}
async function renderTrips() {
  const el = $('#v-trips'), by = new Map();
  for (const t of S.trips) await tripPlaces(t);
  for (const t of [...S.trips].sort((a, b) => a.s < b.s ? 1 : -1)) { const y = t.s.slice(0, 4); if (!by.has(y)) by.set(y, []); by.get(y).push(t); }
  el.innerHTML = `<h2>Trips</h2><p class="mute"><small>${S.trips.length} trips away from home, from Google Timeline.</small></p>` + [...by].map(([y, ts]) => `<h3>${y} <span class="mute"><small>· ${ts.length} trip${ts.length > 1 ? 's' : ''}</small></span></h3><ol class="trips">${ts.map(t => {
    const names = S.tripNames.get(t.id) || [];
    return `<li><a href="#/day/${dayOf(t.s)}"><b>${names.length ? esc(names.join(', ')) : esc(fmtDay(dayOf(t.s), {day: 'numeric', month: 'short'}))}</b><div class="mute"><small>${esc(fmtDay(dayOf(t.s), {day: 'numeric', month: 'short'}))}${dayOf(t.e) > dayOf(t.s) ? '–' + esc(fmtDay(dayOf(t.e), {day: 'numeric', month: 'short'})) : ''} · ${fmtDur(t.d ?? minsBetween(t.s, t.e))} · ${t.km.toLocaleString(LANG)} km away</small></div></a></li>`; }).join('')}</ol>`).join('');
}

// ---------------------------------------------------------------- day view
let dMap, dLayer;
function mapFull(on) {
  on ??= !document.documentElement.classList.contains('mapfull');
  document.documentElement.classList.toggle('mapfull', on);
  const b = $('.mapfullbtn'); if (b) { b.textContent = on ? '✕' : '⤢'; b.title = on ? 'Back to the day' : 'Full screen'; b.setAttribute('aria-label', b.title); }
  if (dMap) setTimeout(() => dMap.invalidateSize(), 60);
}
addEventListener('keydown', e => { if (e.key === 'Escape' && document.documentElement.classList.contains('mapfull')) mapFull(false); });
addEventListener('hashchange', () => { if (document.documentElement.classList.contains('mapfull')) mapFull(false); });
function ensureDayMap() {
  if (dMap) return;
  dMap = L.map('dMap', {preferCanvas: true, zoomControl: true});
  new (L.Control.extend({options: {position: 'topright'}, onAdd() {
    const b = L.DomUtil.create('button', 'mapfullbtn'); b.type = 'button'; b.textContent = '⤢'; b.title = 'Full screen'; b.setAttribute('aria-label', 'Full screen');
    L.DomEvent.disableClickPropagation(b); L.DomEvent.on(b, 'click', () => mapFull()); return b; }}))().addTo(dMap);
  tiles().addTo(dMap);
  dLayer = L.layerGroup().addTo(dMap);
  dMap.setView([30, 0], 2);
  // once you zoom or pan, redraws of the same day (lunches learned, roads snapped, weather…) keep your view
  dMap._fitting = false; dMap._userDay = null;
  dMap.on('zoomstart movestart', () => { if (!dMap._fitting) dMap._userDay = S.day; });
}
const tiles = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});

const BILL_GROUPS = [['Housing', /bostad|hyr|(^|\W)el(\W|$)|ellevio|fortum|energi|vatten|birka|sbc|fastighets/i], ['Phone and internet', /telefoni|bredband|tele2|telia|telenor|halebop|comviq|bahnhof|tdc|bredbands/i],
  ['Streaming and music', /tv\/film|streaming|musik|spotify|netflix|hbo|disney|youtube|tidal|viaplay|com hem|boxer|prime video/i],
  ['Software and news', /internettjänst|program|molntjänst|tidskrift|tidning|nyheter|dagbladet|dagens nyheter|adobe|google|chat ?gpt|midjourney|patreon|readly|microsoft/i],
  ['Union and insurance', /fack|försäkring|a-kassa|dik-/i], ['Bank and loans', /bank|lån\b|ränta|resurs|kredit/i]];
const NOPLACE_GROUPS = [['Online shopping', /ebay|tradera|discogs|amazon|bandcamp|klarna|paypal|steam|g2a|cdon|webhallen|zalando|\.com\b|www\./i],
  ['Travel and transport', /kollektivtrafik|lokaltrafik|airbnb|booking|hotel|flyg|resor/i],
  ['Services and fees', /internettjänst|försäkring|avgift|bank|skatt|studie|tidal|spotify|microsoft|google|apple|itunes/i]];
const groupOf = (i, G) => { const t = i.title + ' ' + (i.tags || []).join(' ') + ' ' + (i.meta?.Category || ''); return (G.find(([, re]) => re.test(t)) || ['Other'])[0]; };
// ---- Purchase categories: English, by what you bought. Your Swedish categories stay as they are underneath;
// each maps to one of these (the first rule that fits), and your own choice (it.cat2) always wins.
const TXCATS = {groceries: ['🛒', 'Groceries'], eating: ['🍽', 'Eating out'], alcohol: ['🍷', 'Alcohol'], records: ['💿', 'Records and music'], clothes: ['👕', 'Clothes and shoes'],
  home: ['🛋', 'Home and furniture'], electronics: ['🖥', 'Electronics and photo'], hobbies: ['📚', 'Books, games and hobbies'], culture: ['🎭', 'Culture and outings'],
  health: ['💊', 'Health'], car: ['🚗', 'Car'], travel: ['🚆', 'Travel and transport'], housing: ['🏠', 'Housing'], insurance: ['🛡', 'Insurance'], subscriptions: ['📶', 'Subscriptions'],
  kids: ['🧸', 'Kids'], gifts: ['🎁', 'Gifts and donations'], fees: ['🏦', 'Fees, loans and tax'], cash: ['💵', 'Cash withdrawal'], cardbill: ['💳', 'Card bill'], other: ['📦', 'Other']};
const txCatL = k => TXCATS[k]?.[1] || k, txCatI = k => TXCATS[k]?.[0] || '📦';
// rules on your category (main / sub), in order
const CAT_RULES = [['cash', /kontantuttag|automatuttag/i], ['alcohol', /alkohol/i], ['insurance', /försäkring/i], ['housing', /^bostad/i],
  ['kids', /barnomsorg|\bbarn\b|simskola|skolfoto|leksaker/i], ['gifts', /gåva|present|donation|insamling|minnesstund/i],
  ['fees', /bankavgift|studielån|^lån|\/ ?lån|ränta|skatt$|^skatt|^fack|medlemsavgift|a-kassa|vadslagning|bingo/i],
  ['subscriptions', /telefoni|bredband|streaming|internettjänst|nyheter|papperstidning|tidskrift|tv\/film|molntjänst|program|släktforskning|generativ|patreon|\d{3}-\d{5,}/i],
  ['travel', /kollektivtrafik|taxi|semester|hotell|flyg|hyrbil|resor|resväska|\bpass$|månadskort|reskassa|terminskort/i],
  ['records', /skivor|^musik$|vinyl/i], ['eating', /restaurang|restarurang|^lunch|fika|glass|after work|middag/i], ['groceries', /^livsmedel/i],
  ['clothes', /^kläder|skor|väska|plånbok|solglasögon|klockor|klockservice/i], ['home', /hem\/hushåll|möbler|julgran|konst|garderob|toalett/i],
  ['electronics', /hemelektronik|fotografering|kamera|stativ|digitalisering|^övrigt \/ telefon$/i],
  ['hobbies', /böcker|e-böcker|\bspel\b|pokémon|modeller|pennor|fiskekort|cykel|tradera|annons/i], ['culture', /^kultur|museum|\bbio\b|konsert|teater|\bbad$|nöjen/i],
  ['health', /apotek|^vård|tandläkare|glasögon/i]];
// rules on the shop's name, for "Övrigt" and purchases without a category
const NAME_CAT2 = [['cash', /^(automatuttag|bankomat|uttag)\b/i], ['fees', /bankavgift|handelsbanken finans|ikano|klarna|sparbanksgiro|resurs bank|santander/i], ['subscriptions', /kontantkort|patreon/i],
  ['culture', /videomix|video ?town|gröna lund|liseberg|skansen|cinema/i], ['health', /viktväktarna|friskis|gym\b/i], ['groceries', /\bica\b|hemk[oö]p|coop|willys|lidl|city ?gross|mathem|netto\b|pressbyrån|7-?eleven|rix mix/i], ['alcohol', /systembolag/i], ['health', /apotek|optik|synsam|specsavers/i],
  ['eating', /restaurang|dunkin|starbucks|pizz|sushi|burger|caf[eé]|bistro|happyorder|kebab|thai|grill|ramen|italienaren|trattoria|bageri|konditori|espresso|kaffe/i],
  ['travel', /lokaltrafik|arlanda ?express|\bsj\b|västtrafik|flixbus|taxi|uber|bolt\b|hotel|airbnb|booking|norwegian|\bsas\b|ryanair/i],
  ['records', /skiv|records|vinyl|discogs|bandcamp|bengans/i], ['hobbies', /bokhandel|bokia|nk-papper|bookbinders|akademibok|adlibris|bokus|panduro|pen store|kreatima|alphaspel|science fiction|lekia|games workshop|hobby/i],
  ['home', /biltema|jula|clas ohlson|bauhaus|ikea|gallerix|byggmax|hornbach|rusta|jysk|hemtex/i], ['kids', /\bbrio\b|briobutiken/i], ['culture', /museum|kaknästornet|biograf|\bbio\b|filmstaden|teater|tickster|ticketmaster/i],
  ['gifts', /greenpeace|unicef|röda korset insamling|läkare utan gränser|wwf/i], ['subscriptions', /spotify|netflix|hbo|disney|youtube|tidal|viaplay|tele2|telia|telenor|halebop|comviq/i]];
const PLACE_CAT2 = {grocery: 'groceries', alcohol: 'alcohol', restaurant: 'eating', cafe: 'eating', fastfood: 'eating', bar: 'eating', records: 'records', clothes: 'clothes',
  furniture: 'home', diy: 'home', electronics: 'electronics', games: 'hobbies', books: 'hobbies', museum: 'culture', cinema: 'culture', theatre: 'culture', music: 'culture', sights: 'culture',
  gallery: 'culture', pharmacy: 'health', dentist: 'health', optician: 'health', health: 'health', photo: 'electronics', art: 'hobbies', watches: 'hobbies', sport: 'culture', hotel: 'travel', airport: 'travel', station: 'travel', fuel: 'car', car: 'car', parking: 'car'};
const catText = it => (it.meta?.Category || '').trim() || (it.tags || []).join(' / ');
const txCatCache = new Map();
// {cat, src: 'you' | 'category' | 'name' | 'place' | 'shop' | 'none', from}
function txCat(it) {
  if (it.cat2 && TXCATS[it.cat2]) return {cat: it.cat2, src: 'you'};
  if (txCatCache.has(it.id)) return txCatCache.get(it.id);
  const cu = S.custByTx?.get(it.id);   // customs and VAT: the group of the order it was for
  if (cu) { const r = cu.order ? {...txCat(cu.order), src: 'customs'} : {cat: TXCATS[cu.r.cat] ? cu.r.cat : 'other', src: 'customs'}; txCatCache.set(it.id, r); return r; }
  let r = null;
  const c = catText(it), tag = (it.tags || [])[0];
  if (CARD_BILL(it)) r = {cat: 'cardbill', src: 'name', from: c};
  else if (isCarTx(it)) r = {cat: 'car', src: c ? 'category' : 'name', from: c};
  else if (tag && tag !== (it.meta?.Category || '').split(' / ')[0] && it.tagBy === 'you') { const m = CAT_RULES.find(([, re]) => re.test(tag)); if (m) r = {cat: m[0], src: 'you', from: tag}; }
  if (!r && c) { const m = CAT_RULES.find(([, re]) => re.test(c)); if (m) r = {cat: m[0], src: 'category', from: c}; }
  if (!r) { const m = NAME_CAT2.find(([, re]) => re.test(it.title || '')); if (m) r = {cat: m[0], src: 'name', from: c}; }
  if (!r) { const pc = it.pid ? placeCatOwn(S.places.get(rootOf(it.pid))) : nameCat(it.title); if (PLACE_CAT2[pc]) r = {cat: PLACE_CAT2[pc], src: 'place', from: c}; }
  if (!r) r = {cat: 'other', src: c ? 'category' : 'none', from: c};
  txCatCache.set(it.id, r); return r;
}
// who it was for, when your categories name one of the people you buy for ("Clothes / T-shirt for Alex", "Phone / Alex"), or you set it.
// The people are your own list (meta 'people', {name: true}; false once removed, so the removal syncs), never part of the code.
const people = () => Object.keys(S.people || {}).filter(n => S.people[n]).sort((a, b) => a.localeCompare(b, LANG));
function forWhoAuto(it) {
  const c = (it.meta?.Category || '') + ' ' + (/^\p{Lu}\p{Ll}+( \p{Lu}\p{Ll}+)?$/u.test(it.title || '') ? it.title : ''); return people().find(n => new RegExp('\\b' + n + 's?\\b', 'i').test(c)) || null;
}
// Four questions sort a purchase, each answered for this one purchase, for every one from its payee, or by Lifelog:
// who pays in the end (you, your employer, someone who pays you back), who it was for, what it was (its box), where it shows.
// The purchase's own answer wins over the payee's; the payee's over Lifelog's guess.
const whoL = () => { const P = people(); return {me: 'Me', ...Object.fromEntries(P.map(n => [n, n])), ...Object.fromEntries(P.map(n => ['gift:' + n, 'Gift for ' + n]))}; };
const whoLabel = v => whoL()[v] || (String(v).startsWith('gift:') ? 'Gift for ' + v.slice(5) : v);
// the Family box: one line for each person, one for gifts to each, and Kids
function setFamilyBox() { const P = people(); BOXES.family.s = P.length ? P.join(P.length === 2 ? ' and ' : ', ') : 'kids and gifts'; BOXES.family.subs = [...P, ...P.map(n => 'Gifts for ' + n), 'Kids']; }
// before v162 the names were in the code: the first time, take them from the purchases you had already sorted
async function loadPeople() {
  S.people = await dbGet('meta', 'people');
  if (!S.people) { S.people = {};
    const add = v => { v = String(v || '').replace(/^gift:/, ''); if (v && v !== 'me') S.people[v] = true; };
    for (const it of S.items.values()) if (it.kind === 'transaction') { add(it.who); add(it.gift); add(it.forWho); }
    for (const v of Object.values(S.whoFix || {})) add(v);
    await dbPut('meta', S.people, 'people'); }
  setFamilyBox();
}
const PAYER_L = {me: 'Me', work: 'My employer', other: 'Someone else, pays me back'};
function whoOf(it) {   // {v: 'me' | a name | 'gift:' + a name …, by: 'you' | 'payee' | 'auto'}
  if (it.who) return {v: it.who, by: 'you'};
  if (it.gift) return {v: 'gift:' + it.gift, by: 'you'};
  if (it.forWho !== undefined) return {v: it.forWho || 'me', by: 'you'};
  const p = S.whoFix?.[payKey(it)]; if (p) return {v: p, by: 'payee'};
  const m = S.mailBy?.get(it.id)?.who; if (m) return {v: m, by: 'auto', mail: true};
  return {v: forWhoAuto(it) || 'me', by: 'auto'};
}
const forWho = it => { const v = whoOf(it).v; return v === 'me' || v.startsWith('gift:') ? null : v; };
const giftOf = it => { const v = whoOf(it).v; return v.startsWith('gift:') ? v.slice(5) : null; };
function payerOf(it) {   // {v: 'me' | 'work' | 'other', by}
  if (it.payer) return {v: it.payer, by: 'you'};
  const p = S.payerFix?.[payKey(it)]; if (p) return {v: p, by: 'payee'};
  return {v: isOwed(it) ? 'work' : 'me', by: 'auto'};   // your "Utlägg" are work trips: taxis, hotels, flights, paid back by your employer
}
const isOwed = it => /^utlägg/i.test(it.meta?.Category || (it.tags || [])[0] || '');      // your "Utlägg": laid out for work, paid back by your employer
// eating out: the kind of place, from your sub-categories, the restaurant you set, or its name
const EAT_TYPES = {grocery: 'Lunch from a food shop', pizza: 'Pizza', burgers: 'Burgers and fast food', thai: 'Thai', indian: 'Indian', japanese: 'Sushi and Japanese', asian: 'Other Asian', lunch: 'Lunch restaurant',
  cafe: 'Café and fika', icecream: 'Ice cream', bar: 'Bar and after work', dinner: 'Dinner out', restaurant: 'Restaurant'};
const EAT_RULES = [['grocery', /\bica\b|coop|hemk[oö]p|willys|lidl|k-märkt|pressbyrån/i], ['pizza', /pizz/i], ['burgers', /hamburgare|burger|taco|subway|mcdonald|\bmax\b|kfc|sibylla|kebab|falafel|korv|five guys|shake shack/i], ['thai', /\bthai|mae nam/i], ['indian', /indisk|indian|tandoori|curry|ellora|masala/i],
  ['japanese', /sushi|ramen|japansk|izakaya|udon|\bumi\b|mirai|baima|totemo/i], ['asian', /pong\b|nooshi|kines|asiat|vietnam|pho\b|korean|koreansk|wok|dumpling|dim sum|bao/i],
  ['icecream', /glass|gelato|ice cream/i], ['cafe', /fika|starbucks|creme|systrarna|caf[eé]|kaffe|espresso|bageri|konditori|coffee/i], ['bar', /ballbreaker|\böl\b|after work|\bbar\b|\bpub\b|brewery|bryggeri/i],
  ['dinner', /middag|julbord|steakhouse|brasseri|bistrot?\b/i], ['lunch', /^lunch|restaurang|wkb|horisont|t64|crane garden|cupolen/i]];
function eatType(it, pid) {
  const p = pid ? S.places.get(rootOf(pid)) : it?.pid ? S.places.get(rootOf(it.pid)) : null;
  if (p?.eatType) return p.eatType;
  const sub = (it?.meta?.Category || '').split(' / ').slice(1).join(' ');
  const fm = it && S.mailBy?.get(it.id), mf = fm?.kind === 'food' ? [fm.place || '', (fm.items || []).map(x => x[0]).join(' ')] : [];
  for (const t of [sub, p ? placeName(p.id) : '', ...mf, it?.title || '']) { if (!t) continue; const m = EAT_RULES.find(([, re]) => re.test(t)); if (m) return m[0]; }
  const pc = p && placeCat(p); return pc === 'cafe' ? 'cafe' : pc === 'bar' ? 'bar' : pc === 'fastfood' ? 'burgers' : 'restaurant';
}
// a category for a purchase without one: what you've tagged this shop before, else what the name says
const NAME_TAGS = [[/\bica\b|hemk[oö]p|coop|willys|lidl|city ?gross|mathem|livsmedel|matbutik|netto\b/i, 'Livsmedel'], [/systembolag/i, 'Alkohol'], [/apotek/i, 'Apotek'],
  [/restaurang|pizz|sushi|burger|caf[eé]|bistro|happyorder|kebab|thai|grill|ramen|italienaren|trattoria|bageri|konditori|espresso|kaffe/i, 'Restaurang/Café'],
  [/lokaltrafik|arlanda ?express|\bsj\b|västtrafik|flixbus|tunnelbana/i, 'Kollektivtrafik'], [/circle ?k|okq8|preem|\bst1\b|\bingo\b|parkering|epark|easy ?park|aimo|biltvätt|mekonomen|bilprovning/i, 'Bil'],
  [/postnord|\bdhl\b|\bups\b|bring\b|schenker|budbee|instabox/i, 'Övrigt'], [/skiv|records|vinyl|discogs|bandcamp/i, 'Musik'], [/bio\b|museum|teater|konsert|biljett|ticketmaster|tickster/i, 'Kultur']];
const CAT_TAGS = {grocery: 'Livsmedel', alcohol: 'Alkohol', restaurant: 'Restaurang/Café', cafe: 'Restaurang/Café', fastfood: 'Restaurang/Café', bar: 'Restaurang/Café', clothes: 'Kläder',
  electronics: 'Hemelektronik', furniture: 'Hem/Hushåll/Heminredning', diy: 'Hem/Hushåll/Heminredning', records: 'Musik', pharmacy: 'Apotek', fuel: 'Bil', car: 'Bil', parking: 'Bil', museum: 'Kultur', cinema: 'Kultur', theatre: 'Kultur'};
let tagHist = null;
// a purchase nothing could place: what you've put earlier purchases from this shop under
function suggestTag(it) {
  if (!tagHist) { tagHist = new Map(); for (const o of S.items.values()) if (o.kind === 'transaction') { const r = txCat(o); if (r.src === 'none') continue; const k = shopKey(o.title); if (!k) continue; const m = tagHist.get(k) || new Map(); m.set(r.cat, (m.get(r.cat) || 0) + 1); tagHist.set(k, m); } }
  const h = tagHist.get(shopKey(it.title));
  if (h) { const [tag, n] = [...h].sort((a, b) => b[1] - a[1])[0]; return {tag, why: `${n} earlier purchase${n > 1 ? 's' : ''} from this shop`}; }
  return null;
}
const allTags = () => Object.keys(TXCATS);
async function setTxTag(id, cat) {
  const it = S.items.get(id); if (!it || !cat) return;
  it.cat2 = cat; it.updated = Date.now(); await dbPut('items', it);
  txCatCache.clear(); tagHist = null; S.txP = null; indexItems(); toast(`“${it.title}” is now ${txCatL(cat)}`); route();
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-tagacc]'); if (b) { e.preventDefault(); setTxTag(b.dataset.tagacc, b.dataset.sugtag); } });
document.addEventListener('change', e => { const s = e.target.closest?.('select[data-tagset]'); if (s && s.value) setTxTag(s.dataset.tagset, s.value);
  const w = e.target.closest?.('select[data-mwhat]'); if (w && w.value) { const it = S.items.get(w.dataset.mwhat); setSort(it, 'what', w.value, false).then(() => { toast(`“${nm(it)}”: ${boxLabel(spendBox(it))}`); route(); }); }
 });
// ---- Where the money goes: every purchase in exactly one box, so the boxes add up to what the month cost.
// Your choice for the purchase wins (it.box, it.gift), then your choice for the payee (S.spendFix), then what the
// purchase says about itself. Money back, the card bill, cash and copies of a payment are in no box.
const BOXES = {
  fixed: {l: 'Fixed living costs', s: 'the same every month', subs: ['Housing', 'Loan', 'Electricity', 'Insurance', 'Phone and broadband', 'Union']},
  digital: {l: 'Digital services', s: 'nothing you can hold', subs: ['Music', 'Film and TV', 'News', 'AI', 'Software and cloud', 'Genealogy', 'Games and apps', 'Other']},
  things: {l: 'Physical things', s: 'shops on your days, and online', subs: ['Records', 'Hi-fi', 'Consumer electronics', 'Cameras and photography', 'Watches', 'Trading cards', 'Plastic model kits', 'Art supplies',
    'Clothes and shoes', 'Home and furniture', 'Books, games and hobbies', 'Online, not sorted', 'Other']},
  lunch: {l: 'Workday lunch', s: 'by place', subs: []},
  takeaway: {l: 'Take-away dinners', s: 'picked up, eaten at home', subs: ['Pizza', 'Indian', 'Thai', 'Sushi', 'Burgers', 'Other']},
  eatout: {l: 'Eating out', s: 'sat down somewhere', subs: ['Restaurants', 'Pubs and bars', 'Cafés']},
  car: {l: 'Car', s: 'wherever it was paid', subs: [...CAR_SUBS.map(c => c[0]), 'Other']},
  family: {l: 'Family', s: 'kids and gifts', subs: ['Kids']},   // filled in from your people by setFamilyBox
  health: {l: 'Health', s: 'care and medicine', subs: ['Pharmacy', 'Dentist', 'Healthcare', 'Glasses']},
  travel: {l: 'Travel', s: 'getting around, staying away', subs: ['Public transport', 'Taxi', 'Flights', 'Hotels', 'Holiday, other']},
  culture: {l: 'Culture and outings', s: 'tickets and entries', subs: ['Concerts and clubs', 'Cinema', 'Museums and sights', 'Theatre', 'Swimming and sport', 'Other']},
  rest: {l: 'Everyday and the rest', s: 'food at home, gifts, fees', subs: ['Groceries', 'Alcohol', 'Gifts and donations', 'Paid for others', 'Fees and tax', 'Other']}};
const BOX_ORDER = ['fixed', 'digital', 'things', 'lunch', 'takeaway', 'eatout', 'car', 'health', 'travel', 'culture', 'family', 'rest'];
// the line in Health, Travel or Culture: your spreadsheet's subcategory first, then the kind of place you paid at, then who you paid
const KIND_LINES = {
  health: [['Dentist', /tandläk|tandvård|\btdl\b|dental|dentist/i, ['dentist']], ['Glasses', /glasögon|optik|synsam|specsavers|optician|kontaktlins/i, ['optician']],
    ['Pharmacy', /apote[kt]|pharmac|apotea|hjärtat|lloyds/i, ['pharmacy']], ['Healthcare', /vårdcentral|sjukhus|läkare|doctor|clinic|klinik|1177|kry\b|min doktor/i, ['health']]],
  travel: [['Taxi', /taxi|\buber\b|\bbolt\b|cabonline/i, []], ['Flights', /flyg(?!buss)|\bsas\b|scandinavian air|norwegian|ryanair|lufthansa|\bklm\b|finnair|airline|airways|anaair|british airways|austrian|\bana\b|lot polish|amadeus/i, ['airport']],
    ['Hotels', /hotel|hotell|scandic|hilton|radisson|novotel|booking|airbnb|marriott|courtyard|thon |clarion|best western|bed & breakfast|b&b|vandrarhem|hostel|embassy suites/i, ['hotel']],
    ['Public transport', /kollektivtrafik|lokaltrafik|\bsl\b|månadskort|reskassa|terminskort|arlanda ?express|flygbuss|\bsj\b|tåg|\bmtr\b|transit|amtrak|icoca|suica|pasmo|metro|\bbvg\b|\bkvb\b|västtrafik|skånetrafik|\bul\b/i, ['station']]],
  culture: [['Cinema', /\bbio(?!log)|biograf|filmstaden|sf bio|cinema|zita|capitol/i, ['cinema']], ['Theatre', /teater|theatre|opera|dramaten/i, ['theatre']],
    ['Museums and sights', /museum|museet|museer|kaknäs|skansen|tornet|\bzoo\b|gröna lund|akvari|utställning|slott/i, ['museum', 'gallery', 'sights']],
    ['Concerts and clubs', /konsert|concert|debaser|nalen|fasching|berns|cirkus|tickster|billetto|ticketmaster|eventim|nortic|tixly|klubb|\bclub\b|live nation|annexet|slaktkyrkan|kägelbanan/i, ['music']],
    ['Swimming and sport', /\bbad\b|badhus|simhall|simskola|\bgym\b|sport|eriksdalsbadet|friskis|nordic wellness|bowling/i, ['sport', 'beach', 'park']]]};
const KIND_DEFAULT = {health: 'Healthcare', travel: 'Holiday, other', culture: 'Other'};
const ANYTHING_GOES = new Set(['shop', 'work', 'home', 'friends', 'family', 'other', 'school', 'worship']);
function kindsFit(pk, lk) {
  if (!pk || !lk || pk === lk || lk === 'parking' || ANYTHING_GOES.has(pk)) return true;
  const gp = VGROUP_OF[pk], gl = VGROUP_OF[lk];
  if (gp === gl) return true;
  if (gl === 'food' && ['culture', 'nature', 'travel', 'service'].includes(gp)) return true;   // a café at the museum, a beer at the venue, a coffee at the station
  if (gp === 'food' && ['culture', 'nature'].includes(gl)) return true;   // and the other way: the ticket bought at the café in the tower, a gig at a bar
  if (gl === 'grocery' && ['station', 'airport', 'fuel', 'hotel'].includes(pk)) return true;   // snacks on the way
  if (pk === 'fuel' && ['car', 'grocery', 'food'].includes(gl === 'travel' ? 'car' : gl)) return true;
  if (pk === 'secondhand' && gl === 'shop') return true;
  if (pk === 'sport' && gl === 'culture') return true;
  return false;
}
function placeMisfits(list) {
  const by = new Map();
  for (const it of list) {
    if (!it.pid || isWorkTx(it)) continue;
    const pid = rootOf(it.pid), pk = placeCatOwn(S.places.get(pid)), r = spendBox(it), lk = lineKind(r);
    if (kindsFit(pk, lk)) continue;
    const k = shopKey(it.title) + '|' + pid; if (!by.has(k)) by.set(k, {pid, pk, r, l: []}); by.get(k).l.push(it);
  }
  return [...by.values()].sort((a, b) => b.l.length - a.l.length);
}
function kindLine(b, it, why) {
  const L = KIND_LINES[b], cat = catText(it), sub = cat.includes('/') ? cat : '', pk = it.pid ? placeCatOwn(S.places.get(rootOf(it.pid))) : null;
  const hit = (txt, src) => { const r = L.find(x => x[1].test(txt)); return r && (why ? src : r[0]); };
  return (sub && hit(sub, 'your category')) || (pk && (r => r && (why ? 'the kind of place' : r[0]))(L.find(x => x[2].includes(pk))))
    || (cat && hit(cat, 'your category')) || hit(it.title || '', 'the payee') || (why ? '' : KIND_DEFAULT[b]);
}
// the place kind each purchase line belongs to: so a place and what you paid there can be checked against each other
const LINE_KIND = {'things|Records': 'records', 'things|Clothes and shoes': 'clothes', 'things|Consumer electronics': 'electronics', 'things|Hi-fi': 'electronics', 'things|Cameras and photography': 'photo',
  'things|Art supplies': 'art', 'things|Watches': 'watches', 'things|Home and furniture': 'furniture', 'rest|Groceries': 'grocery', 'rest|Alcohol': 'alcohol', 'lunch|Grocery lunch': 'grocery',
  'eatout|Restaurants': 'restaurant', 'eatout|Cafés': 'cafe', 'eatout|Pubs and bars': 'bar', 'takeaway|Burgers': 'fastfood', 'health|Pharmacy': 'pharmacy', 'health|Dentist': 'dentist',
  'health|Healthcare': 'health', 'health|Glasses': 'optician', 'culture|Cinema': 'cinema', 'culture|Concerts and clubs': 'music', 'culture|Museums and sights': 'museum', 'culture|Theatre': 'theatre',
  'culture|Swimming and sport': 'sport', 'travel|Hotels': 'hotel', 'travel|Public transport': 'station', 'travel|Flights': 'airport', 'car|Fuel': 'fuel', 'car|Car wash': 'car', 'car|Service and inspection': 'car', 'car|Parking': 'parking'};
const lineKind = r => !r?.b ? null : LINE_KIND[r.b + '|' + r.s] || (r.b === 'takeaway' || r.b === 'lunch' ? 'restaurant' : null);
const FIX_RULES = [['Loan', /stabelo|bostad ?\/ ?ränta|bolån|amortering|\bsbab\b|studielån|\bcsn\b|^lån|\/ ?lån|ränta/i], ['Housing', /bostad ?\/ ?avgift|^bostad$|fastighetsägarna|\bhsb\b|\bbrf\b|bostadsrättsförening|hyra|hyresavi/i],
  ['Electricity', /ellevio|fortum|vattenfall|bostad ?\/ ?el\b|elnät|tibber|greenely/i], ['Insurance', /försäkring|\bif skadeförsäkring|folksam|trygg-?hansa|länsförsäkring|gjensidige/i],
  ['Union', /^fack|\/ ?fack|a-kassa|akademikerförbund|unionen|\bdik\b|sveriges ingenjörer|naturvetarna/i],
  ['Phone and broadband', /telefoni|bredband|halebop|comviq|telia|telenor|bahnhof|tele2|ownit|bredbandsbolaget|kontantkort/i]];
const DIG_RULES = [['AI', /generativ|chat ?gpt|openai|anthropic|claude\.ai|midjourney|perplexity/i], ['Genealogy', /släktforskning|ancestry|myheritage|arkiv ?digital|geneanet|geni\.com/i],
  ['News', /nyheter|tidning|tidskrift|dagbladet|\bsvd\b|dagens nyheter|readly|expressen|aftonbladet|new york times|nytimes|guardian|economist|substack/i],
  ['Music', /musik ?\/ ?streaming|spotify|tidal|soundiiz|apple music|deezer|qobuz|last\.fm/i],
  ['Film and TV', /tv\/film|streaming|netflix|\bhbo|disney|youtube|viaplay|prime video|google play|apple tv|c more|tv4 play|mubi|skyshowtime/i],
  ['Games and apps', /steam|playstation|nintendo|xbox|app store|itunes/i],
  ['Software and cloud', /program|molntjänst|internettjänst|adobe|microsoft|office 365|dropbox|google|icloud|flickr|paddle|1password|github|backblaze|apple\.com/i]];
// the kinds of physical things, on the name and your category; the first that fits
const THING_RULES = [['Watches', /klock|\bur\b|nymans ur|watch|seiko|casio|omega|tissot|swatch|urmakare|chrono/i],
  ['Trading cards', /pok[eé]mon|samlarkort|trading card|\btcg\b|yu-?gi|magic the gathering|\bmtg\b|kortspel|one piece card/i],
  ['Plastic model kits', /gundam|gunpla|bandai|plastic model|byggsats|modellbygge|tamiya|revell|airfix|hasegawa|kotobukiya|games workshop|warhammer|\bmodell/i],
  ['Cameras and photography', /fotografering|kamera|objektiv|stativ|filmframkallning|gunnar olssons|scandinavian photo|cyberphoto|japan photo|crimson|pixmania|\bfuji|leica|hasselblad|digitalisering|fotolabb/i],
  ['Hi-fi', /reference audio|pause ljud|audio concept|hi-?fi|sven erfurt|ljud ?& ?bild|högtalare|förstärkare|skivspelare|\bnaim\b|\blinn\b|\brega\b|avservices|djservice|thomann|gear4music|hörlur|headphone/i],
  ['Art supplies', /pen store|pennor|panduro|kreatima|bookbinders|nk-papper|konstnärsmaterial|ritmaterial|akvarell|copic|artist|målarfärg|penslar|ritblock|skissblock|anteckningsb/i]];
const CARDS_MODELS = /pok[eé]mon|gundam|bandai|gunpla|games workshop|warhammer|samlarkort|trading card|\bmtg\b|magic the gathering/i;
const ONLINE_SHOP = /ebay|tradera|amazon|discogs|cdon|aliexpress|etsy|wish\.com|temu|blocket/i;
// what an online order was, read from its item names (your spreadsheet's note, or the order mail): first rule that fits each item
const ITEM_RULES = [['travel', 'Public transport', /icoca|suica|pasmo|transportation ic card|nj transit|amtrak|\bmytix\b/i],
  ['things', 'Trading cards', /pok[eé]mon card|pokemon card|pok[eé]mon.*(promo|holo|\bsr\b|vmax|\bgx\b)|top ?loaders?|penny sleeves|\bcgc\b|\btcg\b|yu-?gi/i],
  ['things', 'Books, games and hobbies', /\bbook\b|gamecube|\bgc\b|nintendo|game ?boy|playstation|\bps[1-5]\b|\bsega\b|\bxbox\b|die ?cast|tootsie|\btoys?\b|figure|\blego\b|manga/i],
  ['things', 'Hi-fi', /\b(mds|tc|ta|cdp|st)-[a-z]{0,3}\d|mini ?disc (recorder|deck|player)|cassette deck|\bdeck\b|amplifier|\bdac\b|schiit|speakers?\b|turntable|\btuner\b|receiver|headphone|beovox|bang ?& ?olufsen|\bremote\b/i],
  ['things', 'Watches', /swatch|\bwatch|armbanduhr|seiko|casio|g-shock/i],
  ['things', 'Plastic model kits', /gunpla|1\/(144|100|60|35|48|72)\b|model kit|plastic model|\bbandai\b/i],
  ['things', 'Cameras and photography', /\blens\b|takumar|pentax|zeiss|distagon|\bm42\b|camera|\bfilter\b|fujifilm|nikon|canon|leica|tripod/i],
  ['things', 'Records', /mini ?disc|\bmd\b|\bcds?\b|\bdvds?\b|\bvhs\b|blu-?ray|vinyl|\blp\b|cassette|\btape\b|record sleeves|\balbum\b|\brpm\b|discogs order|bleep order|bandcamp/i],
  ['things', 'Art supplies', /rotring|kuru ?toga|uni-?ball|mechanical pencil|pencils?\b|ballpoint|\bpens?\b|fountain pen|\bink\b|staedtler|copic/i],
  ['things', 'Clothes and shoes', /hoodie|sweater|t-?shirt|jacket|sneakers?|shoes?\b|under armour/i],
  ['things', 'Home and furniture', /poster|plakat|\bclock\b|coaster|map of/i]];
// the things an online purchase was: the lines of your spreadsheet's note after the amount, and the items of its order mail
function itemsOf(it) {
  const own = (it.text || '').replace(/^-?[\d\s.,]+ ?(SEK|kr)\s*(·\s*)?/i, '').split('\n').map(x => x.trim()).filter(x => x.length > 3);
  const r = S.mailBy?.get(it.id), mail = r?.kind === 'order' ? (r.items.length ? r.items.map(([n, q, a]) => [n, a]) : r.seller ? [[r.seller, null]] : []) : [];
  return mail.length ? mail : own.map(n => [n, null]);
}
function itemBox(it) {   // the line most of the order's money (or most of its items) went to
  const its = itemsOf(it); if (!its.length) return null;
  const w = new Map();
  for (const [n, a] of its) { const r = ITEM_RULES.find(x => x[2].test(n)); if (!r) continue; const k = r[0] + '|' + r[1]; w.set(k, (w.get(k) || 0) + (a || 1)); }
  const best = [...w.entries()].sort((x, y) => y[1] - x[1])[0];
  return best ? best[0].split('|') : null;
}
const EAT_CUISINE = {pizza: 'Pizza', indian: 'Indian', thai: 'Thai', japanese: 'Sushi', burgers: 'Burgers', asian: 'Other'};
const TAKEAWAY_TX = /qopla|foodora|wolt|uber ?eats|happyorder|hemleverans|take ?away/i;
// a workday is a day the timeline shows you at work; with no timeline that day, a weekday that isn't a holiday.
// The day patterns are worked out in the background when they're missing (after an import or an edit), then the page is drawn again.
let patPending = null;
function patSoon() { if (S.pat || patPending) return; patPending = ensurePatterns().then(() => { patPending = null; route(); }, () => { patPending = null; }); }
const workdayOf = day => { if (!S.pat) patSoon(); const p = S.pat?.[day]; return p ? p.t === 'work' : isWorkday(day); };
const lunchName = it => it.pid ? placeName(rootOf(it.pid)) : (it.title || '').replace(/\s+\d[\d ,.-]*$/, '');
function eatBox(it) {
  const c = catText(it), hm = (it.t || '').slice(11, 16), timed = hm && hm !== '00:00', ty = eatType(it);
  const wd = new Date(it.day + 'T12:00Z').getUTCDay(), weekday = wd >= 1 && wd <= 5;
  const lunchCat = /(^|\/ ?)lunch/i.test(c);
  if (weekday && (lunchCat || (timed && hm >= '10:30' && hm <= '14:30' && workdayOf(it.day) && !['bar', 'cafe', 'icecream'].includes(ty))))
    return ['lunch', ty === 'grocery' ? 'Grocery lunch' : lunchName(it)];
  if (ty === 'grocery') return ['rest', 'Groceries'];
  if (ty === 'bar') return ['eatout', 'Pubs and bars'];
  if (ty === 'cafe' || ty === 'icecream') return ['eatout', 'Cafés'];
  const stay = S.eatStay?.get(it.id), cu = EAT_CUISINE[ty];
  const take = TAKEAWAY_TX.test(it.title || '') || (stay != null ? stay < 25 : !!cu);
  return take ? ['takeaway', cu || 'Other'] : ['eatout', 'Restaurants'];
}
// the box a purchase gets with nothing chosen for it
function autoBox(it) {
  if (forWho(it)) return ['family', forWho(it)];
  if (S.money?.get(it.id) === 'car') return ['car', carSub(it)];
  if (payerOf(it).v === 'other') return ['rest', 'Paid for others'];
  if (ONLINE_SHOP.test(it.title || '') || ITEM_SRC.has(S.mailBy?.get(it.id)?.src)) { const b = itemBox(it); if (b) return b; }
  const cat = txCat(it).cat, t = (it.title || '') + ' ' + catText(it);
  if (['subscriptions', 'housing', 'insurance', 'fees', 'other'].includes(cat) || S.money?.get(it.id) === 'bill') {
    const d = DIG_RULES.find(([, re]) => re.test(t)); if (d) return ['digital', d[0]];
    const f = FIX_RULES.find(([, re]) => re.test(t)); if (f) return ['fixed', f[0]];
  }
  if (['electronics', 'clothes', 'hobbies', 'home', 'other'].includes(cat)) { const th = THING_RULES.find(([, re]) => re.test(t)); if (th && (cat !== 'other' || th[0] !== 'Watches' || /klock|nymans|urmakare|watch/i.test(t))) return ['things', th[0]]; }
  switch (cat) {
    case 'eating': return eatBox(it);
    case 'records': return ['things', 'Records'];
    case 'electronics': return ['things', 'Consumer electronics'];
    case 'home': return ['things', 'Home and furniture'];
    case 'clothes': return ['things', 'Clothes and shoes'];
    case 'hobbies': return ['things', 'Books, games and hobbies'];
    case 'kids': return ['family', 'Kids'];
    case 'groceries': return ['rest', 'Groceries'];
    case 'alcohol': return ['rest', 'Alcohol'];
    case 'travel': return ['travel', kindLine('travel', it)];
    case 'culture': return ['culture', kindLine('culture', it)];
    case 'health': return ['health', kindLine('health', it)];
    case 'gifts': return ['rest', 'Gifts and donations'];
    case 'fees': return ['rest', 'Fees and tax'];
    case 'subscriptions': return ['digital', 'Other'];
    case 'housing': return ['fixed', 'Housing'];
    case 'insurance': return ['fixed', 'Insurance'];
    case 'car': return ['car', carSub(it)];
  }
  if (CARDS_MODELS.test(t)) return ['things', /pok|kort|card|mtg|magic/i.test(t) ? 'Trading cards' : 'Plastic model kits'];
  if (ONLINE_SHOP.test(it.title || '')) return ['things', 'Online, not sorted'];
  return ['rest', 'Other'];
}
// "takeaway" alone: the box is yours, the line in it is worked out
const OLD_BOX = {'rest/Health': 'health', 'rest/Travel and transport': 'travel', 'rest/Culture and outings': 'culture'};
function chosenBox(v, it) {
  const [b, s] = String(OLD_BOX[v] || v).split('/'); if (!BOXES[b]) return null;
  if (KIND_LINES[b] && !s) return [b, kindLine(b, it)];
  if (s && (!BOXES[b].subs.length || BOXES[b].subs.includes(s))) return [b, s];
  if (b === 'lunch') return ['lunch', eatType(it) === 'grocery' ? 'Grocery lunch' : lunchName(it)];
  if (b === 'takeaway') return ['takeaway', EAT_CUISINE[eatType(it)] || 'Other'];
  if (b === 'car') return ['car', carSub(it)];
  const a = autoBox(it); return a[0] === b ? a : [b, BOXES[b].subs.at(-1) || ''];
}
// {b, s, by: 'you' | 'payee' | 'auto'}, or null when it isn't spending
function spendBox(it) {
  if (it.kind !== 'transaction' || S.dupOf?.has(it.id)) return null;
  const k = S.money?.get(it.id); if (k === 'back' || k === 'transfer') return null;
  if (isWorkTx(it)) return null;
  const gw = whoOf(it); if (gw.v.startsWith('gift:')) return {b: 'family', s: 'Gifts for ' + gw.v.slice(5), by: gw.by};
  let r = it.box && chosenBox(it.box, it); if (r) return {b: r[0], s: r[1], by: 'you'};
  const pf = payFix(it); r = pf && chosenBox(pf, it); if (r) return {b: r[0], s: r[1], by: 'payee'};
  r = autoBox(it); return {b: r[0], s: r[1], by: 'auto'};
}
const boxLabel = r => r ? `${BOXES[r.b].l} · ${r.s}` : 'Not counted';
const payFix = it => S.spendFix?.[payKey(it)] ?? S.spendFix?.[shopKey(it.title)];
// paid for work and paid back by your employer: kept, but not your spending
const isWorkTx = it => payerOf(it).v === 'work';
// one answer to one of the four questions: for this purchase, or every one from its payee (val null: back to the next level)
// the day's purchases that could have been for work: not copies, card bills or money back
const workDayTx = date => (S.byDay.get(date) || []).filter(i => i.kind === 'transaction' && !S.dupOf?.has(i.id) && !['back', 'transfer'].includes(S.money?.get(i.id)));
function markWorkDay(date) {
  const tx = workDayTx(date).sort((a, b) => a.t < b.t ? -1 : 1), away = ['far', 'long', 'region'].includes(S.pat?.[date]?.t);
  // ticked: what is already for work; on a day away from home, also travel and hotels you haven't answered yourself
  const on = i => isWorkTx(i) || (away && payerOf(i).by === 'auto' && txCat(i).cat === 'travel');
  modal(`<h2>💼 Paid for by work · ${esc(fmtDay(date))}</h2>
    <p class="mute"><small>Tick what your employer paid back. Ticked purchases stay on the day but are left out of your spending, and are listed under “Not counted · for work” on the month page.${away ? ' Travel and hotels are ticked for you on a day away from home; food stays yours unless you tick it.' : ''}</small></p>
    <table class="mtable small workpick">${tx.map(i => `<tr><td><label class="chk"><input type="checkbox" data-w="${esc(i.id)}"${on(i) ? ' checked' : ''}> ${esc(nm(i))}</label> <span class="mute"><small>${i.allDay ? '' : hm(i.t) + ' · '}${esc(boxLabel(spendBox(i)) === 'Not counted' ? 'for work' : boxLabel(spendBox(i)))}${payerOf(i).by === 'payee' ? ' · set for the payee' : ''}</small></span></td><td>${fmtMoney(amountOf(i))}</td></tr>`).join('')}</table>
    <div class="btns"><button class="primary" id="wSave"></button><button id="wCancel">Cancel</button></div>`, b => {
    const upd = () => { const c = $$('[data-w]:checked', b).map(x => S.items.get(x.dataset.w)); $('#wSave', b).textContent = c.length ? `Mark ${c.length} as work · ${fmtMoney(c.reduce((t, i) => t + amountOf(i), 0))}` : 'None for work'; };
    $$('[data-w]', b).forEach(x => x.onchange = upd); upd();
    $('#wCancel', b).onclick = closeModal;
    $('#wSave', b).onclick = async () => {
      let n = 0;
      for (const x of $$('[data-w]', b)) { const it = S.items.get(x.dataset.w); if (x.checked === isWorkTx(it)) continue;
        // ticked: work for this purchase; unticked: back to the payee's answer, or "me" if the payee's answer is work
        if (x.checked) await setSort(it, 'payer', 'work', false);
        else await setSort(it, 'payer', S.payerFix?.[payKey(it)] === 'work' || isOwed(it) ? 'me' : null, false);
        n++; }
      closeModal(); indexItems(); route(); toast(n ? `${n} purchase${n > 1 ? 's' : ''} changed · ${workDayTx(date).filter(isWorkTx).length} for work this day` : 'Nothing changed');
    };
  });
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-workday]'); if (b) { e.preventDefault(); e.stopPropagation(); markWorkDay(b.dataset.workday); } });
async function setSort(it, q, val, payee) {
  const k = payKey(it), F = {payer: 'payerFix', who: 'whoFix', what: 'spendFix'}[q];
  const clearOne = o => { if (q === 'payer') delete o.payer; else if (q === 'who') { delete o.who; delete o.gift; delete o.forWho; } else delete o.box; };
  if (payee) { S[F] ||= {}; if (val == null) delete S[F][k]; else S[F][k] = val; await dbPut('meta', S[F], F); if (val != null) clearOne(it); }
  else if (val == null) clearOne(it);
  else { clearOne(it); it[{payer: 'payer', who: 'who', what: 'box'}[q]] = val; }
  it.updated = Date.now(); await dbPut('items', it); txCatCache.delete(it.id);
}
// why Lifelog put a purchase where it did
function whyBox(it) {
  const w = whyBox0(it), b = spendBox(it), k = b && KIND_LINES[b.b] && kindLine(b.b, it, true);
  return k && k !== 'your category' && !w.includes(k) ? `${w}; “${b.s}” from ${k}` : w;
}
function whyBox0(it) {
  if (forWho(it)) return `bought for ${forWho(it)}`;
  if (S.money?.get(it.id) === 'car') return 'a car cost';
  if ((ONLINE_SHOP.test(it.title || '') || ITEM_SRC.has(S.mailBy?.get(it.id)?.src)) && itemBox(it)) return 'from what you bought';
  const r = txCat(it); return r.src === 'you' ? 'from the category you set' : r.src === 'category' ? `from your category “${r.from}”` : r.src === 'name' ? 'from the shop’s name' : r.src === 'place' ? 'from the kind of place' : r.src === 'customs' ? 'customs and VAT for an order in this group' : 'nothing says what it was';
}
// how long you stayed where you paid for food: a quick stop is take-away, a sit-down is eating out
async function ensureEatStays(list) {
  S.eatStay ||= new Map();
  const need = list.filter(i => i.kind === 'transaction' && i.pid && !S.eatStay.has(i.id) && txCat(i).cat === 'eating');
  if (!need.length) return;
  const days = [...new Set(need.map(i => i.day))], recs = await Promise.all(days.map(d => dbGet('days', d)));
  const byD = new Map(recs.filter(Boolean).map(r => [r.date, r]));
  for (const i of need) {
    const rec = byD.get(i.day); if (!rec) { S.eatStay.set(i.id, null); continue; }
    const pr = rootOf(i.pid), vs = dayVisitsOf(rec).filter(v => rootOf(v.pid) === pr);
    S.eatStay.set(i.id, vs.length ? Math.max(...vs.map(v => minOfDay(v.e, i.day) - minOfDay(v.s, i.day))) : null);
  }
}
// lunch places: "Lunchbar" and "Lunchbar Centrum", "Restaurang SOL" and "Restaurang Sol" are one line
const lunchKey = n => shopKey(String(n).replace(/^(restaurang|restaurant)\s+/i, '')).split(' ')[0] || shopKey(n);
const BOX_COL = {fixed: 'var(--bx-fixed)', digital: 'var(--bx-digital)', things: 'var(--bx-things)', lunch: 'var(--bx-lunch)', takeaway: 'var(--bx-takeaway)', eatout: 'var(--bx-eatout)', car: 'var(--bx-car)',
  health: 'var(--bx-health)', travel: 'var(--bx-travel)', culture: 'var(--bx-culture)', family: 'var(--bx-family)', rest: 'var(--bx-rest)'};
function boxSubs(b, list) {
  const m = new Map();
  for (const i of list) {
    const s0 = spendBox(i).s, s = b === 'lunch' ? s0.replace(/^(restaurang|restaurant)\s+/i, '') : s0, k = b === 'lunch' ? lunchKey(s) : s, o = m.get(k) || {l: s, v: 0, n: 0};
    if (s.length < o.l.length) o.l = s; o.v += amountOf(i); o.n++; m.set(k, o);
  }
  return [...m.values()].sort((a, b) => b.v - a.v);
}
function moneySection(ym, {transfers, back = [], tx, dups = []}) {
  if (!tx.length) return '';
  const work = tx.filter(isWorkTx);
  const sum = a => a.reduce((t, i) => t + amountOf(i), 0);
  const card = (cls, h, sub, body, note) => `<div class="card mcard ${cls}"><div class="chead"><h3>${h}</h3><small>${sub}</small></div>${body}${note ? `<p class="mute"><small>${note}</small></p>` : ''}</div>`;
  const list = items => `<details><summary class="mute"><small>All ${items.length}</small></summary><table class="mtable small">${[...items].sort((a, b) => amountOf(b) - amountOf(a)).map(i => { const r = spendBox(i);
    return `<tr><td>${esc(nm(i))}${r?.by !== 'auto' && r ? ' <span class="mute"><small>· yours</small></span>' : ''}</td><td><a href="#" data-open="${esc(i.id)}">${+i.day.slice(8)}</a></td><td>${fmtMoney(amountOf(i))}</td></tr>`; }).join('')}</table></details>`;
  const counted = tx.filter(i => spendBox(i)), total = sum(counted), by = new Map();
  for (const i of counted) { const b = spendBox(i).b; if (!by.has(b)) by.set(b, []); by.get(b).push(i); }
  const order = BOX_ORDER.filter(b => by.has(b));
  const bar = `<div class="boxbar">${order.map(b => `<i style="width:${(sum(by.get(b)) / total * 100).toFixed(2)}%;background:${BOX_COL[b]}" title="${esc(BOXES[b].l)} · ${fmtMoney(sum(by.get(b)))}"></i>`).join('')}</div>
    <div class="boxkey">${order.map(b => `<span><i style="background:${BOX_COL[b]}"></i>${esc(BOXES[b].l)} <b>${fmtMoney(sum(by.get(b)))}</b></span>`).join('')}</div>`;
  const boxCard = b => { const items = by.get(b), subs = boxSubs(b, items), mx = Math.max(...subs.map(s => s.v));
    const lunchN = b === 'lunch' ? ` · ${fmtMoney(sum(items) / items.length)} each` : '';
    return card('c-box bx-' + b, esc(BOXES[b].l), `${items.length} ${items.length === 1 ? 'payment' : 'payments'}${lunchN} · ${esc(BOXES[b].s)}`,
      `<div class="bxt">${fmtMoney(sum(items))}</div><table class="mtable">${subs.map(s => `<tr><td>${esc(s.l)}${s.n > 1 ? ` <span class="mute"><small>× ${s.n}</small></span>` : ''}</td><td class="bar"><i style="width:${mx ? (s.v / mx * 100).toFixed(1) : 0}%;background:${BOX_COL[b]}"></i></td><td>${fmtMoney(s.v)}</td></tr>`).join('')}</table>${list(items)}`); };
  const untagged = counted.filter(i => txCat(i).src === 'none' && spendBox(i).by === 'auto');
  const tagOpts = allTags();
  return `<div class="money">
    <div class="card mcard c-all"><div class="chead"><h3>Where the money went</h3><small>${counted.length} payments, each counted once${back.length ? ` · ${fmtMoney(sum(back))} back, net ${fmtMoney(total - sum(back))}` : ''} · <a href="#/spend/${ym}">sort them ›</a></small></div><div class="bxt">${fmtMoney(total)}</div>${bar}</div>
    <div class="mgrid">
    ${order.map(boxCard).join('')}
    ${back.length ? card('c-back', 'Money back', `refunds and money paid back to you · −${fmtMoney(sum(back))}`, `<table class="mtable small">${[...back].sort((a, b) => amountOf(b) - amountOf(a)).map(i => `<tr><td>${esc(nm(i))}</td><td><a href="#/day/${i.day}">${+i.day.slice(8)}</a></td><td>−${fmtMoney(amountOf(i))}</td></tr>`).join('')}</table>`,
      `A minus in your spreadsheet: subtracted from what you spent. If a minus was a slip, open the purchase and mark it a cost.`) : ''}
    ${transfers.length || dups.length || work.length ? card('c-tr', 'Not counted', `card bill, cash, copies${work.length ? ` · ${fmtMoney(sum(work))} for work` : ''}`, `<table class="mtable small">${work.map(i => `<tr><td>${esc(nm(i))} <span class="mute"><small>· for work</small></span></td><td><a href="#" data-open="${esc(i.id)}">${+i.day.slice(8)}</a></td><td>${fmtMoney(amountOf(i))}</td></tr>`).join('')}${transfers.map(i => `<tr><td>${esc(nm(i))}</td><td><a href="#/day/${i.day}">${+i.day.slice(8)}</a></td><td>${esc(i.meta?.Amount || '')}</td></tr>`).join('')}${dups.map(i => { const p = S.items.get(S.dupOf.get(i.id));
        return `<tr><td>${esc(nm(i))} <span class="mute"><small>· a copy of “${esc(p ? nm(p) : '')}”</small></span></td><td><a href="#" data-open="${esc(i.id)}">${+i.day.slice(8)}</a></td><td>${esc(i.meta?.Amount || '')}</td></tr>`; }).join('')}</table>`,
      `Cash is counted when you take it out, not as spending, and the card bill pays for purchases already counted one by one. A payment that is in two of your files is counted once; open it if two were really different purchases. Purchases your employer paid back: open one and answer “Who pays in the end”, or use “Mark as work…” on the day.`) : ''}
    ${untagged.length ? card('c-tag', 'Not sorted yet', `${untagged.length} purchase${untagged.length > 1 ? 's' : ''}`, `<table class="mtable small tagfix">${untagged.sort((a, b) => a.day < b.day ? -1 : 1).map(i => `<tr><td><a href="#" data-open="${esc(i.id)}">${esc(nm(i))}</a> <span class="mute"><small>· <a href="#/day/${i.day}">${+i.day.slice(8)}</a> · ${esc(i.meta?.Amount || '')}</small></span></td><td><select data-mwhat="${esc(i.id)}">${boxOptions('', 'What was it?')}</select></td></tr>`).join('')}</table>`,
      `Nothing about these says what they were, so they sit under Everyday and the rest. <a href="#/spend/${ym}">Sort them on the Purchases page ›</a>`) : ''}
    </div></div>`;
}

// what a purchase would be without its own choice: the payee's, else worked out
// the subcategory first; whose answer it is shows in the box's look (dashed: Lifelog's guess, italic: the payee's), and in words when the list is open
function baseOf(i) { const pf = payFix(i), c = pf && chosenBox(pf, i), a = c || autoBox(i); return {t: (a[1] && a[1] !== BOXES[a[0]].l ? a[1] + ' · ' : '') + BOXES[a[0]].l, by: c ? 'payee' : 'auto'}; }
const BY_NOTE = {auto: 'Lifelog’s guess', payee: 'as you set for the payee'};
const baseLabel = i => baseOf(i).t;
const baseCls = (i, cur) => cur ? '' : ` class="${baseOf(i).by === 'payee' ? 'spayee' : 'sguess'}" data-bynote="${BY_NOTE[baseOf(i).by]}"`;
// an open list says in words whose answer the top line is; closed, the box's look says it
document.addEventListener('focusin', e => { const sl = e.target; if (!(sl instanceof HTMLSelectElement) || !sl.dataset.bynote) return; const o = sl.options[0]; if (o && !o.dataset.t) { o.dataset.t = o.text; o.text += ' (' + sl.dataset.bynote + ')'; } });
document.addEventListener('focusout', e => { const sl = e.target; if (!(sl instanceof HTMLSelectElement) || !sl.dataset.bynote) return; const o = sl.options[0]; if (o?.dataset.t) { o.text = o.dataset.t; delete o.dataset.t; } });
document.addEventListener('change', e => { const sl = e.target; if (!(sl instanceof HTMLSelectElement) || !sl.dataset.bynote) return; const o = sl.options[0]; if (o?.dataset.t) { o.text = o.dataset.t; delete o.dataset.t; } if (sl.value) sl.classList.remove('sguess', 'spayee'); });
// ---- Purchases: search everything you have paid for, and put a purchase, or everything from one payee, in its box
const whoOptions = (cur, auto) => `<option value="">${esc(auto)}</option>` + Object.entries(whoL()).map(([v, l]) => `<option value="${esc(v)}"${cur === v ? ' selected' : ''}>${l}</option>`).join('');
const payerOptions = (cur, auto) => `<option value="">${esc(auto)}</option>` + Object.entries(PAYER_L).map(([v, l]) => `<option value="${v}"${cur === v ? ' selected' : ''}>${v === 'work' ? 'My employer (for work, not counted)' : l}</option>`).join('');
const boxOptions = (cur, withAuto) => (withAuto ? `<option value="">${esc(withAuto)}</option>` : '') + BOX_ORDER.map(b => `<optgroup label="${esc(BOXES[b].l)}">${
  b === 'lunch' ? `<option value="lunch"${cur === 'lunch' ? ' selected' : ''}>Workday lunch (by place)</option>` : (b === 'takeaway' || b === 'car' ? [`${b}`] : []).map(v => `<option value="${v}"${cur === v ? ' selected' : ''}>${esc(BOXES[b].l)} (worked out)</option>`).join('') + BOXES[b].subs.map(s => `<option value="${b}/${esc(s)}"${cur === `${b}/${s}` ? ' selected' : ''}>${esc(s)}</option>`).join('')}</optgroup>`).join('')
;
async function renderSpend(arg) {
  const el = $('#v-spend');
  if (arg && /^\d{4}(-\d\d)?$/.test(arg)) { S.spPeriod = arg; S.spBox = ''; }
  else if (arg && BOXES[arg]) { S.spBox = arg; }
  S.spPeriod ??= ''; S.spBox ??= ''; S.spOpen ||= new Set();
  const all = [...S.items.values()].filter(i => i.kind === 'transaction' && !S.dupOf?.has(i.id));
  if (!S.eatStayAll) { el.innerHTML = '<h1>Purchases</h1><p class="mute">Working it out…</p>'; await ensureEatStays(all); S.eatStayAll = 1; }
  const years = [...new Set(all.map(i => i.day.slice(0, 4)))].sort().reverse();
  const months = S.spPeriod.length === 7 ? [S.spPeriod] : [];
  el.innerHTML = `<div class="sphead"><h1>Purchases</h1><p class="mute">Search everything you have paid for and sort it: what it was (its box on the month page), who it was for, and who pays in the end. A choice for one purchase wins over one for its payee; a payee choice covers every payment from it, past and future. <a href="#/shops">Thrift and record shops →</a></p></div>
    <div class="spctl">
      <input id="spQ" type="search" placeholder="Search: name, category, place, amount" value="${esc(S.spQ || '')}">
      <select id="spPer"><option value="">All years</option>${months.map(m => `<option value="${m}" selected>${esc(new Date(m + '-15T12:00').toLocaleDateString(LANG, {month: 'long', year: 'numeric'}))}</option>`).join('')}${years.map(y => `<option value="${y}"${S.spPeriod === y ? ' selected' : ''}>${y}</option>`).join('')}</select>
      <select id="spBox"><option value="">Every box</option>${BOX_ORDER.map(b => `<option value="${b}"${S.spBox === b ? ' selected' : ''}>${esc(BOXES[b].l)}</option>`).join('')}<option value="other"${S.spBox === 'other' ? ' selected' : ''}>Not sorted (Everyday · Other)</option><option value="mine"${S.spBox === 'mine' ? ' selected' : ''}>Your own choices</option><option value="gift"${S.spBox === 'gift' ? ' selected' : ''}>Gifts</option><option value="work"${S.spBox === 'work' ? ' selected' : ''}>For work, not counted</option><option value="owed"${S.spBox === 'owed' ? ' selected' : ''}>Paid for others, paid back</option></select>
    </div>
    <div id="spPeople" class="sppeople"></div>
    <div id="spSum" class="mute"></div><div id="spMis"></div><div id="spList"></div>`;
  drawPeople();
  const draw = () => {
    const q = (S.spQ || '').trim().toLowerCase();
    let res = all.filter(i => !S.spPeriod || i.day.startsWith(S.spPeriod));
    if (q) res = res.filter(i => [i.title, nm(i), catText(i), i.meta?.Amount, i.pid ? placeName(rootOf(i.pid)) : '', boxLabel(spendBox(i)), ...(ONLINE_SHOP.test(i.title || '') || S.mailBy?.has(i.id) ? itemsOf(i).map(x => x[0]) : [])].join(' ').toLowerCase().includes(q));
    if (S.spBox === 'other') res = res.filter(i => { const r = spendBox(i); return r?.b === 'rest' && r.s === 'Other'; });
    else if (S.spBox === 'mine') res = res.filter(i => { const r = spendBox(i); return (r && r.by !== 'auto') || whoOf(i).by !== 'auto' || payerOf(i).by !== 'auto'; });
    else if (S.spBox === 'gift') res = res.filter(giftOf);
    else if (S.spBox === 'owed') res = res.filter(i => payerOf(i).v === 'other');
    else if (S.spBox === 'work') res = res.filter(isWorkTx);
    else if (S.spBox) res = res.filter(i => spendBox(i)?.b === S.spBox);
    const groups = new Map();
    for (const i of res) { const k = payKey(i) || i.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
    const G = [...groups].map(([k, l]) => ({k, l, v: l.reduce((t, i) => t + (spendBox(i) ? amountOf(i) : 0), 0)})).sort((a, b) => b.v - a.v || b.l.length - a.l.length);
    const tot = G.reduce((t, g) => t + g.v, 0);
    { const mis = placeMisfits(res), n = mis.reduce((t, g) => t + g.l.length, 0);
      $('#spMis').innerHTML = !mis.length ? '' : `<details class="spmis"${S.spMisOpen ? ' open' : ''}><summary>⚠️ Place and purchase disagree <span class="mute">· ${n} purchase${n > 1 ? 's' : ''} at ${mis.length} place${mis.length > 1 ? 's' : ''}</span></summary>
        <p class="mute"><small>What you bought doesn't fit the kind of place it's linked to, so the link may be wrong (a shop next door) or the place's kind is. Pairs that go together by nature aren't listed: a car wash at a gas station, a drink at a hotel or a concert, a café at a museum or a ticket bought at a café, parking at work, records at a second-hand shop, anything in a shopping centre.</small></p>
        <table class="mtable small">${mis.slice(0, 40).map(g => `<tr><td>${esc(nm(g.l[0]))}${g.l.length > 1 ? ` <span class="mute"><small>× ${g.l.length}</small></span>` : ''} <span class="mute"><small>· ${esc(boxLabel(g.r))}</small></span></td><td><a href="#" data-place="${esc(g.pid)}">${esc(placeName(g.pid))}</a> <span class="mute"><small>· ${esc(cat(g.pk)?.l || '')}</small></span></td><td><button data-open="${esc(g.l[0].id)}">Fix link</button></td></tr>`).join('')}</table></details>`;
      const d = $('#spMis details'); if (d) d.ontoggle = () => { S.spMisOpen = d.open; }; }
    $('#spSum').innerHTML = `${res.length.toLocaleString(LANG)} payments from ${G.length.toLocaleString(LANG)} payees · ${fmtMoney(tot)}${G.length > S.spMax ? ` · the ${S.spMax} biggest shown` : ''}`;
    $('#spList').innerHTML = G.slice(0, S.spMax).map(g => {
      const rs = g.l.map(spendBox), lbls = new Map(); rs.forEach(r => { const l = boxLabel(r); lbls.set(l, (lbls.get(l) || 0) + 1); });
      const top = [...lbls].sort((a, b) => b[1] - a[1]).map(([l, n]) => [l === 'Not counted' ? 'Not counted (work, card bill, cash or money back)' : l, n]), pf = S.spendFix?.[g.k] || S.whoFix?.[g.k] || S.payerFix?.[g.k] || '', yrs = [...new Set(g.l.map(i => i.day.slice(0, 4)))].sort();
      const b0 = rs.find(Boolean)?.b, nWork = g.l.filter(isWorkTx).length;
      return `<details class="spg" data-k="${esc(g.k)}"${S.spOpen.has(g.k) ? ' open' : ''}><summary><i class="bxdot" style="background:${b0 ? BOX_COL[b0] : 'var(--line2)'}"></i><span class="spn">${esc(nm(g.l[0]).replace(/\s+\d[\d ,.-]*$/, ''))}</span>
        <span class="spm">${g.l.length} × · ${yrs[0]}${yrs.length > 1 ? '–' + yrs.at(-1) : ''}</span><span class="spv">${fmtMoney(g.v)}</span>
        <span class="spb">${esc(top[0][0])}${top.length > 1 ? ` <span class="mute">+ ${top.length - 1} other</span>` : ''}${pf ? ' <span class="yours">payee: yours</span>' : ''}${nWork ? ` <span class="mute">· ${nWork} for work, not counted</span>` : ''}</span></summary>
        <div class="spbody">${S.spOpen.has(g.k) ? spBody(g) : ''}</div></details>`; }).join('') + (G.length > S.spMax ? `<button id="spMore">Show more</button>` : '');
    $$('#spList details.spg').forEach(d => d.ontoggle = () => { const g = G.find(x => x.k === d.dataset.k); if (d.open) { S.spOpen.add(g.k); $('.spbody', d).innerHTML = spBody(g); } else S.spOpen.delete(g.k); });
    $('#spMore') && ($('#spMore').onclick = () => { S.spMax += 150; draw(); });
  };
  const spBody = g => { const pf = S.spendFix?.[g.k] || '';
    const raws = new Map(); g.l.forEach(i => { const k = shopKey(i.title); if (!raws.has(k)) raws.set(k, {t: i.title, n: 0}); raws.get(k).n++; });
    const own = [...raws.keys()].some(k => S.nameFix?.[k]), auto = [...raws.keys()].some(k => S.nameAuto?.has(k) && !S.nameFix?.[k]);
    const other = [...raws.values()].filter(r => r.t !== nm(g.l[0]));
    return `<div class="sppay spname"><label>Name</label><input data-spname="${esc(g.k)}" value="${esc(nm(g.l[0]))}"><button data-spnamesave="${esc(g.k)}">Rename</button>${own ? `<button data-spnameauto="${esc(g.k)}">Back to ${auto ? 'automatic' : 'as imported'}</button>` : ''}
      ${other.length ? `<small class="mute">${own ? 'Your name' : 'Named automatically'} for ${other.map(r => `“${esc(r.t)}” (${r.n})`).join(', ')}</small>` : ''}</div>
      <div class="sppay"><label>Everything from this payee</label><select data-sppay="${esc(g.k)}" title="What it was"${pf ? '' : ' class="sguess" data-bynote="Lifelog guesses each one"'}>${boxOptions(pf, 'Each one on its own')}</select>
        <select data-sppayw="${esc(g.k)}" title="Who it was for">${whoOptions(S.whoFix?.[g.k] || '', 'For: Lifelog guesses')}</select>
        <select data-sppayp="${esc(g.k)}" title="Who pays in the end">${payerOptions(S.payerFix?.[g.k] || '', 'Paid by: me, unless Lifelog sees otherwise')}</select></div>
      <table class="mtable small sptab">${[...g.l].sort((a, b) => a.day < b.day ? 1 : -1).map(i => { const r = spendBox(i);
        return `<tr><td><a href="#" data-open="${esc(i.id)}">${esc(fmtDay(i.day, {day: 'numeric', month: 'short', year: 'numeric'}))}</a> <span class="mute"><small>${nm(i) !== i.title ? esc(i.title) + ' · ' : ''}${esc(catText(i))}</small></span>${(x => x.length ? `<br><small class="spitems">${S.mailBy?.get(i.id)?.kind === 'order' ? '📦 ' : ''}${esc(x.slice(0, 3).map(y => y[0]).join(' · ').slice(0, 160))}${x.length > 3 ? ` +${x.length - 3}` : ''}</small>` : '')(ONLINE_SHOP.test(i.title || '') || S.mailBy?.has(i.id) ? itemsOf(i) : [])}</td><td>${isNeg(i) ? '−' : ''}${fmtMoney(amountOf(i))}</td>
          <td>${r || isWorkTx(i) ? `<select data-spit="${esc(i.id)}" title="What it was"${isWorkTx(i) ? ' disabled' : baseCls(i, i.box)}>${boxOptions(i.box || '', isWorkTx(i) ? 'For work: not counted' : baseLabel(i))}</select>` : '<span class="mute"><small>not counted</small></span>'}</td>
          <td>${r || isWorkTx(i) ? `<select data-spwho="${esc(i.id)}" title="Who it was for">${(w => whoOptions(w.by === 'you' ? w.v : '', (w.by === 'payee' ? 'As the payee: ' : 'For: ') + whoLabel(w.v)))(whoOf(i))}</select>
            <select data-sppayer="${esc(i.id)}" title="Who pays in the end">${(p => payerOptions(p.by === 'you' ? p.v : '', (p.by === 'payee' ? 'As the payee: ' : 'Paid by: ') + PAYER_L[p.v]))(payerOf(i))}</select>` : ''}</td></tr>`; }).join('')}</table>`; };
  S.spMax = 150;
  let tm; $('#spQ').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { S.spQ = e.target.value; S.spMax = 150; draw(); }, 200); };
  $('#spPer').onchange = e => { S.spPeriod = e.target.value; draw(); };
  $('#spBox').onchange = e => { S.spBox = e.target.value; draw(); };
  // the people you buy for: kept with your data (synced and in backups), so no names are in the app itself
  function drawPeople(edit) {
    const box = $('#spPeople'), P = people();
    if (edit) {
      box.innerHTML = `<small class="mute">People you buy for, separated by commas:</small> <input id="ppIn" value="${esc(P.join(', '))}" placeholder="for example your children"> <button id="ppSave">Save</button> <a href="#" id="ppCancel"><small>cancel</small></a>`;
      const save = async () => { const want = [...new Set($('#ppIn').value.split(',').map(x => x.trim()).filter(Boolean))];
        for (const n of Object.keys(S.people)) if (!want.includes(n)) S.people[n] = false;
        for (const n of want) S.people[n] = true;
        await dbPut('meta', S.people, 'people'); setFamilyBox(); txCatCache.clear(); drawPeople(); draw(); toast(want.length ? 'Saved: ' + want.join(', ') : 'No one saved'); };
      $('#ppSave').onclick = save; $('#ppIn').onkeydown = e => { if (e.key === 'Enter') save(); };
      $('#ppCancel').onclick = e => { e.preventDefault(); drawPeople(); }; $('#ppIn').focus(); return;
    }
    box.innerHTML = `<small class="mute">${P.length ? `People you buy for: <b>${esc(P.join(', '))}</b>` : 'Add the people you buy for, such as your children, to sort purchases as for them or as gifts.'} <a href="#" id="ppEdit">${P.length ? 'change' : 'add'}</a></small>`;
    $('#ppEdit').onclick = e => { e.preventDefault(); drawPeople(1); };
  }
  el.onclick = async e => {
    const sv = e.target.closest('[data-spnamesave]'), au = e.target.closest('[data-spnameauto]'); if (!sv && !au) return;
    const k = (sv || au).dataset.spnamesave || (sv || au).dataset.spnameauto, g = [...new Map(all.map(i => [payKey(i), 1])).keys()].includes(k) ? all.filter(i => payKey(i) === k) : [];
    const name = sv ? $(`input[data-spname="${CSS.escape(k)}"]`, el).value.trim() : '';
    S.nameFix ||= {};
    for (const rk of new Set(g.map(i => shopKey(i.title)))) { if (name && name !== g.find(i => shopKey(i.title) === rk).title) S.nameFix[rk] = name; else delete S.nameFix[rk]; }
    await dbPut('meta', S.nameFix, 'nameFix'); buildNames();
    // what you chose for the payee follows it to its new name
    const nk = g.length ? payKey(g[0]) : k;
    if (nk !== k) for (const F of ['spendFix', 'whoFix', 'payerFix']) if (S[F]?.[k] != null) { S[F][nk] ??= S[F][k]; delete S[F][k]; await dbPut('meta', S[F], F); }
    if (S.spOpen.delete(k)) S.spOpen.add(nk);
    toast(name ? `Shown as “${name}”` : 'Name back to automatic'); const y = scrollY; draw(); scrollTo(0, y);
  };
  el.onchange = async e => {
    const s = e.target; const y = scrollY;
    const one = (id, q) => setSort(S.items.get(id), q, s.value || null, false);
    const pay = async (k, F) => { S[F] ||= {}; if (s.value) S[F][k] = s.value; else delete S[F][k]; await dbPut('meta', S[F], F); };
    if (s.dataset.spit) await one(s.dataset.spit, 'what');
    else if (s.dataset.spwho) await one(s.dataset.spwho, 'who');
    else if (s.dataset.sppayer) await one(s.dataset.sppayer, 'payer');
    else if (s.dataset.sppay) await pay(s.dataset.sppay, 'spendFix');
    else if (s.dataset.sppayw) await pay(s.dataset.sppayw, 'whoFix');
    else if (s.dataset.sppayp) await pay(s.dataset.sppayp, 'payerFix');
    else return;
    toast('Saved'); draw(); scrollTo(0, y);
  };
  draw();
}
async function renderMonth(ym) {
  const el = $('#v-month'), [Y, M] = ym.split('-').map(Number);
  const first = `${ym}-01`, nDays = new Date(Date.UTC(Y, M, 0)).getUTCDate();
  const dates = [...Array(nDays)].map((_, i) => `${ym}-${pad(i + 1)}`);
  const shift = k => { const d = new Date(Date.UTC(Y, M - 1 + k, 1)); return d.toISOString().slice(0, 7); };
  const title = new Date(first + 'T12:00').toLocaleDateString(LANG, {month: 'long', year: 'numeric'});
  S.month = ym;
  el.innerHTML = `<div class="dayhead"><div class="dtitle"><h1>${esc(title)}</h1></div></div><p class="mute">Working it out…</p>`;
  const recs = (await Promise.all(dates.map(d => dbGet('days', d)))).filter(Boolean);
  if (location.hash !== '#/month/' + ym && !(location.hash === '#/month' && ym)) { /* user moved on */ }
  const byDate = new Map(recs.map(r => [r.date, r]));
  const items = dates.flatMap(d => S.byDay.get(d) || []);
  const dups = items.filter(i => i.kind === 'transaction' && S.dupOf?.has(i.id)), tx = items.filter(i => i.kind === 'transaction' && !S.dupOf?.has(i.id)), kindOf = i => S.money?.get(i.id) || 'place', bills = tx.filter(i => kindOf(i) === 'bill'), other = tx.filter(i => kindOf(i) === 'place'),
    noplace = tx.filter(i => kindOf(i) === 'noplace'), transfers = tx.filter(i => kindOf(i) === 'transfer'), cars = tx.filter(i => kindOf(i) === 'car'), back = tx.filter(i => kindOf(i) === 'back');
  const openTx = other.filter(i => txMapState(i, null) === 'open');

  // home: the place you spend most nights at
  if (!S.homeLL) { let best = null; for (const q of S.places.values()) if (!q.alias && placeCat(q) === 'home' && (!best || (q.en || 0) > (best.en || 0))) best = q; S.homeLL = best?.ll || null; }

  let km = 0, tracked = 0; const placesSeen = new Set(), workDays = [], lunches = [], special = [], awayDays = [];
  let flights = 0;
  for (const d of dates) {
    const s = S.summary[d]; if (s) { km += s.km; tracked++; }
    const rec = byDate.get(d); if (!rec) continue;
    const vis = rec.v.map(v => { const r = resolveVisit(v); return {s: v.s, e: v.e, pid: r.pid, purpose: r.purpose, lunchAtWork: r.lunchAtWork}; });
    vis.forEach(v => placesSeen.add(v.pid));
    flights += rec.a.filter(a => effMode(a) === 'FLYING').length;
    const wd = new Date(d + 'T12:00Z').getUTCDay();
    // a working day: at least three hours at a work place
    const workMin = vis.filter(v => isWorkPlace(S.places.get(v.pid))).reduce((t, v) => t + Math.max(0, minOfDay(v.e, d) - minOfDay(v.s, d)), 0);
    if (workMin >= 180) workDays.push(d);
    // lunch: a recorded lunch visit, else one worked out from a purchase, else a lunch-tagged purchase
    if (wd >= 1 && wd <= 5) {
      const dayTx = (S.byDay.get(d) || []).filter(i => i.kind === 'transaction' && !S.offDay.has(i.id));
      const lv = vis.find(v => v.purpose === 'lunch' && !v.lunchAtWork && isEatPlace(S.places.get(v.pid)));
      let L = null;
      if (lv) { const paid = dayTx.filter(i => i.pid && rootOf(i.pid) === lv.pid); L = {d, pid: lv.pid, name: placeName(lv.pid), amount: paid.reduce((t, i) => t + amountOf(i), 0), how: 'visit'}; }
      else {
        for (const v of vis) { const x = inferLunch(d, v, vis); if (x) { L = {d, pid: x.unknown ? null : x.pid, name: x.unknown ? x.paid.title : placeName(x.pid), amount: x.paid.amount || 0, how: 'purchase'}; break; } }
        if (!L) { const t = dayTx.find(i => (i.tags || []).some(g => /^lunch/i.test(g))); if (t) L = {d, name: t.title, amount: amountOf(t), how: 'purchase only'}; }
      }
      if (L) lunches.push(L);
    }
    // restaurants that are not everyday places: rarely visited, or a dinner out
    for (const v of vis) {
      const q = S.places.get(v.pid); if (!q || !FOOD.has(placeCat(q))) continue;
      if ((q.en || 0) <= 3 || (v.purpose === 'dinner' && (q.en || 0) <= 10)) special.push({d, pid: v.pid, first: q.edays?.[0] === d});
    }
    // away from home
    if (S.homeLL) {
      let far = null;
      for (const v of vis) { const q = S.places.get(v.pid); if (!q?.ll) continue; const dist = hav(q.ll, S.homeLL); if (!far || dist > far.dist) far = {dist, q}; }
      if (far && far.dist > 80000) awayDays.push({d, far});
    }
  }
  // consecutive days away become one trip
  const trips = [];
  for (const a of awayDays) {
    const t = trips.at(-1);
    if (t && minsBetween(t.e + 'T00:00', a.d + 'T00:00') <= 1440) { t.e = a.d; t.days.push(a); } else trips.push({s: a.d, e: a.d, days: [a]});
  }
  for (const t of trips) {
    const far = t.days.reduce((x, y) => y.far.dist > x.far.dist ? y : x).far;
    const places = [...new Set(t.days.map(a => a.far.q.g?.city || placeName(a.far.q.id)))];
    t.label = places.slice(0, 3).join(', ') + (far.q.g?.country && far.q.g.country !== 'Sverige' && far.q.g.country !== 'Sweden' ? ` (${far.q.g.country})` : '');
    t.dist = far.dist;
  }
  // purchases that stand out: well above what you usually spend in that category
  if (!S.txP) {
    const byTag = new Map();
    for (const it of S.items.values()) if (it.kind === 'transaction' && S.money?.get(it.id) === 'place') { const t = txCat(it).cat; if (!byTag.has(t)) byTag.set(t, []); byTag.get(t).push(amountOf(it)); }
    S.txP = new Map([...byTag].map(([t, a]) => { a.sort((x, y) => x - y); return [t, {p90: a[Math.floor(a.length * 0.9)] || 0, med: a[Math.floor(a.length / 2)] || 0}]; }));
  }
  const outliers = other.map(i => { const st = S.txP.get(txCat(i).cat) || {p90: 0, med: 0}; return {i, a: amountOf(i), st}; })
    .filter(x => x.a >= 500 && x.a >= Math.max(x.st.p90 * 1.5, x.st.med * 4)).sort((x, y) => y.a - x.a).slice(0, 8);
  const concerts = items.filter(i => i.kind === 'concert');
  const ytSes = dates.flatMap(d => ytSessions(d)), ytN = ytSes.reduce((t, x) => t + x.l.length, 0), ytDaysN = dates.filter(d => ytDays().has(d)).length, ytMin = ytSes.reduce((t, x) => t + ytMins(x), 0);
  const watched = items.filter(i => i.kind === 'watched'), wShows = [...watched.reduce((m, i) => m.set(i.title, (m.get(i.title) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
  const photos = items.filter(i => i.kind === 'photo').length + dates.reduce((t, d) => t + (S.ppSum?.[d]?.n || 0), 0);
  const wx = dates.map(d => S.wxDays?.[d]?.d).filter(Boolean);
  const spend = other.reduce((t, i) => t + amountOf(i), 0), billSum = bills.reduce((t, i) => t + amountOf(i), 0), npSum = noplace.reduce((t, i) => t + amountOf(i), 0) + cars.reduce((t, i) => t + amountOf(i), 0);
  // money: four groups, each its own colour and its own breakdown
  await ensureEatStays(tx);
  const incList = items.filter(i => i.kind === 'income'), incAll = incList.reduce((t, i) => t + amountOf(i), 0);
  const moneyHtml = moneySection(ym, {transfers, back, tx, dups}), spentAll = tx.reduce((t, i) => t + (spendBox(i) ? amountOf(i) : 0), 0);
  const lunchSum = lunches.reduce((t, l) => t + l.amount, 0);
  const lunchBy = new Map(); for (const l of lunches) { const k = l.pid || l.name; const o = lunchBy.get(k) || {name: l.name, pid: l.pid, n: 0, sum: 0}; o.n++; o.sum += l.amount; lunchBy.set(k, o); }
  const tagSum = new Map(); for (const i of other) { const t = (i.tags || [])[0] || 'Other'; tagSum.set(t, (tagSum.get(t) || 0) + amountOf(i)); }
  const fd = d => fmtDay(d, {weekday: 'short', day: 'numeric', month: 'short'});
  const dl = d => `<a href="#/day/${d}">${esc(fd(d))}</a>`;
  const card = (h, body) => body ? `<div class="card"><h3>${h}</h3>${body}</div>` : '';
  // per-day charts: distance (Google Timeline) and spending (bank files, bills left out)
  const dayKm = dates.map(d => (S.summary[d]?.km || 0) / 1000);
  const daySpend = dates.map(d => other.filter(i => i.day === d).reduce((t, i) => t + amountOf(i), 0));
  const bars = (vals, fmt, what) => { const mx = Math.max(...vals, 0);
    return `<div class="bars">${vals.map((v, i) => { const d = dates[i], wd = new Date(d + 'T12:00Z').getUTCDay();
      return `<a href="#/day/${d}" class="${wd === 0 || wd === 6 ? 'we' : ''}${v ? '' : ' none'}" title="${esc(fd(d))} · ${v ? fmt(v) : 'no ' + what}"><i style="height:${mx ? (v / mx * 100).toFixed(1) : 0}%"></i></a>`; }).join('')}</div>
      <div class="bx">${dates.map(d => `<span>${+d.slice(8) === 1 || +d.slice(8) % 5 === 0 ? +d.slice(8) : ''}</span>`).join('')}</div>`; };
  const chart = (h, vals, fmt, what, note) => `<div class="card"><div class="chead"><h3>${h}</h3><small>max ${fmt(Math.max(...vals, 0))} · total ${fmt(vals.reduce((t, v) => t + v, 0))}</small></div>${bars(vals, fmt, what)}<p class="mute" style="margin:.5em 0 0"><small>${note}</small></p></div>`;
  const barTd = (v, mx) => `<td class="bar"><i style="width:${mx ? (v / mx * 100).toFixed(1) : 0}%"></i></td>`;
  const lunchMax = Math.max(0, ...[...lunchBy.values()].map(o => o.n)), tagMax = Math.max(0, ...tagSum.values());

  el.innerHTML = `<div class="dayhead"><div class="dtitle"><h1>${esc(title)}</h1></div></div>
    <div class="totals mstats">
      <div><b>${workDays.length}</b><span>working days</span></div>
      <div><b>${lunches.length}</b><span>lunches${lunchSum ? ' · ' + fmtMoney(lunchSum) : ''}</span></div>
      <div><b>${fmtKm(km)}</b><span>travelled · ${tracked} days tracked</span></div>
      <div><b>${placesSeen.size}</b><span>places</span></div>
      <div><b>${fmtMoney(spentAll)}</b><span>spent · <a href="#/spend/${ym}">purchases ›</a></span></div>
      ${incAll ? `<div class="earned"><b>${fmtMoney(incAll)}</b><span>earned · ${incList.length} payment${incList.length > 1 ? 's' : ''} in</span></div>` : ''}
      ${openTx.length ? `<div><b>${openTx.length}</b><span>purchase${openTx.length > 1 ? 's' : ''} not on map · <a href="#" data-placetour="${ym}">place them ›</a></span></div>` : ''}
      ${concerts.length ? `<div><b>${concerts.length}</b><span>concert${concerts.length > 1 ? 's' : ''}</span></div>` : ''}
      ${photos ? `<div><b>${photos.toLocaleString(LANG)}</b><span>photos</span></div>` : ''}
      ${watched.length ? `<div><b>${watched.length}</b><span>watched · ${new Set(watched.map(i => i.day)).size} days</span></div>` : ''}
      ${ytN ? `<div><b>${ytN.toLocaleString(LANG)}</b><span>YouTube videos · ${ytDaysN} days</span></div>` : ''}
      ${wx.length ? `<div><b>${Math.round(wx.reduce((t, w) => t + (w[0] + w[1]) / 2, 0) / wx.length)}°</b><span>average · ${wx.filter(w => w[2] >= 1).length} rainy${wx.some(w => w[3] >= 0.5) ? ` · ${wx.filter(w => w[3] >= 0.5).length} snowy` : ''} days</span></div>` : ''}
    </div>
    <div class="charts">
      ${chart('Distance per day', dayKm, v => (v < 10 ? v.toFixed(1) : Math.round(v)) + ' km', 'trips', 'From Google Timeline. Lighter bars are weekends; click a bar to open the day.')}
      ${chart('Spending per day', daySpend, fmtMoney, 'purchases', 'Purchases from your bank files. Monthly bills and double-imported purchases are left out.')}
    </div>
    ${incList.length ? `<div class="card mcard c-inc"><div class="chead"><h3>Money in</h3><small>not counted as spending</small></div>
      <table class="mtable">${Object.keys(INC_L).map(k => [k, incList.filter(i => i.inc === k)]).filter(([, a]) => a.length).map(([k, a]) => `<tr><td>💰 ${INC_L[k]}${a.length > 1 ? ` <span class="mute"><small>× ${a.length}</small></span>` : ''}${a.length === 1 && a[0].title !== INC_L[k] ? ` <span class="mute"><small>· ${esc(a[0].title)}</small></span>` : ''}</td><td>${a.length <= 4 ? a.map(i => `<a href="#" data-open="${esc(i.id)}">${+i.day.slice(8)}</a>`).join(' ') : ''}</td><td>${fmtMoney(a.reduce((t, i) => t + amountOf(i), 0))}</td></tr>`).join('')}</table>
      <p>Earned ${fmtMoney(incAll)}, spent ${fmtMoney(spentAll)}: <b class="${incAll >= spentAll ? 'pos' : 'neg'}">${incAll >= spentAll ? '+' : '−'}${fmtMoney(Math.abs(incAll - spentAll))}</b></p></div>` : ''}
    ${moneyHtml}
    ${groMonthHtml(ym)}
    <div class="mgrid">
    ${card('Travel', trips.length || flights ? `${trips.length ? `<ol class="mlist">${trips.map(t => `<li><b>${esc(t.label)}</b> <span class="mute">· ${t.s === t.e ? dl(t.s) : `${dl(t.s)} – ${dl(t.e)} · ${t.days.length} days`} · up to ${fmtKm(t.dist)} from home</span></li>`).join('')}</ol>` : '<p class="mute">No trips away from home.</p>'}${flights ? `<p class="mute"><small>${flights} flight${flights > 1 ? 's' : ''}</small></p>` : ''}` : '')}
    ${card('YouTube', ytN ? `<p>${ytN.toLocaleString(LANG)} videos on ${ytDaysN} day${ytDaysN > 1 ? 's' : ''} · about ${fmtDur(ytMin / Math.max(1, ytDaysN))} a day you watched <span class="mute"><small>(from when videos start)</small></span></p>${(ch => { const mx = ch[0]?.[1] || 1; return `<ol class="mlist ytbars">${ch.map(([c, n]) => `<li><i style="width:${Math.max(4, Math.round(110 * n / mx))}px"></i>${esc(c)} <span class="mute">${n}</span></li>`).join('')}</ol>`; })(ytChannels(ytSes.flatMap(x => x.l), 8))}` : '')}
    ${card('Watched', wShows.length ? `<ol class="mlist">${wShows.slice(0, 12).map(([t, n]) => { const ds = [...new Set(watched.filter(i => i.title === t).map(i => i.day))].sort(), film = watched.find(i => i.title === t && !i.meta?.Season && !i.meta?.Episode); return `<li>${film ? '🎬' : '📺'} <b>${esc(t)}</b> <span class="mute">· ${film ? (n > 1 ? n + ' times · ' : '') : n + ' episode' + (n > 1 ? 's' : '') + ' · '}${ds.length > 1 ? `${dl(ds[0])} – ${dl(ds.at(-1))}` : dl(ds[0])}</span></li>`; }).join('')}</ol>${wShows.length > 12 ? `<p class="mute"><small>and ${wShows.length - 12} more</small></p>` : ''}` : '')}
    ${card('Concerts', concerts.length ? `<ol class="mlist">${concerts.map(c => `<li><b>${esc(c.title)}</b> <span class="mute">· ${dl(c.day)}${c.pid ? ' · ' + esc(placeName(c.pid)) : ''}</span></li>`).join('')}</ol>` : '')}
    ${card('Lunches', lunches.length ? `<p>${lunches.length} lunches on ${workDays.length} working days${lunchSum ? `, ${fmtMoney(lunchSum)} in all, about ${fmtMoney(lunchSum / Math.max(1, lunches.filter(l => l.amount).length))} each` : ''}.</p>
      <table class="mtable">${[...lunchBy.values()].sort((a, b) => b.n - a.n).map(o => `<tr><td>${o.pid ? placeIcon(o.pid) : '💳'} ${esc(o.name)}</td>${barTd(o.n, lunchMax)}<td>${o.n}×</td><td>${o.sum ? fmtMoney(o.sum) : ''}</td></tr>`).join('')}</table>
      <p class="mute"><small>From lunch-time visits Google recorded, lunches worked out from purchases, and lunch purchases without a visit.</small></p>` : '')}
    ${card('Special restaurants', special.length ? `<ol class="mlist">${special.map(x => `<li>${placeIcon(x.pid)} <b>${esc(placeName(x.pid))}</b> <span class="mute">· ${dl(x.d)}${x.first ? ' · first visit' : ''} · ${S.places.get(x.pid).en} visit${S.places.get(x.pid).en > 1 ? 's' : ''} in all</span></li>`).join('')}</ol>` : '')}
    ${card('Purchases that stand out', outliers.length ? `<ol class="mlist">${outliers.map(x => `<li><b>${esc(x.i.title)}</b> ${fmtMoney(x.a)} <span class="mute">· ${dl(x.i.day)} · ${esc(txCatL(txCat(x.i).cat))}${x.st.med ? ` · you usually spend about ${fmtMoney(x.st.med)}` : ''}</span></li>`).join('')}</ol>` : '')}
    </div>`;
  { const ms = $('.mstats', el); if (ms) monthTiles.set(ym, ms.innerHTML); }
}
// ---- Day themes: the day's weather, what kind of day it was, where, and what stood out, as a title and a sky
const HOL = new Map();
// Swedish holidays and eves for a year: {'MM-DD': {n: name, t: as in "En solig …", off: a day off}}.
// Every one follows a rule (a date, days from Easter, or a weekday in a range), so nothing has to be looked up.
// Days off: the public holidays (lag 1989:253) and the eves that are days off in practice (midsommar-, jul-, nyårsafton);
// the other eves are ordinary workdays.
function swHolidays(y) {
  if (HOL.has(y)) return HOL.get(y);
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const em = Math.floor((h + l - 7 * m + 114) / 31), ed = ((h + l - 7 * m + 114) % 31) + 1, easter = Date.UTC(y, em - 1, ed);
  const at = (t, n) => new Date(t + n * 864e5).toISOString().slice(5, 10), out = {};
  const put = (md, n, t, off) => { out[md] = {n, t, off}; };
  // the Saturday from a date range, and the day before it
  const sat = (m0, d0) => { for (let dd = 0; dd < 7; dd++) { const t = Date.UTC(y, m0, d0 + dd); if (new Date(t).getUTCDay() === 6) return t; } };
  put('01-01', 'Nyårsdagen', 'nyårsdag', true);
  put('01-05', 'Trettondagsafton', 'trettondagsafton', false);
  put('01-06', 'Trettondedag jul', 'trettondedag jul', true);
  put(at(easter, -3), 'Skärtorsdagen', 'skärtorsdag', false);
  put(at(easter, -2), 'Långfredagen', 'långfredag', true);
  put(at(easter, -1), 'Påskafton', 'påskafton', false);
  put(at(easter, 0), 'Påskdagen', 'påskdag', true);
  put(at(easter, 1), 'Annandag påsk', 'annandag påsk', true);
  put('04-30', 'Valborgsmässoafton', 'valborgsmässoafton', false);
  put('05-01', 'Första maj', 'första maj', true);
  put(at(easter, 39), 'Kristi himmelsfärdsdag', 'Kristi himmelsfärdsdag', true);
  put(at(easter, 48), 'Pingstafton', 'pingstafton', false);
  put(at(easter, 49), 'Pingstdagen', 'pingstdag', true);
  if (y <= 2004) put(at(easter, 50), 'Annandag pingst', 'annandag pingst', true);
  if (y >= 1983) put('06-06', 'Sveriges nationaldag', 'nationaldag', y >= 2005);
  const ms = sat(5, 20); put(at(ms, -1), 'Midsommarafton', 'midsommarafton', true); put(at(ms, 0), 'Midsommardagen', 'midsommardag', true);
  const ah = sat(9, 31); put(at(ah, -1), 'Allhelgonaafton', 'allhelgonaafton', false); put(at(ah, 0), 'Alla helgons dag', 'alla helgons dag', true);
  put('12-24', 'Julafton', 'julafton', true);
  put('12-25', 'Juldagen', 'juldag', true);
  put('12-26', 'Annandag jul', 'annandag jul', true);
  put('12-31', 'Nyårsafton', 'nyårsafton', true);
  HOL.set(y, out); return out;
}
const THRIFT = /myrorna|stadsmission|erikshjälpen|röda korset|emmaus|humana|loppis|second ?hand|antik|vintage|återbruk|kupan|björkarnas|retro|bok ?& ?bild|pingst ?second|beyond retro|artilleriet/i;
let regionName;
function dayTheme(date, rec, items) {
  const vis = rec?.v?.length ? dayVisitsOf(rec) : [], acts = rec?.a || [];
  const wd = new Date(date + 'T12:00Z').getUTCDay(), weekend = wd === 0 || wd === 6;
  const wdName = new Date(date + 'T12:00Z').toLocaleDateString('sv-SE', {weekday: 'long', timeZone: 'UTC'});
  const hd = swHolidays(+date.slice(0, 4))[date.slice(5)], hol = hd?.off ? hd : null, eve = hd && !hd.off ? hd : null;
  // weather
  const w = S.wxDays?.[date]?.d; let wx = 'none', dusk = false;
  if (w) {
    const [tx, tn, pr, sn, , co, su, sr, ss] = w;
    const len = sr && ss ? (+ss.slice(0, 2) * 60 + +ss.slice(3, 5)) - (+sr.slice(0, 2) * 60 + +sr.slice(3, 5)) : 720;
    dusk = len < 8 * 60;
    wx = sn >= 0.5 || (co >= 71 && co <= 77) || co === 85 || co === 86 ? 'snow' : co >= 95 ? 'storm' : pr >= 4 || (pr >= 1 && ((co >= 51 && co <= 67) || (co >= 80 && co <= 82))) ? 'rain'
      : co === 45 || co === 48 ? 'fog' : co <= 1 || (su || 0) / 60 > len * 0.55 ? 'sun' : 'cloud';
  }
  const adj = {sun: w && w[0] >= 26 ? 'het, solig' : 'solig', cloud: 'grå', rain: 'regnig', snow: 'snöig', fog: 'dimmig', storm: 'stormig', none: ''}[wx] + (w && w[0] <= -8 && wx !== 'snow' ? (wx === 'none' ? '' : ', ') + 'iskall' : '');
  // where: minutes per country and city
  const span = v => Math.max(0, minOfDay(v.e, date) - minOfDay(v.s, date));
  const cc = new Map(), city = new Map(), awayTowns = []; let homeM = 0, workM = 0, far = 0;
  const homes = homePlaces(), homeCC = homes.map(h => h.g?.cc).find(Boolean) || 'SE';
  for (const v of vis) {
    const q = S.places.get(v.pid), m = span(v); if (!q) continue;
    if (placeCat(q) === 'home') homeM += m;
    if (isWorkPlace(q) || v.purpose === 'workday') workM += m;
    if (q.g?.cc) cc.set(q.g.cc, (cc.get(q.g.cc) || 0) + m);
    if (q.g?.city && placeCat(q) !== 'home') city.set(q.g.city, (city.get(q.g.city) || 0) + m);
    if (q.ll && homes.length) far = Math.max(far, Math.min(...homes.map(h => hav(h.ll, q.ll))) / 1000);
    // towns well away from home (50 km or more), in the order you got there
    if (q.g?.city && q.ll && homes.length && Math.min(...homes.map(h => hav(h.ll, q.ll))) >= 50000 && m >= 10 && !awayTowns.includes(q.g.city)) awayTowns.push(q.g.city);
  }
  const topCC = [...cc].sort((a, b) => b[1] - a[1])[0]?.[0], abroad = !!topCC && topCC !== homeCC;
  const topCity = [...city].sort((a, b) => b[1] - a[1])[0]?.[0];
  try { regionName ||= new Intl.DisplayNames(['sv'], {type: 'region'}); } catch {}
  const country = abroad ? regionName?.of(topCC) || topCC : null;
  // a workday: hours at a work place, or 4 h or more on a weekday at a place you go to often (not home, not food)
  const byPid = new Map(); for (const v of vis) { const q = S.places.get(v.pid); if (!q || placeCat(q) === 'home' || /restaurant|cafe|bar|fastfood|grocery/.test(placeCat(q) || '')) continue; byPid.set(v.pid, (byPid.get(v.pid) || 0) + span(v)); }
  const regular = [...byPid].filter(([pid, m]) => m >= 240 && (isWorkPlace(S.places.get(pid)) || (S.places.get(pid).days?.length || 0) >= 15)).sort((a, b) => b[1] - a[1])[0];
  if (regular && regular[1] > workM) workM = regular[1];
  const work = !weekend && !hol && workM >= 180, flight = acts.some(a => effMode(a) === 'FLYING');
  const s = S.summary[date], km = s?.km || 0, awayM = vis.filter(v => placeCat(S.places.get(v.pid)) !== 'home').reduce((t, v) => t + span(v), 0);
  const atHome = !abroad && far < 30 && ((homeM >= 15 * 60 && km < 8000 && awayM < 60) || (km < 3000 && vis.length <= 2));
  // what stood out
  const tx = items.filter(i => i.kind === 'transaction' && !S.dupOf?.has(i.id));
  const thriftKeys = new Set([...vis.filter(v => placeCat(S.places.get(v.pid)) === 'secondhand').map(v => v.pid), ...tx.filter(i => THRIFT.test(i.title) || /second/i.test(i.meta?.Category || '')).map(i => i.pid || shopKey(i.title))]);
  const thriftTx = tx.filter(i => THRIFT.test(i.title) || /second/i.test(i.meta?.Category || '') || (i.pid && placeCat(S.places.get(rootOf(i.pid))) === 'secondhand'));
  const recTx = tx.filter(i => /skivor/i.test(i.meta?.Category || '') || (i.pid && placeCat(S.places.get(rootOf(i.pid))) === 'records'));
  const recShops = new Set([...vis.filter(v => placeCat(S.places.get(v.pid)) === 'records').map(v => v.pid), ...recTx.map(i => i.pid || shopKey(i.title))]);
  const concert = items.find(i => i.kind === 'concert'), museum = vis.some(v => /museum|gallery/.test(placeCat(S.places.get(v.pid)) || '')) || tx.some(i => /museum/i.test(i.meta?.Category || ''));
  const photos = items.filter(i => i.kind === 'photo').length + (S.ppSum?.[date]?.n || 0);
  const sum = a => a.reduce((t, i) => t + amountOf(i), 0);
  const motifs = [];
  if (thriftKeys.size >= 2) motifs.push('thrift');
  if (recShops.size >= 2 || recTx.length >= 3) motifs.push('records');
  if (concert) motifs.push('concert');
  if (flight) motifs.push('flight');
  if (museum) motifs.push('museum');
  if (photos >= 40) motifs.push('photos');
  if (hol?.n === 'Julafton' || hol?.n === 'Juldagen') motifs.push('xmas');
  if (hol?.n === 'Midsommarafton') motifs.push('midsummer');
  if (abroad) motifs.push('abroad');
  // the title
  const A = t => 'En ' + t, sp = x => x ? x + ' ' : '';
  const homeCity = homes.map(h => h.g?.city).find(Boolean), where = topCity || country;
  const towns = !abroad && awayTowns.filter(c => c !== homeCity).length ? awayTowns.filter(c => c !== homeCity) : null;
  const inTowns = towns ? ' i ' + (towns.length > 2 ? towns.slice(0, -1).join(', ') + ' och ' + towns.at(-1) : towns.join(' och ')) : '';
  let title;
  if (concert) title = `${concert.title.split(' (')[0]} live`;
  else if (flight) { const lf = acts.filter(a => effMode(a) === 'FLYING').pop(), back = lf?.b && homes.length && Math.min(...homes.map(h => hav(h.ll, lf.b))) < 100000;
    title = abroad && where ? (back ? `Flyger hem från ${where}` : `Flyger till ${where}`) : 'En resdag'; }
  else if (thriftKeys.size >= 3) title = A('loppisrunda' + inTowns);
  else if (recShops.size >= 3) title = A('skivjakt' + inTowns);
  else if (hol) title = adj ? A(sp(adj) + hol.t) : hol.n;
  else if (abroad) title = A(`${sp(adj)}${work ? 'arbetsdag' : 'ledig dag'} i ${where}`);
  else if (towns && !work) title = A(`${sp(adj)}${weekend ? wdName : 'dag'}${inTowns}`);
  else if (far >= 150 && where) title = A(`${sp(adj)}${weekend ? wdName : 'dag'} i ${where}`);
  else if (work) title = (motifs.length ? A(sp(adj) + 'arbetsdag') : 'En vanlig ' + sp(adj) + 'arbetsdag');
  else if (atHome) title = A(`${sp(adj)}${weekend ? wdName : 'dag'} hemma`);
  else if (vis.length || acts.length) title = A(`${sp(adj)}${weekend ? wdName : 'dag'}${where && where === homeCity ? ' i stan' : where ? ' runt ' + where : ' ute'}`);
  else title = A(`${sp(adj)}${wdName}`);
  // the line under it
  const sub = [];
  if (eve) sub.push(eve.n);
  if (w) {
    sub.push(`${Math.round(w[0])}° / ${Math.round(w[1])}°`);
    if (w[3] >= 0.5) sub.push(`${Math.round(w[3])} cm snö`); else if (w[2] >= 1) sub.push(`${Math.round(w[2])} mm regn`);
    if (wx === 'sun' && w[6] >= 4 * 3600) sub.push(`${Math.round(w[6] / 3600)} h sol`);
  }
  if (abroad && country && !(title.includes(country))) sub.push(where === country ? country : `${where}, ${country}`);
  if (work) sub.push(`${fmtDur(workM)} på jobbet`);
  if (work && towns) sub.push('ut till ' + towns.join(', '));
  const lunch = (rec?.v || []).map(x => ({x, q: S.places.get(rootOf(x.pid))})).find(({x, q}) => q && resolveVisit(x).purpose === 'lunch' && placeCat(q) !== 'home' && !isWorkPlace(q) && !x.back);
  if (work && lunch) sub.push(`lunch på ${placeName(lunch.q.id)}`);
  if (motifs.includes('thrift')) sub.push(`${thriftKeys.size} second hand-butiker${thriftTx.length ? ' · ' + fmtMoney(sum(thriftTx)) : ''}`);
  if (motifs.includes('records')) sub.push(`${recTx.length} skivköp`);
  const tour = concert?.text?.split('\n')[0]?.split(' · ')[1]; if (tour) sub.push(tour);
  // where you ate on a day off
  if (!work) { const shop = t => t.replace(/\s+(scandinavi\w*|sverige|sweden|ab|stockholm)$/i, '').replace(/\s+\d+([,.]\d\d)?$/, '');
    const food = [...new Set(tx.filter(i => /restaurang|lunch|café|cafe|fika|hamburgare|pizza|sushi|thai|indiskt/i.test((i.meta?.Category || '') + ' ' + (i.tags || []).join(' '))).map(i => shop(i.title)))];
    if (food.length) sub.push(`åt på ${food.slice(0, 2).join(' och ')}`); }
  if (photos >= 20) sub.push(`${photos} foton`);
  if (!work && !atHome && km >= 1000) sub.push(km >= 100000 ? Math.round(km / 1000).toLocaleString('sv-SE') + ' km' : fmtKm(km).replace('.', ','));
  let prime = work ? ['km', 'spent'] : motifs.includes('thrift') || motifs.includes('records') ? ['spent', 'places'] : abroad || far >= 150 ? ['km', photos ? 'photos' : 'places'] : atHome ? [photos ? 'photos' : 'places', 'spent'] : ['km', 'spent'];
  if (!tx.length) prime = prime.map(k => k === 'spent' ? (photos ? 'photos' : 'moving') : k).filter((k, i, a) => a.indexOf(k) === i);
  // one motif carries the picture: the one the title is about, else the first that stood out
  const main = concert ? 'concert' : flight ? 'flight' : thriftKeys.size >= 3 ? 'thrift' : recShops.size >= 3 ? 'records' : motifs.find(m => m !== 'abroad') || null;
  return {wx, dusk, adj, title, sub: sub.slice(0, 5), motifs: main ? [main, ...(abroad ? ['abroad'] : [])] : abroad ? ['abroad'] : [], all: motifs, cc: abroad ? topCC : null, prime, work, atHome};
}
// the sky: falling rain, drifting snow, a turning sun… drawn with plain elements and CSS animation
function themeFx(t) {
  const r = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  let h = '';
  if (t.wx === 'rain' || t.wx === 'storm') for (let i = 0; i < (t.wx === 'storm' ? 70 : 46); i++) h += `<i class="drop" style="left:${r(-5, 105)}%;animation-delay:-${r(0, 2)}s;animation-duration:${r(0.55, 0.9)}s;opacity:${r(.25, .6)}"></i>`;
  if (t.wx === 'storm') h += '<i class="flash"></i>';
  if (t.wx === 'snow') for (let i = 0; i < 42; i++) h += `<i class="flake" style="left:${r(-5, 102)}%;width:${r(3, 7)}px;height:auto;aspect-ratio:1;animation-delay:-${r(0, 9)}s;animation-duration:${r(6, 11)}s"></i>`;
  if (t.wx === 'snow') h += '<i class="drift"></i>';
  if (t.wx === 'sun') h += '<i class="sun"><b></b></i>';
  if (t.wx === 'cloud' || t.wx === 'rain' || t.wx === 'storm') for (let i = 0; i < 3; i++) h += `<i class="cloud" style="top:${r(-8, 40)}%;animation-delay:-${r(0, 60)}s;animation-duration:${r(50, 80)}s;transform:scale(${r(.7, 1.3)})"></i>`;
  if (t.wx === 'fog') for (let i = 0; i < 4; i++) h += `<i class="fogband" style="top:${i * 25}%;animation-delay:-${r(0, 30)}s"></i>`;
  const svg = (cls, body, vb = '0 0 100 100') => `<svg class="mo ${cls}" viewBox="${vb}" aria-hidden="true">${body}</svg>`;
  if (t.motifs.includes('thrift')) h += svg('tags', '<g fill="#f6c66a" stroke="#8a5a14" stroke-width="2"><path class="tg1" d="M20 30h34l12 13-12 13H20z"/><path class="tg2" d="M44 62h34l12 13-12 13H44z"/></g><circle cx="27" cy="43" r="3" fill="#8a5a14"/><circle cx="51" cy="75" r="3" fill="#8a5a14"/>');
  if (t.motifs.includes('records')) h += svg('vinyl', '<circle cx="50" cy="50" r="44" fill="#1b1b1f"/><g fill="none" stroke="#3a3a42" stroke-width="1.5"><circle cx="50" cy="50" r="36"/><circle cx="50" cy="50" r="29"/><circle cx="50" cy="50" r="22"/></g><circle cx="50" cy="50" r="12" fill="#e2574c"/><circle cx="50" cy="50" r="2" fill="#111"/>');
  if (t.motifs.includes('concert')) h += '<i class="beam b1"></i><i class="beam b2"></i>';
  if (t.motifs.includes('flight')) h += svg('plane', '<path d="M10 55 L90 40 L94 46 L60 54 L48 78 L40 78 L46 56 L22 60 L16 70 L10 70 L14 58z" fill="currentColor"/>');
  if (t.motifs.includes('xmas')) for (let i = 0; i < 5; i++) h += `<i class="star" style="left:${8 + i * 19}%;animation-delay:-${r(0, 3)}s"></i>`;
  if (t.motifs.includes('midsummer')) h += svg('flowers', [0, 1, 2, 3, 4, 5].map(i => `<circle cx="${50 + 34 * Math.cos(i * 1.047)}" cy="${50 + 34 * Math.sin(i * 1.047)}" r="9" fill="${['#f4c0d1', '#fac775', '#ffffff', '#c0dd97', '#f4c0d1', '#b5d4f4'][i]}"/>`).join('') + '<circle cx="50" cy="50" r="34" fill="none" stroke="#639922" stroke-width="3"/>');
  if (t.motifs.includes('photos') && !t.motifs.includes('thrift') && !t.motifs.includes('records')) h += '<i class="pola p1"></i><i class="pola p2"></i>';
  if (t.cc) h += `<span class="wm">${esc(t.cc)}</span>`;
  return h;
}
function renderTheme(date, rec, items) {
  const head = $('#v-day .dayhead'), on = S.settings.dayThemes !== false;
  const t = S.dayTheme = dayTheme(date, rec, items);
  head.className = 'dayhead' + (on ? ` themed th-${t.wx}${t.dusk ? ' th-dusk' : ''}${t.motifs.map(m => ' m-' + m).join('')}` : '');
  $('#dThT').textContent = t.title;
  $('#dThS').textContent = t.sub.join(' · ');
  $('#dTfx').innerHTML = '';
  head.classList.toggle('hero', on); $('#v-day').classList.toggle('hero-on', on);
  if (on) heroStart(date, rec, items, t); else heroStop();
}
// ---- The day's picture: a photo you added fills the top of the day and moves slowly; the light follows the
// weather and the sun at that hour. It reaches down behind the Summary / Timeline buttons and fades into the page
// just above the numbers; the header is the same height with or without a photo, so nothing below moves. Days without a photo get a sky for that day's weather and light. Drawn live on this device
// (a canvas), nothing stored: the photo is already in your files.
const HERO = {raf: 0, run: 0, vis: true, io: null};
function heroStop() { cancelAnimationFrame(HERO.raf); HERO.raf = 0; HERO.run++; }
addEventListener('resize', () => { clearTimeout(HERO.rt); HERO.rt = setTimeout(() => { if (HERO.args && $('#v-day.on .dayhead.hero')) heroStart(...HERO.args); }, 250); });
function heroPhoto(items) {
  const ph = items.filter(i => i.kind === 'photo' && (i.view || i.blob));
  return ph.find(i => i.hero) || ph.sort((a, b) => (b.created || 0) - (a.created || 0))[0] || null;
}
function heroPalette(src) {   // the photo's main colours (a quick k-means on a 48 × 48 copy) and the one to tint the page with
  const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(src, 0, 0, 48, 48);
  const d = g.getImageData(0, 0, 48, 48).data, px = []; for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
  let k = [0, 1, 2, 3, 4].map(j => px[Math.floor((j + 0.5) * px.length / 5)]);
  for (let it = 0; it < 8; it++) {
    const sm = k.map(() => [0, 0, 0, 0]);
    for (const p of px) { let b = 0, bd = 1e9; k.forEach((q, j) => { const dd = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (dd < bd) { bd = dd; b = j; } }); sm[b][0] += p[0]; sm[b][1] += p[1]; sm[b][2] += p[2]; sm[b][3]++; }
    k = sm.map((v, j) => v[3] ? [v[0] / v[3], v[1] / v[3], v[2] / v[3]] : k[j]);
  }
  return heroAccent(k);
}
function heroAccent(k) {
  const sat = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx * (1 - Math.abs((mx + mn) / 510 - 0.55)) : 0; };
  const a = [...k].sort((x, y) => sat(y) - sat(x))[0];
  // light enough to read on the dark scrim and on the page: lift dark colours, keep the hue
  const l = (Math.max(...a) + Math.min(...a)) / 2, f = l < 150 ? 150 / Math.max(l, 20) : 1;
  return a.map(v => Math.min(255, Math.round(v * f + 20)));
}
// where the sun stood: east (left) in the morning, high at noon, west (right) in the evening
function heroSun(t, minute) {
  const w = S.wxDays?.[t.date]?.d, mm = x => x ? +x.slice(0, 2) * 60 + +x.slice(3, 5) : null, sr = mm(w?.[7]) ?? 360, ss = mm(w?.[8]) ?? 1140;
  const f = Math.max(0.03, Math.min(0.97, (minute - sr) / Math.max(60, ss - sr)));
  return {x: 0.08 + f * 0.84, y: 0.62 - Math.sin(f * Math.PI) * 0.5, up: minute > sr - 30 && minute < ss + 30};
}
async function heroStart(date, rec, items, t) {
  heroStop(); const run = HERO.run;
  const head = $('#v-day .dayhead'), box = $('#dTfx');
  const ph = heroPhoto(items); head.classList.toggle('photo', !!ph);
  let img = null;
  if (ph) { try { const url = await blobURL(ph.view || ph.blob); img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; }); } catch { img = null; } }
  if (run !== HERO.run || S.day !== date) return;
  head.classList.toggle('photo', !!img);
  HERO.args = [date, rec, items, t];
  const cv = document.createElement('canvas'); box.innerHTML = ''; box.appendChild(cv);
  const vis = e => e && e.offsetParent !== null && getComputedStyle(e).display !== 'none';
  const kpi = $('#dKpi'), seg = $('#dSeg'), hb = head.getBoundingClientRect().bottom;
  const ext = Math.max(0, Math.round(vis(kpi) && kpi.children.length ? kpi.getBoundingClientRect().top - hb : vis(seg) ? seg.getBoundingClientRect().bottom + 10 - hb : 0));
  box.style.bottom = -ext + 'px';
  const dpr = Math.min(2, devicePixelRatio || 1), hh = head.clientHeight * dpr, W = cv.width = Math.round(head.clientWidth * dpr), H = cv.height = Math.round((head.clientHeight + ext) * dpr);
  if (!W || !H) return;
  const cx = cv.getContext('2d'), cs = getComputedStyle(head), dark = document.documentElement.classList.contains('dark');
  const bg = getComputedStyle(document.body).backgroundColor, bgc = (bg.match(/[\d.]+/g) || [21, 24, 28]).slice(0, 3).join(',');
  // the colour that tints the page
  // no photo: a sky for the weather and the light (deep enough for white words)
  const [sky1, sky2] = heroSky(t);
  const rgb = c => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; const h = x.fillStyle; return h.startsWith('#') ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : (h.match(/\d+/g) || [128, 128, 128]).slice(0, 3).map(Number); };
  const acc = img ? heroPalette(img) : heroAccent([rgb(sky1), rgb(sky2)]);
  $('#v-day').style.setProperty('--dacc', `rgb(${acc})`);
  const minute = img && ph && !ph.allDay && ph.t?.length >= 16 ? minOfDay(ph.t, date) : 13 * 60;
  const sun = heroSun({date}, minute), wx = t.wx;
  // weather particles, made once
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const parts = wx === 'rain' || wx === 'storm' ? [...Array(wx === 'storm' ? 140 : 90)].map(() => ({x: rnd(), y: rnd(), v: 0.9 + rnd() * 0.6, l: 0.03 + rnd() * 0.05, a: 0.08 + rnd() * 0.16}))
    : wx === 'snow' ? [...Array(70)].map(() => ({x: rnd(), y: rnd(), v: 0.02 + rnd() * 0.04, r: 1 + rnd() * 3.5, a: 0.35 + rnd() * 0.5, ph: rnd() * 6}))
    : wx === 'rain' ? [] : [];
  const beads = wx === 'rain' || wx === 'storm' ? [...Array(18)].map(() => ({x: rnd(), y: rnd(), r: 2 + rnd() * 6, v: 0.004 + rnd() * 0.01})) : [];
  const grain = document.createElement('canvas'); grain.width = grain.height = 160;
  { const g = grain.getContext('2d'), id = g.createImageData(160, 160); for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 20; } g.putImageData(id, 0, 0); }
  const gpat = cx.createPattern(grain, 'repeat');
  const cool = wx === 'rain' || wx === 'storm' || wx === 'fog' || wx === 'snow' || t.dusk;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw = ms => {
    const s = ms / 1000;
    cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
    if (img) {   // the photo: a slow zoom and drift
      const z = 1.07 + 0.045 * Math.sin(s * 0.1), sc = Math.max(W / img.width, H / img.height) * z, dw = img.width * sc, dh = img.height * sc;
      cx.drawImage(img, (W - dw) / 2 + Math.sin(s * 0.07) * W * 0.02, (H - dh) / 2 + Math.cos(s * 0.06) * H * 0.02, dw, dh);
      cx.globalCompositeOperation = 'soft-light'; cx.fillStyle = cool ? 'rgba(70,95,140,.45)' : `rgba(${acc},.3)`; cx.fillRect(0, 0, W, H);
    } else {     // no photo: that day's sky
      const g = cx.createLinearGradient(0, 0, W * 0.3, H); g.addColorStop(0, sky1); g.addColorStop(1, sky2); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      cx.globalCompositeOperation = 'soft-light';
      for (let i = 0; i < 3; i++) { const x = W * (0.2 + 0.3 * i + 0.08 * Math.sin(s * 0.05 + i * 2)), y = H * (0.35 + 0.15 * Math.cos(s * 0.04 + i)), r = W * 0.55, gg = cx.createRadialGradient(x, y, 0, x, y, r);
        gg.addColorStop(0, i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.25)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gg; cx.fillRect(0, 0, W, H); }
    }
    cx.globalCompositeOperation = 'screen';
    if ((wx === 'sun' || wx === 'cloud' || wx === 'none') && sun.up) {   // the sun's light, from where it stood
      const gx = sun.x * W + Math.sin(s * 0.15) * W * 0.02, gy = sun.y * H, br = (wx === 'sun' ? 0.42 : 0.2) + 0.06 * Math.sin(s * 0.5);
      const gr = cx.createRadialGradient(gx, gy, 0, gx, gy, W * 0.75); gr.addColorStop(0, `rgba(255,236,200,${br})`); gr.addColorStop(0.22, `rgba(${acc},${br * 0.4})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
      if (wx === 'sun') for (let i = 0; i < 5; i++) { const lx = gx + (i - 2) * W * 0.16 - ((s * 10) % (W * 0.16)), a = 0.035 + 0.025 * Math.sin(s * 0.7 + i);
        cx.fillStyle = `rgba(255,225,180,${a})`; cx.beginPath(); cx.moveTo(gx, gy); cx.lineTo(lx - W * 0.3, H * 1.1); cx.lineTo(lx - W * 0.18, H * 1.1); cx.closePath(); cx.fill(); }
    }
    if (wx === 'fog') for (let i = 0; i < 4; i++) { const y = H * (0.2 + i * 0.22), x = ((s * (12 + i * 5) * dpr) % (W * 2)) - W * 0.5, g = cx.createRadialGradient(x, y, 0, x, y, W * 0.7);
      g.addColorStop(0, 'rgba(230,234,240,.22)'); g.addColorStop(1, 'rgba(230,234,240,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H); }
    cx.globalCompositeOperation = 'source-over';
    if (parts.length && (wx === 'rain' || wx === 'storm')) {   // fine streaks, not cartoon drops
      cx.lineWidth = dpr; for (const p of parts) { const y = ((p.y + s * p.v) % 1.1) * H - H * 0.05, x = p.x * W - (y / H) * W * 0.08;
        cx.strokeStyle = `rgba(220,230,245,${p.a})`; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - p.l * W * 0.12, y + p.l * H); cx.stroke(); }
      for (const b of beads) { const y = ((b.y + s * b.v) % 1) * H, x = b.x * W, r = b.r * dpr, g = cx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(0.7, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(255,255,255,.15)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }
      if (wx === 'storm' && (s % 9) < 0.12) { cx.fillStyle = 'rgba(255,255,255,.18)'; cx.fillRect(0, 0, W, H); }
    }
    if (wx === 'snow') for (const p of parts) { const y = ((p.y + s * p.v) % 1.05) * H, x = (p.x + Math.sin(s * 0.5 + p.ph) * 0.01) * W, r = p.r * dpr, g = cx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${p.a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }
    // a dark veil behind the words, then a long, eased fade into the page's own colour: no edge
    const vl = cx.createLinearGradient(0, hh * 0.3, 0, H), va = img ? 0.48 : 0.3, yv = y => Math.max(0, Math.min(1, (y - hh * 0.3) / (H - hh * 0.3)));
    vl.addColorStop(0, 'rgba(0,0,0,0)'); vl.addColorStop(yv(hh * 0.75), `rgba(0,0,0,${va})`); vl.addColorStop(yv(hh), `rgba(0,0,0,${va * 0.8})`); vl.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = vl; cx.fillRect(0, 0, W, H);
    const y0 = hh * (dark ? 0.5 : 0.9), fd = cx.createLinearGradient(0, y0, 0, H);
    for (let i = 0; i <= 10; i++) { const f = i / 10; fd.addColorStop(f, `rgba(${bgc},${(f * f * (3 - 2 * f)).toFixed(3)})`); }
    cx.fillStyle = fd; cx.fillRect(0, y0, W, H - y0);
    const tg = cx.createLinearGradient(0, 0, 0, H * 0.25); tg.addColorStop(0, 'rgba(0,0,0,.35)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = tg; cx.fillRect(0, 0, W, H * 0.25);
    cx.globalCompositeOperation = 'overlay'; cx.save(); cx.translate(-Math.random() * 160, -Math.random() * 160); cx.fillStyle = gpat; cx.fillRect(0, 0, W + 160, H + 160); cx.restore(); cx.globalCompositeOperation = 'source-over';
  };
  if (still) { draw(16000); return; }
  // only while it is on screen
  HERO.io?.disconnect(); HERO.io = new IntersectionObserver(es => { HERO.vis = es[0].isIntersecting; }); HERO.io.observe(head);
  const t0 = performance.now();
  let last = 0;   // 30 frames a second is smooth enough for slow light, and half the battery
  const loop = now => { if (run !== HERO.run) return; if (now - last >= 32 && HERO.vis && !document.hidden && $('#v-day').classList.contains('on')) { last = now; draw(now - t0 + 4000); } HERO.raf = requestAnimationFrame(loop); };
  HERO.raf = requestAnimationFrame(loop);
}
function openDayMenu() {
  const date = S.day, raw = $('#dRaw'), snap = $('#dSnap');
  modal(`<div class="mute"><small>${fmtDay(date)}</small></div><h2>This day</h2>
    <div class="dmenu">
      <label>Go to date <input type="date" id="mPick" value="${date}"></label>
      <a href="#/month/${date.slice(0, 7)}" id="mMonth">📅 ${esc(new Date(date + 'T12:00').toLocaleDateString(LANG, {month: 'long', year: 'numeric'}))}</a>
      <div class="btns"><button data-a="dAddNote">+ Note</button><button data-a="dAddFiles">+ Photos / files</button><button data-a="dAddLink">+ Link</button></div>
      ${raw ? `<label><input type="checkbox" id="mRaw" ${raw.checked ? 'checked' : ''}> Show raw GPS (with drift)</label>` : ''}
      ${snap ? `<label><input type="checkbox" id="mSnap" ${snap.checked ? 'checked' : ''}> Snap trips to roads</label>` : ''}
      <label><input type="checkbox" id="mTheme" ${S.settings.dayThemes !== false ? 'checked' : ''}> Themed days (weather, place and what you did)</label>
      ${WEB.rows?.length ? `<label><input type="checkbox" id="mWebQ" ${webQ() ? 'checked' : ''}> Show Google searches in browsing</label>` : ''}
    </div>`);
  const b = $('#mBody');
  $('#mPick', b).onchange = e => { if (e.target.value) { closeModal(); go('#/day/' + e.target.value); } };
  $('#mMonth', b).onclick = () => closeModal();
  $$('button[data-a]', b).forEach(x => x.onclick = () => { closeModal(); $('#' + x.dataset.a).click(); });
  const mirror = (id, el) => { const m = $('#' + id, b); if (m) m.onchange = () => { el.checked = m.checked; el.dispatchEvent(new Event('change')); closeModal(); }; };
  if (raw) mirror('mRaw', raw); if (snap) mirror('mSnap', snap);
  if ($('#mWebQ', b)) $('#mWebQ', b).onchange = async e => { S.settings.webSearch = e.target.checked; await dbPut('meta', S.settings, 'settings'); closeModal(); renderDay(S.day); };
  $('#mTheme', b).onchange = async e => { S.settings.dayThemes = e.target.checked; await dbPut('meta', S.settings, 'settings'); closeModal(); renderTheme(S.day, S.dayRec, (S.byDay.get(S.day) || []).filter(i => i.kind !== 'diary')); };
}
// ---------------------------------------------------------------- YouTube watch history
// Tens of thousands of views don't belong among your items: they are kept by year (meta 'yt:YYYY'), each view
// [local time 'YYYY-MM-DDTHH:MM', video id, title ('' for a removed video), channel, 1 for YouTube Music].
// Shown as viewing sessions on the day, counted in the month, found by Search; synced as one encrypted file.
const YT = {rows: null, byDay: null};
const ytHm = m => `${pad(Math.floor(m / 60))}:${pad(Math.floor(m % 60))}`;
const YT_GAP = 30;            // minutes between two views that start a new session
async function ytLoad() {
  S.ytInfo = (await dbGet('meta', 'ytInfo')) || null; YT.byDay = null; YT.rows = null; YT.ins = YT.topicOf = null;
  if (!S.ytInfo) return;
  const rows = []; for (const y of S.ytInfo.years) rows.push(...((await dbGet('meta', 'yt:' + y)) || []));
  YT.rows = rows;
}
function ytDays() {
  if (YT.byDay) return YT.byDay;
  const m = new Map();
  for (const r of YT.rows || []) { const d = r[0].slice(0, 10); if (!m.has(d)) m.set(d, []); m.get(d).push(r); }
  for (const l of m.values()) l.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  return YT.byDay = m;
}
const ytKey = r => r[0] + '|' + (r[1] || r[2]);
async function ytSave(rows, at) {
  const by = {}; for (const r of rows) (by[r[0].slice(0, 4)] ||= []).push(r);
  const years = Object.keys(by).sort();
  for (const y of S.ytInfo?.years || []) if (!by[y]) await dbDel('meta', 'yt:' + y);
  for (const y of years) await dbPut('meta', by[y], 'yt:' + y);
  const ts = rows.map(r => r[0]).sort();
  S.ytInfo = {years, n: rows.length, at, first: ts[0] || null, last: ts.at(-1) || null};
  await dbPut('meta', S.ytInfo, 'ytInfo');
  YT.rows = rows; YT.byDay = null; YT.ins = YT.topicOf = null;
}
// adds the views not seen before; returns how many were new
async function ytMerge(views, at) {
  if (!YT.rows) await ytLoad();
  const have = new Set((YT.rows || []).map(ytKey)), rows = [...(YT.rows || [])]; let n = 0;
  for (const r of views) { if (!r || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r[0])) continue; const k = ytKey(r); if (have.has(k)) continue; have.add(k); rows.push(r); n++; }
  if (n || !S.ytInfo) await ytSave(rows, at || Date.now());
  return n;
}
async function importYouTube(views) {
  const n = await ytMerge(views);
  return `YouTube: ${n.toLocaleString(LANG)} new view${n === 1 ? '' : 's'} (${(S.ytInfo?.n || 0).toLocaleString(LANG)} in all)`;
}
const ytVid = u => (String(u || '').match(/[?&]v=([\w-]{6,})/) || [])[1] || '';
const ytTitle = (t, u) => /^https?:\/\//.test(t) || t === u ? '' : t;
// Google Takeout, JSON (watch-history.json): times in UTC
function ytFromJson(arr) {
  return arr.filter(o => o && o.time && o.titleUrl && /youtube/i.test(o.header || 'youtube') && !/^(Viewed|Visade)\b/.test(o.title || '') && !(o.details || []).some(d => /ads|annons/i.test(d.name || '')))
    .map(o => { const t = String(o.title || '').replace(/^(Watched|Tittade på|Har tittat på)\s+/, '');
      return [wallFromDate(new Date(o.time)), ytVid(o.titleUrl), ytTitle(t, o.titleUrl), o.subtitles?.[0]?.name || '', /music/i.test(o.header || '') ? 1 : 0]; });
}
// Google Takeout, HTML (visningshistorik.html / watch-history.html), Swedish or English; the zone is written after the time
const YT_MON = {jan: 1, feb: 2, mar: 3, mars: 3, apr: 4, may: 5, maj: 5, jun: 6, juni: 6, jul: 7, juli: 7, aug: 8, sep: 9, sept: 9, oct: 10, okt: 10, nov: 11, dec: 12};
const YT_TZ = {UTC: 0, GMT: 0, CET: 60, CEST: 120, WET: 0, WEST: 60, EET: 120, EEST: 180, BST: 60};
function ytFromHtml(s) {
  const out = [], un = t => { const e = document.createElement('textarea'); e.innerHTML = t; return e.value; };
  for (const c of s.split('<div class="outer-cell').slice(1)) {
    const head = (c.match(/mdl-typography--title">(.*?)<br>/) || [])[1] || '';
    const body = (c.match(/mdl-typography--body-1">([\s\S]*?)<\/div>/) || [])[1] || '';
    if (!/^(Tittade på|Watched|Har tittat på)/.test(body.trim()) || /annons|Google Ads/i.test(c.match(/caption">([\s\S]*?)<\/div>/)?.[1] || '')) continue;
    let m = body.match(/(\d{1,2}) ([a-zé]+)\.? (\d{4}),? (\d\d?):(\d\d):(\d\d)\s*([AP]M)?\s*([A-Z]{2,5})?/i), y, mo, d, H, M, z, ap;
    if (m) { [, d, mo, y, H, M, , ap, z] = m; }
    else if ((m = body.match(/([A-Z][a-z]{2})\.? (\d{1,2}), (\d{4}),? (\d\d?):(\d\d):(\d\d)\s*([AP]M)?\s*([A-Z]{2,5})?/))) { [, mo, d, y, H, M, , ap, z] = m; }
    else continue;
    mo = YT_MON[mo.toLowerCase().replace('.', '')]; if (!mo) continue;
    H = +H % 12 + (ap ? (/p/i.test(ap) ? 12 : 0) : (+H === 12 ? 12 : 0)); if (!ap) H = +m[4];
    const off = z && z in YT_TZ ? YT_TZ[z] : null;
    const t = off == null ? `${y}-${pad(mo)}-${pad(+d)}T${pad(H)}:${M}` : wallFromDate(new Date(Date.UTC(+y, mo - 1, +d, H, +M) - off * 60000));
    const a = [...body.matchAll(/<a href="([^"]*)">([\s\S]*?)<\/a>/g)];
    if (!a.length) continue;
    out.push([t, ytVid(a[0][1]), ytTitle(un(a[0][2]), a[0][1]), a[1] ? un(a[1][2]) : '', /music/i.test(head) ? 1 : 0]);
  }
  return out;
}
const isYtHtml = (name, head) => /\.html?$/i.test(name) && /watch-history|visningshistorik|youtube/i.test(name);
// a day's views in sessions: a new one after half an hour without a new video
function ytSessions(date) {
  const l = ytDays().get(date) || [], out = [];
  for (const r of l) { const s = out.at(-1), m = minOfDay(r[0], date); if (s && m - s.m1 <= YT_GAP) { s.l.push(r); s.m1 = m; } else out.push({l: [r], m0: m, m1: m}); }
  return out;
}
const ytMins = s => s.m1 - s.m0 + 5;     // the last video's length isn't known: five minutes is counted for it
function ytChannels(rows, k) { const c = new Map(); for (const r of rows) if (r[3]) c.set(r[3], (c.get(r[3]) || 0) + 1); return [...c].sort((a, b) => b[1] - a[1]).slice(0, k); }
function ytSessionHtml(s) {
  const l = s.l, mus = l.every(r => r[4]), ch = ytChannels(l, 99), top = ch.slice(0, 3).map(x => x[0]);
  return `<li class="item ytses"><span class="tm">${ytHm(s.m0)}</span><span class="ic">${mus ? '🎵' : '▶️'}</span><div class="bd"><b>${mus ? 'YouTube Music' : 'YouTube'}</b> <span class="mute">· ${l.length > 1 ? `${ytHm(s.m0)}–${ytHm(s.m1)} · ` : ''}${l.length} video${l.length > 1 ? 's' : ''}</span>
    ${top.length ? `<div class="sub">${top.map(esc).join(', ')}${ch.length > 3 ? ` and ${ch.length - 3} more` : ''}</div>` : ''}
    <details><summary><small>${l.length > 1 ? `All ${l.length}` : 'Show'}</small></summary><ol class="ytl">${l.map(r => `<li><span class="mute">${hm(r[0])}</span> ${r[2] ? (r[1] ? `<a href="https://www.youtube.com/watch?v=${esc(r[1])}" target="_blank" rel="noopener">${esc(r[2])}</a>` : esc(r[2])) : `<span class="mute">Removed video</span>`}${r[3] ? ` <small class="mute">· ${esc(r[3])}</small>` : ''}</li>`).join('')}</ol></details></div></li>`;
}
// ---------------------------------------------------------------- Chrome browsing history
// Kept like the YouTube views: by year (meta 'web:YYYY'), each visit [local 'YYYY-MM-DDTHH:MM', site, page title, Google search].
// Only the site and the page title are kept, never the full address, so no tokens or other sites' search terms.
// Left out when read: your own apps, local pages, banking, healthcare and sign-in pages.
const WEB = {rows: null, byDay: null, idx: null, buy: null};
const WEB_GAP = 30;
const WEB_OWN = /(^|\.)deeptimemaze\.github\.io$/i;
const WEB_SKIP = /(^|\.)(handelsbanken|swedbank|seb|nordea|danskebank|lansforsakringar|skandia|skandiabanken|icabanken|sparbanken\w*|sbab|avanza|nordnet|marginalen|resursbank|santander|americanexpress|collector|bankid|1177|kry|mindoktor|doktor24|vardguiden|journalen|mittvaccin|minavardkontakter|folktandvarden|praktikertjanst|skatteverket|pensionsmyndigheten|forsakringskassan|csn|kronofogden|polisen|migrationsverket|arbetsformedlingen|transportstyrelsen|bolagsverket|minpension)\.[a-z]+$|^(login|logon|signin|auth|sso|id|accounts?|myaccount|passwords?|password-manager|security)\./i;
const WEB_SKIP_T = /^(sign in|sign-in|log ?in|logga in|inloggning)\b|bankid/i;
async function webLoad() {
  S.webInfo = (await dbGet('meta', 'webInfo')) || null; WEB.rows = WEB.byDay = WEB.idx = WEB.buy = WEB.ins = null;
  if (!S.webInfo) return;
  const rows = []; for (const y of S.webInfo.years) rows.push(...((await dbGet('meta', 'web:' + y)) || []));
  const keep = rows.filter(webOk);
  if (keep.length < rows.length) await webSave(keep, Date.now());    // the filter grew: drop them here, and send a cleaned file
  else WEB.rows = rows;
}
const webOk = r => !WEB_SKIP.test(r[1]) && !WEB_OWN.test(r[1]) && !WEB_SKIP_T.test(r[2] || '');
function webDays() {
  if (WEB.byDay) return WEB.byDay;
  const m = new Map();
  for (const r of WEB.rows || []) { const d = r[0].slice(0, 10); if (!m.has(d)) m.set(d, []); m.get(d).push(r); }
  for (const l of m.values()) l.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  return WEB.byDay = m;
}
const webKey = r => r[0] + '|' + r[1] + '|' + (r[3] || r[2]);
async function webSave(rows, at) {
  const by = {}; for (const r of rows) (by[r[0].slice(0, 4)] ||= []).push(r);
  const years = Object.keys(by).sort();
  for (const y of S.webInfo?.years || []) if (!by[y]) await dbDel('meta', 'web:' + y);
  for (const y of years) await dbPut('meta', by[y], 'web:' + y);
  const ts = rows.map(r => r[0]).sort();
  S.webInfo = {years, n: rows.length, at, first: ts[0] || null, last: ts.at(-1) || null};
  await dbPut('meta', S.webInfo, 'webInfo');
  WEB.rows = rows; WEB.byDay = WEB.idx = WEB.buy = WEB.ins = null;
}
async function webMerge(visits, at) {
  if (!WEB.rows) await webLoad();
  const have = new Set((WEB.rows || []).map(webKey)), rows = [...(WEB.rows || [])]; let n = 0;
  for (const r of visits) { if (!r || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r[0]) || !r[1] || !webOk(r)) continue; const k = webKey(r); if (have.has(k)) continue; have.add(k); rows.push(r); n++; }
  if (n || !S.webInfo) await webSave(rows, at || Date.now());
  return n;
}
async function importWeb(visits) {
  const n = await webMerge(visits);
  return `Browsing: ${n.toLocaleString(LANG)} new page visit${n === 1 ? '' : 's'} (${(S.webInfo?.n || 0).toLocaleString(LANG)} in all)`;
}
// Google Takeout → Chrome → History.json (Historik.json): {"Browser History": [{time_usec, url, title}, …]}
function webFromChrome(d) {
  const out = [];
  for (const e of d?.['Browser History'] || []) {
    let u; try { u = new URL(e.url); } catch { continue; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (!host.includes('.') || /^(127\.|10\.|192\.168\.|\[)/.test(host) || /\.(localhost|test|local)$/.test(host) || WEB_OWN.test(host) || WEB_SKIP.test(host)) continue;
    let title = String(e.title || '').trim().slice(0, 160); if (/^https?:\/\//.test(title)) title = '';
    if (WEB_SKIP_T.test(title)) continue;
    const q = /^google\.[a-z.]+$/.test(host) && u.pathname === '/search' ? (u.searchParams.get('q') || '').trim().slice(0, 120) : '';
    const t = +e.time_usec; if (!t) continue;
    out.push([wallFromDate(new Date(t / 1000)), host, title, q]);
  }
  return out;
}
const webQ = () => S.settings.webSearch !== false;      // Google searches shown, unless turned off in the day menu
const webLine = r => r[3] ? (webQ() ? '🔍 ' + esc(r[3]) : '<span class="mute">Google search</span>') : esc(r[2] || r[1]);
function webSessions(date) {
  const l = webDays().get(date) || [], out = [];
  for (const r of l) { const s = out.at(-1), m = minOfDay(r[0], date); if (s && m - s.m1 <= WEB_GAP) { s.l.push(r); s.m1 = m; } else out.push({l: [r], m0: m, m1: m}); }
  return out;
}
function webSites(rows, k) { const c = new Map(); for (const r of rows) c.set(r[1], (c.get(r[1]) || 0) + 1); return [...c].sort((a, b) => b[1] - a[1]).slice(0, k); }
function webSessionHtml(s, buys) {
  const l = s.l, st = webSites(l, 99), q = webQ() ? [...new Set(l.map(r => r[3]).filter(Boolean))] : [];
  const list = l.filter((r, i) => !i || r[1] !== l[i - 1][1] || (r[3] || r[2]) !== (l[i - 1][3] || l[i - 1][2]));
  return `<li class="item ytses webses"><span class="tm">${ytHm(s.m0)}</span><span class="ic">🌐</span><div class="bd"><b>Browsing</b> <span class="mute">· ${l.length > 1 ? `${ytHm(s.m0)}–${ytHm(s.m1)} · ` : ''}${l.length} page${l.length > 1 ? 's' : ''}</span>
    <div class="sub">${st.slice(0, 3).map(x => esc(x[0])).join(', ')}${st.length > 3 ? ` and ${st.length - 3} more` : ''}</div>
    ${q.length ? `<div class="sub">🔍 ${q.slice(0, 5).map(esc).join(' · ')}${q.length > 5 ? ` · and ${q.length - 5} more` : ''}</div>` : ''}
    ${buys?.length ? `<div class="sub">${buys.map(it => `<a href="#" class="webbuy" data-id="${it.id}">💳 ${esc(nm(it))} ${esc(it.meta?.Amount || '')}</a>`).join(' · ')}</div>` : ''}
    <details><summary><small>${l.length > 1 ? `All ${l.length}` : 'Show'}</small></summary><ol class="ytl">${list.map(r => `<li><span class="mute">${hm(r[0])}</span> ${webLine(r)} <small class="mute">· <a href="https://${esc(r[1])}/" target="_blank" rel="noopener">${esc(r[1])}</a></small></li>`).join('')}</ol></details></div></li>`;
}
// ---- an online purchase and the visit to the shop's site before it: that day or up to two days before
const WEB_NOT_PRODUCT = /checkout|kassa|kundvagn|varukorg|\bcart\b|basket|\border|beställ|commande|panier|warenkorb|bestellung|payment|betala|betalning|sign in|logga in|log in|\bkonto\b|account|bekräftelse|confirm|thank|tack för|tackar|purchase|leverans|adress|address|shipping|frakt|collection|wishlist|önskelista|^merch\b|\bfeed\b|discover|search|sökresultat|results/i;
const webLabel = h => { const p = h.split('.'); return p.length >= 3 && /^(co|com|org|net)$/.test(p.at(-2)) ? p.at(-3) : p.length >= 2 ? p.at(-2) : h; };
const webNorm = s => (s || '').toLowerCase().replace(/^(paypal|klarna|zettle_?|izettle|sumup|pp)\s*\*\s*/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(ab|se|com|www|ltd|inc|gmbh|sweden|nordic)\b/g, '').replace(/[^a-z0-9]/g, '');
function webIdx() {
  if (WEB.idx) return WEB.idx;
  const m = new Map(); for (const r of WEB.rows || []) { const k = webLabel(r[1]); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  for (const l of m.values()) l.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  return WEB.idx = m;
}
function webBuy(it) {
  if (!WEB.rows?.length || it?.kind !== 'transaction') return null;
  WEB.buy ||= new Map(); if (WEB.buy.has(it.id)) return WEB.buy.get(it.id);
  let res = null; const mk = S.money?.get(it.id), cat = txCat(it).cat, p = webNorm(nm(it) || it.title);
  if (p.length >= 3 && (mk === 'noplace' || ONLINE_TX.test(nm(it) || '')) && !['subscriptions', 'housing', 'insurance', 'fees'].includes(cat) && mk !== 'bill' && mk !== 'transfer') {
    const day = it.day || it.t.slice(0, 10), lo = addDays(day, -2), tm = it.t?.slice(11, 16), hi = !it.allDay && tm && tm !== '00:00' ? it.t.slice(0, 16) : day + 'T23:59';
    let best = null, lab = null;
    for (const [k, rows] of webIdx()) {
      if (k.length < 3 || !(p.includes(k) || (p.length >= 4 && k.includes(p.slice(0, 6))))) continue;
      for (let i = rows.length - 1; i >= 0; i--) { const x = rows[i]; if (x[0] > hi) continue; if (x[0] < lo) break; if (!best || x[0] > best[0]) { best = x; lab = k; } break; }
    }
    if (best) {
      const rows = webIdx().get(lab), stretch = [best];
      for (let i = rows.indexOf(best) - 1; i >= 0; i--) { const x = rows[i]; if (x[0].slice(0, 10) !== best[0].slice(0, 10) || minOfDay(stretch[0][0], best[0].slice(0, 10)) - minOfDay(x[0], best[0].slice(0, 10)) > WEB_GAP) break; stretch.unshift(x); }
      // the page looked at: the last one on the site in the window that isn't a cart, checkout, list or the shop's own front page
      const site = new RegExp(`([|:–-]|\\bon)\\s*${lab}(\\.[a-z]+)?\\s*$`, 'i'), from = rows.indexOf(best);
      let prod = null; for (let i = from; i >= 0 && rows[i][0] >= lo; i--) { const x = rows[i]; if (x[2] && !x[3] && !WEB_NOT_PRODUCT.test(x[2]) && webNorm(x[2]) !== lab && !site.test(x[2])) { prod = x; break; } }
      res = {host: prod?.[1] || best[1], t0: stretch[0][0], t1: best[0], n: stretch.length, title: prod?.[2] || ''};
    }
  }
  WEB.buy.set(it.id, res); return res;
}
const webNote = it => { const b = webBuy(it); return b ? ` · 🌐 ${esc(b.host)} ${hm(b.t1)}` : ''; };
function webBuyHtml(it) {
  const b = webBuy(it); if (!b) return '';
  const d = b.t1.slice(0, 10), other = d !== (it.day || it.t.slice(0, 10));
  return `<div class="linkbox">🌐 <b>Bought on the site</b> <span class="mute"><small>· ${esc(b.host)}${other ? ' ' + esc(shortDay(d)) : ''} ${hm(b.t0)}${b.t0 !== b.t1 ? '–' + hm(b.t1) : ''} · ${b.n} page${b.n > 1 ? 's' : ''}${b.title ? ` · “${esc(b.title)}”` : ''} · <a href="#/day/${d}" class="webday" onclick="closeModal()">that day</a></small></span></div>`;
}
// a day's viewing: one group per show and season, in the order watched
function watchGroups(date) {
  const ws = (S.byDay.get(date) || []).filter(i => i.kind === 'watched').sort((a, b) => (a.ord || 0) - (b.ord || 0)), g = new Map();
  for (const i of ws) { const k = i.title + '|' + (i.meta?.Season || ''); if (!g.has(k)) g.set(k, []); g.get(k).push(i); }
  return [...g.values()];
}
async function renderDay(date) {
  endPlacing();
  S.day = date; workNear.clear(); renderTour(date);
  if (location.hash !== '#/day/' + date) history.replaceState(null, '', '#/day/' + date);
  const tsh = tripSheetFor(date); $('#dTitle').innerHTML = esc(fmtDay(date)) + (tsh ? ` <small class="mute dtrip">· ${esc(tsh.name)} · day ${Math.round(minsBetween(tsh.s + 'T00:00', date + 'T00:00') / 1440) + 1} of ${Math.round(minsBetween(tsh.s + 'T00:00', tsh.e + 'T00:00') / 1440) + 1}</small>` : '');
  $('#dPick').value = date;
  let rec = (await dbGet('days', date)) || {date, v: [], a: [], p: []};
  if (S.day !== date) return;
  if (await cutLongLunches(date, rec)) { await dbPut('days', rec); S.summary[date] = summarizeDay(rec); await dbPut('meta', S.summary, 'summary'); computeEff(); }
  if (fixFlips(date, rec)) { await dbPut('days', rec); S.summary[date] = summarizeDay(rec); await dbPut('meta', S.summary, 'summary'); computeEff(); }
  if (rec.v.length || rec.p?.length) { const k = await persistGpsVisits(date, rec); if (k) { computeEff(); await dbPut('meta', S.summary, 'summary'); indexItems(); } }
  if (rec.a.length > 1 || rec.a.some(a => minsBetween(a.s, a.e) >= STOP_TRIP)) { if (!S.pat) await ensurePatterns(); rec = withStops(date, rec); }   // shown only, never saved
  if (S.day !== date) return;
  S.dayRec = rec;
  const items = (S.byDay.get(date) || []).filter(i => i.kind !== 'diary' && i.kind !== 'income' && i.kind !== 'watched' && !S.offDay?.has(i.id));
  renderTheme(date, rec, items);
  const nBills = (S.byDay.get(date) || []).filter(i => S.recurring?.has(i.id)).length;
  $('#dMonth').innerHTML = `<a href="#/month/${date.slice(0, 7)}">📅 ${esc(new Date(date + 'T12:00').toLocaleDateString(LANG, {month: 'long', year: 'numeric'}))}${nBills ? ` · ${nBills} bill${nBills > 1 ? 's' : ''} paid` : ''}</a>`;
  const diary = S.items.get('diary-' + date);
  const ta = $('#dDiary'); ta.value = diary ? diary.text : ''; ta.dataset.day = date;
  ta.style.height = 'auto'; ta.style.height = (ta.value ? Math.max(70, ta.scrollHeight + 2) : 40) + 'px';

  // stats
  const s = rec.a.some(a => a.stopPart) ? summarizeDay(rec) : S.summary[date];
  const drift = analyzeDrift(rec);
  $('#dStats').innerHTML = s ? [
    ...Object.entries(s.modes).sort((a, b) => b[1] - a[1]).map(([m, v]) => `<span title="${esc(mode(m).l)}">${mode(m).i} ${fmtKm(v)}</span>`)].join('') : '';
  if (drift.n) $('#dStats').insertAdjacentHTML('beforeend', `<span class="driftchip" title="${drift.n} GPS points jumped away from your real position, up to ${fmtKm(drift.maxErr)} off">⚡ GPS drift: ${fmtKm(drift.fake)} of fake movement</span>
    <label class="rawtoggle"><input type="checkbox" id="dRaw" ${S.showRaw ? 'checked' : ''}> raw GPS</label>`);
  if ($('#dRaw')) $('#dRaw').onchange = e => { S.showRaw = e.target.checked; renderDay(date); };
  if (rec.a.some(a => SNAP_PROFILE[effMode(a)])) {
    $('#dStats').insertAdjacentHTML('beforeend', `<label class="rawtoggle" title="Draw car, bus, bike and walking trips along the most likely roads"><input type="checkbox" id="dSnap" ${S.settings.snap ? 'checked' : ''}> snap to roads</label>`);
    $('#dSnap').onchange = async e => {
      if (e.target.checked && !confirm('Snap trips to roads?\n\nTo work out the roads, the GPS points of each car, bus, bike and walking trip you look at are sent to routing.openstreetmap.de (OpenStreetMap\'s routing service). Each trip is sent once; the result is kept in this browser. Train, subway and flights are not sent.')) { e.target.checked = false; return; }
      S.settings.snap = e.target.checked; await dbPut('meta', S.settings, 'settings'); renderDay(date);
    };
  }
  renderDayWeather(date, rec);

  // visits resolved to their real place; back-to-back stays at the same place merged,
  // dropping the short (drift) trips between them
  const hidden = new Set(), vis = mergeStays(rec, hidden).map(({r, ...m}) => { const v = m.raws[0], pid = m.pid, bare = !!v.gps && !S.places.get(pid)?.name && !placeCat(S.places.get(pid));
    return {...m, purpose: r.purpose, lunchAtWork: r.lunchAtWork, paidTitle: r.paidTitle, inferred: !!(v.gps || v.stop?.guess), gps: v.gps, stop: v.stop,
      shop: bare ? S.items.get(v.gps.tx?.[0])?.title : null, shopAt: bare}; });
  // a car inspection: the stop at the station is shown as Bilprovningen; one Google missed is cut out of the stay around it
  for (const o of (await ensureInsp(), S.inspByDay.get(date) || [])) {
    let v = vis.find(v => v.pid === o.pid && v.s === o.s);
    if (!v && o.guess) { const w = vis.find(w => w.s <= o.s && o.e <= w.e); if (!w) continue;
      v = {s: o.s, e: o.e, pid: o.pid, raws: [], inferred: true, note: `not in Google Timeline: your booking at Bilprovningen was at ${o.time}`};
      vis.splice(vis.indexOf(w), 1, ...[w.s < o.s ? {...w, e: o.s, d: undefined} : null, v, w.e > o.e ? {...w, s: o.e, d: undefined, note: null, from: null} : null].filter(Boolean)); }
    if (v) { v.insp = o; v.purpose = null; v.lunchAtWork = false; }
  }
  for (const g of vis.filter(v => v.gps)) {
    const gl = S.places.get(g.pid)?.ll;
    for (const v of vis.filter(v => v !== g && !v.gps && v.s < g.e && g.s < v.e)) {
      const q = S.places.get(v.pid); if (gl && q?.ll && hav(q.ll, gl) < 1000) continue;
      const i = vis.indexOf(v); vis.splice(i, 1, ...[v.s < g.s ? {...v, e: g.s, d: undefined} : null, v.e > g.e ? {...v, s: g.e, d: undefined, note: null, from: null} : null].filter(Boolean));
    }
  }
  vis.sort((a, b) => a.s < b.s ? -1 : 1);
  const lunchTx = new Map();
  // a visit made from a purchase (not in Google Timeline) shows that purchase in it, whichever copy of it is shown here
  const madeFrom = new Map();
  for (const v of vis) for (const r of v.raws || []) for (const id of r.gps?.tx || []) {
    for (const k of [id, S.dupOf?.get(id), ...(S.dupsOf?.get(id) || [])]) { const it = k && items.find(i => i.id === k); if (it) madeFrom.set(it, v); }
  }
  // a lunch at work shown as the shop you paid at: the purchase belongs to that visit. But if the day
  // already has a lunch with its own purchase, the match is doubtful, so the visit stays at work.
  for (const v of vis) {
    if (!v.paidTitle) continue;
    const other = vis.some(o => o !== v && o.purpose === 'lunch' && !o.paidTitle && items.some(i => i.kind === 'transaction' && i.pid && rootOf(i.pid) === o.pid));
    const tx = items.find(i => isLooseTx(i) && i.title === v.paidTitle && !lunchTx.has(i));
    if (other || !tx) { v.pid = v.from; v.note = null; v.from = null; v.paidTitle = null; if (other) v.purpose = null; else v.lunchAtWork = true; continue; }
    lunchTx.set(tx, v);
  }
  // one lunch a day: when you ate somewhere else (a lunch-time visit at a restaurant or café), a lunch-time stay at work is work
  if (vis.some(o => o.purpose === 'lunch' && !o.lunchAtWork && !o.paidTitle && FOOD.has(placeCat(S.places.get(o.pid)))))
    for (const v of vis) if (v.lunchAtWork) { v.lunchAtWork = false; v.purpose = null; v.note = null; }
  for (let i = 0; i < vis.length; i++) {
    const v = vis[i], L1 = inferLunch(date, v, vis); if (!L1) continue;
    const before = {...v, e: L1.s, d: undefined}, after = {...v, s: L1.e, d: undefined, note: null, from: null};
    const lq = S.places.get(L1.pid), bare = !L1.unknown && lq && !lq.name && !placeCat(lq);     // a street address only: show the shop's name
    const lunch = {s: L1.s, e: L1.e, pid: L1.pid, raws: [], purpose: 'lunch', inferred: true, lunchGuess: true, paid: L1.paid, shop: L1.unknown || bare ? L1.paid.title : null, shopAt: bare,
      note: `not in Google Timeline: you ${L1.paid.pri === 3 ? 'bought food' : 'paid'} at ${L1.paid.title}${L1.paid.amount ? ` (${Math.round(L1.paid.amount)} SEK)` : ''}${L1.unknown ? ', a shop Google never recorded, so the spot is unknown' : ''}; time from ${L1.endsStay ? 'the break between your work stays' : L1.before ? 'when you arrived at work' : L1.how}`};
    const parts = L1.before ? [lunch, v] : [...(L1.s > v.s ? [before] : []), lunch, ...(L1.e < v.e && !L1.endsStay ? [after] : [])];
    if (L1.endsStay && L1.e > v.e) { const nx = vis[i + 1]; if (nx && nx.s < L1.e) vis[i + 1] = {...nx, s: L1.e, d: undefined}; }
    if (L1.tx) for (const it of items) if (it !== L1.tx && isLooseTx(it) && it.title === L1.tx.title) lunchTx.set(it, lunch);
    if (L1.endsStay) before.e = L1.s;
    vis.splice(i, 1, ...parts); i += parts.length - 1;
    if (L1.tx) lunchTx.set(L1.tx, lunch);
  }
  // a lunch purchase and a short midday stop Google only knows by its street address (or as a food place):
  // that stop was the lunch, so the purchase goes there and the stop is shown by the shop's name
  const taken = new Set([...lunchTx.values()]);
  for (const it of items) {
    if (!isLooseTx(it) || lunchTx.has(it) || !isLunchTx(it)) continue;
    const tm = it.allDay ? null : minOfDay(it.t, date);
    const cand = vis.filter(v => {
      if (taken.has(v)) return false;
      const q = S.places.get(v.pid), c = placeCat(q), m0 = minOfDay(v.s, date), m1 = minOfDay(v.e, date);
      if (!q || c === 'home' || m0 < 645 || m0 > 825 || m1 - m0 < 8 || m1 - m0 > 95) return false;
      if (tm != null && (tm < m0 - 10 || tm > m1 + 10)) return false;
      if (items.some(i => i.kind === 'transaction' && i.pid && rootOf(i.pid) === v.pid)) return false;     // already has its own purchase
      return v.purpose === 'lunch' || (!isWorkPlace(q) && ((!q.name && !c) || FOOD.has(c) || c === 'grocery'));
    }).sort((x, y) => Math.abs(minOfDay(x.s, date) - 720) - Math.abs(minOfDay(y.s, date) - 720));
    const v = cand[0]; if (!v) continue;
    const q = S.places.get(v.pid);
    if (!FOOD.has(placeCat(q)) && placeCat(q) !== 'grocery') { v.shop = it.title; v.shopAt = true; }
    lunchTx.set(it, v); taken.add(v);
    for (const o of items) if (o !== it && isLooseTx(o) && o.title === it.title && !lunchTx.has(o)) lunchTx.set(o, v);
  }
  // any lunch purchase still loose (a second one, a coffee) joins the day's lunch
  const dayLunch = vis.find(v => v.purpose === 'lunch' || v.lunchAtWork || v.lunchGuess);
  if (dayLunch) for (const it of items) {
    if (!isLooseTx(it) || lunchTx.has(it) || !isLunchTx(it)) continue;
    if (!it.allDay && Math.abs(minOfDay(it.t, date) - minOfDay(dayLunch.s, date)) > 90) continue;
    lunchTx.set(it, dayLunch);
  }
  // placed shops: purchases join Google's visit there, or a stop found in the GPS track
  for (const it of items) {
    if (!isLooseTx(it) || lunchTx.has(it) || (it.trip && it.trip !== 'none')) continue;
    const ll = geoOf(it); if (!ll) continue;
    const tm = it.allDay ? null : it.t;
    const near = vis.filter(v => { const q = S.places.get(v.pid); return q?.ll && !v.lunchAtWork && visitFitsTx(it, v) && placeCat(q) !== 'home' && !isWorkPlace(q) && hav(q.ll, ll) <= GEO_R; })
      .sort((a, b) => tm ? (a.s <= tm && tm <= a.e ? 0 : 1) - (b.s <= tm && tm <= b.e ? 0 : 1) : 0);
    if (near.length) { lunchTx.set(it, near[0]); continue; }
  }
  // a few minutes at a restaurant or café before 07:00, when it is closed: a stop on the way, not a visit
  // (a short stop between drives later in the day is often a takeaway pickup, so that stays)
  const VEH = /VEHICLE|TAXI|MOTORCYCL/, drives = rec.a.filter(a => !hidden.has(a) && VEH.test(effMode(a)));
  const paidAt = new Set([...lunchTx.values()]);
  for (const v of vis) {
    const q = S.places.get(v.pid), d = v.d ?? minsBetween(v.s, v.e), st = v.s.slice(11, 16);
    if (v.inferred || v.gps || v.shop || v.lunchAtWork || paidAt.has(v) || d >= 10 || !FOOD.has(placeCat(q))) continue;
    if (items.some(i => i.kind === 'transaction' && i.pid && rootOf(i.pid) === v.pid && visitFitsTx(i, v) && i.t >= v.s && i.t <= v.e)) continue;
    const between = drives.some(a => a.e <= v.s && minsBetween(a.e, v.s) <= 5) && drives.some(a => a.s >= v.e && minsBetween(v.e, a.s) <= 5);
    if (st < '07:00' && dayOf(v.s) === date) { v.drive = true; v.note = `${d} min ${between ? 'between two drives' : 'at ' + st}: a stop on the way, not a visit`; }
  }
  const shown = rec.a.filter(a => !hidden.has(a));
  for (const v of vis) {
    const ps = placeCat(S.places.get(v.pid)) === 'home' || v.gps || v.inferred ? null : parkSide(v, shown);
    v.parkSide = ps?.side || null;
    if (!isParked(v) || [...madeFrom.values()].includes(v)) continue;
    // in: parked until the car leaves again that day; out: the car was here since it arrived
    const cars = shown.filter(a => PARK_CAR.test(effMode(a)));
    const until = ps?.side === 'out' ? null : cars.filter(a => a.s >= v.e).sort((x, y) => x.s < y.s ? -1 : 1)[0]?.s;
    v.park = {side: ps?.side || 'in', until, rule: S.parkFix[parkKey(v)] !== 1};
  }
  S.dayVisits = vis;
  renderDayVisuals(date, rec, vis.filter(v => !v.park), hidden, items);
  const entries = [];
  vis.forEach((v, vi) => entries.push({t: v.s < date ? date + 'T00:00' : v.s, type: 'visit', v, vi}));
  for (const a of rec.a) if (!hidden.has(a)) entries.push({t: a.s, type: 'act', a});
  const attached = new Set(), tripItems = new Map();
  for (const [it, v] of madeFrom) { lunchTx.delete(it); (v.items ||= []).push(it); attached.add(it); }
  // the inspection's payment goes in its visit, also when you paid on another day (it is still counted on that day)
  for (const v of vis) if (v.insp?.tx) { const it = items.find(i => i.id === v.insp.tx.id) || v.insp.tx; lunchTx.delete(it); (v.items ||= []).push(it); attached.add(it); }
  for (const it of items) {
    if (lunchTx.has(it)) continue;
    const ta = tripFor(it, rec.a.filter(a => !hidden.has(a)));
    if (ta) { if (!tripItems.has(ta.a)) tripItems.set(ta.a, []); tripItems.get(ta.a).push(it); attached.add(it); }
  }
  const parkPay = new Map(), rcptPark = items.filter(i => i.kind === 'parking' && i.meta?.Start);
  const paidOf = i => parseFloat(String(i.meta?.Paid || '').replace(/\s/g, '').replace(',', '.')) || 0;
  for (const it of items) {
    if (attached.has(it) || !isParkPay(it)) continue;
    // one receipt for the same amount; or the day's receipts together (one charge for several parkings): on the first of them
    const pr = rcptPark.find(p => !parkPay.has(p.id) && Math.abs(paidOf(p) - amountOf(it)) < 1.5)
      || (rcptPark.length && !parkPay.size && (it.epWhy === 'receipts' || Math.abs(rcptPark.reduce((t, p) => t + paidOf(p), 0) - amountOf(it)) < 1.5) && [...rcptPark].sort((a, b) => a.t < b.t ? -1 : 1)[0]);
    if (pr) { parkPay.set(pr.id, it); attached.add(it); continue; }
    const v = visitFor(it, vis);
    if (v && !v.park) { entries.push({t: v.s < date ? date + 'T00:00' : isoMinus(v.s, 1), type: 'parkpay', it, v}); attached.add(it); }
  }
  // the purchase a guessed lunch was made from goes in it, even when the copy shown here wasn't the one matched
  // (another file's copy, a different spelling, or linked to another place)
  const sameAmt = (it, p) => p.amount != null && Math.abs(Math.abs(amountOf(it)) - p.amount) < 0.6;
  const paidLunch = it => it.kind === 'transaction' && vis.find(v => v.lunchGuess && v.paid && sameAmt(it, v.paid)
    && (shopKey(it.title) === shopKey(v.paid.title) || shopKey(nm(it)) === shopKey(v.paid.title) || isLunchTx(it)));
  for (const it of items) {
    if (attached.has(it)) continue;
    const v = lunchTx.get(it) || paidLunch(it) || visitFor(it, vis);
    if (v) { (v.items ||= []).push(it); attached.add(it); }
  }
  const pstays = photoStays(date, rec);
  for (const it of items) if (!attached.has(it) && it.src === 'flickr') {
    const c = pstays.find(c => !c.visit && !c.act && c.pts.some(x => x[6] === it.id)); if (c) { (c.items ||= []).push(it); attached.add(it); }
  }
  for (const it of items) if (!attached.has(it)) entries.push({t: it.t, type: 'item', it});
  for (const list of watchGroups(date)) entries.push({t: date + 'T00:00', type: 'watch', list});
  // YouTube and browsing: hidden unless switched on with the chips on the Screen line
  const ytSes = ytSessions(date), webSes = WEB.rows?.length ? webSessions(date) : [];
  S.screen = {yt: ytSes, web: webSes};
  if (S.settings.showYt) for (const ses of ytSes) entries.push({t: `${date}T${ytHm(ses.m0)}`, type: 'yt', ses});
  if (S.settings.showWeb && webSes.length) {   // purchases bought during a session are named in it
    const near = [0, 1, 2].flatMap(k => S.byDay.get(addDays(date, k)) || []).filter(i => i.kind === 'transaction'), bought = near.map(i => [i, webBuy(i)]).filter(([, b]) => b && b.t1.slice(0, 10) === date);
    for (const ses of webSes) entries.push({t: `${date}T${ytHm(ses.m0)}`, type: 'web', ses, buys: bought.filter(([, b]) => { const m = minOfDay(b.t1, date); return m >= ses.m0 && m <= ses.m1; }).map(x => x[0])});
  }
  for (const c of pstays) if (!c.visit && !c.act) entries.push({t: c.t0.slice(0, 16), type: 'pstay', c});
  // photo stays in gaps become stops on the day's route: legs to and from the visits and trips around them
  const pnodes = [], plegs = [];
  for (const v of vis) { const ll = S.places.get(v.pid)?.ll; if (ll) pnodes.push({m0: minOfDay(v.s, date), m1: minOfDay(v.e, date), a: ll, b: ll}); }
  for (const a of rec.a) if (!hidden.has(a) && a.a && a.b) pnodes.push({m0: minOfDay(a.s, date), m1: minOfDay(a.e, date), a: a.a, b: a.b});
  for (const c of pstays) if (!c.visit && !c.act) pnodes.push({m0: c.m0, m1: c.m1, a: c.ll, b: c.ll, c});
  pnodes.sort((x, y) => x.m0 - y.m0 || x.m1 - y.m1);
  pnodes.forEach((n, i) => {
    const next = pnodes[i + 1]; if (!next || !(n.c || next.c)) return;
    const d = hav(n.b, next.a); if (d < 30) return;
    plegs.push({from: n.b, to: next.a, m0: n.m1, m1: Math.max(n.m1, next.m0), d});
  });
  const mhm = m => `${pad(Math.floor(m / 60))}:${pad(Math.floor(m % 60))}`;
  for (const l of plegs) if (l.d >= 300) entries.push({t: `${date}T${mhm(l.m0)}`, type: 'pleg', l});
  entries.sort((x, y) => x.t < y.t ? -1 : x.t > y.t ? 1 : (x.type === 'item') - (y.type === 'item'));
  // group consecutive photos
  const grouped = [];
  for (const e of entries) {
    const last = grouped[grouped.length - 1];
    if (e.type === 'item' && e.it.kind === 'photo' && last && last.type === 'photos') last.list.push(e.it);
    else if (e.type === 'item' && e.it.kind === 'photo') grouped.push({t: e.t, type: 'photos', list: [e.it]});
    else grouped.push(e);
  }
  const feed = $('#dFeed');
  if (!grouped.length) feed.innerHTML = `<li class="empty">Nothing recorded on this day.</li>`;
  else feed.innerHTML = grouped.map((e, idx) => {
    if (e.type === 'visit' && e.v.park) {
      const v = e.v, p = v.park, end = p.until && dayOf(p.until) === date ? hm(p.until) : p.until ? '→' : null;
      return `<li data-pid="${esc(v.pid)}" data-vi="${e.vi}" class="parked"><span class="tm"></span><span class="ic">🅿️</span><div class="bd"><small>${p.side === 'out' ? 'Back at the car' : 'Parked'} at ${esc(placeName(v.pid))} · ${hm(v.s)}${p.side !== 'out' && end ? '–' + end : ''}${(r => r ? ` · paid from ${r.time} · ${r.total ? esc(mailMoney(r.total)) : 'free'}` : '')(S.mailPark?.get(parkKey(v)))}</small></div></li>`;
    }
    if (e.type === 'visit') {
      const v = e.v;
      const st = v.s < date ? '←' : hm(v.s), en = dayOf(v.e) > date ? '→' : hm(v.e);
      const moved = v.raws.some(x => x.pid !== v.pid && !x.sheet), notes = [];
      if (v.raws.length > 1) notes.push(`${v.raws.length} visits merged`);
      if (moved && !v.from) notes.push('includes nearby spots you merged');
      if (v.insp) notes.unshift(esc(inspSub(v.insp)));
      if (v.note) notes.push('↻ ' + esc(v.note));
      if (S.phantomIds?.has(v.pid)) notes.push('⚠️ Google\'s location for this place looks wrong');
      const pc = !v.lunchAtWork && photoCheck(v, date);
      if (pc?.far) notes.push(`📷 your ${pc.n > 1 ? pc.n + ' photos put' : 'photo puts'} you ${fmtKm(pc.off)} away`);
      const title = v.insp ? `Bilprovningen${v.insp.r?.station ? ' ' + esc(v.insp.r.station) : ''} <span class="mute">· car inspection · Google: ${esc(placeName(v.pid))}</span>` : v.drive ? 'Stop on the way <span class="mute">· near ' + esc(placeName(v.pid)) + '</span>' : v.gps && v.shop ? esc(v.shop) + ' <span class="mute">· ' + esc((CATS[shopCatOf(v)]?.l || 'paid here').toLowerCase()) + ' · Google: ' + esc(placeName(v.pid)) + '</span>' : v.shopAt && v.lunchAtWork ? esc(v.shop) + ' <span class="mute">· lunch break · Google: ' + esc(placeName(v.pid)) + '</span>' : v.shopAt ? esc(v.shop) + ' <span class="mute">· lunch · Google: ' + esc(placeName(v.pid)) + '</span>' : v.shop ? esc(v.shop) + ' <span class="mute">· lunch, spot unknown, near ' + esc(placeName(v.pid)) + '</span>' : v.lunchAtWork ? 'Lunch break <span class="mute">· near ' + esc(placeName(v.pid)) + '</span>' : esc(placeName(v.pid));
      const vg = vgOf(v), vmin = v.d ?? minsBetween(v.s, v.e);
      return `<li data-pid="${esc(v.pid)}" data-vi="${e.vi}" class="visit vg-${vg}${vmin >= 180 ? ' long' : vmin < 15 ? ' brief' : ''}${v.inferred ? ' inferred' : ''}"><span class="tm">${st}</span><span class="ic">${v.insp ? '🔧' : v.drive ? '🚦' : v.gps && v.shop ? (CATS[shopCatOf(v)]?.i || '💳') : v.lunchAtWork || v.shop ? '🍽' : placeIcon(v.pid)}</span><div class="bd"><b>${title}</b>${v.stop?.guess ? ' <span class="mute">· probably</span>' : ''}${moved || v.raws.length > 1 ? ' <span title="Merged by you or combined automatically">✎</span>' : ''}
        <div class="sub">${st}–${en} · ${fmtDur(v.d ?? minsBetween(v.s, v.e))}${placeSub(v.pid) && !(v.shop && !v.shopAt) ? ' · ' + esc(placeSub(v.pid)) : ''}${notes.length ? ' · ' + notes.join(', ') : ''}</div>
        ${(t => t ? `<div class="btns"><button class="link" data-gno="${esc(t.id)}"><small>Not here</small></button></div>` : '')(!v.insp && (v.gps?.tx || []).map(id => S.items.get(id)).find(t => t?.link === 'geo'))}
        ${v.stop?.guess ? `<div class="btns"><button data-stopyes="${esc(v.stop.key)}">Yes, I was there</button><button data-stopno="${esc(v.stop.key)}">Not there</button></div>` : ''}
        ${v.items?.some(i => AUTO_ATTACH.has(i.kind)) ? `<div class="strip">${v.items.filter(i => AUTO_ATTACH.has(i.kind)).map(i => `<img data-id="${i.id}" data-thumb="${i.thumb || ''}" alt="" loading="lazy" title="${hm(i.t)}">`).join('')}</div>` : ''}
        ${v.items?.some(i => !AUTO_ATTACH.has(i.kind)) ? `<div class="attached">${v.items.filter(i => !AUTO_ATTACH.has(i.kind)).map(it => `<span class="att" data-id="${it.id}">${kind(it.kind).i} ${esc(nm(it) || it.fname || kind(it.kind).l)}${it.meta?.Amount ? ` <b>${esc(it.meta.Amount)}</b>` : ''}${S.mailBy?.has(it.id) ? `<small class="mute">${mailNote(it)}</small>` : ''}${custNote(it)}${it.payDay || it.epWhy === 'fee' ? `<small class="mute">${epNote(it)}</small>` : ''}${it.bookDay ? `<small class="mute">${esc(bookNote(it))}</small>` : ''}${it.kind === 'transaction' && it.day !== date ? ` <small class="mute">· paid ${esc(fmtDay(it.day, {day: 'numeric', month: 'short'}))}${S.inspByTx?.get(it.id)?.r?.pay ? ' by ' + esc(S.inspByTx.get(it.id).r.pay) : ''}</small>` : ''}${S.rcptByTx.has(it.id) ? ` <small class="mute">🧾 ${hm(it.t)} · ${rcptBrief(S.rcptByTx.get(it.id))}</small>` : ''}</span>`).join('')}</div>` : ''}</div></li>`;
    }
    if (e.type === 'act') {
      const a = e.a, M = mode(effMode(a)), iss = checkAct(a), fixed = S.modeFix[actKey(a)];
      const m0 = minOfDay(a.s, date), m1 = minOfDay(a.e, date);
      const inside = rec.p.map((p, i) => i).filter(i => rec.p[i][2] >= m0 && rec.p[i][2] <= m1);
      const driftShare = inside.length >= 3 ? inside.filter(i => drift.bad.has(i)).length / inside.length : 0;
      return `<li class="act" data-ai="${rec.a.indexOf(a)}" style="--mc:${M.c}"><span class="tm">${hm(a.s)}</span><span class="ic">${M.i}</span><div class="bd">${M.l} · ${fmtKm(effDist(a))} · ${fmtDur(a.d ?? minsBetween(a.s, a.e))}${a.src === 'old' ? ` <span class="mute"><small>· from your older Google export${a.gap ? ', the time is a guess: the phone was off' : ''}</small></span>` : ''}${fixed && (fixed.m && fixed.m !== a.mode || fixed.dist != null) ? ' <span title="Corrected by you">✎</span>' : ''}${iss ? ` <span class="warn" title="${esc(iss.msg)}">⚠︎ ${esc(iss.msg)}</span>` : ''}${driftShare >= 0.3 ? ` <span class="warn" title="Many GPS points during this trip are drift, so the trip may not have happened">⚡ ${Math.round(driftShare * 100)}% GPS drift, maybe not a real trip</span>` : ''}${tripItems.get(a) ? `<div class="attached">${tripItems.get(a).map(it => `<span class="att" data-id="${it.id}">${kind(it.kind).i} ${esc(nm(it) || kind(it.kind).l)}${it.meta?.Amount ? ` <b>${esc(it.meta.Amount)}</b>` : ''}</span>`).join('')}</div>` : ''}</div></li>`;
    }
    if (e.type === 'parkpay') {
      const it = e.it;
      return `<li class="parked" data-id="${it.id}"><span class="tm"></span><span class="ic">🅿️</span><div class="bd"><small>Parked at ${esc(placeName(e.v.pid))} · ${esc(nm(it))} <b>${esc(it.meta?.Amount || '')}</b>${it.payDay ? ` · charged ${esc(fmtDay(it.payDay, {weekday: 'short', day: 'numeric', month: 'short'}))}` : ''} · no receipt, so the start time isn't known</small></div></li>`;
    }
    if (e.type === 'pleg') {
      const l = e.l, min = l.m1 - l.m0;
      return `<li class="act pleg" style="--mc:#7c3aed"><span class="tm">${mhm(l.m0)}</span><span class="ic">📷</span><div class="bd">Moved ${fmtKm(l.d)}${min >= 5 ? ` · some time between ${mhm(l.m0)} and ${mhm(l.m1)}` : ''} <span class="mute">· between photos, not in Google Timeline (straight line)</span></div></li>`;
    }
    if (e.type === 'pstay') {
      const c = e.c, n = c.pts.length, cams = [...new Set(c.pts.map(x => x[5]).filter(Boolean))].join(', ');
      const fk = c.items || [], noTime = fk.length && fk.length === n && fk.every(i => i.allDay);
      if (fk.length) return `<li class="pstay" data-ps="${pstays.indexOf(c)}"><span class="tm">${noTime ? '' : hm(c.t0)}</span><span class="ic">📷</span><div class="bd"><b>${fk.length === 1 && fk[0].title ? esc(fk[0].title) : c.near ? esc(placeName(c.near)) : 'Photos taken here'}</b>
        <div class="sub">${noTime ? 'that day' : hm(c.t0) + (c.t1.slice(0, 16) > c.t0.slice(0, 16) ? '–' + hm(c.t1) : '')}${c.near && fk.length === 1 && fk[0].title ? ' · near ' + esc(placeName(c.near)) : ''} · ${n} photo${n > 1 ? 's' : ''} · from your Flickr${n > fk.length ? ' and your camera' : ''}, not in Google Timeline</div>
        <div class="strip">${fk.map(i => `<img data-id="${i.id}" data-thumb="${esc(i.thumb || '')}" alt="" loading="lazy" title="${esc(i.title || '')}">`).join('')}</div></div></li>`;
      return `<li class="pstay" data-ps="${pstays.indexOf(c)}"><span class="tm">${hm(c.t0)}</span><span class="ic">📷</span><div class="bd"><b>${c.near ? esc(placeName(c.near)) : 'Photos taken here'}</b>
        <div class="sub">${hm(c.t0)}${c.t1.slice(0, 16) > c.t0.slice(0, 16) ? '–' + hm(c.t1) : ''} · ${n} photo${n > 1 ? 's' : ''}${c.near ? ' · ' + esc(placeSub(c.near) || 'a place you know') : ''} · from your photos, not in Google Timeline${cams ? ' · ' + esc(cams) : ''}</div></div></li>`;
    }
    if (e.type === 'yt') return ytSessionHtml(e.ses);
    if (e.type === 'web') return webSessionHtml(e.ses, e.buys);
    if (e.type === 'watch') {
      const l = e.list, a = l[0], film = !a.meta?.Season && !a.meta?.Episode, eps = l.map(i => i.meta?.Episode).filter(Boolean);
      const brief = eps.length <= 3 ? eps.map(esc).join(', ') : `${esc(eps[0])} → … → ${esc(eps.at(-1))}`;
      return `<li class="item watch" data-id="${a.id}"><span class="tm"></span><span class="ic">${film ? '🎬' : '📺'}</span><div class="bd"><b>${esc(a.title)}</b>${a.meta?.Season ? ` <span class="mute">· ${esc(a.meta.Season.toLowerCase())}</span>` : ''}${eps.length > 1 ? ` <span class="mute">· ${eps.length} episodes</span>` : ''}
        <div class="sub">${esc(a.meta?.Service || 'Watched')}${film ? (l.length > 1 ? ` · film · watched ${l.length} times` : ' · film') : eps.length ? ' · ' + brief : ''}</div>
        ${eps.length > 3 ? `<details><summary><small>All ${eps.length}</small></summary><ol class="wlist">${eps.map(x => `<li>${esc(x)}</li>`).join('')}</ol></details>` : ''}</div></li>`;
    }
    if (e.type === 'photos') {
      return `<li class="item" data-photos="${idx}"><span class="tm">${hm(e.t)}</span><span class="ic">📷</span><div class="bd"><span class="sub">${e.list.length} photo${e.list.length > 1 ? 's' : ''}</span>
        <div class="strip">${e.list.map(i => `<img data-id="${i.id}" data-thumb="${i.thumb || ''}" alt="" loading="lazy">`).join('')}</div></div></li>`;
    }
    const it = e.it, K = kind(it.kind);
    if (it.kind === 'parking' && it.meta?.Start) return `<li class="parked" data-id="${it.id}"><span class="tm"></span><span class="ic">🅿️</span><div class="bd"><small>Parked ${esc(it.meta.Start)} · ${esc(it.meta.Zone || '')} · ${esc(it.meta.Paid || '')}${(t => t ? ` · <span class="att" data-id="${t.id}">paid: ${esc(nm(t))} ${esc(t.meta?.Amount || '')}${Math.abs(amountOf(t) - paidOf(it)) >= 1.5 ? ' for all the day’s parking' : ''} ›</span>` : '')(parkPay.get(it.id))}${(() => { const c = epChargeOf(date); return c && c.it === it.id ? ` · 💳 charged ${esc(fmtDay(c.c.payDay, {day: 'numeric', month: 'short'}))}${c.n > 1 ? ' with the rest of the day' : ''}` : ''; })()}</small></div></li>`;
    if (it.kind === 'parking') return `<li class="parked" data-id="${it.id}"><span class="tm"></span><span class="ic">🅿️</span><div class="bd"><small>${esc(nm(it))} · ${hm(it.t)}${it.t2 ? '–' + hm(it.t2) : ''}${it.meta?.Paid ? ' · ' + esc(it.meta.Paid) : ''} (${esc((it.meta?.From || '').replace('your email · ', ''))})</small></div></li>`;
    const io = it.kind === 'transaction' && S.inspByTx?.get(it.id);
    const tg = io ? `<div class="mute"><small>🔧 for your car inspection on <a href="#/day/${io.date}">${esc(inspWhen(io))}</a>${io.r?.moved ? ` (first booked for ${esc(inspDay(io.r.moved.from))}, moved ${esc(inspDay(io.r.moved.on))})` : ''}</small></div>` : it.kind === 'transaction' ? txGeoHtml(it, rec) : '';
    return `<li class="item${tg.includes('txgeo open') ? ' txopen' : ''}" data-id="${it.id}"><span class="tm">${it.allDay ? '' : hm(it.t)}</span><span class="ic">${K.i}</span><div class="bd"><b>${esc(nm(it) || it.fname || K.l)}</b>
      <div class="sub">${esc(K.l)}${S.rcptByTx.has(it.id) ? ' · 🧾 ' + rcptBrief(S.rcptByTx.get(it.id)) : ''}${mailNote(it)}${custNote(it)}${it.kind === 'transaction' ? epNote(it) + webNote(it) : ''}${it.t2 ? ' · until ' + hm(it.t2) : ''}${it.meta?.From ? ' · ' + esc(it.meta.From) : ''}${it.tags?.length ? ' · ' + it.tags.map(t => '#' + esc(t)).join(' ') : ''}</div>
      ${it.text ? `<p>${esc(it.text.length > 280 ? it.text.slice(0, 280) + '…' : it.text)}</p>` : ''}${tg}</div></li>`;
  }).join('');
  { const {yt, web} = S.screen, nv = yt.reduce((t, x) => t + x.l.length, 0), np = web.reduce((t, x) => t + x.l.length, 0);
    if (yt.length || web.length) feed.insertAdjacentHTML('afterbegin', `<li class="scrline"><span class="mute">Screen</span>${yt.length ? `<button class="chip${S.settings.showYt ? ' on' : ''}" data-scr="showYt" aria-pressed="${!!S.settings.showYt}">▶️ YouTube · ${yt.length} · ${nv} video${nv > 1 ? 's' : ''}</button>` : ''}${web.length ? `<button class="chip${S.settings.showWeb ? ' on' : ''}" data-scr="showWeb" aria-pressed="${!!S.settings.showWeb}">🌐 Browsing · ${web.length} · ${np} page${np > 1 ? 's' : ''}</button>` : ''}</li>`); }
  // paid without a place: one line, opened on a click
  { const ep = epChargeOf(date), offCar = (S.byDay.get(date) || []).filter(i => S.money?.get(i.id) === 'car' && S.offDay.has(i.id) && i.id !== ep?.c.id);
    if (offCar.length) feed.insertAdjacentHTML('beforeend', `<li class="npline"><details><summary>🚗 ${offCar.length} car cost${offCar.length > 1 ? 's' : ''} without a place · ${fmtMoney(offCar.reduce((t, i) => t + amountOf(i), 0))}</summary>
        <div class="attached">${offCar.map(it => `<span class="att" data-id="${it.id}">💳 ${esc(nm(it))} <b>${esc(it.meta?.Amount || '')}</b> <small class="mute">${esc(carSub(it).toLowerCase())}</small></span>`).join('')}</div></details></li>`); }
  { const np = (S.byDay.get(date) || []).filter(i => S.money?.get(i.id) === 'noplace' || S.money?.get(i.id) === 'transfer');
    if (np.length) { const cnt = np.filter(i => S.money.get(i.id) === 'noplace'), tot = cnt.reduce((t, i) => t + amountOf(i), 0);
      feed.insertAdjacentHTML('beforeend', `<li class="npline"><details><summary>🌐 ${cnt.length ? `${cnt.length} off the timeline · ${fmtMoney(tot)}` : ''}${np.length > cnt.length ? `${cnt.length ? ' · ' : ''}card bill, not counted` : ''}</summary>
        <div class="attached">${np.map(it => `<span class="att${S.money.get(it.id) === 'transfer' ? ' off' : ''}" data-id="${it.id}">💳 ${esc(nm(it))} <b>${esc(it.meta?.Amount || '')}</b>${custNote(it)}${webNote(it)}</span>`).join('')}</div></details></li>`); } }
  { const inc = (S.byDay.get(date) || []).filter(i => i.kind === 'income');
    if (inc.length) feed.insertAdjacentHTML('beforeend', `<li class="npline incline"><div class="attached">${inc.map(it => `<span class="att inc" data-id="${esc(it.id)}">💰 ${esc(it.meta?.Kind || 'Income')}${it.title && it.title !== it.meta?.Kind ? ' · ' + esc(it.title) : ''} <b>+${fmtMoney(amountOf(it))}</b></span>`).join('')}</div></li>`); }
  { const tx = workDayTx(date), w = tx.filter(isWorkTx);
    if (tx.length) feed.insertAdjacentHTML('beforeend', `<li class="npline workline"><span>💼 ${w.length ? `${w.length} for work, not counted · ${fmtMoney(w.reduce((t, i) => t + amountOf(i), 0))}` : '<span class="mute">Paid for by work?</span>'}</span> <button data-workday="${date}">${w.length ? 'Change…' : 'Mark as work…'}</button></li>`); }
  { const gs = [...new Set(vis.map(vgOf))];
    if (gs.length > 1) feed.insertAdjacentHTML('beforeend', `<li class="vkey">${Object.keys(VG_STYLE).filter(g => gs.includes(g)).map(g => `<span class="vg-${g}"><i></i>${VG_STYLE[g][2]}</span>`).join('')}<span><i class="dash"></i>worked out, not in Google</span></li>`); }
  for (const img of $$('img[data-thumb]', feed)) blobURL(img.dataset.thumb).then(u => { if (u) img.src = u; });

  // map
  ensureDayMap();
  setTimeout(() => { dMap._fitting = true; dMap.invalidateSize({pan: false}); dMap._fitting = false; }, 0);
  if (dMap._userDay && dMap._userDay !== date) dMap._userDay = null;
  dLayer.clearLayers();
  const bounds = [];
  const good = S.showRaw ? rec.p : rec.p.filter((p, i) => !drift.bad.has(i));
  if (S.showRaw && rec.p.length > 1) L.polyline(rec.p.map(p => [p[0], p[1]]), {color: '#d6336c', weight: 1.5, opacity: .7, dashArray: '3 5'}).addTo(dLayer);
  if (good.length > 1) { const ll = good.map(p => [p[0], p[1]]); L.polyline(ll, {color: '#999', weight: 2, opacity: .6}).addTo(dLayer); bounds.push(...ll); }
  const snaps = {}, snapTodo = [];
  if (S.settings.snap) for (const a of rec.a) if (!hidden.has(a) && SNAP_PROFILE[effMode(a)]) snaps[actKey(a)] = await dbGet('meta', snapKey(a));
  if (S.day !== date) return;
  for (const a of rec.a) {
    if (hidden.has(a)) continue;
    const m0 = +a.s.slice(11, 13)*60 + +a.s.slice(14, 16), m1 = dayOf(a.e) > date ? 1440 : +a.e.slice(11, 13)*60 + +a.e.slice(14, 16);
    const pph = (S.pp?.[date] || []).filter(x => { const m = minOfDay(x[0], date); return m >= m0 && m <= m1; });
    const pts = [...good.filter(p => p[2] >= m0 && p[2] <= m1).map(p => ({m: p[2], ll: [p[0], p[1]]})),
      ...pph.map(x => ({m: minOfDay(x[0], date) + 0.5, ll: [x[1], x[2]]}))].sort((x, y) => x.m - y.m).map(x => x.ll);
    let line = [a.a, ...pts, a.b].filter(Boolean);
    if (line.length < 2) continue;
    const em = effMode(a), M = mode(em), sn = snaps[actKey(a)];
    if (S.settings.snap && SNAP_PROFILE[em] && !sn) snapTodo.push([a, [...good.filter(p => p[2] >= m0 && p[2] <= m1).map(p => ({m: p[2], ll: [p[0], p[1]]})),
      ...pph.map(x => ({m: minOfDay(x[0], date) + 0.5, ll: [x[1], x[2]]}))].sort((x, y) => x.m - y.m)]);
    const snapped = sn?.g;
    if (snapped) line = snapped;
    L.polyline(line, {color: M.c, weight: 4, opacity: .85, dashArray: !snapped && (em === 'FLYING' || !pts.length) ? '6 8' : null})
      .bindTooltip(`${M.i} ${M.l} · ${fmtKm(effDist(a))} · ${hm(a.s)}${snapped ? ' · along roads' : sn?.fail ? ' · no road match, GPS line' : S.settings.snap && SNAP_PROFILE[em] ? ' · finding roads…' : ''}`).on('click', () => openAct(rec, rec.a.indexOf(a))).addTo(dLayer);
    bounds.push(...line);
  }
  const seen = new Set();
  vis.forEach(v => {
    const p = S.places.get(v.pid); if (!p || seen.has(v.pid)) return; seen.add(v.pid);
    const [gh, gs] = VG_STYLE[vgOf(v)];
    L.circleMarker(p.ll, {radius: 8, color: `hsl(${gh} ${gs}% 78%)`, weight: 2, fillColor: `hsl(${gh} ${gs}% 45%)`, fillOpacity: .9, dashArray: v.inferred ? '3 3' : null})
      .bindTooltip(`${esc(placeName(v.pid))}<br><small>${hm(v.s)}–${hm(v.e)}</small>`).on('click', () => openPlace(v.pid, v)).addTo(dLayer);
    bounds.push(p.ll);
  });
  S.txMarks = new Map();
  for (const it of items) {
    if (it.ll || attached.has(it) || txMapState(it, rec) !== 'placed') continue;
    const g = S.shopGeo?.[geoKeyFor(it.title)];
    S.txMarks.set(it.id, L.marker(geoOf(it), {icon: L.divIcon({className: 'imark', html: kind(it.kind).i, iconSize: [22, 22]})})
      .bindTooltip(`${esc(nm(it))} · ${esc(it.meta?.Amount || '')}${g?.name ? '<br><small>' + esc(g.name) + '</small>' : ''}`).on('click', () => openItem(it.id)).addTo(dLayer));
  }
  for (const it of items) {
    if (!it.ll || attached.has(it)) continue;
    let icon;
    if (it.kind === 'photo' && it.thumb) { const u = await blobURL(it.thumb); icon = L.divIcon({className: 'pmark', html: `<img src="${u}">`, iconSize: [38, 38]}); }
    else icon = L.divIcon({className: 'imark', html: kind(it.kind).i, iconSize: [22, 22]});
    L.marker(it.ll, {icon}).on('click', () => openItem(it.id)).addTo(dLayer);
    bounds.push(it.ll);
  }
  for (const c of pstays) {
    const gap = !c.visit && !c.act;
    L.circleMarker(c.ll, {radius: gap ? 7 : 4, color: '#fff', weight: 1.5, fillColor: '#7c3aed', fillOpacity: gap ? 1 : .8})
      .bindTooltip(`📷 ${c.pts.length} photo${c.pts.length > 1 ? 's' : ''} · ${hm(c.t0)}${c.t1.slice(0, 16) > c.t0.slice(0, 16) ? '–' + hm(c.t1) : ''}${gap ? ' · not in Google Timeline' : ''}`).addTo(dLayer);
    if (gap || !rec.v.length) bounds.push(c.ll);
  }
  for (const l of plegs) {
    L.polyline([l.from, l.to], {color: '#7c3aed', weight: 3, opacity: .75, dashArray: '2 7', lineCap: 'round'})
      .bindTooltip(`📷 Route through your photos · ${fmtKm(l.d)} in a straight line · ${mhm(l.m0)}–${mhm(l.m1)}`).addTo(dLayer);
    bounds.push(l.from, l.to);
  }
  {
    const ps = pnodes.filter(n => n.c);
    if (!S.summary[date] && ps.length) {
      const km = ps.slice(1).reduce((t, n, i) => t + hav(ps[i].b, n.a), 0);
      $('#dStats').insertAdjacentHTML('beforeend', `<span data-keep title="No Google Timeline this day: worked out from where your photos were taken">📷 ${ps.length} place${ps.length > 1 ? 's' : ''} from photos${km >= 100 ? ' · at least ' + fmtKm(km) : ''}</span>`);
    }
  }
  for (const v of vis) { const pc = !v.lunchAtWork && photoCheck(v, date); if (pc?.far) { const p = S.places.get(v.pid);
    L.polyline([p.ll, pc.ll], {color: '#7c3aed', weight: 2, dashArray: '4 6'}).bindTooltip(`📷 Your photos during ${esc(placeName(v.pid))} were taken here`).addTo(dLayer); bounds.push(pc.ll); } }
  // drift markers last, so they sit on top of places and routes
  const why = {spike: 'jumped out and back', jump: 'impossible jump', stay: 'far from where you were', flip: 'jumped to a fixed spot far away'};
  for (const [i, reason] of drift.bad) {
    const p = rec.p[i];
    L.circleMarker([p[0], p[1]], {radius: 6, color: '#fff', weight: 1.5, fillColor: '#d6336c', fillOpacity: 1})
      .bindTooltip(`⚡ GPS drift at ${pad(Math.floor(p[2] / 60))}:${pad(p[2] % 60)} · ${why[reason]}`).addTo(dLayer);
    if (S.showRaw) bounds.push([p[0], p[1]]);
  }
  if (bounds.length && dMap._userDay !== date) {
    dMap._fitting = true;
    try { dMap.fitBounds(L.latLngBounds(bounds).pad(0.1), {maxZoom: 15, animate: false}); } finally { dMap._fitting = false; }
  }
  if (snapTodo.length && snapBusy !== 'redraw') snapDay(date, rec, snapTodo);

  if (S.settings.geoAuto) {
    geo.onEach = p => { if (p && S.day === date && seen.has(p.id)) { /* refresh names */ $$('#dFeed li[data-pid]').forEach(li => { if (li.dataset.pid === p.id) { $('b', li).textContent = placeName(p.id); } }); } };
    queueGeo([...seen]);
  }
}
// ---- swiping between pages on a touch screen (days, months): the page follows your finger and the one before or
// after comes in beside it, drawn like the page itself; let go past a third of the screen (or flick) and it opens
function swipePages(view, pk, {fill, open, ready}) {
  let sw = null;
  const place = dx => { const W = innerWidth; view.style.transform = `translateX(${dx}px)`; pk.style.transform = `translateX(${dx + (dx < 0 ? W : -W)}px)`; };
  view.addEventListener('touchstart', e => {
    const t = e.touches[0];
    sw = e.touches.length === 1 && !e.target.closest('.map, input, textarea, select, .leaflet-container') ? {x: t.clientX, y: t.clientY, at: Date.now(), lock: null, dir: 0} : null;
  }, {passive: true});
  view.addEventListener('touchmove', e => {
    if (!sw) return; const dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
    if (!sw.lock) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; sw.lock = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'; }
    if (sw.lock !== 'h') return;
    e.preventDefault();
    const dir = dx < 0 ? 1 : -1;
    if (dir !== sw.dir) { sw.dir = dir; Promise.resolve(fill(dir)).catch(console.error); pk.classList.add('on'); }
    view.style.transition = pk.style.transition = 'none'; place(dx); sw.dx = dx;
  }, {passive: false});
  const settle = () => { view.style.transition = pk.style.transition = 'none'; view.style.transform = pk.style.transform = ''; pk.classList.remove('on'); };
  view.addEventListener('touchend', async () => {
    const s0 = sw; sw = null; if (!s0 || s0.lock !== 'h') return;
    const dx = s0.dx || 0, W = innerWidth, v = Math.abs(dx) / Math.max(1, Date.now() - s0.at);
    view.style.transition = pk.style.transition = 'transform .24s cubic-bezier(.2,.7,.3,1)';
    if (Math.abs(dx) > W * 0.3 || (v > 0.5 && Math.abs(dx) > 40)) {
      const dir = dx < 0 ? 1 : -1;
      place(dir > 0 ? -W : W); pk.style.transform = 'translateX(0)';
      await new Promise(r => setTimeout(r, 240));
      view.style.transition = 'none'; view.style.visibility = 'hidden'; view.style.transform = '';
      open(dir); await (ready() || Promise.resolve()).catch(() => {});
      await new Promise(r => requestAnimationFrame(r));
      view.style.visibility = ''; settle();
    } else { place(0); pk.style.transform = `translateX(${dx < 0 ? W : -W}px)`; setTimeout(settle, 240); }
  });
  view.addEventListener('touchcancel', () => { sw = null; view.style.transition = pk.style.transition = 'transform .2s'; place(0); setTimeout(settle, 200); });
}
// the page's own look, copied: each element gets the styles it has on screen now, so the copy looks the same in any theme
const PEEK_SKIP = new Set(['transform', 'transition', 'will-change', 'visibility', 'animation', 'animation-name', 'view-transition-name', 'content-visibility', 'pointer-events']);
function cloneLook(el) {
  const c = el.cloneNode(true), a = [el, ...el.querySelectorAll('*')], b = [c, ...c.querySelectorAll('*')];
  a.forEach((x, i) => { const cs = getComputedStyle(x), y = b[i]; let css = '';
    for (let k = 0; k < cs.length; k++) { const n = cs[k]; if (!PEEK_SKIP.has(n) && !n.startsWith('--')) css += `${n}:${cs.getPropertyValue(n)};`; }
    y.style.cssText = css; y.removeAttribute('id'); y.removeAttribute('title'); if (y.tagName === 'CANVAS') y.remove(); });
  return c;
}
const HERO_SKY = {sun: ['#1f4e8c', '#d9915a'], cloud: ['#36465a', '#8a97a8'], rain: ['#243246', '#5d6f86'], storm: ['#1d1a2e', '#4b4a66'], snow: ['#4a6582', '#b9c8d8'], fog: ['#56606b', '#a4abb3'], none: ['#2b3a52', '#7d8fa8']};
const heroSky = t => t.dusk && t.wx !== 'snow' ? ['#151c38', t.wx === 'sun' ? '#a8566a' : '#4c4a6e'] : HERO_SKY[t.wx] || HERO_SKY.none;
// the day's headline numbers (shown on the day, and on the day coming in when you swipe)
function dayFigures(date, rec, vis, acts, items) {
  const s = rec.a.some(a => a.stopPart) ? summarizeDay(rec) : S.summary[date], span = (a, b) => Math.max(0, minOfDay(b, date) - minOfDay(a, date));
  const moving = acts.reduce((t, a) => t + span(a.s, a.e), 0);
  const out = vis.filter(v => placeCat(S.places.get(v.pid)) !== 'home').reduce((t, v) => t + span(v.s, v.e), 0);
  const tx = items.filter(i => i.kind === 'transaction'), spent = tx.filter(i => S.money?.get(i.id) !== 'transfer' && !S.dupOf?.has(i.id)).reduce((t, i) => t + sAmt(i), 0);
  const photos = items.filter(i => i.kind === 'photo').length + (S.ppSum?.[date]?.n || 0);
  return {s, tx, photos, km: [s ? fmtKm(s.km) : '–', 'distance'], places: [new Set(vis.map(v => v.pid)).size, 'places'], moving: [moving ? fmtDur(moving) : '–', 'moving'],
    away: [out ? fmtDur(out) : '–', 'away from home'], spent: [tx.length ? fmtMoney(Math.abs(spent)) : '–', `${spent < 0 ? 'back' : 'spent'} · ${tx.length} purchase${tx.length === 1 ? '' : 's'}`], ph: [photos, 'photos']};
}
// the day coming in: the top of the day as it looks now (header, Summary / Timeline, the first numbers), with that day's words and numbers
let peekTpl = null;
async function dayPeekFill(date) {
  const pk = $('#dPeek'); pk.dataset.d = date;
  if (!peekTpl || peekTpl.day !== S.day || peekTpl.w !== innerWidth) {
    const box = document.createElement('div'), vd = $('#v-day'), cs = getComputedStyle(vd);
    const ms = getComputedStyle($('main'));   // the page's own margins, so the copy lines up with it
    box.className = 'pkbox'; box.style.cssText = `display:${cs.display};flex-direction:${cs.flexDirection};gap:${cs.gap};padding:${ms.paddingTop} ${ms.paddingRight} 0 ${ms.paddingLeft}`;
    for (const el of [$('#v-day > .dayhead'), $('#dSeg'), $('#dKpi')]) if (el && getComputedStyle(el).display !== 'none') box.append(cloneLook(el));
    const mp = $('#dMap'); if (mp) { const m = document.createElement('div'), r = mp.getBoundingClientRect(); m.className = 'pkmap'; m.style.cssText = `order:99;height:${Math.max(120, r.height)}px;margin:${getComputedStyle(mp).margin}`; box.append(m); }
    peekTpl = {day: S.day, w: innerWidth, box};
  }
  const box = peekTpl.box.cloneNode(true); pk.replaceChildren(box);
  let rec = (await dbGet('days', date)) || {date, v: [], a: [], p: []}; if (pk.dataset.d !== date) return;
  if (S.pat) rec = withStops(date, rec);   // like the page: stops hidden in long trips
  const items = (S.byDay.get(date) || []).filter(i => i.kind !== 'diary'), t = dayTheme(date, rec, items);
  const head = box.children[0], txt = head.querySelectorAll('h1, .dth > div');
  if (txt[0]) txt[0].textContent = fmtDay(date);
  if (txt[1]) txt[1].textContent = t.title;
  if (txt[2]) txt[2].textContent = t.sub.join(' · ');
  head.querySelectorAll('.mlink, input').forEach(x => x.textContent = '');
  if (S.settings.dayThemes !== false) { const [a, b] = heroSky(t); head.style.background = `linear-gradient(180deg, ${a}, ${b})`; }
  const fx = head.querySelector('.dtfx'); if (fx) fx.replaceChildren();
  const segN = box.querySelector('.dseg span'); if (segN) segN.textContent = '';
  const kpi = box.querySelector('.totals'); if (!kpi) return;
  const f = dayFigures(date, rec, rec.v?.length ? dayVisitsOf(rec) : [], rec.a, items), keys = ['km', 'places', 'moving', 'away', 'spent', 'ph'];
  const pr = keys.filter(k => (t.prime || ['km', 'spent']).map(x => x === 'photos' ? 'ph' : x).includes(k));
  const tiles = [...kpi.children].filter(x => x.style.display !== 'none'), q = tiles.find(x => x.classList.contains('qtile')), rest = tiles.filter(x => x !== q);
  rest.forEach((x, i) => { const v = f[pr[i]]; if (!v) { x.style.visibility = 'hidden'; return; } x.querySelector('b').textContent = v[0]; x.querySelector('span').textContent = v[1]; });
  if (q) { if (!f.s) { q.style.visibility = 'hidden'; return; }
    if (!Q_HIST) await ensureQuality(); if (pk.dataset.d !== date) return;
    const r = dayQuality(rec, date); if (!r) { q.style.visibility = 'hidden'; return; }
    q.querySelector('b').textContent = r.score; q.querySelector('span').textContent = 'data quality' + (r.iss.length ? ` · ${r.iss.length} to check` : ''); q.style.background = qCol(r.score); }
}
// the month coming in: its name and headline numbers as the month page shows them (exact for a month you have opened)
const monthTiles = new Map();
async function monthPeekFill(dir) {
  const pk = $('#mPeek'), [Y, M] = S.month.split('-').map(Number), ym = new Date(Date.UTC(Y, M - 1 + dir, 1)).toISOString().slice(0, 7); pk.dataset.m = ym;
  const title = new Date(ym + '-01T12:00').toLocaleDateString(LANG, {month: 'long', year: 'numeric'});
  const quick = async () => { const [y, m] = ym.split('-').map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), ds = [...Array(n)].map((_, i) => `${ym}-${pad(i + 1)}`);
    let km = 0, tracked = 0; const pl = new Set(); let spent = 0, photos = 0;
    for (const d of ds) { const s = S.summary[d]; if (s) { km += s.km; tracked++; } const r = s ? await dbGet('days', d) : null; if (r) dayVisitsOf(r).forEach(v => pl.add(v.pid));
      for (const i of S.byDay.get(d) || []) { if (i.kind === 'transaction' && !S.dupOf?.has(i.id) && spendBox(i)) spent += amountOf(i); if (i.kind === 'photo') photos++; } photos += S.ppSum?.[d]?.n || 0; }
    return `<div><b>${fmtKm(km)}</b><span>travelled · ${tracked} days tracked</span></div><div><b>${pl.size}</b><span>places</span></div><div><b>${fmtMoney(spent)}</b><span>spent</span></div>${photos ? `<div><b>${photos.toLocaleString(LANG)}</b><span>photos</span></div>` : ''}`; };
  pk.innerHTML = `<div class="dayhead"><div class="dtitle"><h1>${esc(title)}</h1></div></div><div class="totals mstats">${monthTiles.get(ym) || ''}</div><div class="pkmap"></div><div class="pkmap"></div>`;
  if (!monthTiles.has(ym)) { const h = await quick(); if (pk.dataset.m === ym) $('.mstats', pk).innerHTML = h; }
}
// the day at a glance: headline numbers, and a 24-hour strip of where you were and how you moved
function renderDayVisuals(date, rec, vis, hidden, items) {
  const acts = rec.a.filter(a => !hidden.has(a)), F = dayFigures(date, rec, vis, acts, items), {s, tx, photos} = F;
  const pr = S.dayTheme?.prime || ['km', 'spent'], tile = (v, l, src, k) => `<div title="${esc(src)}"${pr.includes(k) ? ' class="prime"' : ''}><b>${v}</b><span>${l}</span></div>`;
  $('#dKpi').innerHTML = (s || tx.length || photos) ? [
    tile(...F.km, 'Sum of the day’s trips in Google Timeline (your corrections included)', 'km'),
    tile(...F.places, 'Distinct places in the day’s timeline below, including visits worked out from purchases', 'places'),
    tile(...F.moving, 'Time in trips (walking, driving, transit…) between 00:00 and 24:00', 'moving'),
    tile(...F.away, 'Time at places other than home between 00:00 and 24:00', 'away'),
    tile(...F.spent, 'Purchases from your spreadsheet, bank files and receipts on this day, less refunds and money paid back to you (a minus in your spreadsheet); card bills, cash withdrawals and double-imported purchases are not counted', 'spent'),
    ...(photos ? [tile(photos, 'photos', 'Photos added to Lifelog plus photo locations from your library', 'photos')] : []),
    ...(s ? [`<div id="dQual" class="qtile" title="How well the day's sources agree. Click for details"><b>…</b><span>data quality</span></div>`] : []),
  ].join('') : '';
  if (s) qualTile(date, rec).catch(console.error);
  const pct = m => (m / 14.4).toFixed(3) + '%';
  const seg = (m0, m1, col, tip, attr, cls = '') => `<i class="${cls}" style="left:${pct(m0)};width:${pct(Math.max(m1 - m0, 1))};background:${col}" title="${esc(tip)}" ${attr}></i>`;
  const vrow = vis.map((v, vi) => {
    const [h, sat] = VG_STYLE[vgOf(v)] || [210, 6], m0 = minOfDay(v.s, date), m1 = minOfDay(v.e, date);
    const name = v.shop || (v.lunchAtWork ? 'Lunch break' : placeName(v.pid));
    return seg(m0, m1, `hsl(${h} ${sat}% 48%)`, `${hm(v.s < date ? date + 'T00:00' : v.s)}–${hm(dayOf(v.e) > date ? date + 'T23:59' : v.e)} · ${name}${v.inferred ? ' · worked out, not in Google Timeline' : ''}`, `data-vi="${vi}"`, v.inferred ? 'inf' : '');
  }).join('');
  const arow = acts.map(a => { const M = mode(effMode(a)); return seg(minOfDay(a.s, date), minOfDay(a.e, date), M.c, `${hm(a.s)}–${hm(a.e)} · ${M.l} · ${fmtKm(effDist(a))}`, `data-ai="${rec.a.indexOf(a)}"`); }).join('');
  const now = date === todayStr() ? `<span class="now" style="left:${pct(new Date().getHours() * 60 + new Date().getMinutes())}"></span>` : '';
  $('#dStrip').hidden = !vis.length && !acts.length;
  $('#dStrip').innerHTML = `<div class="lbl"><span>Places</span><div class="row">${vrow}${now}</div></div>
    <div class="lbl"><span>Travel</span><div class="row">${arow}${now}</div></div>
    <div class="axis">${[0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => `<span style="left:${(h / 24 * 100).toFixed(2)}%">${pad(h % 24 === 0 && h ? 24 : h)}</span>`).join('')}</div>`;
  $('#dStrip').onclick = e => {
    const x = e.target.closest('i[data-vi],i[data-ai]'); if (!x) return;
    const li = x.dataset.vi != null ? $(`#dFeed li.visit[data-vi="${x.dataset.vi}"]`) : $(`#dFeed li.act[data-ai="${x.dataset.ai}"]`); if (!li) return;
    li.scrollIntoView({behavior: 'smooth', block: 'center'}); li.classList.add('flash'); setTimeout(() => li.classList.remove('flash'), 1400);
  };
}
async function renderDayWeather(date, rec) {
  const el = $('#dWx'); el.innerHTML = '';
  const w = S.wxDays?.[date], mins = [...dayCellMinutes(rec)].sort((a, b) => b[1] - a[1]);
  const main = w?.c?.[0] || mins[0]?.[0]; if (!main) return;
  const area = (() => { const v = [...rec.v].sort((a, b) => (minOfDay(b.e, date) - minOfDay(b.s, date)) - (minOfDay(a.e, date) - minOfDay(a.s, date)))[0]; const p = v && S.places.get(resolvePid(v)); return p?.g?.city || ''; })();
  let chip = '';
  if (w?.d) {
    const [tx, tn, pr, sn, wi, co, su, sr, ss] = w.d;
    chip = `<span class="wxchip" title="${esc(wxLabel(co))}${area ? ' · weather for the area around ' + esc(area) : ''} · ${Math.round((su || 0) / 360) / 10} h of sunshine">${wxIcon(co)} ${Math.round(tx)}° / ${Math.round(tn)}°${pr >= 0.1 ? ` · 💧 ${pr.toFixed(pr < 10 ? 1 : 0)} mm` : ''}${sn >= 0.1 ? ` · ❄ ${sn.toFixed(1)} cm` : ''} · 💨 ${Math.round(wi)} m/s${sr ? ` · 🌅 ${sr}–${ss}` : ''}</span>`;
  } else {
    const st = sunLocal(date, cellLL(main));
    if (st) chip = `<span class="wxchip" title="Sunrise and sunset, worked out on this device">🌅 ${st[0]}–${st[1]}</span>`;
  }
  if (chip) $('#dStats').insertAdjacentHTML('afterbegin', chip);
  if (!w) return;
  // hourly strip: each hour uses the square you were in at that time
  const cellAt = [];
  for (let h = 0, cur = main; h < 24; h++) {
    const m = h * 60 + 30, v = rec.v.find(v => minOfDay(v.s, date) <= m && m < minOfDay(v.e, date));
    const p = v && S.places.get(resolvePid(v)); if (p?.ll) cur = cellOf(p.ll); cellAt[h] = cur;
  }
  const docs = {};
  for (const c of new Set(cellAt)) docs[c] = await dbGet('meta', `wx:${c}:${date.slice(0, 4)}`);
  if (S.day !== date) return;
  const hrs = cellAt.map((c, h) => { const a = docs[c]?.h?.[date] || docs[main]?.h?.[date]; return a && a[0][h] != null ? {t: a[0][h], p: a[1][h] || 0, c: a[2][h], moved: h && c !== cellAt[h - 1]} : null; });
  if (!hrs.some(Boolean)) return;
  el.innerHTML = `<div class="wxrow">${hrs.map((x, h) => x ? `<div class="wxh${x.moved ? ' moved' : ''}" title="${pad(h)}:00 · ${x.t.toFixed(1)}° · ${x.p.toFixed(1)} mm · ${esc(wxLabel(x.c))}${x.moved ? ' · you moved to another area' : ''}" style="--tc:${tempColor(x.t)}">
      <span class="wi">${h % 3 === 0 ? wxIcon(x.c) : ''}</span><span class="wt">${h % 3 === 0 ? Math.round(x.t) + '°' : ''}</span>
      <span class="wb"><i style="height:${Math.min(100, x.p / 3 * 100)}%"></i></span><span class="wl">${h % 6 === 0 ? pad(h) : ''}</span></div>` : '<div class="wxh"></div>').join('')}</div>`;
}
document.addEventListener('change', async e => {
  if (e.target.name !== 'theme') return;
  S.settings.theme = e.target.value; await dbPut('meta', S.settings, 'settings'); applyTheme();
});
function wireDay() {
  $('#dPick').onchange = e => e.target.value && go('#/day/' + e.target.value);
  $('#dMore').onclick = () => openDayMenu();
  // on a touch screen: drag the day sideways; the day before or after comes in beside it (the map pans as usual)
  swipePages($('#v-day'), $('#dPeek'), {fill: dir => dayPeekFill(addDays(S.day, dir)), open: dir => go('#/day/' + addDays(S.day, dir)), ready: () => S.dayDone});
  document.addEventListener('keydown', e => {
    if (!$('#v-day').classList.contains('on') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !$('#modal').hidden) return;
    if (e.key === 'ArrowLeft') go('#/day/' + addDays(S.day, -1));   // days: ← and → on a computer, swipe on a phone (no buttons)
    if (e.key === 'ArrowRight') go('#/day/' + addDays(S.day, 1));
  });
  // months: ← and → on a computer, swipe on a phone (no buttons)
  const monthStep = dir => { const [Y, M] = (S.month || todayStr().slice(0, 7)).split('-').map(Number); go('#/month/' + new Date(Date.UTC(Y, M - 1 + dir, 1)).toISOString().slice(0, 7)); };
  document.addEventListener('keydown', e => {
    if (!$('#v-month').classList.contains('on') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !$('#modal').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowLeft') monthStep(-1);
    if (e.key === 'ArrowRight') monthStep(1);
  });
  swipePages($('#v-month'), $('#mPeek'), {fill: monthPeekFill, open: monthStep, ready: () => S.monthDone});
  let tm;
  const ta = $('#dDiary');
  ta.addEventListener('input', () => {
    ta.style.height = 'auto'; ta.style.height = Math.max(70, ta.scrollHeight + 2) + 'px';
    clearTimeout(tm);
    const day = ta.dataset.day, text = ta.value;
    tm = setTimeout(async () => {
      const id = 'diary-' + day;
      if (!text.trim()) { if (S.items.has(id)) await deleteItem(S.items.get(id)); return; }
      const it = S.items.get(id) || {id, kind: 'diary', t: day + 'T00:00', allDay: true, title: 'Diary', tags: [], meta: {}, created: Date.now()};
      it.text = text; await saveItem(it);
    }, 600);
  });
  $('#dFeed').onclick = e => {
    const sc = e.target.closest('button[data-scr]');
    if (sc) { e.stopPropagation(); S.settings[sc.dataset.scr] = !S.settings[sc.dataset.scr]; dbPut('meta', S.settings, 'settings'); const y = window.scrollY, f = $('#dFeed').scrollTop; return renderDay(S.day).then(() => { window.scrollTo(0, y); $('#dFeed').scrollTop = f; }); }
    const wb = e.target.closest('a.webbuy'); if (wb) { e.preventDefault(); e.stopPropagation(); return openItem(wb.dataset.id); }
    const sb = e.target.closest('button[data-stopyes], button[data-stopno]');
    if (sb) { e.stopPropagation(); return setStop(sb.dataset.stopyes || sb.dataset.stopno, !!sb.dataset.stopyes); }
    const nb = e.target.closest('button[data-gno]'); if (nb) { e.stopPropagation(); return notHere(nb.dataset.gno); }
    const gb = e.target.closest('button[data-gplace], button[data-gshow]');
    if (gb) { e.stopPropagation(); return gb.dataset.gplace ? startPlacing(gb.dataset.gplace) : showOnDayMap(gb.dataset.gshow); }
    const img = e.target.closest('img[data-id], .att[data-id]'); if (img) return openItem(img.dataset.id);
    const li = e.target.closest('li'); if (!li) return;
    if (li.dataset.id) openItem(li.dataset.id);
    else if (li.dataset.pid) openPlace(li.dataset.pid, li.dataset.vi != null ? S.dayVisits?.[+li.dataset.vi] : null);
    else if (li.dataset.ai != null && S.dayRec) openAct(S.dayRec, +li.dataset.ai);
  };
  $('#dAddNote').onclick = () => { const now = new Date(); editItem({id: uid(), kind: 'note', t: S.day + 'T' + (S.day === todayStr() ? `${pad(now.getHours())}:${pad(now.getMinutes())}` : '12:00'), title: '', text: '', tags: [], meta: {}, created: Date.now(), isNew: true}); };
  $('#dAddLink').onclick = () => editItem({id: uid(), kind: 'link', t: S.day + 'T12:00', title: '', text: '', url: '', tags: [], meta: {}, created: Date.now(), isNew: true});
  $('#dAddFiles').onclick = () => pickFiles(S.day);
}

// ---------------------------------------------------------------- modals
function modal(html, onOpen) {
  $('#mBody').innerHTML = html; $('#modal').hidden = false;
  onOpen && onOpen($('#mBody'));
}
function closeModal() { $('#modal').hidden = true; $('#mBody').innerHTML = ''; }
// "rename" in a purchase window: the payee on the Purchases page, opened
document.addEventListener('click', e => { const a = e.target.closest?.('a[data-spfind]'); if (!a) return; e.preventDefault();
  const it = [...S.items.values()].find(i => i.kind === 'transaction' && i.title === a.dataset.spfind);
  S.spQ = a.dataset.spfind; S.spPeriod = ''; S.spBox = ''; if (it) (S.spOpen ||= new Set()).add(payKey(it)); closeModal(); go('#/spend'); });

async function openItem(id) {
  const it = S.items.get(id); if (!it) return;
  const K = kind(it.kind);
  const view = it.view ? await blobURL(it.view) : (it.kind === 'photo' && it.blob ? await blobURL(it.blob) : null);
  const file = it.blob ? await blobURL(it.blob) : null;
  const metaRows = Object.entries(it.meta || {}).filter(([k, v]) => v && k !== 'Place').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
  const rec = it.kind !== 'diary' ? await dbGet('days', it.day) : null, clk = await flickrClock(it);
  const visits = rec ? dayVisitsOf(rec) : [];
  const sk = it.title ? itemShopKey(it) : '', rule = S.shopFix[sk];
  const week = [];   // [day, its visits], this day first, then back a week
  if (it.kind === 'transaction' && !it.pid) for (let k = 0; k <= 7; k++) {
    const d = addDays(it.day, -k), r = k ? await dbGet('days', d) : rec; if (!r?.v) continue;
    const vs = [], seen = new Set();   // each place once, at its first visit, in time order
    for (const v of [...dayVisitsOf(r)].sort((x, y) => x.s < y.s ? -1 : 1)) if (!seen.has(v.pid) && (k === 0 || placeCat(S.places.get(v.pid)) !== 'home')) { seen.add(v.pid); vs.push(v); }
    if (vs.length) week.push([d, vs, r]);
  }
  const at = visitFor(it, visits);
  const acts = rec ? rec.a : [], ta = it.kind === 'transaction' ? tripFor(it, acts) : null;
  const tripHtml = it.kind !== 'transaction' || !acts.length ? '' : ta
    ? `<div class="linkbox">${TRANSIT_MODES.has(effMode(ta.a)) ? '🎫' : '🚕'} Part of your trip <b>${esc(tripLabel(ta.a))}</b> <span class="mute"><small>${ta.how !== 'auto' ? '(linked by you)' : TRANSIT_MODES.has(effMode(ta.a)) ? `(linked automatically: a ticket ${it.allDay ? 'bought for the day\'s public transport' : 'bought just before this ride'})` : `(linked automatically: a taxi receipt ${it.allDay ? 'and the only car ride that day' : 'paid at the end of a car ride'})`}</small></span>
       <div class="btns"><button id="tUnlink">Not part of this trip</button>${isRideTx(it) && effMode(ta.a) !== 'IN_TAXI' ? '<button id="tTaxi">Mark the trip as taxi</button>' : ''}</div></div>`
    : at ? '' : `<div class="linkbox"><label for="tSel">Part of a trip this day?</label>
       <select id="tSel"><option value="">— choose a trip —</option>${acts.map(a => `<option value="${esc(actKey(a))}">${esc(tripLabel(a))}</option>`).join('')}</select>
       <div class="btns"><button id="tLink">Link to trip</button></div></div>`;
  const linkHtml = at ? `<div class="linkbox">📍 Part of your visit at <a href="#" id="iPlace">${esc(placeName(at.pid))}</a> <span class="mute">${hm(at.s < it.day ? it.day + 'T00:00' : at.s)}–${dayOf(at.e) > it.day ? '→' : hm(at.e)}</span>
      <span class="mute">${it.link === 'rule' ? '(linked by your rule for this shop)' : it.link === 'script' ? '(matched by the transaction script)' : it.link === 'sheet' ? '(' + esc(it.linkWhy || 'from your trip sheet') + ')' : it.link === 'auto' || it.link === 'geo' || it.link === 'receipt' ? '(' + esc(it.linkWhy || 'linked automatically') + ')' : !it.pid ? '(taken during the visit)' : ''}</span>
      <div class="btns"><button id="iUnlink">Not part of this visit</button>${rule ? '<button id="iForget">Stop linking this shop automatically</button>' : ''}</div></div>`
    : week.length > 1 || (week.length && week[0][0] !== it.day) ? `<div class="linkbox"><label for="iVisit">Part of a visit? <span class="mute"><small>· this day or the week before</small></span></label>
      <select id="iVisit"><option value="">— choose a visit —</option>${week.map(([d, vs]) => `<optgroup label="${esc(shortDay(d))}${d === it.day ? ' · this day' : ''}">${vs.map(v => `<option value="${esc(d + '|' + v.pid)}">${hm(v.s < d ? d + 'T00:00' : v.s)} ${esc(placeName(v.pid))}</option>`).join('')}</optgroup>`).join('')}</select>`
      + `${it.kind === 'transaction' && sk ? `<label class="chk"><input type="checkbox" id="iRule" checked> Also link other purchases from “${esc(nm(it))}”${it.meta?.Address ? ' (' + esc(it.meta.Address) + ')' : ''} on days I was there</label>` : ''}
      <div class="btns"><button class="primary" id="iLink">Link</button></div></div>`
    : visits.length ? `<div class="linkbox"><label for="iVisit">Part of a visit this day?</label>
      <select id="iVisit"><option value="">— choose a visit —</option>${[...new Map(visits.map(v => [v.pid, v])).values()].map(v => `<option value="${esc(v.pid)}">${hm(v.s < it.day ? it.day + 'T00:00' : v.s)} ${esc(placeName(v.pid))}</option>`).join('')}</select>
      ${it.kind === 'transaction' && sk ? `<label class="chk"><input type="checkbox" id="iRule" checked> Also link other purchases from “${esc(nm(it))}”${it.meta?.Address ? ' (' + esc(it.meta.Address) + ')' : ''} on days I was there</label>` : ''}
      <div class="btns"><button class="primary" id="iLink">Link</button></div></div>` : '';
  const gk = it.kind === 'transaction' ? shopKey(it.title) : '', geo = gk && S.shopGeo?.[gk]?.ll ? S.shopGeo[gk] : null, nSame = gk ? [...S.items.values()].filter(o => o.kind === 'transaction' && shopKey(o.title) === gk).length : 0;
  const geoHtml = !gk || it.pid || ta0(it, rec) ? '' : `<div class="linkbox">📍 ${it.llSrc === 'manual' && it.ll ? 'You placed this purchase on the map.' : geo ? `You placed “${esc(nm(it))}” on the map${geo.name ? ' at ' + esc(geo.name) : ''}, but no visit that day was near it.` : 'Lifelog doesn\'t know where this shop is.'}
      <div class="btns"><button id="gSet">${it.llSrc === 'manual' || geo ? 'Move on the map' : 'Place on the map'}</button></div></div>`;
  const away = it.kind === 'transaction' && !it.bookDay ? await awayOf(it) : null;
  const awayMore = away?.day ? (await Promise.all((S.byDay.get(it.day) || []).filter(o => o !== it && awayPlace(o)).map(async o => [o, await awayOf(o)])))
    .filter(([, a]) => a?.day === away.day && (a.pid ? a.pid === away.pid : !away.pid && hav(a.ll, away.ll) <= AWAY_M)).map(([o, a]) => ({o, a})) : [];
  const awayHtml = away ? `<div class="linkbox awaybox">📅 <b>No visit near ${esc(away.name)} on ${esc(shortDay(it.day))}</b>
      <div><small>${away.day ? `You were there ${esc(shortDay(away.day))}, ${hm(away.v.s.slice(0, 10) < away.day ? away.day + 'T00:00' : away.v.s)}–${dayOf(away.v.e) > away.day ? '→' : hm(away.v.e)}. Banks often book a payment a day or a few after you paid; weekend payments on the next weekday.` : 'Nor in the week before or the two days after. Was it somewhere else?'}</small></div>
      <div class="btns">${away.day ? `<button class="primary" id="awMove">Move to ${esc(shortDay(away.day))}</button>${awayMore.length ? `<button id="awAll">Move it and the other ${awayMore.length === 1 ? 'one' : awayMore.length} from ${esc(shortDay(it.day))} (${awayMore.map(x => esc(fmtMoney(amountOf(x.o)))).join(', ')})</button>` : ''}` : ''}<button id="awKeep">Keep it on ${esc(shortDay(it.day))}</button>${it.pid ? `<button id="awUnlink">Unlink from ${esc(away.name)}</button>` : ''}</div></div>`
    : it.bookDay ? `<div class="linkbox">📅 <b>Booked ${esc(fmtDay(it.bookDay))}</b> <span class="mute"><small>· shown on the day you were ${at ? 'at ' + esc(placeName(at.pid)) : 'there'}: banks book a payment a day or a few after you paid</small></span>
      <div class="btns"><button id="awBack">Move back to ${esc(shortDay(it.bookDay))}</button></div></div>`
    : it.away === 'keep' && awayPlace({...it, away: null}) ? `<div class="linkbox">📅 <span class="mute"><small>You kept it on this day though no visit was near ${it.pid ? esc(placeName(rootOf(it.pid))) : 'where you placed it'}. <a href="#" id="awAsk">Check again</a></small></span></div>` : '';
  const dups = (S.dupsOf?.get(it.id) || []).map(id => S.items.get(id)).filter(Boolean), dupOfIt = S.items.get(S.dupOf?.get(it.id));
  // other purchases that day at (nearly) the same amount: offered as the same purchase imported twice
  const twins = it.kind !== 'transaction' || dups.length || dupOfIt ? [] : (S.byDay.get(it.day) || []).filter(o => o !== it && o.kind === 'transaction' && Math.abs(amountOf(o) - amountOf(it)) <= Math.max(1, amountOf(it) * 0.01));
  const dupHtml = dups.length ? `<div class="linkbox">⧉ <span class="mute"><small>Also imported as ${dups.map(d => `“${esc(d.title)}” (${esc(d.meta?.Amount || '')})`).join(', ')}: the same purchase, so it's counted once.</small></span><div class="btns"><button id="dSplit">They're different purchases</button></div></div>`
    : dupOfIt ? `<div class="linkbox">⧉ <span class="mute"><small>A copy of “${esc(dupOfIt.title)}” (${esc(dupOfIt.meta?.Amount || '')}), hidden from the day so it's counted once.</small></span><div class="btns"><button id="dSplit">They're different purchases</button></div></div>`
    : twins.length ? `<div class="linkbox">⧉ <span class="mute"><small>Imported twice? The same day, at about the same amount:</small></span><div class="btns">${twins.map(o => `<button data-twin="${esc(o.id)}">Same as “${esc(o.title)}” · ${esc(o.meta?.Amount || '')}</button>`).join('')}</div></div>` : '';
  const bk = it.kind === 'transaction' ? shopKey(it.title) : '', isBill = S.recurring?.has(it.id), bfx = S.billFix?.[bk];
  const mk = S.money?.get(it.id);
  const backHtml = it.kind === 'transaction' && isNeg(it) ? `<div class="linkbox">↩︎ <b>${isBack(it) ? 'Money back' : 'Counted as a cost'}</b> <span class="mute"><small>· ${isBack(it) ? 'a minus in your spreadsheet: a refund or money paid back to you, subtracted on the month page' : 'you marked it a cost: the minus was a slip'}</small></span>
    <div class="btns"><button data-costfix="${esc(it.id)}">${isBack(it) ? 'It was a cost: the minus is a slip' : 'It was money back'}</button></div></div>` : '';
  const billHtml = !bk || mk === 'back' ? backHtml : mk === 'transfer' ? `<div class="linkbox">💳 <b>Not counted</b> <span class="mute"><small>· paying the card bill: what you bought with the card is already counted purchase by purchase</small></span></div>`
    : mk === 'car' ? `<div class="sortq"><div class="sortl">Where it shows</div>🚗 <b>Car cost</b> <span class="mute"><small>· ${esc(carSub(it).toLowerCase())} · counted under Car on the month page${S.offDay.has(it.id) ? ', one line on the day' : ''}${isBill ? ' · comes back every month, but parking and car costs are never bills' : ''}</small></span></div>`
    : (() => { const cur = mk === 'noplace' ? 'off' : mk === 'bill' || isBill ? 'bill' : 'day', who = it.bill != null ? 'one' : bfx != null ? 'payee' : '';
      const say = {day: 'Shown in the day’s timeline, at its place and time.', off: 'Kept out of the timeline: online purchases, gifts, Swish, money paid back. Counted on the month page; on the day only in the folded line at the end.', bill: 'A fixed cost that comes back every month: shown on the month page, not on the day.'}[cur];
      return `<div class="sortq wherebox"><div class="sortl">Where it shows</div>
        <div class="seg wseg">${[['day', 'In the timeline'], ['off', 'Off the timeline'], ['bill', 'Bill']].map(([v, l]) => `<button data-where="${v}" class="${v === cur ? 'on' : ''}">${l}</button>`).join('')}</div>
        <small class="mute">${say} ${who === 'one' ? 'You set this purchase.' : who === 'payee' ? `You set every purchase from “${esc(nm(it))}”.` : 'Lifelog’s own choice.'}${who ? ` <a href="#" id="bAuto">Let Lifelog decide again</a> <span class="mute">(it would say: ${{bill: 'bill', off: 'off the timeline', day: 'in the timeline', other: 'a car cost or not counted'}[autoWhere([...S.items.values()].filter(o => o.kind === 'transaction' && shopKey(o.title) === bk))]})</span>` : ''}</small></div>`; })();
  // the four questions, in one place: who pays in the end, who it was for, what it was, where it shows
  const sortable = !!bk && mk !== 'back' && mk !== 'transfer';
  const sortHtml = !sortable ? '' : (() => {
    const P = payerOf(it), W = whoOf(it), B = spendBox(it) || {}, work = P.v === 'work', nPay = [...S.items.values()].filter(o => o.kind === 'transaction' && !S.dupOf?.has(o.id) && payKey(o) === payKey(it)).length;
    const by = (x, auto) => x.by === 'you' ? `You set this purchase. <a href="#" data-sreset="${x.q}">Back to ${x.next}</a>` : x.by === 'payee' ? `You set every one from “${esc(nm(it))}”. <a href="#" data-sreset="${x.q}">Back to Lifelog’s guess</a>` : 'Lifelog’s guess' + (auto ? ', ' + auto : '') + '.';
    const nextOf = q => (q === 'payer' ? S.payerFix : q === 'who' ? S.whoFix : S.spendFix)?.[payKey(it)] ? 'the payee’s choice' : 'Lifelog’s guess';
    const seg = (q, cur, L) => `<div class="seg wseg">${Object.entries(L).map(([v, l]) => `<button data-sq="${q}" data-sv="${esc(v)}" class="${v === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const whatBy = it.box ? 'you' : payFix(it) && chosenBox(payFix(it), it) ? 'payee' : 'auto';
    return `<div class="linkbox sortbox"><div class="sortl">Sorting</div>
      <div class="sortq"><div class="sortl">Applies to</div><div class="seg wseg wscope"><button data-sc="one" class="on">Only this one</button><button data-sc="payee">Every one from “${esc(nm(it))}”${nPay > 1 ? ` (${nPay})` : ''}</button></div></div>
      <div class="sortq"><div class="sortl">Who pays in the end</div>${seg('payer', P.v, PAYER_L)}
        <small class="mute">${work ? 'For work: kept on the day, left out of your spending, listed under “Not counted · for work” on the month page. ' : P.v === 'other' ? 'Counted under “Paid for others”; when they pay you back, that comes in as money back and evens it out. ' : ''}${by({...P, q: 'payer', next: nextOf('payer')}, P.by === 'auto' && isOwed(it) ? 'from your category “Utlägg”' : '')}</small></div>
      <div class="sortq${work ? ' sortoff' : ''}"><div class="sortl">Who it was for</div>${seg('who', W.v, whoL())}
        <small class="mute">${work ? 'Not asked while your employer pays.' : by({...W, q: 'who', next: nextOf('who')}, W.mail ? `from the ${MAIL_SRC[S.mailBy.get(it.id).src]} receipt in your email, bought on ${esc(W.v)}’s account` : W.by === 'auto' && W.v !== 'me' ? 'from your category' : '')}</small></div>
      <div class="sortq${work ? ' sortoff' : ''}"><div class="sortl">What it was</div><select data-swhat${work ? ' disabled' : baseCls(it, it.box)}>${boxOptions(it.box || '', work ? 'For work: not counted' : baseLabel(it))}</select>
        <small class="mute">${work ? 'Not counted, so in no box.' : by({by: whatBy, q: 'what', next: nextOf('what')}, whatBy === 'auto' ? whyBox(it) : '')}${it.tags?.length ? ` · Your Swedish category: ${it.tags.map(t => `<a href="#/search" data-tag="${esc(t)}">#${esc(t)}</a>`).join(' ')}${it.meta?.Category && it.meta.Category !== it.tags[0] ? ' · ' + esc(it.meta.Category) : ''}` : ''}</small></div>
      ${billHtml}</div>`; })();
  modal(`
    ${view ? `<img class="big" src="${view}" alt="">` : ''}
    <div class="mute"><small>${K.i} ${esc(K.l)} · ${fmtDay(it.day)} ${it.allDay ? '' : hm(it.t)}${it.t2 ? '–' + hm(it.t2) : ''}</small></div>
    <h2>${esc(nm(it) || it.fname || K.l)}</h2>${it.kind === 'transaction' ? `<p class="mute" style="margin:-.3em 0 .6em"><small>${nm(it) !== it.title ? `As imported: ${esc(it.title)} · ` : ''}<a href="#/spend" data-spfind="${esc(it.title)}">rename</a></small></p>` : ''}
    ${awayHtml}
    ${it.payDay ? `<div class="linkbox">🅿️ <b>Charged ${esc(fmtDay(it.payDay))}</b> <span class="mute"><small>· EasyPark charges your card the day after you park, so it's shown on the day you parked${it.epWhy === 'receipts' ? `: your parking receipts for ${it.epCover ? it.epCover.map(d => esc(fmtDay(d, {day: 'numeric', month: 'short'}))).join(' and ') : 'this day'} add up to it${it.epFee ? ' with the monthly 49 kr fee' : ''}` : ': the last day before it that the car was out'}</small></span></div>` : it.epWhy === 'fee' ? `<div class="linkbox">🅿️ <span class="mute"><small>EasyPark’s monthly fee, not a parking</small></span></div>` : ''}
    ${(() => { const r = S.mailBy?.get(it.id); if (!r) return '';
      const head = r.kind === 'order' ? `${r.store ? '🧾' : '📦'} <b>${r.shop ? esc(r.shop) + ' ' + (r.doc || (r.store ? 'receipt' : 'order')) : ORDER_L[r.src] || MAIL_SRC[r.src] + ' order'}</b> <span class="mute"><small>· ${r.date} ${r.time || ''}${r.seller && r.seller !== MAIL_SRC[r.src] ? (r.src === 'paypal' || r.src === 'klarna' ? ' · to ' : r.src === 'gplay' ? ' · from ' : r.src === 'torvalla' ? ' · car ' : ' · seller ') + esc(r.seller) : ''}${r.total ? ' · ' + mailMoney(r.total, r.cur) : ''} · from ${r.src === 'paper' ? 'your receipts folder' : 'your email'}${[...S.mailBy].filter(([, x]) => x === r).length > 1 ? ' · charged in two parts' : ''}</small></span>`
        : r.kind === 'event' ? `🎫 <b>${esc(r.title || '')}</b> <span class="mute"><small>· ${r.place ? esc(r.place) + ' · ' : ''}${r.time ? 'starts ' + r.time + ' · ' : ''}${r.total ? 'ticket ' + mailMoney(r.total, r.cur) + ' · ' : ''}${MAIL_SRC[r.src]}</small></span>`
        : `✉️ <b>${esc(r.place && r.kind !== 'pickup' ? r.place : MAIL_SRC[r.src])}</b> <span class="mute"><small>· ${r.kind === 'food' ? `ordered ${r.time}${r.pickup ? ', ready ' + r.pickup : ''}` : r.kind === 'pickup' ? `ordered ${r.date}${r.place ? ', picked up at ' + esc(r.place) : ''}` : 'receipt ' + (r.time || '')}${r.total ? ' · ' + mailMoney(r.total, r.cur) : ''} · from your email (${MAIL_SRC[r.src]})${r.place && r.kind === 'food' && shopKey(r.place) !== shopKey(it.title) ? ` · “${esc(nm(it))}” in your spreadsheet` : ''}</small></span>`;
      return `<div class="linkbox">${head}${r.items?.length ? `<p style="white-space:pre-wrap;margin:.4em 0 0"><small>${esc(mailItems(r))}</small></p>` : ''}</div>`; })()}
    ${clk ? `<div class="warnbox">🕒 <b>The camera's clock may be off</b><div><small>At ${hm(it.t)} your timeline has you ${fmtKm(clk.off)} from where this photo was taken.${clk.fix ? ` You were there at ${hm(clk.fix)}.` : ' It never came near that place this day, so Lifelog can\'t tell the right time.'}</small></div>
      <div class="btns">${clk.fix ? `<button class="primary" id="fkFix">Show at ${hm(clk.fix)}</button>` : ''}<button id="fkOk">The time is right</button></div></div>` : ''}
    ${it.tFix ? `<div class="linkbox">🕒 <span class="mute"><small>Shown at ${hm(it.t)}: Flickr says ${hm(it.tFlickr.slice(0, 16))}, but you were here then by your timeline.</small></span> <button id="fkUnfix">Use Flickr's time</button></div>` : ''}
    ${it.url ? (webURL(it.url) ? `<p><a href="${esc(webURL(it.url))}" target="_blank" rel="noopener">${it.src === 'flickr' ? 'Open on Flickr' : esc(it.url)}</a></p>` : `<p class="mute"><small>${esc(it.url)}</small></p>`) : ''}
    ${it.text ? (it.kind === 'email' ? `<pre class="mail">${esc(it.text)}</pre>` : `<p style="white-space:pre-wrap">${esc(it.text)}</p>`) : ''}
    ${it.kind === 'transaction' ? sortHtml
      : it.tags?.length ? `<p>${it.tags.map(t => `<a href="#/search" data-tag="${esc(t)}">#${esc(t)}</a>`).join(' ')}</p>` : ''}
    ${S.rcptByTx.has(it.id) ? receiptHtml(S.rcptByTx.get(it.id)) : ''}
    <dl class="meta">${metaRows}${it.fname ? `<dt>File</dt><dd>${esc(it.fname)}${it.size ? ' · ' + (it.size / 1e6).toFixed(1) + ' MB' : ''}${!it.blob && it.kind !== 'photo' ? ' (not stored)' : ''}</dd>` : ''}
      ${it.ll && !it.pid ? `<dt>Location</dt><dd>${it.ll[0].toFixed(5)}, ${it.ll[1].toFixed(5)} <span class="mute">(${it.llSrc === 'timeline' ? 'from your timeline' : it.llSrc === 'manual' ? 'set by you' : 'from file'})</span></dd>` : ''}</dl>
    ${webBuyHtml(it)}
    ${dupHtml}
    ${ta ? '' : linkHtml}
    ${geoHtml}
    ${it.kind === 'transaction' && (it.link === 'geo' || (!it.pid && geoOf(it))) ? `<div class="btns"><button id="gNo">Not at this shop…</button></div>` : ''}
    ${tripHtml}
    ${sortable ? '' : billHtml}
    <div class="btns">
      <button class="primary" id="iEdit">Edit</button>
      ${file ? `<a href="${file}" target="_blank" rel="noopener"><button>Open file</button></a><a href="${file}" download="${esc(it.fname || 'file')}"><button>Download</button></a>` : ''}
      <button id="iDay">${it.kind === 'transaction' && (mk === 'bill' || mk === 'noplace' || (mk === 'car' && S.offDay.has(it.id)) || (isBill && mk !== 'place')) ? 'Go to month' : 'Go to day'}</button>
      <button class="danger" id="iDel" style="margin-left:auto">Delete</button>
    </div>`, b => {
    $('#iEdit', b).onclick = () => editItem(it);
    if ($('#gNo', b)) $('#gNo', b).onclick = () => { closeModal(); notHere(it.id); };
    if ($('#gSet', b)) $('#gSet', b).onclick = () => openGeoPicker({title: it.title, key: gk, n: nSame, it, near: visits.map(v => S.places.get(v.pid)?.ll).filter(Boolean)});
    if ($('#dSplit', b)) $('#dSplit', b).onclick = async () => { for (const d of [it, ...dups, ...(dupOfIt ? [dupOfIt] : [])]) { d.notDup = true; delete d.dupOfId; await dbPut('items', d); } indexItems(); closeModal(); route(); toast('Both purchases are shown'); };
    // the copy with less to it (no place, no address, a raw bank name) is the one hidden
    $$('button[data-twin]', b).forEach(x => x.onclick = async () => {
      const o = S.items.get(x.dataset.twin), rich = t => (t.pid ? 4 : 0) + (t.meta?.Address ? 2 : 0) + (t.tags?.length ? 1 : 0) - (/\d[,.]\d\d$/.test(t.title) || t.title === t.title.toUpperCase() ? 2 : 0);
      const [keep, hide] = rich(o) > rich(it) ? [o, it] : [it, o];
      hide.dupOfId = keep.id; delete hide.notDup; delete keep.notDup; delete keep.dupOfId; await dbPut('items', hide); await dbPut('items', keep);
      indexItems(); closeModal(); route(); toast(`Counted once: “${keep.title}” is kept, “${hide.title}” is hidden`);
    });
    if ($('#tLink', b)) $('#tLink', b).onclick = async () => { const k = $('#tSel', b).value; if (!k) return toast('Choose a trip'); it.pid = null; delete it.link; it.trip = k; await saveItem(it); closeModal(); route(); toast('Linked to the trip'); };
    if ($('#tUnlink', b)) $('#tUnlink', b).onclick = async () => { it.trip = 'none'; await saveItem(it); closeModal(); route(); toast('Not part of the trip'); };
    if ($('#tTaxi', b)) $('#tTaxi', b).onclick = async () => { it.trip = actKey(ta.a); await saveItem(it); await setModes([{rec, a: ta.a, m: 'IN_TAXI'}]); closeModal(); route(); toast('The trip is now a taxi ride'); };
    const setBill = async (payee, val, msg) => {
      if (payee) { if (val == null) delete S.billFix[bk]; else S.billFix[bk] = val; await dbPut('meta', S.billFix, 'billFix'); if (val != null && it.bill != null) { delete it.bill; await dbPut('items', it); } }
      if (!payee || val == null) { if (val == null) delete it.bill; else it.bill = val; await dbPut('items', it); }
      indexItems(); closeModal(); route(); toast(msg);
    };
    const toPayee = () => !!$('[data-sc="payee"].on', b);
    $$('[data-sc]', b).forEach(x => x.onclick = () => $$('[data-sc]', b).forEach(y => y.classList.toggle('on', y === x)));
    let toPayeeWas = false;
    const sortDone = async msg => { indexItems(); route(); await openItem(it.id); if (toPayeeWas) $$('[data-sc]').forEach(y => y.classList.toggle('on', y.dataset.sc === 'payee')); toast(msg); };
    $$('[data-sq]', b).forEach(x => x.onclick = async () => { toPayeeWas = toPayee(); const q = x.dataset.sq, v = x.dataset.sv, L = q === 'payer' ? PAYER_L : whoL();
      await setSort(it, q, v, toPayeeWas); await sortDone(`${toPayeeWas ? `Every one from “${nm(it)}”` : 'This purchase'}: ${q === 'payer' ? 'paid by ' + L[v].toLowerCase() : v === 'me' ? 'for you' : v.startsWith('gift:') ? L[v].toLowerCase() : 'for ' + L[v]}`); });
    if ($('[data-swhat]', b)) $('[data-swhat]', b).onchange = async e => { toPayeeWas = toPayee(); await setSort(it, 'what', e.target.value || null, toPayeeWas); await sortDone(e.target.value ? `${toPayeeWas ? `Every one from “${nm(it)}”` : 'This purchase'}: ${boxLabel(spendBox(it))}` : 'Back to Lifelog’s guess'); };
    $$('[data-sreset]', b).forEach(x => x.onclick = async e => { e.preventDefault(); const q = x.dataset.sreset, own = q === 'payer' ? !!it.payer : q === 'who' ? whoOf(it).by === 'you' : !!it.box;
      await setSort(it, q, null, !own); await sortDone(own ? 'Your choice for this purchase is gone' : `Your choice for every one from “${nm(it)}” is gone`); });
    $$('[data-where]', b).forEach(x => x.onclick = () => {
      const payee = toPayee(), v = {day: false, off: 'off', bill: true}[x.dataset.where];
      const what = {day: 'in the timeline', off: 'off the timeline, on the month page', bill: 'a bill, on the month page'}[x.dataset.where];
      // a choice for the payee replaces what you set on its single purchases (setBill clears and saves them); one for a purchase leaves the payee's
      setBill(payee, v, payee ? `Every purchase from “${it.title}” is now ${what}` : `This purchase is now ${what}`);
    });
    if ($('#bAuto', b)) $('#bAuto', b).onclick = async e => { e.preventDefault(); delete S.billFix[bk]; await dbPut('meta', S.billFix, 'billFix'); await setBill(false, null, 'Lifelog decides again where this belongs'); };
    const toMonth = it.kind === 'transaction' && (mk === 'bill' || mk === 'noplace' || (mk === 'car' && S.offDay.has(it.id)) || isBill && mk !== 'place');
    $('#iDay', b).onclick = () => { closeModal(); go(toMonth ? '#/month/' + it.day.slice(0, 7) : '#/day/' + it.day); };
    $('#iDel', b).onclick = () => confirmDelete(it);
    if ($('#iPlace', b)) $('#iPlace', b).onclick = e => { e.preventDefault(); openPlace(at.pid); };
    if ($('#awMove', b)) $('#awMove', b).onclick = async () => { await moveToVisit(it, away); closeModal(); route(); toast(`Moved to ${shortDay(away.day)}, at ${away.name}`); };
    if ($('#awAll', b)) $('#awAll', b).onclick = async () => { await moveToVisit(it, away); for (const x of awayMore) await moveToVisit(x.o, x.a); closeModal(); route(); toast(`${awayMore.length + 1} purchases moved to ${shortDay(away.day)}, at ${away.name}`); };
    if ($('#awKeep', b)) $('#awKeep', b).onclick = async () => { it.away = 'keep'; await saveItem(it); openItem(it.id); toast('Kept on this day'); };
    if ($('#awUnlink', b)) $('#awUnlink', b).onclick = async () => { unlinkItem(it); await saveItem(it); closeModal(); route(); toast('Unlinked'); };
    if ($('#awBack', b)) $('#awBack', b).onclick = async () => { const d = it.bookDay; await moveToBooked(it); closeModal(); route(); toast(`Back on ${shortDay(d)}`); };
    if ($('#awAsk', b)) $('#awAsk', b).onclick = async e => { e.preventDefault(); delete it.away; await saveItem(it); openItem(it.id); };
    if ($('#iUnlink', b)) $('#iUnlink', b).onclick = async () => { unlinkItem(it); await saveItem(it); closeModal(); route(); toast('Unlinked'); };
    if ($('#iForget', b)) $('#iForget', b).onclick = async () => { delete S.shopFix[sk]; await dbPut('meta', S.shopFix, 'shopFix'); toast(`New purchases from “${it.title}” won't be linked automatically`); openItem(it.id); };
    if ($('#fkFix', b)) $('#fkFix', b).onclick = async () => { it.tFix = clk.fix; it.t = clk.fix; await saveItem(it); flickrPts(); closeModal(); route(); toast('Moved to ' + hm(clk.fix)); };
    if ($('#fkOk', b)) $('#fkOk', b).onclick = async () => { it.clockOk = true; await saveItem(it); closeModal(); route(); };
    if ($('#fkUnfix', b)) $('#fkUnfix', b).onclick = async () => { delete it.tFix; it.t = it.tFlickr.slice(0, 16); it.clockOk = true; await saveItem(it); flickrPts(); closeModal(); route(); };
    if ($('#iLink', b)) $('#iLink', b).onclick = async () => {
      const val = $('#iVisit', b).value; if (!val) return toast('Choose a visit');
      let [d, pid] = val.includes('|') ? val.split('|') : [it.day, val], vs = visits;
      if (d !== it.day) {   // a visit some days before: the purchase moves there, booked on its own day
        const w = week.find(x => x[0] === d), v = w[1].find(x => x.pid === pid); vs = dayVisitsOf(w[2]);
        if (!it.bookDay) it.bookDay = it.day;
        it.day = d; it.t = v.s.slice(0, 10) === d ? v.s : d + 'T00:00'; it.allDay = false; delete it.away;
      }
      linkItem(it, pid, 'manual', vs); delete it.trip; await saveItem(it);
      let n = 0;
      if ($('#iRule', b)?.checked) { S.shopFix[sk] = pid; await dbPut('meta', S.shopFix, 'shopFix'); n = await applyShopRules(sk); }
      closeModal(); route();
      toast(`Linked to ${placeName(rootOf(pid))}${n ? ` · ${n} more purchase${n > 1 ? 's' : ''} from this shop linked` : ''}`);
    };
    $$('[data-tag]', b).forEach(a => a.onclick = () => { closeModal(); S.searchQ = '#' + a.dataset.tag; });
  });
}

// ---------------------------------------------------------------- shop locations (manual geocoding)
const GEO_R = 120;       // a located purchase links to a visit within this many metres (never home or work)
const ta0 = (it, rec) => rec && it.kind === 'transaction' ? tripFor(it, rec.a) : null;
function nearestPlace(ll, max) {
  let best = null, bd = max;
  for (const q of S.places.values()) { if (q.alias || !q.ll) continue; const d = hav(q.ll, ll); if (d < bd) { bd = d; best = q.id; } }
  return best ? rootOf(best) : null;
}
// a placed shop also covers its name variants: "ICA Kvantum Torget" = "ICA KVANTUM TORGET LIVSME STADEN" (each word of the placed name, at least two)
const geoKeyCache = new Map();
function geoKeyFor(title) {
  const k = shopKey(title); if (!k) return null;
  if (S.shopGeo?.[k]) return k;
  const c = geoKeyCache.get(k); if (c !== undefined && S.shopGeo?.[c]) return c; if (c === null && geoKeyCache.size) return null;
  const pw = k.split(' ');
  let hit = null;
  for (const gk of Object.keys(S.shopGeo || {})) {
    const gw = gk.split(' '), m = gw.length;
    if (m < 2 || pw.length < m) continue;      // every word of the placed name: "ICA Kvantum" alone could be any ICA Kvantum
    if (gw.slice(0, m).every((w, i) => pw[i] === w || (pw[i].length >= 3 && w.length >= 3 && (pw[i].startsWith(w) || w.startsWith(pw[i]))))) { hit = gk; break; }
  }
  geoKeyCache.set(k, hit); return hit;
}
const geoOf = it => (it.llSrc === 'manual' && it.ll) || (!it.geoNo && S.shopGeo?.[geoKeyFor(it.title)]?.ll) || null;   // geoNo: you said it wasn't at the shop's spot
// "Cross time": a purchase you placed (linked to a visit by you, or put on the map) with no visit near that place on its day.
// The bank's date is when the payment was booked: weekend and evening payments often a day or a few later. So look for
// the visit in the week before, then a day or two after, and offer to move the purchase there (the booked day stays on it).
const AWAY_M = 250, AWAY_LAG = [-1, -2, -3, -4, -5, -6, -7, 1, 2];
function awayPlace(it) {
  if (it.kind !== 'transaction' || it.away === 'keep' || S.dupOf?.has(it.id)) return null;
  if (it.pid && it.link === 'manual') { const P = rootOf(it.pid); return {pid: P, ll: S.places.get(P)?.ll || null, name: placeName(P)}; }
  if (it.pid || (it.trip && it.trip !== 'none') || it.link === 'none' || S.offDay?.has(it.id)) return null;
  const ll = geoOf(it); if (!ll) return null;
  const g = S.shopGeo?.[geoKeyFor(it.title)];
  return {pid: null, ll, name: it.llSrc === 'manual' ? 'where you placed it' : g?.name || 'where you placed it'};
}
async function awayOf(it, get = d => dbGet('days', d)) {
  const P = awayPlace(it); if (!P || (!P.pid && !P.ll)) return null;
  const at = async d => { const rec = await get(d); if (!rec?.v) return null;
    const vs = dayVisitsOf(rec).filter(v => (P.pid && v.pid === P.pid) || (P.ll && S.places.get(v.pid)?.ll && hav(S.places.get(v.pid).ll, P.ll) <= AWAY_M));
    return vs.sort((a, b) => minsBetween(b.s, b.e) - minsBetween(a.s, a.e))[0] || null; };
  if (await at(it.day)) return null;
  for (const k of AWAY_LAG) { const d = addDays(it.day, k), v = await at(d); if (v) return {...P, day: d, v}; }
  return {...P, day: null, v: null};
}
async function moveToVisit(it, a) {
  if (!it.bookDay) it.bookDay = it.day;
  it.t = a.v.s.slice(0, 10) === a.day ? a.v.s : a.day + 'T00:00'; it.allDay = false; delete it.away;
  await saveItem(it);
  if (!it.pid) { const rec = await dbGet('days', a.day); if (rec) await persistGpsVisits(a.day, rec, o => o === it); indexItems(); }
}
async function moveToBooked(it) {
  const d = it.bookDay; if (!d) return;
  if (it.link === 'geo' || it.link === 'receipt' || it.link === 'manual') { if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; } it.pid = null; delete it.link; delete it.linkWhy; }
  delete it.bookDay; it.away = 'keep'; it.t = d + 'T00:00'; it.allDay = true;
  await saveItem(it);
}
const bookNote = it => it.bookDay ? ` · booked ${fmtDay(it.bookDay, {weekday: 'short', day: 'numeric', month: 'short'})}` : '';
const shortDay = d => fmtDay(d, {weekday: 'short', day: 'numeric', month: 'short'});
// every placed purchase away from its visits: the ones with a visit near in time first
async function openAway() {
  modal(`<h2>📅 Purchases away from your visits</h2><p class="mute">Looking…</p>`);
  const cache = new Map(), get = d => { if (!cache.has(d)) cache.set(d, dbGet('days', d)); return cache.get(d); };
  const rows = [];
  for (const it of S.items.values()) { if (!awayPlace(it)) continue; const a = await awayOf(it, get); if (a) rows.push({it, a}); }
  rows.sort((x, y) => (!!y.a.day - !!x.a.day) || (x.it.day < y.it.day ? 1 : -1));
  const found = rows.filter(r => r.a.day), lost = rows.filter(r => !r.a.day);
  const row = r => `<tr><td><a href="#" data-aw="${esc(r.it.id)}"><b>${esc(r.it.title)}</b></a> <small class="mute">${esc(r.it.meta?.Amount || '')}</small><div class="mute"><small>${esc(shortDay(r.it.day))} · ${esc(r.a.name)}${r.a.day ? ` · you were there ${esc(shortDay(r.a.day))}` : ' · no visit near it within a week'}</small></div></td>
    <td>${r.a.day ? `<button data-awmove="${esc(r.it.id)}">Move</button>` : ''}</td></tr>`;
  modal(`<h2>📅 Purchases away from your visits</h2>
    <p class="mute"><small>Purchases you linked to a place or put on the map, where you weren't near that place on the purchase's day. The bank's date is when a payment was booked, often a day or a few after you paid. Move one to the day you were there; it keeps a note of the booked day.</small></p>
    ${rows.length ? `<table class="mtable"><tbody>${found.map(row).join('')}</tbody></table>${lost.length ? `<details><summary>${lost.length} with no visit near them within a week</summary><table class="mtable"><tbody>${lost.map(row).join('')}</tbody></table></details>` : ''}` : '<p>None: every purchase you placed is on a day you were there.</p>'}`, m => {
    $$('[data-aw]', m).forEach(x => x.onclick = e => { e.preventDefault(); openItem(x.dataset.aw); });
    $$('[data-awmove]', m).forEach(x => x.onclick = async () => { const r = rows.find(r => r.it.id === x.dataset.awmove); await moveToVisit(r.it, r.a);
      x.replaceWith(Object.assign(document.createElement('small'), {className: 'mute', textContent: 'Moved'})); route(); });
  });
}
// where a purchase on its own (not part of a visit) stands with the map: linked to a visit, placed but with no
// visit nearby that day, bought online or with no place (you said so, or the name says so), or not on the map yet
const ONLINE_TX = /paypal|google|youtube|kindle|audible|storytel|viaplay|hbo|prime video|patreon|apple\.com|itunes|spotify|netflix|klarna|tradera|amazon|bandcamp|steam|microsoft|dropbox|tidal|ebay|discogs|airbnb|booking\.com|airalo|flickr|\.com\b|www\./i;
// bank categories with no shop to stand in: parking apps, insurance, rent, loans, fees, subscriptions, transit cards
const NOPLACE_CAT = /parkering|försäkring|trängselskatt|bostad|bredband|bankavgift|ränta|studielån|tv\/film|internettjänst|månadskort|lån\b|skatt|telefoni|fack|a-kassa|(^|\/ ?)el$/i;
const NOPLACE_TX = /lokaltrafik|västtrafik|skånetrafiken|^sl\b|nyct|metro transit|american express|årsavgift|avgift$/i;
function txMapState(it, rec) {
  if (it.kind !== 'transaction' || S.recurring?.has(it.id) || CARD_BILL(it) || S.dupOf?.has(it.id)) return null;
  if (it.pid) return 'linked';
  if (rec ? ta0(it, rec) : (it.trip && it.trip !== 'none') || isRideTx(it)) return 'trip';
  if (geoOf(it)) return 'placed';
  if (S.shopGeo?.[geoKeyFor(it.title)]?.none || it.link === 'none') return 'none';
  if (ONLINE_TX.test(it.title)) return 'online';
  if (NOPLACE_CAT.test(it.meta?.Category || '') || NOPLACE_CAT.test((it.tags || []).join(' ')) || NOPLACE_TX.test(it.title)) return 'noplace';
  return S.summary?.[it.day] ? 'open' : 'notrack';       // with no timeline that day, a spot would link to nothing

}
function txGeoHtml(it, rec) {
  const st = txMapState(it, rec), g = S.shopGeo?.[geoKeyFor(it.title)];
  if (st === 'placed') return `<div class="txgeo"><button class="link" data-gshow="${it.id}">📍 On map${g?.name && it.llSrc !== 'manual' ? ' · ' + esc(g.name) : ''}</button> <small class="mute">no visit nearby that day</small> <button class="link" data-gno="${it.id}"><small>Not at this one</small></button></div>`;
  if (st === 'open') return `<div class="txgeo open"><span>Not on map</span> <button data-gplace="${it.id}">Place</button></div>`;
  if (st === 'online' || st === 'none' || st === 'noplace') return `<div class="txgeo"><small class="mute">${st === 'online' ? '🌐 Online, no place' : st === 'noplace' ? 'No place needed' : 'No place'}</small> <button class="link" data-gplace="${it.id}"><small>Place</small></button></div>`;
  return '';
}
// a stop at a placed shop that Google missed, found in the GPS track: points near the shop, and either
// several minutes there or a quiet track around it (you weren't just driving past)
// when you usually pay at this shop (minutes of the day), or at this kind of shop if it has few timed purchases
const usualCache = new Map();
function usualTimes(it) {
  const k = geoKeyFor(it.title) || shopKey(it.title), cat = nameCat(it.title);
  const ck = k + '|' + cat; if (usualCache.has(ck)) return usualCache.get(ck);
  const timed = o => o.kind === 'transaction' && !o.allDay && o.t && o.t.length >= 16 && o.t.slice(11) !== '00:00';
  let ts = [...S.items.values()].filter(o => timed(o) && (geoKeyFor(o.title) || shopKey(o.title)) === k);
  if (ts.length < 5 && cat) ts = [...S.items.values()].filter(o => timed(o) && nameCat(o.title) === cat);
  const out = ts.map(o => minOfDay(o.t, o.day)); usualCache.set(ck, out); return out;
}
function gpsStay(date, rec, ll, it, routes = []) {
  const P = [...(rec.p || [])].sort((a, b) => a[2] - b[2]);
  if (!P.length) return null;
  const tm = it.allDay ? null : minOfDay(it.t, date);
  const cands = [];
  // 1. GPS points near the spot
  const near = P.map((p, i) => hav([p[0], p[1]], ll) <= 150 ? i : -1).filter(i => i >= 0);
  const runs = []; for (const i of near) { const r = runs[runs.length - 1]; if (r && i === r[r.length - 1] + 1) r.push(i); else runs.push([i]); }
  for (const r of runs) {
    const i0 = r[0], i1 = r.at(-1);
    cands.push({first: P[i0][2], last: P[i1][2], prev: i0 > 0 ? P[i0 - 1][2] : P[i0][2] - 30, next: i1 < P.length - 1 ? P[i1 + 1][2] : P[i1][2] + 30,
      n: r.length, d: Math.min(...r.map(i => hav([P[i][0], P[i][1]], ll))), how: 'points'});
  }
  // 1b. on foot: a shop a block or two from where you walked. GPS is rough in city streets, so allow
  // 250 m, and the stop fits inside the walk
  const walks = (rec.a || []).filter(a => /WALKING|RUNNING|ON_FOOT/.test(effMode(a))).map(a => ({s: dayOf(a.s) < date ? 0 : minOfDay(a.s, date), e: dayOf(a.e) > date ? 1440 : minOfDay(a.e, date)}));
  const walkAt = m => walks.find(w => m >= w.s - 1 && m <= w.e + 1);
  const wnear = P.map((p, i) => !near.includes(i) && walkAt(p[2]) && hav([p[0], p[1]], ll) <= 250 ? i : -1).filter(i => i >= 0);
  const wruns = []; for (const i of wnear) { const r = wruns[wruns.length - 1]; if (r && i === r[r.length - 1] + 1 && walkAt(P[i][2]) === walkAt(P[r[0]][2])) r.push(i); else wruns.push([i]); }
  for (const r of wruns) {
    const w = walkAt(P[r[0]][2]), first = P[r[0]][2], last = P[r.at(-1)][2];
    if (cands.some(c => c.how === 'points' && c.first <= w.e && c.last >= w.s)) continue;   // already right there during this walk
    cands.push({first, last, prev: w.s, next: w.e, n: r.length, d: Math.min(...r.map(i => hav([P[i][0], P[i][1]], ll))), how: 'walk'});
  }
  // 2. the track passes the spot between two points (sparse GPS while moving)
  const kx = 111320 * Math.cos(ll[0] * Math.PI / 180), ky = 110540;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], gap = b[2] - a[2];
    if (gap <= 0 || gap > 60 || near.includes(i) || near.includes(i + 1)) continue;
    const ax = (a[1] - ll[1]) * kx, ay = (a[0] - ll[0]) * ky, bx = (b[1] - ll[1]) * kx, by = (b[0] - ll[0]) * ky;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy; if (!L2 || L2 > 8000 * 8000) continue;
    const f = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)), d = Math.hypot(ax + f * dx, ay + f * dy);
    // a straight line between points kilometres apart can be well off the road you drove: allow more the longer it is
    if (d > Math.min(350, 100 + 0.05 * Math.sqrt(L2)) || f <= 0 || f >= 1) continue;
    const tp = a[2] + f * gap;
    cands.push({first: tp, last: tp, prev: a[2], next: b[2], n: 0, d: Math.round(d), how: 'line'});
  }
  // 3. a trip's route matched to roads (snap to roads): time estimated from how far along the trip the spot is
  for (const r of routes) {
    const g = r.g; let tot = 0, at = null, best = 1e9; const cum = [0];
    for (let i = 1; i < g.length; i++) cum.push(tot += hav(g[i - 1], g[i]));
    for (let i = 0; i < g.length; i++) { const d = hav(g[i], ll); if (d < best) { best = d; at = cum[i]; } }
    if (best > (r.walk ? 250 : 80) || !tot) continue;
    const tp = r.s + (r.e - r.s) * at / tot;
    if (cands.some(c => Math.abs((c.first + c.last) / 2 - tp) < 10)) continue;     // the same pass, already found
    cands.push(r.walk ? {first: tp, last: tp, prev: r.s, next: r.e, n: 0, d: best, how: 'walk'} : {first: tp, last: tp, prev: Math.max(r.s, tp - 3), next: Math.min(r.e, tp + 3), n: 0, d: best, how: 'road'});
  }
  if (!cands.length) return null;
  // no time on the purchase: the pass nearest to when you usually pay at this shop, or at this kind of shop
  const usual = tm == null && cands.length > 1 ? usualTimes(it) : null;
  const stopish = c => (c.how === 'points' || c.how === 'walk') && (c.last - c.first >= 4 || c.next - c.prev >= 10);   // GPS points say you stopped there: that beats passing by
  const like = c => { const m = (c.first + c.last) / 2; return usual.reduce((t, u) => t + Math.exp(-(((m - u) / 60) ** 2) / 2), 0) / usual.length; };
  if (usual?.length >= 3) cands.forEach(c => c.like = like(c));
  const pick = (tm != null ? cands.filter(c => Math.min(Math.abs(c.first - tm), Math.abs(c.last - tm)) <= 45).sort((a, b) => Math.abs((a.first + a.last) / 2 - tm) - Math.abs((b.first + b.last) / 2 - tm))
    : cands.sort((a, b) => stopish(b) - stopish(a) || (a.like != null ? b.like - a.like : 0) || (b.how === 'points') - (a.how === 'points') || (b.how === 'walk') - (a.how === 'walk') || (b.next - b.prev) - (a.next - a.prev) || a.d - b.d))[0];
  if (pick && pick.like != null && cands.filter(c => stopish(c) === stopish(pick)).length > 1) pick.byHabit = cands.length;
  if (!pick) return null;
  // as long as the track allows: about 20 minutes when it was quiet around the spot, a short stop when you kept moving
  const room = pick.next - pick.prev, dur = Math.max(pick.last - pick.first, Math.min(20, room - 2, pick.how === 'walk' ? Math.max(5, room * 0.6) : 99));
  const mid = (pick.first + pick.last) / 2;
  let s0 = Math.max(pick.prev + 1, Math.min(pick.first, mid - dur / 2)), e0 = Math.min(pick.next - 1, Math.max(pick.last, s0 + dur));
  if (e0 - s0 < 2) { s0 = Math.max(pick.prev, mid - 1); e0 = Math.min(pick.next, s0 + 2); }
  s0 = Math.max(0, Math.round(s0)); e0 = Math.min(1439, Math.round(e0)); if (e0 <= s0) e0 = Math.min(1439, s0 + 1); if (e0 <= s0) return null;
  const t = m => `${date}T${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  return {s: t(s0), e: t(e0), n: pick.n, d: Math.round(pick.d), how: pick.how, brief: e0 - s0 < 8, byHabit: pick.byHabit};
}
// Located purchases: link to Google's visit nearby, or save a visit found in the GPS track
// (stored in the day like Google's own visits, marked gps, so it counts everywhere)
// one day at a time: opening a day, the start-up recheck and redraws can ask at the same moment
const gpsLock = new Map();
function persistGpsVisits(date, rec, only) {
  const run = (gpsLock.get(date) || Promise.resolve()).then(async () => {
    const fresh = await dbGet('days', date); if (!fresh) return 0;
    const n = await persistGpsVisits0(date, fresh, only);
    if (rec && rec !== fresh) Object.assign(rec, fresh);
    return n;
  });
  gpsLock.set(date, run.catch(() => 0));
  return run;
}
async function persistGpsVisits0(date, rec, only) {
  // a purchase linked through a placed shop whose visit has gone (timeline imported again, a backup without
  // the timeline): look it up again
  const have = new Set(dayVisitsOf(rec).map(v => v.pid));
  for (const it of S.byDay.get(date) || []) if ((it.link === 'geo' || it.link === 'receipt') && it.pid && !have.has(rootOf(it.pid))) {
    if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; }
    it.pid = null; delete it.link; delete it.linkWhy; txReset(it); await dbPut('items', it);
  }
  const its = (S.byDay.get(date) || []).filter(it => isLooseTx(it) && !(it.trip && it.trip !== 'none') && !S.dupOf?.has(it.id) && geoOf(it) && (!only || only(it)));
  if (!its.length || !rec?.v) return 0;
  let n = 0, dayChanged = false, routes = null;
  for (const it of its) {
    if (it.pid) continue;                    // linked together with an earlier purchase
    const ll = geoOf(it), visits = dayVisitsOf(rec), tm = it.allDay ? null : it.t;
    const cand = visits.filter(v => { const q = S.places.get(v.pid); return !v.lunchAtWork && visitFitsTx(it, v) && q?.ll && placeCat(q) !== 'home' && !isWorkPlace(q) && hav(q.ll, ll) <= GEO_R; })
      .sort((a, b) => (tm ? (a.s <= tm && tm <= a.e ? 0 : 1) - (b.s <= tm && tm <= b.e ? 0 : 1) : 0) || hav(S.places.get(a.pid).ll, ll) - hav(S.places.get(b.pid).ll, ll));
    if (cand.length) {
      linkItem(it, cand[0].pid, 'geo', visits); it.linkWhy = `you placed “${it.title}” on the map, ${Math.round(hav(S.places.get(cand[0].pid).ll, ll))} m from this visit`;
      it.updated = Date.now(); await dbPut('items', it); n++; continue;
    }
    if (!routes) { routes = []; if (S.settings.snap) for (const a of rec.a || []) { const sn = SNAP_PROFILE[effMode(a)] && await dbGet('meta', snapKey(a)); if (sn?.g?.length > 1) routes.push({g: sn.g, s: minOfDay(a.s, date), e: dayOf(a.e) > date ? 1440 : minOfDay(a.e, date), walk: /WALKING|RUNNING|ON_FOOT/.test(effMode(a))}); } }
    const st = gpsStay(date, rec, ll, it, routes); if (!st || minsBetween(st.s, st.e) < 3 || !visitFitsTx(it, st)) continue;   // a drive past, or a lunch at 06:48: not where you paid
    const ov = visits.filter(v => v.s < st.e && st.s < v.e && minsBetween(v.s < st.s ? st.s : v.s, v.e < st.e ? v.e : st.e) > 5);
    if (ov.some(v => { const q = S.places.get(v.pid); return !q?.ll || hav(q.ll, ll) < 1000; })) continue;    // Google has you near there anyway, or the place is unknown
    const pid = nearestPlace(ll, 150); if (!pid) continue;
    const note = `not in Google Timeline: you paid at ${it.title}, and ${st.how === 'road' ? `your route along the roads passes ${st.d} m from where you placed it` : st.how === 'walk' ? `you walked by ${st.d} m from where you placed it` : `your GPS track ${st.how === 'line' ? `passes ${st.d} m from where you placed it, between two GPS points` : `is ${st.d} m from where you placed it${st.n > 1 ? ` (${st.n} points)` : ''}`}`}${st.brief ? '; you kept moving, so a short stop' : ''}; time from the track${st.byHabit ? ` (you passed ${st.byHabit} times that day; this is closest to when you usually pay there)` : ''}`;
    const gv = {s: st.s, e: st.e, pid, d: minsBetween(st.s, st.e), gps: {note, tx: [], at: Date.now()}};
    rec.v.push(gv); rec.v.sort((a, b) => a.s < b.s ? -1 : 1); dayChanged = true;
    const q = S.places.get(pid); q.n = (q.n || 0) + 1; q.days = [...new Set([...(q.days || []), date])].sort(); await dbPut('places', q);
    for (const o of its) if (!o.pid && (o === it || (geoOf(o) && hav(geoOf(o), ll) < 30))) {
      linkItem(o, pid, 'geo', dayVisitsOf(rec)); o.linkWhy = note; o.updated = Date.now(); await dbPut('items', o); gv.gps.tx.push(o.id); n++;
    }
  }
  if (dayChanged) { await dbPut('days', rec); S.summary[date] = summarizeDay(rec); }
  return n;
}
// Google sometimes leaves you at the lunch place all afternoon: a weekday visit to a grocery store or a
// restaurant that starts at lunch time and lasts hours, just after a morning stay nearby (work). It's cut at
// how long your lunch-time visits there usually take, and the rest of the time goes back to the morning's place.
const addMins = (t, m) => new Date(Date.parse(t.slice(0, 16) + ':00Z') + m * 60000).toISOString().slice(0, 16);
const lunchLen = new Map();
async function usualLunchMins(pid) {
  if (lunchLen.has(pid)) return lunchLen.get(pid);
  const ds = [];
  for (const d of S.places.get(pid)?.days || []) {
    const rec = await dbGet('days', d); if (!rec) continue;
    for (const v of rec.v) { if (v.cut || v.back || rootOf(v.pid) !== pid) continue; const m = v.d ?? minsBetween(v.s, v.e), st = v.s.slice(11, 16); if (st >= '10:45' && st <= '13:45' && m <= 100) ds.push(m); }
  }
  ds.sort((a, b) => a - b);
  const r = ds.length >= 5 ? {n: ds.length, med: ds[ds.length >> 1], p75: ds[Math.floor(ds.length * .75)]} : null;
  lunchLen.set(pid, r); return r;
}
async function cutLongLunches(date, rec) {
  if (!rec?.v?.length) return false;
  let changed = false;
  // a place you chose for the whole long visit: your work place agrees with the cut (lunch, then back to work);
  // anything else (the restaurant itself, another place) puts the visit back the way it was
  const toWork = fix => isWorkPlace(S.places.get(rootOf(fix)));
  for (const v of rec.v.filter(v => v.cut && S.visitFix[visitKey({...v, e: v.cut.e})] && !toWork(S.visitFix[visitKey({...v, e: v.cut.e})]))) {
    rec.v = rec.v.filter(x => !(x.back && x.s === v.e && x.back.from === v.pid)); v.e = v.cut.e; v.d = v.cut.d; delete v.cut; changed = true;
  }
  if (!isWorkday(date)) return changed;
  const vs = [...rec.v].sort((a, b) => a.s < b.s ? -1 : 1);
  for (let i = 1; i < vs.length; i++) {
    const v = vs[i], st = v.s.slice(11, 16), d = v.d ?? minsBetween(v.s, v.e);
    if (v.back || v.gps || dayOf(v.s) !== date || dayOf(v.e) !== date || st < LUNCH_FROM || st > LUNCH_TO || (S.visitFix[visitKey(v)] && !toWork(S.visitFix[visitKey(v)]))) continue;
    const pid = rootOf(v.pid), q = S.places.get(pid); if (!isEatPlace(q) || !q.ll) continue;
    // lunch already eaten: a stay at another eat place that ended just before. Google putting you at a
    // restaurant near work right after is you walking back: the whole stay goes to work (no second lunch)
    const len = x => minsBetween(x.s, x.e);
    const had = vs.slice(0, i).reverse().find(p => !p.back && p.e > p.s && rootOf(p.pid) !== pid && isEatPlace(S.places.get(rootOf(p.pid)))
      && p.s.slice(11, 16) >= LUNCH_FROM && len(p) >= 10 && len(p) <= 100 && minsBetween(p.e, v.s) >= 0 && minsBetween(p.e, v.s) <= 15);
    if (had) {
      // back where you were before lunch, if that was work close by; else your usual work place near the restaurant
      const fx0 = S.visitFix[visitKey(v.cut ? {...v, e: v.cut.e} : v)], wq = vs.slice(0, i).reverse().map(x => S.places.get(resolvePid(x))).find(x => x?.ll && isWorkPlace(x) && hav(x.ll, q.ll) <= 600);
      const W = fx0 ? rootOf(fx0) : wq ? wq.id : nearWork(pid); if (!W) continue;
      const e0 = v.cut ? v.cut.e : v.e, d0 = v.cut ? v.cut.d : v.d;
      const note = `Google put you at ${placeName(pid)} from ${hm(v.s)} until ${hm(e0)}, just after your lunch at ${placeName(rootOf(had.pid))} (${hm(had.s)}–${hm(had.e)}): you're counted as back at ${placeName(W)}.`;
      const b = v.cut && rec.v.find(x => x.back && x.s === v.e && x.back.from === v.pid);
      if (b && v.e <= v.s && b.pid === W) continue;             // done already
      if (b) { b.s = v.s; b.pid = W; b.d = minsBetween(b.s, b.e); b.back.note = note; }
      else rec.v.push({s: v.s, e: e0, pid: W, d: minsBetween(v.s, e0), back: {from: v.pid, note}});
      v.cut = {e: e0, d: d0, note, had: 1}; v.e = v.s; v.d = 0; changed = true; continue;
    }
    if (v.cut || d < 120) continue;
    const u = await usualLunchMins(pid); if (!u || d < Math.max(120, 4 * u.p75)) continue;
    // where the rest of the time goes: the morning's stay just before, if it was close by, else your usual work place near the shop
    const pv = vs[i - 1], pq = S.places.get(rootOf(pv.pid));
    const morning = pq?.ll && placeCat(pq) !== 'home' && !isEatPlace(pq) && minsBetween(pv.e, v.s) <= 30 && (pv.d ?? minsBetween(pv.s, pv.e)) >= 45 && hav(pq.ll, q.ll) <= 600;
    const fx = S.visitFix[visitKey(v)], W = fx ? rootOf(fx) : morning ? pq.id : nearWork(pid); if (!W) continue;
    const cutAt = addMins(v.s, Math.max(5, u.med)), e0 = v.e, d0 = v.d;
    const note = `Google kept you at ${placeName(pid)} until ${hm(e0)}. Your lunch-time visits there usually take ${u.med} min (${u.n} visits), so after that you're counted as back at ${placeName(W)}.`;
    v.e = cutAt; v.d = minsBetween(v.s, cutAt); v.cut = {e: e0, d: d0, note: `cut after ${v.d} min: Google had you here until ${hm(e0)}`};
    rec.v.push({s: cutAt, e: e0, pid: W, d: minsBetween(cutAt, e0), back: {from: v.pid, note}});
    changed = true;
  }
  if (changed) rec.v.sort((a, b) => a.s < b.s ? -1 : 1);
  return changed;
}
// Flip-flop drift: the phone keeps reporting one fixed spot far away (a wrong Wi-Fi or cell position) and
// straight back, while you stay put. Google turns it into visits there and drives back and forth. Found when
// the far-off points sit on top of each other, come back at least twice, and the points before, between and
// after them all agree on one other place: that place is where you were.
const atMin = (date, m) => `${date}T${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
function findFlips(rec) {
  const P = rec.p || [], date = rec.date, out = [];
  if (P.length < 6 || !rec.v?.length) return out;
  const vs = [...rec.v].sort((a, b) => a.s < b.s ? -1 : 1);
  for (const V of vs) {
    if (V.flipV || V.gps || V.back || S.visitFix[visitKey(V)]) continue;
    const X = S.places.get(resolvePid(V)); if (!X?.ll || placeCat(X) === 'home') continue;
    if (out.some(f => f.x === X.id && f.s <= V.s && V.e <= f.e)) continue;
    const m0 = Math.max(0, minOfDay(V.s, date) - 240), m1 = Math.min(1440, minOfDay(V.e, date) + 240);
    const idx = []; for (let i = 0; i < P.length; i++) if (P[i][2] >= m0 && P[i][2] <= m1) idx.push(i);
    const xs = idx.filter(i => hav(P[i], X.ll) < 200); if (xs.length < 3) continue;
    if (Math.max(...xs.map(i => Math.max(...xs.map(j => hav(P[i], P[j]))))) > 60) continue;       // the far-off points sit on one spot
    // the other place: a visit that day 1.5 km or more away, whose points surround and break up the stay "at X"
    for (const W of vs) {
      const Y = S.places.get(resolvePid(W)); if (!Y?.ll || Y.id === X.id || hav(X.ll, Y.ll) < 1500) continue;
      const lab = idx.map(i => hav(P[i], X.ll) < 200 ? 'x' : hav(P[i], Y.ll) < 600 ? 'y' : '');
      const seq = []; idx.forEach((i, k) => { if (!lab[k]) return; const l = seq[seq.length - 1]; if (l && l.l === lab[k]) l.e = i; else seq.push({l: lab[k], s: i, e: i}); });
      const fx = seq.findIndex(r => r.l === 'x'), lx = seq.length - 1 - [...seq].reverse().findIndex(r => r.l === 'x');
      if (fx < 1 || lx >= seq.length - 1 || seq.slice(fx, lx + 1).filter(r => r.l === 'x').length < 2) continue;
      // nothing else between: every point from the stay before to the stay after is at X, at Y, or a straight stray
      const lo = seq[fx - 1].s, hi = seq[lx + 1].e, mid = idx.filter(i => i >= lo && i <= hi);
      if (mid.filter((i, k) => !lab[idx.indexOf(i)]).length > Math.max(2, mid.length * 0.2)) continue;
      // when you got there: the first point of the run at Y just before the first jump, nearer than 400 m
      let arr = seq[fx - 1].s; while (arr < seq[fx - 1].e && hav(P[arr], Y.ll) >= 400) arr++;
      out.push({x: X.id, y: Y.id, d: Math.round(hav(X.ll, Y.ll)), arr: atMin(date, P[arr][2]), arrP: [P[arr][0], P[arr][1]], s: atMin(date, P[seq[fx].s][2]), e: atMin(date, P[seq[lx].e][2]), lastY: atMin(date, P[hi][2]), n: seq.slice(fx, lx + 1).filter(r => r.l === 'x').length, stray: mid.filter(i => !lab[idx.indexOf(i)]).map(i => [P[i][0], P[i][1]])});
      break;
    }
  }
  return out;
}
function fixFlips(date, rec) {
  if (!rec?.v?.length) return false;
  let changed = false;
  // a place you chose yourself for the merged stay: put the day back the way Google had it
  for (const f of [...(rec.flip || [])]) {
    const mv = rec.v.find(v => v.flipV && v.s === f.ns && v.e === f.ne);
    if (mv && !S.visitFix[visitKey(mv)]) continue;
    rec.v = rec.v.filter(v => v !== mv).concat(f.v).sort((a, b) => a.s < b.s ? -1 : 1); rec.a = rec.a.filter(a => !(a.flipA && f.mod.includes(a.s))).concat(f.a).sort((a, b) => a.s < b.s ? -1 : 1);
    rec.flip = rec.flip.filter(x => x !== f); f.undone = 1; (rec.flipOff ||= []).push(f.key); changed = true;
  }
  for (const f of findFlips(rec)) {
    const key = f.x + '|' + f.s; if (rec.flipOff?.includes(key) || rec.flip?.some(x => x.key === key)) continue;
    const X = S.places.get(f.x), Y = S.places.get(f.y);
    // the stay at Y: from your arrival to the end of the last visit at X or Y around the jumps
    const near = v => { const q = S.places.get(resolvePid(v)); return q?.ll && (q.id === f.x || q.id === f.y || hav(q.ll, Y.ll) < 600); };
    const vs = [...rec.v].sort((a, b) => a.s < b.s ? -1 : 1);
    const blk = vs.filter(v => near(v) && v.e > f.arr && v.s <= f.lastY);
    if (!blk.length || !blk.some(v => resolvePid(v) === f.x)) continue;
    // until you really set off: the first trip that goes on past the last point here, or ends somewhere else
    const bEnd = blk.reduce((m, v) => v.e > m ? v.e : m, blk[0].e);
    const dep = rec.a.filter(a => a.s >= bEnd).sort((a, b) => a.s < b.s ? -1 : 1).find(a => a.e > f.lastY || !(a.b && hav(a.b, Y.ll) < 600));
    const ns = blk[0].s < f.arr && resolvePid(blk[0]) !== f.x ? blk[0].s : f.arr, ne = f.lastY > bEnd ? (dep && dep.s < f.lastY ? dep.s : f.lastY) : bEnd;
    const fakeN = blk.filter(v => resolvePid(v) === f.x).length;
    const note = `Google had you at ${placeName(f.x)} ${fakeN === 1 ? 'once' : fakeN === 2 ? 'twice' : fakeN + ' times'} and drove you there and back, but your phone kept jumping to one spot ${fmtKm(f.d)} away and straight back (${f.n} times). The points in between all put you here.`;
    const inside = rec.a.filter(a => a.s >= ns && a.e <= ne), cutIn = rec.a.filter(a => a.s < ns && a.e > ns);
    const nv = {s: ns, e: ne, pid: Y.id, d: minsBetween(ns, ne), flipV: {note}};
    const P = rec.p || [];
    const cutA = cutIn.map(a => {      // the trip in now ends where you arrived, without the jump at its end
      const m0 = minOfDay(a.s, date), m1 = minOfDay(ns, date), pts = P.filter(p => p[2] >= m0 && p[2] <= m1 && hav(p, X.ll) >= 200);
      let m = 0; for (let i = 1; i < pts.length; i++) m += hav(pts[i - 1], pts[i]);
      return {...a, e: ns, d: minsBetween(a.s, ns), b: f.arrP, m: Math.round(m) || a.m, flipA: 1};
    });
    rec.v = rec.v.filter(v => !blk.includes(v)).concat(nv).sort((a, b) => a.s < b.s ? -1 : 1);
    rec.a = rec.a.filter(a => !inside.includes(a) && !cutIn.includes(a)).concat(cutA).sort((a, b) => a.s < b.s ? -1 : 1);
    const fl = {key, x: f.x, y: f.y, ns, ne, v: blk, a: [...inside, ...cutIn], mod: cutA.map(a => a.s), stray: f.stray};
    (rec.flip ||= []).push(fl);
    // the trip out: measured without the stray points (the jumps and other spikes) on it
    const out = rec.a.find(a => a.s >= ne && minsBetween(ne, a.s) <= 5);
    if (out && !out.flipA) {
      const bad = analyzeDrift(rec).bad, m0 = minOfDay(out.s, date), m1 = minOfDay(out.e, date);
      const pts = P.filter((p, i) => p[2] >= m0 && p[2] <= m1 && !bad.has(i)); let m = 0; for (let i = 1; i < pts.length; i++) m += hav(pts[i - 1], pts[i]);
      if (pts.length >= 2 && m < out.m * 0.8) { rec.a = rec.a.map(a => a === out ? {...a, m: Math.round(m), flipA: 1} : a); fl.a.push(out); fl.mod.push(out.s); }
    }
    changed = true;
  }
  return changed;
}
async function fixAllFlips() {
  let n = 0; const keys = await dbKeys('days');
  for (const d of keys) { const rec = await dbGet('days', d); if (rec && fixFlips(d, rec)) { await dbPut('days', rec); S.summary[d] = summarizeDay(rec); n++; } }
  if (n) { await dbPut('meta', S.summary, 'summary'); computeEff(); S.drift = null; S.pat = S.qual = null; }
  return n;
}
async function cutAllLongLunches(onProg) {
  const days = new Set(); for (const q of S.places.values()) if (!q.alias && isEatPlace(q)) for (const d of q.days || []) days.add(d);
  let n = 0;
  for (const d of [...days].sort()) { const rec = await dbGet('days', d); if (rec && await cutLongLunches(d, rec)) { await dbPut('days', rec); S.summary[d] = summarizeDay(rec); n++; } }
  if (n) { await dbPut('meta', S.summary, 'summary'); computeEff(); }
  return n;
}
async function unlinkMisfits() {
  let n = 0;
  // stops found in the GPS track for a purchase that couldn't have been made there (a drive past, a lunch at dawn)
  const recs = new Map();
  for (const it of [...S.items.values()]) {
    if (it.kind !== 'transaction' || it.link !== 'geo') continue;
    const rec = recs.get(it.day) || await dbGet('days', it.day); if (!rec) continue; recs.set(it.day, rec);
    const gv = rec.v.find(v => v.gps?.tx?.includes(it.id)); if (!gv || (minsBetween(gv.s, gv.e) >= 3 && visitFitsTx(it, gv))) continue;
    gv.gps.tx = gv.gps.tx.filter(id => id !== it.id);
    if (!gv.gps.tx.length) rec.v = rec.v.filter(v => v !== gv);
    await dbPut('days', rec); S.summary[it.day] = summarizeDay(rec);
    if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; }
    it.pid = null; delete it.link; delete it.linkWhy; txReset(it); it.updated = Date.now(); await dbPut('items', it); n++;
  }
  if (n) await dbPut('meta', S.summary, 'summary');
  for (const it of [...S.items.values()]) {
    if (it.kind !== 'transaction' || !it.pid || !['auto', 'rule', 'geo'].includes(it.link)) continue;
    const rec = await dbGet('days', it.day); if (!rec) continue;
    const vs = dayVisitsOf(rec).filter(v => v.pid === rootOf(it.pid));
    if (!vs.length || vs.some(v => visitFitsTx(it, v))) continue;
    if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; }
    it.pid = null; delete it.link; delete it.linkWhy; txReset(it); it.updated = Date.now();
    await dbPut('items', it); n++;
  }
  if (n) indexItems();
  return n;
}
async function applyGeo(only) {
  const days = [...new Set([...S.items.values()].filter(it => it.kind === 'transaction' && (!it.pid || it.link === 'geo') && it.link !== 'none' && geoOf(it) && (!only || only(it))).map(it => it.day))].sort();
  let n = 0;
  for (const d of days) { const rec = await dbGet('days', d); if (rec) n += await persistGpsVisits(d, rec, only); }
  computeEff(); S.pat = S.qual = null; await dbPut('meta', S.summary, 'summary'); indexItems();
  return n;
}
// a shop's location removed or moved: the visits found for it and the links that came from placing it go too
// A purchase placed by its shop's name at the wrong shop (a chain with several shops): take it off the map, for this
// purchase only (it.geoNo) or for every purchase of that name (shopGeo[key] = {many}); visits made from them go too.
async function notHere(id) {
  const it = S.items.get(id); if (!it) return;
  const key = geoKeyFor(it.title), manual = it.llSrc === 'manual' && it.ll;
  const same = key ? [...S.items.values()].filter(o => o !== it && o.kind === 'transaction' && o.llSrc !== 'manual' && geoKeyFor(o.title) === key) : [];
  const where = it.link === 'geo' && it.pid ? placeName(rootOf(it.pid)) : S.shopGeo?.[key]?.name || 'this spot';
  modal(`<h3>${esc(nm(it))} wasn't at ${esc(where)} on ${esc(shortDay(it.day))}?</h3>
    ${!manual && same.length ? `<label class="chk"><input type="radio" name="nhScope" value="one" checked> Only this purchase <span class="mute"><small>· the other ${same.length} ${esc(nm(it))} purchase${same.length > 1 ? 's' : ''} keep their place</small></span></label>
    <label class="chk"><input type="radio" name="nhScope" value="all"> ${esc(nm(it))} has several shops: don't place its purchases from the name <span class="mute"><small>· ${same.length} purchase${same.length > 1 ? 's' : ''} lose the spot, and visits made from them go; purchases you linked to a visit yourself stay</small></span></label>` : ''}
    <div class="btns"><button class="primary" id="nhGo">Remove</button><button id="nhPlace">Place it at another shop…</button><button id="nhCancel">Cancel</button></div>`, b => {
    const run = async () => {
      const all = b.querySelector('input[name="nhScope"]:checked')?.value === 'all';
      let r;
      if (all) {
        r = await unplaceGeo(o => o.llSrc !== 'manual' && geoKeyFor(o.title) === key);
        S.shopGeo[key] = {many: true, was: S.shopGeo[key]?.ll || null, name: S.shopGeo[key]?.name || ''}; geoKeyCache.clear(); await dbPut('meta', S.shopGeo, 'shopGeo');
      } else {
        r = await unplaceGeo(o => o === it);
        if (manual) { it.ll = null; it.llSrc = null; }
        it.geoNo = true; it.updated = Date.now(); await saveItem(it);
      }
      indexItems(); return [all, r];
    };
    $('#nhCancel', b).onclick = closeModal;
    $('#nhGo', b).onclick = async () => { const [all, r] = await run(); closeModal(); route();
      toast(`${all ? `${nm(it)}: no longer placed from the name` : 'Taken off the map'}${r.nv ? ` · ${r.nv} visit${r.nv > 1 ? 's' : ''} made from ${all ? 'them' : 'it'} removed` : ''}${r.nl > 1 ? ` · ${r.nl} purchases unlinked` : ''}`); };
    $('#nhPlace', b).onclick = async () => { await run(); closeModal(); await route(); setTimeout(() => startPlacing(it.id), 300); };
  });
}
async function unplaceGeo(match) {
  const its = [...S.items.values()].filter(it => it.kind === 'transaction' && it.link === 'geo' && match(it)), ids = new Set(its.map(i => i.id));
  let nv = 0;
  for (const d of new Set(its.map(i => i.day))) {
    const rec = await dbGet('days', d); if (!rec) continue;
    const gone = rec.v.filter(v => v.gps && v.gps.tx?.some(id => ids.has(id))); if (!gone.length) continue;
    rec.v = rec.v.filter(v => !gone.includes(v)); await dbPut('days', rec); S.summary[d] = summarizeDay(rec);
    for (const gv of gone) { const q = S.places.get(gv.pid); if (!q) continue;
      q.n = Math.max(0, (q.n || 1) - 1); if (!rec.v.some(v => v.pid === q.id)) q.days = (q.days || []).filter(x => x !== d); await dbPut('places', q); nv++; }
  }
  for (const it of its) {
    if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; }
    it.pid = null; delete it.link; delete it.linkWhy; txReset(it); await dbPut('items', it);
  }
  await dbPut('meta', S.summary, 'summary'); computeEff(); S.pat = S.qual = null; indexItems();
  return {nv, nl: its.length};
}
async function removeGpsVisit(date, gv) {
  const rec = await dbGet('days', date); if (!rec) return;
  rec.v = rec.v.filter(v => !(v.gps && v.s === gv.s && v.pid === gv.pid)); await dbPut('days', rec);
  const q = S.places.get(gv.pid); if (q) { q.n = Math.max(0, (q.n || 1) - 1); if (!rec.v.some(v => rootOf(v.pid) === rootOf(q.id))) q.days = (q.days || []).filter(d => d !== date); await dbPut('places', q); }
  for (const id of gv.gps?.tx || []) { const it = S.items.get(id); if (!it) continue; if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; } it.pid = null; it.link = 'none'; it.linkWhy = 'you removed the visit found in the GPS track'; txReset(it); await dbPut('items', it); }
  S.summary[date] = summarizeDay(rec); await dbPut('meta', S.summary, 'summary'); computeEff(); S.pat = S.qual = null; indexItems();
}

let geoMap = null;
function openGeoPicker({title, key, n, it, near = []}) {
  const cur = it?.llSrc === 'manual' && it.ll ? it.ll : S.shopGeo?.[key]?.ll;
  const home = S.homeLL || [...S.places.values()].find(q => placeCat(q) === 'home')?.ll || [59.33, 18.07];
  const start = cur || (near.length ? [near.reduce((t, x) => t + x[0], 0) / near.length, near.reduce((t, x) => t + x[1], 0) / near.length] : home);
  const named = [...new Map([...S.places.values()].filter(q => !q.alias && q.ll && (q.name || q.g?.name)).map(q => [placeName(q.id) + (q.g?.street ? ' · ' + q.g.street : ''), q])).entries()];
  modal(`<h2>📍 Where is “${esc(title)}”?</h2>
    <p class="mute"><small>Click the map where the shop is, or find a place you've been. Purchases are then linked to a visit within ${GEO_R} m of that spot.</small></p>
    <div class="form"><label>Find a place</label><input id="gQ" list="gPlaces" placeholder="Type a place name you've visited"><datalist id="gPlaces">${named.slice(0, 3000).map(([k]) => `<option value="${esc(k)}">`).join('')}</datalist></div>
    <div id="gMap" style="height:340px;margin:.6em 0;border:1px solid var(--line)"></div>
    <p id="gNear" class="mute"><small></small></p>
    ${it && n > 1 ? `<label class="chk"><input type="radio" name="gScope" value="all" checked> All ${n} purchases named “${esc(title)}”</label><label class="chk"><input type="radio" name="gScope" value="one"> Only this purchase</label>` : ''}
    <div class="btns"><button class="primary" id="gSave" disabled>Save location</button>${cur ? '<button id="gClear">Remove location</button>' : ''}<button id="gCancel">Cancel</button></div>`, b => {
    if (geoMap) { geoMap.remove(); geoMap = null; }
    geoMap = L.map($('#gMap', b)).setView(start, cur ? 17 : 15); tiles().addTo(geoMap);
    for (const ll of near) L.circleMarker(ll, {radius: 6, color: '#a5f3fc', weight: 1, fillOpacity: .4}).addTo(geoMap);
    let pick = cur || null, mk = cur ? L.marker(cur, {draggable: true}).addTo(geoMap) : null;
    const show = () => {
      $('#gSave', b).disabled = !pick;
      if (!pick) return;
      const ns = [...S.places.values()].filter(q => !q.alias && q.ll && hav(q.ll, pick) <= 60 && (q.name || q.g?.name)).sort((a, c) => hav(a.ll, pick) - hav(c.ll, pick)).slice(0, 4);
      $('#gNear', b).innerHTML = `<small>${pick[0].toFixed(5)}, ${pick[1].toFixed(5)}${ns.length ? ' · near ' + ns.map(q => esc(placeName(q.id))).join(', ') : ''}</small>`;
    };
    const set = ll => { pick = [+ll[0].toFixed(6), +ll[1].toFixed(6)]; if (mk) mk.setLatLng(pick); else { mk = L.marker(pick, {draggable: true}).addTo(geoMap); mk.on('dragend', () => set([mk.getLatLng().lat, mk.getLatLng().lng])); } show(); };
    if (mk) mk.on('dragend', () => set([mk.getLatLng().lat, mk.getLatLng().lng]));
    geoMap.on('click', e => set([e.latlng.lat, e.latlng.lng]));
    $('#gQ', b).onchange = e => { const q = named.find(([k]) => k === e.target.value)?.[1]; if (q) { set(q.ll); geoMap.setView(q.ll, 17); } };
    setTimeout(() => geoMap.invalidateSize(), 50); show();
    $('#gCancel', b).onclick = closeModal;
    const finish = async (msg, only) => { const k = await applyGeo(only); closeModal(); route(); toast(`${msg}${k ? ` · ${k} purchase${k > 1 ? 's' : ''} linked to visits` : ' · no visit nearby on those days yet'}`); };
    $('#gSave', b).onclick = async () => {
      const one = it && (n <= 1 || b.querySelector('input[name="gScope"]:checked')?.value === 'one');
      const [msg, only] = await saveShopGeo({title, key, it, pick, one}); finish(msg, only);
    };
    if ($('#gClear', b)) $('#gClear', b).onclick = async () => {
      let r;
      if (it?.llSrc === 'manual') { r = await unplaceGeo(o => o === it); it.ll = null; it.llSrc = null; await saveItem(it); }
      else { r = await unplaceGeo(o => o.llSrc !== 'manual' && geoKeyFor(o.title) === key); delete S.shopGeo[key]; geoKeyCache.clear(); await dbPut('meta', S.shopGeo, 'shopGeo'); }
      indexItems(); closeModal(); route();
      toast(`Location removed${r.nv ? ` · ${r.nv} visit${r.nv > 1 ? 's' : ''} found in the GPS track removed` : ''}${r.nl ? ` · ${r.nl} purchase${r.nl > 1 ? 's' : ''} unlinked` : ''}`);
    };
  });
}
// a shop's spot saved: for this one purchase, or for every purchase from the shop
async function saveShopGeo({title, key, it, pick, one}) {
  // placing it on the map is a new answer: an earlier "not linked" (a removed stop, "not here") no longer holds
  if (it && !it.pid && it.link === 'none') { delete it.link; delete it.linkWhy; await dbPut('items', it); }
  let ns = nearestPlace(pick, 60);
  // no place there yet: the shop becomes one, so visits found in the GPS track have somewhere to be
  if (!ns) {
    const tags = [...S.items.values()].filter(o => o.kind === 'transaction' && shopKey(o.title) === shopKey(title)).flatMap(o => o.tags || []).join(' ');
    const c = /livsmedel/i.test(tags) ? 'grocery' : /lunch|restaurang/i.test(tags) ? 'restaurant' : /kläder/i.test(tags) ? 'clothes' : /bil|drivmedel/i.test(tags) ? 'fuel' : /hemelektronik/i.test(tags) ? 'electronics' : /apotek/i.test(tags) ? 'pharmacy' : undefined;
    const q = {id: 'own-' + Date.now().toString(36), name: title, ll: pick, cat: c, n: 0, days: [], type: 'UNKNOWN', placed: true};
    S.places.set(q.id, q); await dbPut('places', q); computeEff(); ns = q.id;
  }
  if (one) { if (it.llSrc === 'manual') await unplaceGeo(o => o === it); it.ll = pick; it.llSrc = 'manual'; await saveItem(it); return ['Location saved', o => o === it]; }
  if (S.shopGeo[key]?.ll) await unplaceGeo(o => o.llSrc !== 'manual' && geoKeyFor(o.title) === key);     // moved: start again from the new spot
  S.shopGeo[key] = {ll: pick, name: ns ? placeName(ns) : ''}; geoKeyCache.clear(); await dbPut('meta', S.shopGeo, 'shopGeo'); indexItems();
  return [`“${title}” placed on the map`, o => geoKeyFor(o.title) === key];
}

// ---- placing a purchase straight on the day map: click the spot, or pick one of the day's stops
let placing = null;
function endPlacing() {
  if (!placing) return;
  dMap?.off('click', placing.onClick); placing.mk?.remove(); $('#dPlaceBar')?.remove(); $('#dMap')?.classList.remove('placing');
  placing = null;
}
function startPlacing(id) {
  const it = S.items.get(id); if (!it || !dMap) return;
  endPlacing();
  const key = shopKey(it.title), same = [...S.items.values()].filter(o => o.kind === 'transaction' && shopKey(o.title) === key), n = same.length;
  // a chain (several addresses, or purchases linked to different places) gets "only this one" by default
  const chain = !!S.shopGeo?.[geoKeyFor(it.title)]?.many || new Set(same.map(o => o.meta?.Address).filter(Boolean)).size > 1 || new Set(same.filter(o => o.pid).map(o => rootOf(o.pid))).size > 1;
  const stops = []; for (const v of [...(S.dayVisits || [])].sort((a, b) => a.s < b.s ? -1 : 1)) if (S.places.get(v.pid)?.ll && !stops.some(x => x.pid === v.pid)) stops.push(v);
  const cur = geoOf(it);
  placing = {it, key, n, pick: cur || null, mk: null};
  const bar = document.createElement('div'); bar.id = 'dPlaceBar'; bar.className = 'placebar';
  bar.innerHTML = `<div><b>Where did you buy “${esc(nm(it))}”?</b> <span class="mute">Click the map, or pick one of the day's stops.</span></div>
    ${stops.length ? `<div class="stops">${stops.map((v, i) => `<button data-stop="${esc(v.pid)}">${i + 1} · ${esc(placeName(v.pid))} <small class="mute">${v.s < S.day ? 'from before midnight' : hm(v.s)}</small></button>`).join('')}</div>` : ''}
    ${n > 1 ? `<div class="scope"><label class="chk"><input type="radio" name="pScope" value="all" ${chain ? '' : 'checked'}> All ${n} purchases from “${esc(nm(it))}”</label><label class="chk"><input type="radio" name="pScope" value="one" ${chain ? 'checked' : ''}> Only this one${chain ? ' <span class="mute">(it has several shops)</span>' : ''}</label></div>` : ''}
    <div class="btns"><button class="primary" id="pSave">Save</button><button id="pNone" title="Bought online, or paid to a person: Lifelog stops asking where it is">Online / no place</button><button id="pCancel">Cancel</button></div>`;
  $('#dMap').before(bar); $('#dMap').classList.add('placing');
  bar.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  const set = ll => {
    placing.pick = [+(+ll[0]).toFixed(6), +(+ll[1]).toFixed(6)];
    if (placing.mk) placing.mk.setLatLng(placing.pick);
    else { placing.mk = L.marker(placing.pick, {draggable: true, zIndexOffset: 1000}).addTo(dMap); placing.mk.on('dragend', () => { const l = placing.mk.getLatLng(); set([l.lat, l.lng]); }); }
    $$('button[data-stop]', bar).forEach(x => x.classList.toggle('on', S.places.get(x.dataset.stop)?.ll?.join() === placing.pick.join()));
  };
  if (cur) { set(cur); dMap.setView(cur, Math.max(dMap.getZoom(), 15)); }
  placing.onClick = e => set([e.latlng.lat, e.latlng.lng]);
  dMap.on('click', placing.onClick);
  $$('button[data-stop]', bar).forEach(x => x.onclick = () => { const ll = S.places.get(x.dataset.stop).ll; set(ll); dMap.setView(ll, Math.max(dMap.getZoom(), 15)); });
  $('#pCancel', bar).onclick = endPlacing;
  $('#pSave', bar).onclick = async () => {
    if (!placing.pick) { toast('Click the map where you bought it, or pick a stop'); return; }
    const one = n <= 1 || $('input[name="pScope"]:checked', bar)?.value === 'one', {pick} = placing;
    endPlacing();
    const [msg, only] = await saveShopGeo({title: it.title, key, it, pick, one});
    const k = await applyGeo(only); route();
    toast(`${msg}${k ? ` · ${k} purchase${k > 1 ? 's' : ''} linked to visits` : ' · no visit nearby on those days yet'}`, 6000);
  };
  $('#pNone', bar).onclick = async () => {
    endPlacing();
    if (!S.shopGeo[key]?.ll) { S.shopGeo[key] = {none: true}; geoKeyCache.clear(); await dbPut('meta', S.shopGeo, 'shopGeo'); indexItems(); }
    route(); toast(`“${it.title}” marked as online / no place${n > 1 ? ` (all ${n} purchases)` : ''}`);
  };
}
function showOnDayMap(id) {
  const it = S.items.get(id), ll = it && geoOf(it); if (!ll || !dMap) return;
  $('#dMap').scrollIntoView({block: 'nearest', behavior: 'smooth'});
  dMap.setView(ll, Math.max(dMap.getZoom(), 16)); S.txMarks?.get(id)?.openTooltip();
}
function openGeoList() {
  const groups = () => {
    const m = new Map();
    for (const it of S.items.values()) {
      if (it.kind !== 'transaction' || S.offDay?.has(it.id) || S.dupOf?.has(it.id)) continue;
      const k = geoKeyFor(it.title) || shopKey(it.title); if (!k) continue;
      const g = m.get(k) || {k, title: it.title, n: 0, open: 0, linked: 0};
      g.n++; if (it.pid) g.linked++; else if (!it.trip || it.trip === 'none') g.open++;
      m.set(k, g);
    }
    return [...m.values()].filter(g => g.open >= 2 || S.shopGeo[g.k]).sort((a, b) => (!!S.shopGeo[b.k] - !!S.shopGeo[a.k]) || b.open - a.open);
  };
  const draw = (b, q = '') => {
    const f = groups().filter(g => !q || g.title.toLowerCase().includes(q.toLowerCase())).slice(0, 150);
    $('#glList', b).innerHTML = f.map(g => `<tr><td><b>${esc(g.title)}</b><div class="mute"><small>${g.n} purchases · ${g.linked} linked to visits · ${g.open} not linked</small></div></td>
      <td><small class="mute">${S.shopGeo[g.k]?.none ? 'online / no place' : S.shopGeo[g.k] ? '📍 placed' + (S.shopGeo[g.k].name ? ' at ' + esc(S.shopGeo[g.k].name) : '') : ''}</small></td>
      <td><button data-k="${esc(g.k)}" data-t="${esc(g.title)}" data-n="${g.n}">${S.shopGeo[g.k]?.ll ? 'Move' : 'Place on map'}</button></td></tr>`).join('') || '<tr><td class="mute">Nothing found.</td></tr>';
  };
  modal(`<h2>📍 Shop locations</h2>
    <p class="mute"><small>Shops with purchases that aren't linked to a visit, most first. Place a shop on the map once and every purchase with that name links to your visit there, now and after future imports.</small></p>
    <div class="form"><label>Find a shop</label><input id="glQ" placeholder="e.g. K-Märkt Garnisonen"></div>
    <table class="mtable bills"><tbody id="glList"></tbody></table>`, b => {
    draw(b);
    $('#glQ', b).oninput = e => draw(b, e.target.value);
    $('#glList', b).onclick = async e => {
      const k = e.target.dataset?.k; if (!k) return;
      // centre on where you were on the days of these purchases
      const days = [...new Set([...S.items.values()].filter(o => o.kind === 'transaction' && shopKey(o.title) === k).map(o => o.day))].slice(-12);
      const near = [];
      for (const d of days) { const rec = await dbGet('days', d); if (rec) for (const v of dayVisitsOf(rec)) { const q = S.places.get(v.pid); if (q?.ll && placeCat(q) !== 'home') near.push(q.ll); } }
      openGeoPicker({title: e.target.dataset.t, key: k, n: +e.target.dataset.n, near: near.slice(0, 40)});
    };
  });
}
document.addEventListener('click', e => { if (e.target.closest?.('[data-geolist]')) { e.preventDefault(); openGeoList(); } });

// ---------------------------------------------------------------- bills manager
function openBills(start = '') {
  let filt = start || 'all';
  const rows = () => {
    const BF = S.billFix || {}, g = new Map();
    for (const i of S.items.values()) if (i.kind === 'transaction' && !S.dupOf?.has(i.id)) { const k = shopKey(i.title); if (!k) continue; if (!g.has(k)) g.set(k, []); g.get(k).push(i); }
    const out = [];
    for (const [k, list] of g) {
      const ks = list.map(i => S.money.get(i.id)), nb = ks.filter(x => x === 'bill').length, no = ks.filter(x => x === 'noplace').length;
      const now = nb >= list.length / 2 ? 'bill' : no >= list.length / 2 ? 'off' : ks.every(x => x === 'car' || x === 'back' || x === 'transfer') ? 'other' : 'day';
      if (BF[k] == null && now === 'day' && !list.some(i => i.bill != null)) continue;
      if (now === 'other' && BF[k] == null) continue;
      out.push({k, title: list[0].title, n: list.length, med: median(list.map(amountOf)), last: list.map(i => i.day).sort().at(-1) || '', fx: BF[k], some: list.filter(i => i.bill != null).length, now, auto: autoWhere(list)});
    }
    return out.sort((a, b) => (b.last > a.last ? 1 : -1));
  };
  const val = r => r.fx === true ? 'bill' : r.fx === 'off' ? 'off' : r.fx === false ? 'day' : 'auto';
  const draw = (b, q = '') => {
    let f = rows();
    if (q) f = f.filter(r => r.title.toLowerCase().includes(q.toLowerCase()));
    if (filt === 'bill' || filt === 'off') f = f.filter(r => r.now === filt); else if (filt === 'you') f = f.filter(r => r.fx != null || r.some);
    $$('[data-filt]', b).forEach(x => x.classList.toggle('on', x.dataset.filt === filt));
    $('#blList', b).innerHTML = f.slice(0, 300).map(r => `<tr><td><b>${esc(r.title)}</b><div class="mute"><small>${r.n} payment${r.n > 1 ? 's' : ''} · usually ${fmtMoney(r.med)} · last ${r.last}${r.some ? ` · ${r.some} set one by one` : ''}</small></div></td>
      <td><small class="mute">${r.fx != null ? 'set by you' : 'found automatically'}</small></td>
      <td><select data-k="${esc(r.k)}">${[['auto', `Automatic: ${r.auto === 'bill' ? 'bill' : r.auto === 'off' ? 'off the timeline' : r.auto === 'other' ? 'car cost or not counted' : 'in the timeline'}`], ['day', 'In the timeline'], ['off', 'Off the timeline'], ['bill', 'Bill']].map(([v, l]) => `<option value="${v}"${val(r) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></td></tr>`).join('') || '<tr><td class="mute">Nothing found.</td></tr>';
  };
  const payees = [...new Set([...S.items.values()].filter(i => i.kind === 'transaction').map(i => i.title))].sort();
  modal(`<h2>🧾 Bills and off the timeline</h2>
    <p class="mute"><small>Bills are fixed costs that come back every month. Off the timeline are purchases with no real place or time: online shopping, gifts, Swish, money paid back. Both are counted on the month page instead of in the day's timeline. Set a payee here, or a single purchase from the purchase itself.</small></p>
    <div class="form"><label>Find a payee</label><input id="blQ" list="blPayees" placeholder="Telia, Swish, Amazon"><datalist id="blPayees">${payees.map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
    <div class="btns"><button id="blBill">Make it a bill</button><button id="blOff">Put it off the timeline</button></div>
    <div class="seg wseg" style="margin:.6em 0">${[['all', 'All'], ['bill', 'Bills'], ['off', 'Off the timeline'], ['you', 'Set by you']].map(([v, l]) => `<button data-filt="${v}">${l}</button>`).join('')}</div>
    <table class="mtable bills"><tbody id="blList"></tbody></table>`, b => {
    draw(b);
    $('#blQ', b).oninput = e => draw(b, e.target.value);
    $$('[data-filt]', b).forEach(x => x.onclick = () => { filt = x.dataset.filt; draw(b, $('#blQ', b).value); });
    const add = async v => { const t = $('#blQ', b).value.trim(); if (!t) return toast('Type a payee'); S.billFix[shopKey(t)] = v; await dbPut('meta', S.billFix, 'billFix'); indexItems(); toast(`“${t}” is now ${v === true ? 'a bill' : 'off the timeline'}`); $('#blQ', b).value = ''; draw(b); route(); };
    $('#blBill', b).onclick = () => add(true);
    $('#blOff', b).onclick = () => add('off');
    $('#blList', b).onchange = async e => {
      const k = e.target.dataset?.k; if (!k) return;
      const v = e.target.value;
      if (v === 'auto') delete S.billFix[k]; else S.billFix[k] = {day: false, off: 'off', bill: true}[v];
      for (const o of S.items.values()) if (o.kind === 'transaction' && o.bill != null && shopKey(o.title) === k) { delete o.bill; await dbPut('items', o); }
      await dbPut('meta', S.billFix, 'billFix'); indexItems(); draw(b, $('#blQ', b).value); route();
    };
  });
}
document.addEventListener('click', e => { const bl = e.target.closest?.('[data-bills]'); if (bl) { e.preventDefault(); openBills(bl.dataset.bills || ''); } });
// a purchase on the month page opens itself, not a day where it isn't shown
document.addEventListener('click', e => { const o = e.target.closest?.('a[data-open], #spMis button[data-open]'); if (o) { e.preventDefault(); openItem(o.dataset.open); } });
document.addEventListener('click', e => { const o = e.target.closest?.('#spMis a[data-place]'); if (o) { e.preventDefault(); openPlace(o.dataset.place); } });
// purchases not on the map, one day at a time: started from the month page, a bar on the day page steps on
const openTxDays = ym => [...new Set([...S.items.values()].filter(i => i.day?.startsWith(ym) && txMapState(i, null) === 'open').map(i => i.day))].sort();
document.addEventListener('click', e => {
  const a = e.target.closest?.('[data-placetour]'); if (!a) return;
  e.preventDefault(); const ym = a.dataset.placetour, days = openTxDays(ym);
  if (days.length) { S.placeTour = {ym, days}; go('#/day/' + days[0]); }
});
function renderTour(date) {
  const el = $('#dTour'), T = S.placeTour; if (!el) return;
  if (!T || !T.days.includes(date)) { el.innerHTML = ''; el.hidden = true; return; }
  const i = T.days.indexOf(date), left = (S.byDay.get(date) || []).filter(x => txMapState(x, null) === 'open').length;
  const month = new Date(T.ym + '-15T12:00Z').toLocaleDateString(LANG, {month: 'long', year: 'numeric'});
  el.hidden = false;
  el.innerHTML = `<span>📍 Placing purchases, ${esc(month)}: day ${i + 1} of ${T.days.length} · ${left ? `${left} not on map here` : 'all done here'}</span>
    <span class="btns">${i > 0 ? `<button data-tour="${T.days[i - 1]}">‹ Previous</button>` : ''}${i < T.days.length - 1 ? `<button class="${left ? '' : 'primary'}" data-tour="${T.days[i + 1]}">Next day ›</button>` : ''}<button data-tour="">Done</button></span>`;
  el.onclick = e => { const b = e.target.closest('button[data-tour]'); if (!b) return; if (b.dataset.tour) go('#/day/' + b.dataset.tour); else { const ym = T.ym; S.placeTour = null; go('#/month/' + ym); } };
}

async function confirmDelete(it) {
  const name = it.title || it.fname || kind(it.kind).l;
  if (!confirm(`Delete "${name}"${it.blob || it.view ? ' and its stored file' : ''} from Lifelog? This cannot be undone.`)) return;
  await deleteItem(it); closeModal(); toast('Deleted "' + name + '"'); route();
}

function editItem(it) {
  const kinds = Object.keys(KINDS).filter(k => k !== 'diary');
  modal(`<h2>${it.isNew ? 'New ' + kind(it.kind).l.toLowerCase() : 'Edit'}</h2>
    <div class="form">
      <label>Type</label><input id="eKind" list="kindList" value="${esc(it.kind)}"><datalist id="kindList">${kinds.map(k => `<option value="${k}">`).join('')}</datalist>
      <label>Time</label><input id="eT" type="datetime-local" value="${esc(it.t)}">
      <label>Until</label><input id="eT2" type="datetime-local" value="${esc(it.t2 || '')}">
      <label>Title</label><input id="eTitle" value="${esc(nm(it) || '')}">
      <label>Text</label><textarea id="eText" rows="6">${esc(it.text || '')}</textarea>
      <label>Link</label><input id="eUrl" type="url" value="${esc(it.url || '')}" placeholder="https://… (e.g. a Google Photos album)">
      <label>Tags</label><input id="eTags" value="${esc((it.tags || []).join(', '))}" placeholder="comma, separated">
      <label>Location</label><div><input id="eLL" value="${it.ll ? it.ll.join(', ') : ''}" placeholder="lat, lng" style="width:auto"> <button id="eLLt" type="button">From timeline</button></div>
    </div>
    <div class="btns"><button class="primary" id="eSave">Save</button><button id="eCancel">Cancel</button>${it.isNew ? '' : '<button class="danger" id="eDel">Delete</button>'}</div>`, b => {
    $('#eTitle', b).focus();
    $('#eLLt', b).onclick = async () => { const ll = await locationAt($('#eT', b).value); $('#eLL', b).value = ll ? ll.join(', ') : ''; if (!ll) toast('No timeline location at that time'); };
    $('#eCancel', b).onclick = () => it.isNew ? closeModal() : openItem(it.id);
    if (!it.isNew) $('#eDel', b).onclick = () => confirmDelete(it);
    $('#eSave', b).onclick = async () => {
      const t = $('#eT', b).value; if (!t) return toast('Time is required');
      const ll = parseLL($('#eLL', b).value);
      const llChanged = JSON.stringify(ll) !== JSON.stringify(it.ll || null);
      Object.assign(it, {kind: $('#eKind', b).value.trim().toLowerCase() || 'note', t: t.slice(0, 16), t2: $('#eT2', b).value || null,
        title: $('#eTitle', b).value.trim(), text: $('#eText', b).value, url: $('#eUrl', b).value.trim(),
        tags: $('#eTags', b).value.split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean), ll});
      if (llChanged) it.llSrc = ll ? 'manual' : null;
      if (!it.ll) { const l2 = await locationAt(it.t); if (l2) { it.ll = l2; it.llSrc = 'timeline'; } }
      delete it.isNew;
      await saveItem(it); closeModal(); route();
    };
  });
}

async function openPlace(pid, ctx) {
  pid = rootOf(pid);
  const inf = ctx?.lunchGuess ? ctx : null; if (inf) ctx = null;
  const p = S.places.get(pid); if (!p) return;
  const days = [...(p.edays || p.days || [])].reverse();
  const pb = placeBuy().get(pid), auto = p.g?.cat || nameCat(p.name || p.g?.name) || pb?.c || null, autoSrc = p.g?.cat ? 'from map lookup' : nameCat(p.name || p.g?.name) ? 'guessed from the name' : pb ? `from what you paid there: ${pb.n} of ${pb.of}` : '';
  const kids = mergedInto(pid);
  const movedHere = ctx ? ctx.raws.filter(x => x.pid !== pid) : [];
  const ranked = nearbyPlaces(p, 1500).slice(0, 8), bestId = ranked[0]?.q.id;
  const near = [...ranked].sort((a, b) => a.d - b.d);
  modal(`<div class="mute"><small>${placeIcon(pid)} ${esc(PTYPE[p.type] || 'Place')} · ${p.en ?? p.n ?? 0} visits</small></div>
    <h2>${esc(placeName(pid))}</h2>
    ${ctx?.raws?.some(x => x.gps) ? `<div class="warnbox"><small>📡 This visit isn't in Google Timeline. Lifelog found it in your GPS track, because you paid at a shop you placed on the map: ${esc(ctx.raws.find(x => x.gps).gps.note.replace(/^not in Google Timeline: /, ''))}.</small><div class="btns"><button id="plGpsDel">Remove this visit</button></div></div>` : ''}
    ${p.g?.display ? `<p class="mute"><small>${esc(p.g.display)}</small></p>` : ''}
    <div class="form"><label>Your name</label><input id="plName" value="${esc(p.name || '')}" placeholder="${esc(p.g?.name || 'e.g. Grandma\'s house')}">
      <label>Category</label><input id="plCat" list="catList" value="${esc(p.cat ? (CATS[p.cat]?.l || p.cat) : '')}" placeholder="${auto ? esc(cat(auto).l) + ' (' + autoSrc + ')' : 'Pick below or type your own'}">
      <datalist id="catList">${Object.values(CATS).map(c => `<option value="${esc(c.l)}">`).join('')}</datalist></div>
    ${FOOD.has(p.cat || auto) ? `<label>Kind of restaurant</label><select id="plEat"><option value="">${esc(EAT_TYPES[eatType(null, pid)])} (worked out)</option>${Object.entries(EAT_TYPES).map(([k, l]) => `<option value="${k}"${p.eatType === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>` : ''}
    <div class="chips catchips">${CAT_PICK.map(([g, ks]) => `<div class="cgh">${esc(g)}</div>` + ks.map(k => `<button type="button" data-c="${k}" class="${(p.cat || auto) === k ? 'on' : ''}">${CATS[k].i} ${esc(CATS[k].l)}</button>`).join('')).join('')}</div>
    <div class="btns"><button class="primary" id="plSave">Save</button>${!p.g ? '<button id="plGeo">Look up address</button>' : ''}
      <a href="https://www.google.com/maps/search/?api=1&query=${p.ll[0]},${p.ll[1]}${pid.startsWith('Ch') ? '&query_place_id=' + encodeURIComponent(pid) : ''}" target="_blank" rel="noopener"><button>Open in Google Maps</button></a></div>
    ${p.llGoogle ? `<div class="warnbox"><small>📍 Moved by you from Google's location${p.gGoogle?.name ? ` (${esc(p.gGoogle.name)})` : ''}, ${fmtKm(hav(p.llGoogle, p.ll))} away, to where your phone was.</small> <button id="plUnmove">Undo move</button></div>`
      : S.phantomIds?.has(pid) ? `<div class="warnbox"><small>⚠️ Google's location for this place looks wrong: your phone was somewhere else on almost every visit.</small> <a href="#/cleanup"><button>Fix in Clean up</button></a></div>` : ''}
    ${inf ? `<div class="warnbox"><small>🍽 Lunch added from a purchase, ${esc(inf.note)}.</small> <button id="plNoLunch">No lunch here that day</button></div>` : ''}
    ${ctx?.from ? `<div class="warnbox"><small>↻ Shown here because ${esc(ctx.note)}.</small> <button id="plNotAuto">No, I was at ${esc(placeName(ctx.from))}</button></div>`
      : ctx?.lunchAtWork ? `<div class="warnbox"><small>🍽 This short stay at lunch time is shown as a lunch break. If you know where you ate, pick it under “I wasn't here”.</small></div>` : ''}
    ${(() => { const far = movedHere.filter(x => { const o = S.places.get(rootOf(x.pid)); return o?.ll && hav(o.ll, p.ll) > 500; });
      if (!far.length) return '';
      const o = S.places.get(rootOf(far[0].pid));
      return `<div class="warnbox"><small>📍 This visit was ${far.length > 1 ? `(${far.length} parts) ` : ''}counted as ${esc(placeName(pid))}${placeSub(pid) ? ' (' + esc(placeSub(pid)) + ')' : ''}, but you were ${fmtKm(hav(o.ll, p.ll))} away${o.g?.street ? ', at ' + esc(o.g.street) : ''}. Several shops can share a name.</small> <button id="plBranch">Make it a separate ${esc(placeName(pid))} where I was</button></div>`; })()}
    ${movedHere.length && !ctx?.from ? `<div class="warnbox"><small>This stay includes ${movedHere.length} visit${movedHere.length > 1 ? 's' : ''} that Google placed at ${[...new Set(movedHere.map(x => esc(placeName(x.pid) === placeName(pid) ? 'a nearby spot' : placeName(x.pid))))].join(', ')}.</small>
      ${movedHere.some(x => S.visitFix[visitKey(x)]) ? '<button id="plUndoVisit">Undo for this visit</button>' : ''}</div>` : ''}
    ${kids.length ? `<h3 style="margin-top:1em">Merged into this place</h3><ol class="mergelist">${kids.map(q => `<li>${esc(placeName(q.id) === placeName(pid) ? 'Spot at ' + q.ll[0].toFixed(4) + ', ' + q.ll[1].toFixed(4) : placeName(q.id))} <span class="mute"><small>· ${q.n} visits · ${fmtKm(hav(q.ll, p.ll))} away</small></span> <button data-unmerge="${esc(q.id)}">Undo</button></li>`).join('')}</ol>` : ''}
    ${ctx && placeCat(p) !== 'home' ? (() => {
      const k = S.parkFix[parkKey(ctx)], rule = !!S.parkFix['p:' + pid];
      const scope = `<label><input type="radio" name="pkScope" value="visit" checked> Only this visit (${fmtDay(dayOf(ctx.s), {day: 'numeric', month: 'short', year: 'numeric'})})</label>
        <label><input type="radio" name="pkScope" value="place"> Every visit here that starts or ends with the car</label>`;
      if (ctx.park) return `<div class="warnbox park"><small>🅿️ Marked as parking${ctx.park.rule ? ': you said every car stop here is parking' : ''}. It shows as a line between your trips and doesn't count as a place you visited.</small>
        <div class="btns"><button id="pkNo">Not parking${ctx.park.rule ? ' this time' : ''}</button>${rule ? '<button id="pkRuleOff">Stop for every visit here</button>' : ''}</div></div>`;
      if (ctx.parkSide && k !== 0) return `<div class="warnbox park"><small>🅿️ Looks like you parked here: ${ctx.parkSide === 'in' ? 'you came by car and walked on' : 'you walked here and drove off'}.</small>
        <div class="scope">${scope}</div><div class="btns"><button class="primary" id="pkYes">I parked here</button><button id="pkNo">Not parking</button></div></div>`;
      return `<details class="wasnt"><summary>I parked here</summary><p class="mute"><small>The visit then shows as a line between your trips, not as a place you visited.</small></p>
        ${ctx.parkSide ? `<div class="scope">${scope}</div>` : ''}<div class="btns"><button id="pkYes">I parked here</button></div></details>`;
    })() : ''}
    ${ctx ? (() => {
      const splits = [...S.places.values()].filter(q => q.split === pid && !q.alias);
      const st = minOfDay(ctx.raws[0].s, dayOf(ctx.raws[0].s)), a = Math.max(0, st - 60), z = Math.min(1439, st + 60);
      const mh = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
      return `<details class="wasnt" id="svBox" ${splits.length ? 'open' : ''}><summary>Name only this visit</summary>
      <p class="mute"><small>Google sometimes uses one place for several spots close together, like a restaurant and an office in the same building. Give this visit its own name: the other visits keep “${esc(placeName(pid))}”.</small></p>
      ${splits.length ? `<p><small>Already named spots here:</small> ${splits.map(q => `<button data-split="${esc(q.id)}">${placeIcon(q.id)} ${esc(placeName(q.id))}</button>`).join(' ')}</p>` : ''}
      <div class="form"><label>Name</label><div class="acwrap"><input id="svName" placeholder="Start typing: places you've named appear here" autocomplete="off"><div id="svSug" class="aclist"></div></div><label>Category</label><input id="svCat" list="catList" placeholder="Optional"></div>
      <p><button type="button" id="svOsm" class="linkish">Find names nearby on OpenStreetMap</button> <small class="mute">sends this spot's coordinates to overpass-api.de</small></p>
      <div class="scope"><label><input type="radio" name="svScope" value="visit" checked> Only this visit (${fmtDay(dayOf(ctx.s), {day: 'numeric', month: 'short', year: 'numeric'})})</label>
        <label><input type="radio" name="svScope" value="time" data-a="${a}" data-z="${z}"> Every visit here starting ${mh(a)}–${mh(z)} <span id="svCount" class="mute"></span></label></div>
      <div class="btns"><button class="primary" id="svSave">Save</button></div></details>`;
    })() : ''}
    <details class="wasnt" ${S.openWasnt ? 'open' : ''}><summary>I wasn't here</summary>
      <p class="mute"><small>Pick where you actually were. The visit then counts as that place: it stays in your timeline, but not at this spot on the map.</small></p>
      ${ctx ? `<div class="scope"><label><input type="radio" name="scope" value="visit" checked> Only this visit (${fmtDay(dayOf(ctx.s), {day: 'numeric', month: 'short', year: 'numeric'})})</label>
        <label><input type="radio" name="scope" value="place"> Every visit here (${p.en ?? p.n} visits)</label></div>` : `<p><small>Applies to all ${p.en ?? p.n} visits at this spot.</small></p>`}
      ${near.length ? `<ol class="nearlist">${near.map(x => `<li><button data-target="${esc(x.q.id)}" class="${x.q.id === bestId ? 'primary' : ''}">${placeIcon(x.q.id)} ${esc(placeName(x.q.id))}</button> <span class="mute"><small>${fmtKm(x.d)} away · ${x.q.en.toLocaleString(LANG)} visits${x.q.id === bestId ? ' · most likely' : ''}</small></span></li>`).join('')}</ol>` : '<p class="mute"><small>No other places within 1.5 km.</small></p>'}
    </details>
    <h3 style="margin-top:1em">Visits</h3>
    <div class="chips">${days.slice(0, 300).map(d => `<a href="#/day/${d}"><button>${d}</button></a>`).join('')}${days.length > 300 ? `<span class="mute">+${days.length - 300} more</span>` : ''}</div>`, b => {
    const pkSave = async () => { await dbPut('meta', S.parkFix, 'parkFix'); closeModal(); route(); };
    $('#pkYes', b)?.addEventListener('click', async () => {
      if ($('input[name="pkScope"]:checked', b)?.value === 'place') { S.parkFix['p:' + pid] = 1; delete S.parkFix[parkKey(ctx)]; } else S.parkFix[parkKey(ctx)] = 1;
      toast('Marked as parking'); await pkSave();
    });
    $('#pkNo', b)?.addEventListener('click', async () => { S.parkFix[parkKey(ctx)] = 0; await pkSave(); });
    $('#pkRuleOff', b)?.addEventListener('click', async () => { delete S.parkFix['p:' + pid]; if (S.parkFix[parkKey(ctx)] === 0) delete S.parkFix[parkKey(ctx)]; await pkSave(); });
    $('#plEat', b)?.addEventListener('change', async e => { if (e.target.value) p.eatType = e.target.value; else delete p.eatType; await dbPut('places', p); toast(e.target.value ? `${placeName(pid)}: ${EAT_TYPES[e.target.value]}` : 'Worked out again'); });
    $$('.catchips button', b).forEach(btn => btn.onclick = () => { $('#plCat', b).value = CATS[btn.dataset.c].l; $$('.catchips button', b).forEach(x => x.classList.toggle('on', x === btn)); });
    $('#plSave', b).onclick = async () => {
      p.name = $('#plName', b).value.trim() || undefined;
      const cv = $('#plCat', b).value.trim();
      p.cat = cv ? (Object.keys(CATS).find(k => CATS[k].l.toLowerCase() === cv.toLowerCase() || k === cv.toLowerCase()) || cv) : undefined;
      await dbPut('places', p); closeModal(); route();
    };
    const g = $('#plGeo', b);
    if (g) g.onclick = async () => { g.disabled = true; g.textContent = 'Looking up…'; try { await geocodeOne(p); await dbPut('places', p); openPlace(pid); } catch { toast('Lookup failed'); g.disabled = false; } };
    $$('a[href^="#/day"]', b).forEach(a => a.addEventListener('click', closeModal));
    $$('[data-target]', b).forEach(btn => btn.onclick = async () => {
      const target = btn.dataset.target, scope = ctx ? $('input[name=scope]:checked', b).value : 'place';
      if (scope === 'visit') await reassignVisits(ctx.raws, target);
      else await mergePlace(pid, target);
      closeModal(); toast(`Now counted as ${placeName(target)}`); route();
    });
    $$('[data-unmerge]', b).forEach(btn => btn.onclick = async () => { await mergePlace(btn.dataset.unmerge, null); openPlace(pid, ctx); route(); });
    if ($('#plUnmove', b)) $('#plUnmove', b).onclick = async () => { await unmovePlace(p); await recomputeSummaries(p.edays); closeModal(); route(); toast('Moved back'); };
    if ($('#plNotAuto', b)) $('#plNotAuto', b).onclick = async () => { await reassignVisits(ctx.raws.filter(x => resolveVisit(x).from === ctx.from), ctx.from); closeModal(); toast(`Counted as ${placeName(ctx.from)}`); route(); };
    if ($('#plNoLunch', b)) $('#plNoLunch', b).onclick = async () => { S.noLunch[dayOf(inf.s)] = 1; await dbPut('meta', S.noLunch, 'noLunch'); closeModal(); route(); };
    const uv = $('#plUndoVisit', b);
    if (uv) uv.onclick = async () => { await reassignVisits(ctx.raws, null); closeModal(); route(); };
    if ($('#plGpsDel', b)) $('#plGpsDel', b).onclick = async () => { await removeGpsVisit(dayOf(ctx.s), ctx.raws.find(x => x.gps)); closeModal(); route(); toast('Visit removed; the purchase is no longer linked'); };
    if ($('#plBranch', b)) $('#plBranch', b).onclick = async () => {
      const far = movedHere.filter(x => { const o = S.places.get(rootOf(x.pid)); return o?.ll && hav(o.ll, p.ll) > 500; });
      const o = S.places.get(rootOf(far[0].pid));
      const q = {id: 'own-' + Date.now().toString(36), name: placeName(pid), cat: p.cat || placeCat(p) || undefined, ll: o.ll, split: o.id, n: 0, days: [], type: 'UNKNOWN', g: o.g};
      S.places.set(q.id, q); await dbPut('places', q);
      await reassignVisits(far, q.id);
      closeModal(); toast(`Now a separate ${q.name}${o.g?.street ? ' at ' + o.g.street : ''}`); route();
    };
    if (ctx && $('#svBox', b)) {
      let timeRaws = null;
      const radio = $('input[name=svScope][value=time]', b);
      const scopeRaws = async () => {
        if (!radio.checked) return ctx.raws;
        if (!timeRaws) {
          const a = +radio.dataset.a, z = +radio.dataset.z; timeRaws = [];
          for (const rec of await dbAll('days')) for (const v of rec.v) {
            if (dayOf(v.s) !== rec.date || resolvePid(v) !== pid) continue;
            const m = minOfDay(v.s, rec.date); if (m >= a && m <= z) timeRaws.push(v);
          }
        }
        return timeRaws;
      };
      radio.onchange = async () => { $('#svCount', b).textContent = '(counting…)'; $('#svCount', b).textContent = `(${(await scopeRaws()).length} visits)`; };
      const apply = async target => {
        const raws = await scopeRaws();
        await reassignVisits(raws, target);
        closeModal(); toast(`${raws.length} visit${raws.length > 1 ? 's' : ''} now at ${placeName(target)}`); route();
      };
      $$('[data-split]', b).forEach(btn => btn.onclick = () => apply(btn.dataset.split));
      // type-ahead: places you have already named, nearest first; also shops paid that day and OpenStreetMap names (on request)
      let pickedId = null, shown = [], hi = -1;
      const fold = t => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const pool = new Map();    // folded name -> {name, cat, id, d, src}
      const addSug = x => { const k = fold(x.name); const o = pool.get(k); if (!o || (x.id && !o.id) || (x.id && o.id && x.d < o.d)) pool.set(k, {...x}); };
      for (const q of S.places.values()) {
        if (q.alias || q.id === pid || !q.ll) continue;
        const nm = q.name || q.g?.name; if (!nm) continue;
        addSug({name: nm, cat: placeCat(q), id: q.id, d: hav(q.ll, p.ll), own: !!q.name});
      }
      for (const it of S.byDay.get(dayOf(ctx.s)) || []) if (it.kind === 'transaction' && !it.pid && it.title) addSug({name: it.title.replace(/\s+/g, ' ').trim(), d: 5e5, src: 'paid'});
      const inp = $('#svName', b), box = $('#svSug', b);
      const SAME = 300;     // chains share names (Myrorna, ICA…): only a place this close is the same shop
      const pick = x => {
        const same = x.id && x.d <= SAME;
        inp.value = x.name; pickedId = same ? x.id : null; box.innerHTML = ''; shown = [];
        if (x.cat && cat(x.cat)) $('#svCat', b).value = cat(x.cat).l;
        $('#svSave', b).textContent = same ? `Count as ${x.name}` : x.id ? `Save as a new ${x.name} here` : 'Save';
      };
      const draw = () => {
        const t = fold(inp.value.trim());
        let c = [...pool.values()];
        if (t) c = c.filter(x => fold(x.name).includes(t));
        else c = c.filter(x => x.src === 'paid' || x.src === 'osm' || (x.d <= 300 && x.own));    // empty field: what's right here
        const near = x => x.src === 'paid' ? 1 : x.d <= 3000 ? 0 : 2;
        c.sort((x, y) => near(x) - near(y) || (t ? !fold(x.name).split(/\s+/).some(w => w.startsWith(t)) - !fold(y.name).split(/\s+/).some(w => w.startsWith(t)) : 0) || !x.own - !y.own || x.d - y.d);
        shown = c.slice(0, 8); hi = -1;
        box.innerHTML = shown.map((x, k) => `<div class="acrow" data-k="${k}"><span>${x.cat && cat(x.cat) ? cat(x.cat).i : x.src === 'paid' ? '💳' : x.src === 'osm' ? '🗺' : '📍'} ${esc(x.name)}</span><small class="mute">${x.src === 'paid' ? 'paid here that day' : (x.src === 'osm' ? 'OpenStreetMap · ' : '') + (x.d < 1e5 ? fmtKm(x.d) + ' away' : '') + (x.id && x.d > SAME ? ' · new branch here' : x.id ? ' · same place' : '')}</small></div>`).join('');
        $$('.acrow', box).forEach(r => r.onmousedown = e => { e.preventDefault(); pick(shown[+r.dataset.k]); });
      };
      inp.oninput = () => { pickedId = null; $('#svSave', b).textContent = 'Save'; draw(); };
      inp.onfocus = draw;
      inp.onblur = () => setTimeout(() => { box.innerHTML = ''; }, 150);
      inp.onkeydown = e => {
        if (!shown.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length; $$('.acrow', box).forEach((r, k) => r.classList.toggle('on', k === hi)); }
        else if (e.key === 'Enter' && hi >= 0) { e.preventDefault(); pick(shown[hi]); }
        else if (e.key === 'Escape') { e.stopPropagation(); box.innerHTML = ''; shown = []; }
      };
      const drawSug = () => { if (document.activeElement === inp) draw(); };
      $('#svOsm', b).onclick = async () => {
        const btn = $('#svOsm', b); btn.disabled = true; btn.textContent = 'Looking…';
        const [la, lo] = p.ll.map(x => x.toFixed(5));
        const q = `[out:json][timeout:20];(nwr(around:200,${la},${lo})[name][~"^(amenity|shop|office|leisure|tourism|craft|healthcare)$"~"."];);out tags center 60;`;
        try {
          const r = await fetch('https://overpass-api.de/api/interpreter', {method: 'POST', body: 'data=' + encodeURIComponent(q), headers: {'Content-Type': 'application/x-www-form-urlencoded'}});
          if (!r.ok) throw new Error(r.status);
          const j = await r.json(); let n = 0;
          for (const e of j.elements || []) {
            const t = e.tags || {}, ll = e.center ? [e.center.lat, e.center.lon] : [e.lat, e.lon];
            const kk = ['amenity', 'shop', 'office', 'leisure', 'tourism', 'craft', 'healthcare'].find(k => t[k]);
            if (!t.name || !ll[0]) continue;
            addSug({name: t.name, cat: kk ? osmCat(kk, t[kk]) : null, d: hav(ll, p.ll), src: 'osm'}); n++;
          }
          btn.textContent = n ? `Added ${n} names from OpenStreetMap to the list` : 'Nothing named nearby on OpenStreetMap'; inp.focus(); draw();
        } catch (e) { btn.textContent = 'OpenStreetMap lookup failed, try again'; btn.disabled = false; }
      };
      $('#svSave', b).onclick = async () => {
        const name = $('#svName', b).value.trim(); if (!name) { $('#svName', b).focus(); return toast('Type a name first'); }
        if (pickedId) return apply(pickedId);       // a place you already have: count the visit there instead of making a copy
        // place it where your phone was during this visit, if that is clearly known
        let ll = p.ll; const rec = S.dayRec, d0 = dayOf(ctx.s);
        if (rec?.date === d0) {
          const m0 = minOfDay(ctx.s, d0), m1 = minOfDay(ctx.e, d0), pts = rec.p.filter(x => x[2] >= m0 && x[2] <= m1);
          if (pts.length >= 3) { const c = [median(pts.map(x => x[0])), median(pts.map(x => x[1]))]; if (hav(c, p.ll) < 400) ll = c; }
        }
        const cv = $('#svCat', b).value.trim();
        const q = {id: 'own-' + Date.now().toString(36), name, ll, split: pid, n: 0, days: [], type: 'UNKNOWN',
          cat: cv ? (Object.keys(CATS).find(k => CATS[k].l.toLowerCase() === cv.toLowerCase() || k === cv.toLowerCase()) || cv) : undefined, g: p.g};
        S.places.set(q.id, q); await dbPut('places', {...q, en: undefined, edays: undefined});
        await apply(q.id);
      };
    }
  });
}
function nearbyPlaces(p, radius) {
  const out = [];
  for (const q of S.places.values()) {
    if (q.alias || q.id === p.id || !q.en) continue;
    const d = hav(p.ll, q.ll); if (d <= radius) out.push({q, d});
  }
  // most likely first: frequently visited and close
  return out.sort((a, b) => (b.q.en / (1 + b.d / 150)) - (a.q.en / (1 + a.d / 150)));
}
async function recomputeSummaries(dates) {
  const recs = dates ? (await Promise.all(dates.map(d => dbGet('days', d)))).filter(Boolean) : await dbAll('days');
  for (const rec of recs) S.summary[rec.date] = summarizeDay(rec);
  S.drift = null; S.pat = S.qual = null;
  await dbPut('meta', S.summary, 'summary');
}
async function mergePlace(pid, target) {    // target null = undo
  const p = S.places.get(pid); if (!p) return;
  if (target && rootOf(target) === pid) return toast('That would merge the place into itself');
  if (target) { p.alias = target; delete p.keep; } else delete p.alias;
  await dbPut('places', p);
  computeEff();
  await recomputeSummaries(p.days);
}
async function reassignVisits(raws, target) {
  S.pat = S.qual = null;
  // purchases linked to the visit follow it to its new place (and back again on undo)
  const moves = raws.map(v => ({v, from: rootOf(resolvePid(v)), to: rootOf(target || v.pid)}));
  for (const v of raws) { if (target) S.visitFix[visitKey(v)] = target; else delete S.visitFix[visitKey(v)]; }
  for (const {v, from, to} of moves) {
    if (from === to) continue;
    for (const d of new Set([dayOf(v.s), dayOf(v.e)])) for (const it of S.byDay.get(d) || []) {
      if (!it.pid || rootOf(it.pid) !== from || it.link === 'none') continue;
      if (!it.allDay && (it.t < addMin(v.s, -30) || it.t > addMin(v.e, 30))) continue;
      it.pid = to; it.link = 'manual'; it.linkWhy = 'followed the visit when you renamed it'; it.updated = Date.now();
      await dbPut('items', it);
    }
  }
  await dbPut('meta', S.visitFix, 'visitFix');
  computeEff();
  await recomputeSummaries([...new Set(raws.flatMap(v => [dayOf(v.s), dayOf(v.e)]))]);
}

// ---------------------------------------------------------------- digital receipts
// Receipt copies from Kivra ("Kvittokopia" PDFs, ICA's among them) hold plain text with positions: the store, the date and time, each line
// with its barcode, price, quantity and sum, discounts and the card. A receipt adds detail and the exact time to the
// bank purchase it matches; it is never counted as a cost of its own. Everything is read here, on the device.
const PG = {
  fruitveg: ['🥕', 'Fruit and vegetables'], dairy: ['🧀', 'Dairy and eggs'], meat: ['🥩', 'Meat and fish'], bread: ['🍞', 'Bread and bakery'],
  pantry: ['🍝', 'Pantry and sauces'], frozen: ['🧊', 'Frozen'], ready: ['🥪', 'Ready meals'], snacks: ['🍫', 'Snacks and sweets'],
  drinks: ['☕', 'Drinks and coffee'], household: ['🧻', 'Household and hygiene'], deposit: ['♻️', 'Bottle deposit'], other: ['📦', 'Other']};
const PG_RULES = [
  ['deposit', /^pant\b|\bpant$|^pant/],
  ['household', /rengöring|svampduk|disksvamp|disk(medel|borste|tab|maskin)|tvätt|sköljmedel|toa(lett)?pap|hushållspap|papper|servett|folie|cellofan|påse|kasse|bärkass|soppås|batteri|\bled\b|lampa|\bljus\b|värmeljus|tändst|tandkräm|tandborst|schampo|shampoo|balsam|dusch|tvål|\bdeo|rakhyvel|gillette|blöj|bindor|tampong|\btops\b|plåster|rosett|present|tidning|blomm|tulpan|bukett|krukväxt|kattmat|hundmat|kattsand|alvedon|ipren|panodil|nässpray|handkräm|hudkräm|lotion|solkräm|mjukgörare|ajax|fairy|libero|pampers|zewa|lambi|tork|handske|sopsäck|fryspåse|bakplåtspap|grillkol|tändvätska|påsar|toalett|hushåll|bomullspinn|shower|exfoliat|skölj|strumpa|boxer|t-shirt|tandb|tandk|colgate|pepsod|aquafr|wettex|bestick|skärbräda|såpa|h&s|lypsyl|cerat|treo|korsord|plackers|tvättlapp|duschkr|rakgel|deodorant|mascara|rengör|kökspap|filter 1x4|maskind|max fresh|spolarvätska/],
  ['snacks', /chips|chip\b|godis|choklad|daim|snickers|twix|marabou|kexchok|\bkex|kakor|cookie|glass|popcorn|nötter|nötmix|cashew|jordnöt(?!ssmör)|mandlar|lösvikt|ahlgrens|polly|bilar\b|lakrits|tuggummi|pastill|toffee|dumle|kinder|m&m|bounty|ben ?& ?jerry|ben&j|topped|magnum|piggelin|cheez|ostbåg|ostkrok|saltstäng|dipmix|nougat|pralin|fazer|haribo|malaco|skumtom|munk|muffin|kanelbull|wienerbr|semla|semlor|tårta|bakelse|chokladboll|delicato|singoalla|ballerina|brago|digestive|kexet|kladdkaka|godispåse|plopp|japp|kvikk|center|riesen|geisha|tutti|sour|gott ?& ?blandat|bridgeblandn|chocolate|candy|snack|winegums|gott & bl|enjoy mix|festival mix|kokosdröm|rings\b|fudge|excellence|excel |pingvstång|vrål|djävulskt|västkust|estrella|olw|sourcream|grillchips|nachochips|tortillachips|oreo|prinsessbit|s-märke|cone\b|bake rolls|lussekatt|saffransläng|donut|brownie|wafers|godingar|gruvi|supersur|filidutter|doritos|\bsmash\b|\bbridge\b|dippmix/],
  ['frozen', /fryst|frozen|pommes|grandiosa|findus|wokgrönsak|frysta|onion rings|crunch|fries|super crunch|skinnyfries/],
  ['ready', /färdigrätt|sushi|matlåda|lunchlåda|\bwrap\b|smörgås|sandwich|pizza(?!sås|deg|kit|\/pasta)|pirog|lasagne|dumpling|gyoza|soppa|\bpaj\b|quiche|dagens|kycklingsallad|räksallad|pastasallad|sallad m|sallad med|bowl\b|noodlebox|sallad kyckl|caesar|coleslaw/],
  ['drinks', /juice|\bnfc\b|\bfk\b|(^|[^f])läsk|cola|pepsi|fanta|sprite|loka|ramlösa|bonaqua|vatten\b|kaffe|espresso|cappuccino|(^|\s)te(\s|$)|tepåse|\bipa\b|lager\b|cider|saft|zoégas|zoegas|gevalia|löfbergs|nocco|red ?bull|energidr|smoothie|festis|proviva|trocadero|julmust|påskmust|\bmust\b|kombucha|celsius|monster|powerade|vitamin well|mer\b|apelsindryck|zingo|7up|schweppes|tonic|ginger ale|dryck|(^|\s)öl(\s|$)|fun |lemonad|elderf|ginger beer|kahawa|kolsyre|bryggkaffe|mellanrost|intenzo|super solo|exotic zero|dr pepper|antioxidant|melograno/],
  ['dairy', /mjölk|yoghurt|yogh|filmj|gräddfil|grädde|crème|creme|fraiche|smör(?!gås)|bregott|becel|\bost\b|ost\b|cheddar|mozzarella|parmesan|halloumi|\bfeta|brie|chèvre|chevre|mascarpone|ricotta|cottage|keso|kvarg|\bägg|havredr|oatly|skyr|turkisk|prästost|grevé|herrgård|västerbotten|philadelphia|kesella|yalla|arla|matlagningsgr|vispgr|ägg|drickyog|onaka|parmigia|port salut|cott cheese|sarek|billinge|gruyere|gruýere|(?<!färs |färs)\b\d\d%|guldgula|\bm\/l\b|matfett|grädd skiv|cheese|mjukost|kvibille|pecorino|gorgonzola|manchego|comté|burrata|präst|gammald ideal|texmex riven/],
  ['bread', /bröd(?<!strö)|limpa|baguette|fralla|frallor|brioche|bulle|bullar|croissant|toast|knäck|tunnbr|pitabr|ciabatta|levain|surdeg|skorpor|rågbr|polarbr|pågen|skogaholm|bagel|hamburgerbr|korvbr|tortillabr|focaccia|rosta\b|jollekaka|\bbun\b|kavring|kringla|rågkaka|mini-rut|runda|petit vallmo|chia&|rågrut|levain|fikonbr|tekaka|lingongrova|bröd|naan|giffel|butterkaka|buns|havrerundel|ciabat|mollbergs|fyrkant|panini|skärgårdskaka/],
  ['meat', /kyckling|bacon|korv|chorizo|fläsk|kött|färs|filé|file\b|entrecote|entrecôte|biff|lamm|skinka|salami|prosciutto|serrano|spareribs|revben|kotlett|blodpudd|lever|pastej|\blax|torsk|\bsill|räk|tonfisk|makrill|fisk|kalkon|köttbull|schnitzel|pulled|rostbiff|kassler|karré|\bbog\b|hamburgare|grillkorv|wiener|falukorv|prinskorv|chicken|kebab|pålägg|rökt|gravad|surströmm|kaviar|krabba|musslor|scampi|ansjovis|anjovis|sejfil|pangasius|regnbåg|röding|hjort|vilt|älg|ox\b|oxfil|nöt\b|högrev|fransyska|innanlår|ytterlår|grillspett|chark|burgare|nugget|nürnberger|mortadella|flankstek|salame|pancett|fuet|kabanoss|kamben|salsiccia|merguez|lincolnshire|welsh dragon|salchichon|pepperoni|kräftstjärt|skagenröra|chick|wings|vingar|hot dog\b|grillad kyck|bratwurst|chipolata|bresaola|coppa|nduja|lufttork|pance|isterband|oxpytt|kalles|gambas|räkor|grillbit|top blade|grovmald grill/],
  ['pantry', /pasta|spaghetti|makaron|penne|fusilli|tagliatelle|\bris\b|jasmin|basmati|mjöl|socker|havregryn|gryn|flingor|müsli|musli|granola|buljong|fond|sås|ketchup|senap|majonnäs|majo|dressing|krydd|\bsalt|peppar|olja|vinäger|konserv|krossade|passata|tomatpuré|bönor|linser|kikärt|kokosmj|taco|tortilla|salsa|nudlar|soja|sylt|marmelad|honung|nutella|jordnötssmör|piri|curry|paprikapulv|kanel|vanilj|bakpulver|jäst|oliver|kapris|pesto|sambal|sriracha|tabasco|wasabi|teriyaki|bearnaise|hollandaise|sirap|kakao|risotto|couscous|bulgur|quinoa|ströbröd|panko|gelatin|russin|dadlar|torkad|cornflakes|special k|frukostfl|gröt|välling|barnmat|semp|nestle|ketchup|heinz|felix|kavli|santa maria|risifrutti|mannagryn|pommac|chili|spice|rub\b|sauce|bbq|chimichurri|aioli|dress|mirin|sesam|frön|timjan|rosmarin|oliv|noodle|ramyun|ramen|bucatini|maccaronetti|strozzapreti|fiocchi|radiatori|chilli|coconut milk|tärnad vitl|enchilada|fajita|guacamole|sweet chili|gochujang|harissa|tahini|hummus|kimchi|cajun|feferoni|spiskummin|garam|masala|stjärnanis|valnöt|pinjenöt|remoulad|pizzasås|pastasås|pizzadeg|jalfrezi|tortiglioni|girandole|fusilloni|mezze|nötkärn|rigatoni|farfalle|linguine|orecchiette|nood\b|peanut|mayo|kummin|oregano|säsongs ?mix|ättiksprit|beans dip/],
  ['fruitveg', /frukt|banan|äpple|apelsin|clementin|mandarin|citron|lime|grape|vindruv|druvor|päron|melon|jordgubb|blåbär|hallon|björnbär|lingon|mango|ananas|kiwi|nektarin|persika|plommon|avokado|avocado|potatis|lök|purjo|tomat|gurka|sallad|isberg|ruccola|rucola|spenat|paprika|morot|morötter|broccoli|blomkål|kål\b|vitkål|rödkål|zucchini|aubergine|svamp|champinjon|ingefära|örter|persilja|dill|basilika|koriander|rädis|selleri|fänkål|sparris|majs|ärtor|sötpotatis|rödbet|palsternacka|squash|pumpa|granatäpple|fikon|physalis|groddar|bladspenat|salladsmix|cocktailtomat|gurkor|potatisar|druva|plocksallat|salladsk|sallat|vitlök|chilipeppar|jalapeno|shiitake|citrus|orange\b|trinidad scorpion|chilli ?peppar/],
];
const CHAINS = [        // checked in this order: Apotek Hjärtat's receipts name the ICA Maxi they are in
  {k: 'apotekhjartat', l: 'Apotek Hjärtat', re: /apotek ?hj(ä|a)rtat|apotekhjartat/i, tx: /apotek ?hj(ä|a)rtat/i},
  {k: 'kjell', l: 'Kjell & Company', re: /kjell/i, tx: /kjell ?& ?c/i},
  {k: 'stadium', l: 'Stadium', re: /stadium/i, tx: /stadium/i},
  {k: 'ahlens', l: 'Åhléns', re: /åhl[eé]ns|ahlens/i, tx: /^(åhl[eé]ns|ahlens)/i},
  {k: 'cervera', l: 'Cervera', re: /cervera/i, tx: /cervera/i},
  {k: 'coop', l: 'Coop', re: /\bcoop\b/i, tx: /\bcoop\b/i, food: 1},
  {k: 'willys', l: 'Willys', re: /willys/i, tx: /willys/i, food: 1},
  {k: 'hemkop', l: 'Hemköp', re: /hemk(ö|o)p/i, tx: /hemk(ö|o)p/i, food: 1},
  {k: 'lidl', l: 'Lidl', re: /\blidl\b/i, tx: /\blidl\b/i, food: 1},
  {k: 'ica', l: 'ICA', re: /\bica\b|maxi\b|kvantum/i, tx: /\bica\b|maxi\b|kvantum/i, food: 1}];
const chainOf = r => { const k = r.chain || 'ica'; return CHAINS.find(c => c.k === k) || {k, l: r.chainL || k, tx: {test: t => shopKey(t).split(' ').includes(k)}}; };
const isFood = r => !!chainOf(r).food;
const PG_ORDER = ['household', 'deposit', 'snacks', 'frozen', 'ready', 'drinks', 'dairy', 'bread', 'meat', 'pantry', 'fruitveg'];
const pgKey = l => l.e || 'n:' + shopKey(l.n);
const pgCache = new Map();
function prodGroup(l) {
  const k = pgKey(l), own = S.prodGroup?.[k]; if (own) return own;
  if (pgCache.has(l.n)) return pgCache.get(l.n);
  const n = String(l.n || '').toLowerCase(); let g = 'other';
  for (const want of PG_ORDER) { const r = PG_RULES.find(x => x[0] === want); if (r && r[1].test(n)) { g = want; break; } }
  pgCache.set(l.n, g); return g;
}
const pgL = g => (PG[g] || PG.other)[1], pgI = g => (PG[g] || PG.other)[0];

// ---- reading the PDF: the text pieces with their positions
const CP1252 = {128: '€', 130: '‚', 133: '…', 145: '‘', 146: '’', 147: '“', 148: '”', 150: '–', 151: '—'};
const pdfRaw = s => s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, c) => /\d/.test(c) ? String.fromCharCode(parseInt(c, 8)) : ({n: '\n', r: '\r', t: '\t', b: '', f: ''})[c] ?? c);
const pdfStr = s => pdfRaw(s).replace(/[\x80-\x9f]/g, c => CP1252[c.charCodeAt(0)] || '');
function pdfCmap(t, map) {   // a font's own table of which glyph is which letter (EasyPark writes glyph numbers, not letters)
  const hx = h => parseInt(h, 16), uni = h => String.fromCharCode(...h.match(/.{4}/g).map(hx));
  for (const b of t.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const m of b[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) map.set(hx(m[1]), uni(m[2]));
  for (const b of t.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) for (const m of b[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*(?:<([0-9a-f]+)>|\[([^\]]*)\])/gi)) {
    const a = hx(m[1]), z = hx(m[2]);
    if (m[3]) { const u = hx(m[3].slice(-4)), pre = m[3].length > 4 ? uni(m[3].slice(0, -4)) : ''; for (let c = a; c <= z; c++) map.set(c, pre + String.fromCharCode(u + c - a)); }
    else [...m[4].matchAll(/<([0-9a-f]+)>/gi)].forEach((x, i) => map.set(a + i, uni(x[1])));
  }
}
async function pdfTextItems(buf) {
  const u8 = new Uint8Array(buf); let s = '';
  for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  const out = [], cmap = new Map(); let page = 0;
  for (const m of s.matchAll(/<<([^>]*?)\/Length (\d+)([^>]*?)>>\s*stream\r?\n/g)) {
    let t = s.substr(m.index + m[0].length, +m[2]);
    if (/FlateDecode/.test(m[1] + m[3])) {   // compressed text (other PDF makers): unpack it
      if (/Image|Predictor/.test(m[1] + m[3]) || typeof DecompressionStream === 'undefined') continue;
      try { const b = Uint8Array.from(t, c => c.charCodeAt(0)); const r = new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate')));
        const v = new Uint8Array(await r.arrayBuffer()); t = ''; for (let i = 0; i < v.length; i += 8192) t += String.fromCharCode.apply(null, v.subarray(i, i + 8192)); } catch { continue; }
    }
    if (/begincmap/.test(t)) { pdfCmap(t, cmap); continue; }
    if (!/\)\s*Tj|\]\s*TJ/.test(t)) continue;
    page++;
    const n0 = out.length;
    for (const x of t.matchAll(/BT\s+(?:\/\S+\s+[\d.]+\s+Tf\s+)?([\d.]+)\s+([\d.]+)\s+Td\s*\(((?:\\.|[^\\)])*)\)\s*Tj/g)) out.push({p: page, x: +x[1], y: +x[2], s: pdfStr(x[3]), raw: pdfRaw(x[3])});
    if (out.length === n0) for (const b of t.matchAll(/(?:^|\s)BT\s([\s\S]*?)\sET(?=\s|$)/g)) {      // ET on its own: “SPETSPAPRIKA” is not the end
      // where: a text matrix or a move (ePark); what: (…) Tj, or [(…) -20 (…)] TJ
      const at = b[1].match(/1 0 0 1 ([\d.]+) ([\d.]+) Tm/) || b[1].match(/([\d.]+)\s+([\d.]+)\s+Td/);
      const tj = [...b[1].matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj|\[((?:\\.|\((?:\\.|[^\\)])*\)|[^\]])*)\]\s*TJ/g)].flatMap(m => m[2] != null ? [...m[2].matchAll(/\(((?:\\.|[^\\)])*)\)/g)].map(x => x[1]) : [m[1]]);
      const s = tj.map(pdfStr).join('');
      if (at && s.trim()) out.push({p: page, x: +at[1], y: +at[2], s, raw: tj.map(pdfRaw).join('')});
    }
  }
  // two bytes a letter: glyph numbers, read with the fonts' tables
  for (const o of out) if (o.raw.length % 2 === 0 && /\0/.test(o.raw)) { let r = ''; for (let i = 0; i < o.raw.length; i += 2) { const c = o.raw.charCodeAt(i) * 256 + o.raw.charCodeAt(i + 1); r += cmap.size ? cmap.get(c) ?? '' : String.fromCharCode(c); } o.s = r; }
  for (const o of out) delete o.raw;
  return out;
}
const rNum = s => { const n = parseFloat(String(s || '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : null; };
const parseReceipt = items => parseKivra(items) || parseWillys(items);
function parseKivra(items) {
  if (!items.some(i => /^(Kvittokopia|Returkvitto)/.test(i.s)) || !items.some(i => i.s.trim() === 'Beskrivning')) return null;
  const ret = items.some(i => /^Returkvitto/.test(i.s));      // a return: matched to the refund
  const rows = [];
  for (const it of [...items].sort((a, b) => a.p - b.p || b.y - a.y || a.x - b.x)) {
    const r = rows[rows.length - 1];
    if (r && r.p === it.p && Math.abs(r.y - it.y) <= 1.6) r.c.push(it); else rows.push({p: it.p, y: it.y, c: [it]});
  }
  rows.forEach(r => r.c.sort((a, b) => a.x - b.x));
  const val = lab => { for (const r of rows) if (r.c.some(c => c.s.trim() === lab && c.x > 250 && c.x < 330)) return (r.c.find(c => c.x >= 330 && c.x < 470)?.s || '').trim(); return ''; };
  const date = val('Datum'), time = val('Tid').slice(0, 5);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^\d\d:\d\d$/.test(time)) return null;
  const head = rows.findIndex(r => r.c.some(c => c.s.trim() === 'Beskrivning'));
  const left = rows.slice(0, head).filter(r => r.p === 1 && !r.c.some(c => /^(Kvittokopia|Returkvitto)/.test(c.s))).map(r => r.c.filter(c => c.x < 250).map(c => c.s.trim()).join(' ')).filter(Boolean);
  const ch = CHAINS.find(c => left.some(t => c.re.test(t))) || {k: shopKey(left[0] || 'store').split(' ')[0] || 'store', l: (left[0] || 'Store').split(/\s+/)[0]};
  const ean = ch.k === 'ica' ? /^\d{6,}$/ : /^\d{4,}$/;
  const lines = []; let total = null, disc = 0, i = head + 1;
  for (; i < rows.length; i++) {
    const c = rows[i].c, txt = c.map(x => x.s.trim()).join(' ');
    if (c.some(x => x.s.trim() === 'Betalat')) { total = rNum(c.find(x => x.x > 470)?.s); break; }
    if (c.some(x => x.s.trim() === 'Beskrivning') || !txt || /^Retur$/.test(txt)) continue;
    const col = (a, b) => (c.find(x => x.x >= a && x.x < b)?.s || '').trim();
    const name = col(0, 205), eanS = col(205, 335), price = col(335, 418), qty = col(418, 472), sum = col(472, 999);
    const s = rNum(sum), last = lines[lines.length - 1];
    if (s != null && !/\d{6}/.test(eanS) && price === '' && s < 0 && last) { last.d = Math.round(((last.d || 0) + s) * 100) / 100; last.dn = name; continue; }
    if (s == null) { if (name && last && !price && !qty) last.n += ' ' + name; continue; }
    lines.push({n: name.replace(/^\*/, ''), e: ean.test(eanS) ? eanS : '', p: rNum(price), q: rNum(qty) ?? 1, u: /kg/.test(qty) ? 'kg' : 'st', s, ...(name.startsWith('*') ? {o: 1} : {})});
  }
  const after = rows.slice(i).map(r => r.c.map(x => x.s.trim()).filter(Boolean).join(' '));
  const rab = after.find(t => /^Erhållen rabatt/.test(t)); if (rab) disc = Math.abs(rNum(rab.split(/\s+/).pop()) || 0);
  if (!disc) disc = -lines.reduce((t, l) => t + (l.d || 0), 0);
  const card = (after.find(t => /\b(MASTERCARD|VISA|AMERICAN EXPRESS|MAESTRO|DEBIT|AMEX)\b/i.test(t)) || '').match(/\b(MASTERCARD|VISA|AMERICAN EXPRESS|MAESTRO|DEBIT\w*|AMEX)\b/i)?.[0] || (after.some(t => /ICA Mobilbetalning/i.test(t)) ? 'ICA app' : after.some(t => /swish/i.test(t)) ? 'Swish' : after.some(t => /^Kontant/i.test(t)) ? 'Cash' : '');
  const org = val('Org nr'), no = val('Kvitto nr'), kassa = val('Kassa');
  const pay = re => { const t = after.find(t => re.test(t)); return t ? rNum(t.split(/\s+/).pop()) : null; };
  const paid = pay(/^Kort\s+-?[\d\s]*,\d\d$/), bonus = pay(/^(Lojalitetspoäng|Bonuscheck|Bonus check|Presentkort|ICA Presentkort|Värdecheck)\s+-?[\d\s]*,\d\d$/i);
  if (total == null) total = Math.round(lines.reduce((t, l) => t + l.s + (l.d || 0), 0) * 100) / 100;
  // the card slip's own clock: some tills print the header an hour or two off (Åhléns: 12:31 on top, 13:31 on the slip)
  let at = time; const slip = after.map(t => t.match(/^(?:Tid:?\s+|\d{4}-\d\d-\d\d\s+)(\d\d):(\d\d)/)).find(Boolean);
  if (slip) { const d = (+slip[1] * 60 + +slip[2]) - (+time.slice(0, 2) * 60 + +time.slice(3)); if (Math.abs(d) >= 58 && Math.abs(d) <= 122 && Math.abs(d - Math.round(d / 60) * 60) <= 2) at = slip[1] + ':' + slip[2]; }
  const idp = [ch.k === 'ica' ? 'ica' : ch.k, org, date, time.replace(':', ''), no, kassa].map(x => ch.k === 'ica' ? x : String(x).replace(/[^\w\-]+/g, '_'));
  return {id: idp.join('-'), ...(ch.k === 'ica' ? {} : {chain: ch.k, chainL: ch.l}), ...(ret ? {ret: 1} : {}), store: ch.k === 'ica' || ch.re?.test(left[0] || '') || !ch.re ? left[0] || ch.l : `${ch.l} ${left[0] || ''}`.trim(), addr: left.slice(1, 3).join(', '), date, time: at, total, ...(paid != null && Math.abs(paid - total) > 0.01 ? {paid} : {}), ...(bonus ? {bonus: Math.abs(bonus)} : {}), disc: Math.round(disc * 100) / 100,
    card: card ? card.replace(/^AMERICAN EXPRESS$/i, 'Amex').replace(/^(\w)(\w+)$/, (_, a, b) => a + b.toLowerCase()) : '', lines, tx: null};
}

// Willys' own receipts: printed lines of fixed width ("MELLANMJÖLK 1L        2st*13,90      27,80"), discounts on a
// line of their own ("  Willys Plus:OLIVOLJA   -20,00"), the total, what Willys Plus saved, and the card slip with the time
function parseWillys(items) {
  const L = [...items].sort((a, b) => a.p - b.p || b.y - a.y).map(i => i.s.replace(/\s+$/, ''));
  if (!L.some(t => /willys|556163-2232/i.test(t))) return null;
  const tot = L.map(t => t.match(/^\s*Totalt\s+(-?[\d ]*\d,\d\d)\s*SEK/)).find(Boolean); if (!tot) return null;
  const when = L.map(t => t.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)(:\d\d)?\b/) || t.match(/Kassa:.*?(\d{4}-\d\d-\d\d)\s+(\d\d:\d\d)/)).find(Boolean); if (!when) return null;
  const org = (L.map(t => t.match(/Org:\s*([\d-]+)/)).find(Boolean) || [])[1] || '';
  const head = L.slice(0, L.findIndex(t => /^\s*(Tfn|Org):/.test(t))).map(t => t.trim()).filter(Boolean);
  const lines = []; let on = false, pend = '';
  for (const raw of L) {
    const t = raw.trim();
    if (/^-{10,}$/.test(t)) { if (on && lines.length) break; on = true; continue; }
    if (!on || !t || /^={5,}/.test(t)) continue;
    if (/^Totalt\s/.test(t)) break;
    // weighed: the name on its own line, then "0,948kg*127,76kr/kg   121,12"
    const w = t.match(/^(\d+(?:,\d+)?)\s*kg\s*\*\s*([\d ]*\d,\d\d)\s*(?:kr)?\/kg\s+(-?[\d ]*\d,\d\d)$/);
    if (w) { lines.push({n: pend || 'Lösvikt', e: '', p: rNum(w[2]), q: rNum(w[1]), u: 'kg', s: rNum(w[3])}); pend = ''; continue; }
    const m = t.match(/^(.*?)\s{2,}(?:(\d+(?:,\d+)?)\s*(st|kg)\s*\*\s*([\d ]*\d,\d\d)(?:kr)?(?:\/kg)?\s+)?(-?[\d ]*\d,\d\d)$/);
    if (!m) { if (!/:/.test(t)) pend = t; continue; }
    pend = '';
    const s = rNum(m[5]), last = lines[lines.length - 1];
    if (s < 0 && last && /:/.test(m[1])) { last.d = Math.round(((last.d || 0) + s) * 100) / 100; last.dn = m[1].split(':')[0].trim(); continue; }      // "Willys Plus:OLIVOLJA", "Rabatt:GURKA"
    let n = m[1].trim(), q = m[2] ? rNum(m[2]) : 1, p = m[4] ? rNum(m[4]) : s;
    const g = !m[2] && n.match(/^(.*?)(?:\.\.|\s)*(\d+)\s*st\s*\*\s*([\d ]*\d,\d\d)$/);      // "+PANT ALUMINIUMBU..2st*1,00": the count stuck to the name
    if (g) { n = g[1]; q = rNum(g[2]); p = rNum(g[3]); }
    lines.push({n: n.replace(/^\+\s*/, '').replace(/\.+$/, ''), e: '', p, q, u: m[3] === 'kg' ? 'kg' : 'st', s});
  }
  if (!lines.length) return null;
  const total = rNum(tot[1]), saved = rNum((L.map(t => t.match(/sparat:\s*([\d ]*\d,\d\d)/)).find(Boolean) || [])[1]);
  const paidM = L.map(t => t.match(/^Mottaget\s+Kontokort\s+(-?[\d ]*\d,\d\d)/)).find(Boolean), paid = paidM ? rNum(paidM[1]) : null;
  const card = (L.join(' ').match(/\b(MASTERCARD|VISA|AMERICAN EXPRESS|MAESTRO|AMEX)\b/i) || [])[1] || (L.some(t => /swish/i.test(t)) ? 'Swish' : L.some(t => /^Mottaget\s+Kontant/i.test(t)) ? 'Cash' : '');
  const ref = (L.map(t => t.match(/Ref:\s*(\d+)/)).find(Boolean) || [])[1] || (L.map(t => t.match(/Kassa:\s*([\d/]+)/)).find(Boolean) || [])[1] || '';
  const store = 'Willys ' + (head[0] || '').replace(/^willys\s*/i, '');
  return {id: ['willys', org, when[1], when[2].replace(':', ''), ref.replace(/\W+/g, '_')].join('-'), chain: 'willys', chainL: 'Willys', store: store.trim(), addr: head.slice(1).join(', '), date: when[1], time: when[2], total,
    ...(paid != null && Math.abs(paid - total) > 0.01 ? {paid} : {}), disc: saved || -lines.reduce((t, l) => t + (l.d || 0), 0), card: card ? card.replace(/^AMERICAN EXPRESS$/i, 'Amex').replace(/^(\w)(\w+)$/, (_, x, y) => x + y.toLowerCase()) : '', lines, tx: null};
}

// ---- matching to the bank purchase, giving it the exact time and, where it fits, the visit
const ICA_TX = /\bica\b|maxi\b|kvantum/i;
const chainPlace = (c, pid) => { if (c.k === 'ica') return icaPlace(pid); const p = S.places.get(pid), w = shopKey(c.l).split(' ')[0];
  return !!p && w.length > 2 && shopKey([placeName(pid), p.g?.name].join(' ')).split(' ').includes(w); };
const icaPlace = pid => { const p = S.places.get(pid); return !!p && (/\bica\b|maxi\b|kvantum|stormarknad/i.test(placeName(pid)) || (placeCat(p) === 'grocery' && /\bica\b/i.test(p.g?.name || p.name || ''))); };
const STORE_GEN = new Set(['ica', 'maxi', 'stormarknad', 'kvantum', 'livsmedel', 'supermarket', 'nara', 'nära', 'city', 'centrum']);
const storeWords = st => shopKey(st).split(' ').filter(w => w.length > 2 && !STORE_GEN.has(w));
function storePlaces() {        // each store's place: from purchases already linked there, or a place with the store's name
  const n = new Map();
  const fine = (r, pid, it) => { if (chainOf(r).k === 'ica') return icaPlace(pid); const p = S.places.get(pid); return !!p && it.link !== 'receipt' && placeCat(p) !== 'home' && !isWorkPlace(p); };   // a receipt's own link would vote for itself
  for (const r of S.rcpt.values()) { const it = r.tx && S.items.get(r.tx); if (!it?.pid || it.link === 'none' || !fine(r, rootOf(it.pid), it)) continue;
    const m = n.get(r.store) || new Map(); const p = rootOf(it.pid); m.set(p, (m.get(p) || 0) + 1); n.set(r.store, m); }
  const out = new Map();
  for (const st of new Set([...S.rcpt.values()].map(r => r.store))) {
    const m = n.get(st), best = m && [...m.entries()].sort((a, b) => b[1] - a[1])[0], c = chainOf([...S.rcpt.values()].find(r => r.store === st));
    const ws = storeWords(st), named = ws.length ? [...S.places.values()].filter(p => !p.mergedInto && chainPlace(c, p.id) && ws.every(w => shopKey(placeName(p.id)).split(' ').includes(w))).map(p => rootOf(p.id)) : [];
    // a place at the store's street in the same area (a shopping centre on the same street), named by its address or the mall
    const addr = [...S.rcpt.values()].find(r => r.store === st && r.addr)?.addr || '', street = shopKey(addr.split(',')[0]).replace(/\s*\d.*$/, '').trim();
    const disp = p => shopKey([placeName(p.id), p.g?.name, p.g?.display].join(' '));
    const full = shopKey(addr.split(',')[0]), mall = /k(o|ö)pkvarter|k(o|ö)pcentrum|centrum|galleria|\bmall\b/i;
    const fits = p => shopKey(placeName(p.id)).includes(full) || chainPlace(c, p.id) || (c.food && placeCat(p) === 'grocery') || mall.test(placeName(p.id));
    const byStreet = street.length > 5 ? [...S.places.values()].filter(p => !p.mergedInto && p.ll && placeCat(p) !== 'home' && !isWorkPlace(p) && disp(p).includes(street) && fits(p) && (chainPlace(c, p.id) || !ws.length || ws.some(w => disp(p).includes(w))))
      .sort((a, b) => (shopKey(placeName(b.id)).includes(full) ? 1 : 0) - (shopKey(placeName(a.id)).includes(full) ? 1 : 0) || (b.n || 0) - (a.n || 0)).map(p => rootOf(p.id)) : [];
    out.set(st, {pid: best && best[1] >= 2 ? best[0] : named[0] || best?.[0] || byStreet[0] || null, all: new Set([...(m?.keys() || []), ...named, ...byStreet])});
  }
  return out;
}
const rcptAmt = (r, it) => { const a = amountOf(it), neg = /-\s*\d/.test(it.meta?.Amount || '');      // refunds carry a minus in the bank files
  if (neg !== r.total < 0) return false; return Math.abs(a - Math.abs(r.total)) < 0.02 || (r.paid > 0 && Math.abs(a - r.paid) < 0.02); };
function matchReceipts() {
  S.rcptByTx = new Map(); const taken = new Set();
  const all = [...S.rcpt.values()].sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
  for (const r of all) { const it = r.tx && S.items.get(r.tx);
    if (it && !ownTx(it) && !taken.has(it.id) && rcptAmt(r, it)) { taken.add(it.id); S.rcptByTx.set(it.id, r); } else r.tx = null; delete r.round; }
  for (const r of all) if (!r.tx) {
    let hit = null;
    for (let k = 0; k <= 4 && !hit; k++) hit = (S.byDay.get(addDays(r.date, k)) || []).find(it => it.kind === 'transaction' && !ownTx(it) && !taken.has(it.id) && !S.rcptByTx.has(it.id) && chainOf(r).tx.test(it.title || '') && rcptAmt(r, it));
    if (hit) { r.tx = hit.id; taken.add(hit.id); S.rcptByTx.set(hit.id, r); delete r.round; }
  }
  // typed by hand and rounded to whole kronor (369 for 368,70): the same purchase, within a krona
  for (const r of all) if (!r.tx) {
    const a = Math.abs(r.paid ?? r.total); let hit = null;
    for (let k = 0; k <= 4 && !hit; k++) hit = (S.byDay.get(addDays(r.date, k)) || []).find(it => it.kind === 'transaction' && !ownTx(it) && !taken.has(it.id) && !S.rcptByTx.has(it.id) && chainOf(r).tx.test(it.title || '')
      && isNeg(it) === r.total < 0 && Math.abs(amountOf(it) - Math.round(amountOf(it))) < 0.005 && Math.abs(amountOf(it) - a) <= 1 && Math.abs(amountOf(it) - a) >= 0.02);
    if (hit) { r.tx = hit.id; r.round = 1; taken.add(hit.id); S.rcptByTx.set(hit.id, r); }
  }
  // one receipt, two identical entries (same day, store and amount): the second may be a copy-paste slip
  for (const r of all) { delete r.twin; const it = r.tx && !r.tx.startsWith(RX) && S.items.get(r.tx); if (!it || S.dupOf?.has(it.id)) continue;
    const tw = (S.byDay.get(it.day) || []).find(o => o !== it && o.kind === 'transaction' && !ownTx(o) && !taken.has(o.id) && !S.dupOf?.has(o.id) && !o.notDup && o.title === it.title && o.meta?.Amount === it.meta?.Amount);
    if (tw) r.twin = tw.id; }
}
// ---- receipts with no bank purchase: the receipt is proof of the purchase, so it counts as one, made from the
// receipt, until a bank file brings it (then the bank's takes over). Not when the money is already counted
// elsewhere (the ICA app is paid from top-ups the bank file has), nor when a bank purchase of about the same
// amount at the same store is near (that may be it: you look), nor when you said not to.
const RX = 'rtx-', ownTx = it => it?.src === 'receipt', rtxId = r => RX + r.id;
const GAP = {app: 'paid with the ICA app: the money is counted when you top up the app', check: 'a bank purchase of about the same amount at this store is within 10 days: it may be this one',
  off: 'you chose not to count it'};
function gapStatus(r, used) {
  if (r.skip) return 'off';
  if (/ica app/i.test(r.card || '')) return 'app';
  const c = chainOf(r), a = Math.abs(r.paid ?? r.total);
  for (let k = -10; k <= 10; k++) for (const it of S.byDay.get(addDays(r.date, k)) || [])
    if (it.kind === 'transaction' && !ownTx(it) && !used.has(it.id) && c.tx.test(it.title || '') && Math.abs(amountOf(it) - a) <= Math.max(5, a * .03)) return 'check';
  return 'count';
}
async function syncGapItems() {
  const used = new Set([...S.rcpt.values()].filter(r => r.tx).map(r => r.tx));
  const vote = (m, k, v) => { if (!v) return; const o = m.get(k) || new Map(); o.set(v, (o.get(v) || 0) + 1); m.set(k, o); }, best = (m, k) => { const o = m.get(k); return o ? [...o.entries()].sort((x, y) => y[1] - x[1])[0][0] : null; };
  const nm = new Map(), cat = new Map();      // the name and category the bank gives the same store
  for (const r of S.rcpt.values()) { const it = r.tx && S.items.get(r.tx); if (it) { vote(nm, r.store, it.title); vote(cat, chainOf(r).k, it.meta?.Category); } }
  for (const it of S.items.values()) if (it.kind === 'transaction' && !ownTx(it)) for (const c of CHAINS) if (c.tx.test(it.title || '')) { vote(cat, c.k, it.meta?.Category); break; }
  const want = new Map();
  for (const r of S.rcpt.values()) { if (r.tx) { delete r.gap; continue; } r.gap = gapStatus(r, used); if (r.gap === 'count') want.set(rtxId(r), r); }
  for (const it of [...S.items.values()]) if (ownTx(it) && !want.has(it.id)) { await dbDel('items', it.id); S.items.delete(it.id); }
  const PAID = {Amex: 'American Express', Mastercard: 'Master Card'};
  for (const [id, r] of want) {
    const a = r.paid ?? r.total, amount = `${a < 0 ? '-' : ''}${Math.abs(a).toLocaleString('en', {minimumFractionDigits: 2, maximumFractionDigits: 2}).replace(/,/g, ' ')} SEK`, old = S.items.get(id);
    const it = {...(old || {ll: null, llSrc: null, tags: [], url: '', created: 0}), id, kind: 'transaction', src: 'receipt', rcpt: r.id, title: old?.title || best(nm, r.store) || r.store, text: amount,
      meta: {...(old?.meta || {}), Amount: amount, ...(best(cat, chainOf(r).k) ? {Category: best(cat, chainOf(r).k)} : {}), ...(PAID[r.card] || r.card ? {'Paid with': PAID[r.card] || r.card} : {}), From: 'your receipt'},
      day: old?.day || r.date, t: old?.t || r.date + 'T' + r.time, allDay: false};
    if (JSON.stringify(it) !== JSON.stringify(old)) { await dbPut('items', it); S.items.set(id, it); txCatCache.delete(id); }
    r.tx = id; S.rcptByTx.set(id, r);
  }
  return want.size;
}
// ---- receipts from your email (a Gmail export): food orders, tickets, parking, store receipts
const MAIL_SRC = {easypark: 'EasyPark', epark: 'ePark', qopla: 'qopla', upngo: "Up 'n go", aimo: 'Aimo Park', ikea: 'IKEA', webhallen: 'Webhallen', tickster: 'Tickster', billetto: 'Billetto', ticketmaster: 'Ticketmaster', filmstaden: 'Filmstaden', ebay: 'eBay',
  paypal: 'PayPal', apple: 'Apple', gplay: 'Google Play', etsy: 'Etsy', bandcamp: 'Bandcamp', discogs: 'Discogs', steam: 'Steam', klarna: 'Klarna', sas: 'SAS', sl: 'SL', inet: 'Inet', elgiganten: 'Elgiganten', torvalla: 'Torvalla Bil', paper: 'your receipts folder'};
// what to call a mail that tells more about a payment (default: "<shop> order")
const ORDER_L = {paypal: 'PayPal receipt', apple: 'Apple receipt', gplay: 'Google Play receipt', steam: 'Steam receipt', klarna: 'Paid through Klarna', sas: 'SAS ticket', sl: 'SL receipt', torvalla: 'Torvalla Bil booking', elgiganten: 'Elgiganten receipt', inet: 'Inet receipt'};
// shops whose items say what the purchase was (a flight or a bus card is better sorted by who you paid)
const ITEM_SRC = new Set(['ebay', 'etsy', 'bandcamp', 'discogs', 'paypal', 'inet', 'elgiganten', 'klarna']);
// about what a foreign currency cost in kronor that year (a card adds a little): to find the payment a receipt in euros or dollars is about
const FX = {EUR: [10.6, 9.55, 9.03, 8.7, 8.65, 9.1, 9.35, 9.47, 9.63, 10.26, 10.59, 10.49, 10.15, 10.63, 11.48, 11.43, 11.1, 11], USD: [7.65, 7.2, 6.49, 6.77, 6.51, 6.86, 8.43, 8.56, 8.54, 8.69, 9.46, 9.21, 8.58, 10.11, 10.61, 10.57, 9.9, 9.4], GBP: [11.9, 11.1, 10.4, 10.7, 10.2, 11.3, 12.9, 11.6, 11, 11.6, 12.1, 11.8, 11.8, 12.5, 13.2, 13.5, 13, 12.7]};
const fxSek = (n, cur, d) => FX[cur] ? n * FX[cur][Math.min(17, Math.max(0, +d.slice(0, 4) - 2009))] : null;
const mailMoney = (n, cur) => n == null ? '' : cur === 'USD' ? '$' + n.toFixed(2) : cur === 'GBP' ? '£' + n.toFixed(2) : cur === 'EUR' ? '€' + n.toFixed(2) : cur && cur !== 'SEK' ? cur + ' ' + n.toFixed(2) : n.toLocaleString('sv', {maximumFractionDigits: 2}) + ' kr';
const MAIL_NAME = {ikea: /ikea/i, webhallen: /webhallen/i};
const ORDER_TX = /ebay|paypal/i;
function orderFind(r, taken) {   // the payment(s) an order or receipt mail is about: [] if none
  const pay = r.pay ? new RegExp(r.pay, 'i') : null, named = i => pay?.test(i.title || '') || ORDER_TX.test(i.title || '');
  const days = [...Array((r.window ?? 5) + 1).keys(), -1].map(n => addDays(r.date, n));
  const on = d => (S.byDay.get(d) || []).filter(i => i.kind === 'transaction' && (!taken.has(i.id) || (r.items?.length && S.mailBy?.get(i.id)?.kind === 'pickup')) && !S.dupOf.has(i.id) && i.src !== 'mail');   // a receipt with the products may take over from a pickup notice
  if (r.total && r.cur && r.cur !== 'SEK') {   // paid in euros, dollars or pounds: a payment to them for about that much in kronor
    const sek = fxSek(r.total, r.cur, r.date); if (!sek || !pay) return [];
    for (const d of days) { const c = on(d).filter(i => pay.test(i.title || '') && Math.abs(amountOf(i) / sek - 1) < 0.12).sort((x, y) => Math.abs(amountOf(x) - sek) - Math.abs(amountOf(y) - sek)); if (c.length) return [c[0]]; }
    return [];
  }
  if (r.total) {
    // the same amount; when the mail names who was paid, a payment to someone else counts only if it is to the öre (not a round sum), that day or the next
    for (const d of days) { const c = on(d).filter(i => Math.abs(amountOf(i) - r.total) < 1.5 && (!pay || named(i) || (Math.abs(amountOf(i) - r.total) < 0.01 && r.total % 1 > 0 && d >= r.date && d <= addDays(r.date, 1)))).sort((x, y) => named(y) - named(x)); if (c.length) return [c[0]]; }
    for (const d of days.slice(0, 4)) { const c = on(d).filter(i => ORDER_TX.test(i.title || ''));   // charged in two parts (two sellers)
      for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) if (Math.abs(amountOf(c[a]) + amountOf(c[b]) - r.total) < 1.5) return [c[a], c[b]]; }
    return [];
  }
  // no amount in the mail: the only payment to them that day (or the days around it)
  if (pay) for (const n of [0, -1, 1, -2, 2]) { const c = on(addDays(r.date, n)).filter(i => pay.test(i.title || '')); if (c.length === 1) return c; if (c.length > 1) return []; }
  return [];
}
// orders without an amount in the mail (older eBay mails): the eBay payment whose note shares the most telling words with the order
// (words found in many orders, like "pokemon" or "promo", tell nothing); else the only eBay payment without a note in the two days after
function orderFindLoose(rs, taken) {
  const W = t => new Set((t || '').toLowerCase().match(/[a-zà-ÿ0-9]{4,}/g) || []), df = new Map();
  const all = Object.values(S.mail || {}).filter(r => r.kind === 'order');
  for (const r of all) for (const w of W(r.items.map(x => x[0]).join(' '))) df.set(w, (df.get(w) || 0) + 1);
  const on = d => (S.byDay.get(d) || []).filter(i => i.kind === 'transaction' && !taken.has(i.id) && !S.dupOf.has(i.id) && ORDER_TX.test(i.title || ''));
  const pairs = [];
  for (const r of rs) { const ow = [...W(r.items.map(x => x[0]).join(' '))].filter(w => df.get(w) <= 2);
    for (const d of [0, 1, 2, 3].map(n => addDays(r.date, n))) for (const i of on(d)) { const tw = W(i.text); const sc = ow.filter(w => tw.has(w)).reduce((a, w) => a + 1 / df.get(w), 0); if (sc >= 1) pairs.push([sc, r, i]); } }
  const got = new Map();
  for (const [, r, i] of pairs.sort((x, y) => y[0] - x[0])) if (!got.has(r) && !taken.has(i.id)) { got.set(r, i); taken.add(i.id); }
  for (const r of rs) if (!got.has(r)) { const c = [0, 1, 2].map(n => addDays(r.date, n)).flatMap(on).filter(i => !/·/.test(i.text || ''));
    if (c.length === 1) { got.set(r, c[0]); taken.add(c[0].id); } }
  return got;
}
function mailFind(r, taken) {   // the purchase or concert already in Lifelog this mail is about
  const on = d => (S.byDay.get(d) || []).filter(i => !taken.has(i.id) && !(i.src === 'mail'));
  if (r.kind === 'event') return r.film ? null : on(r.date).find(i => i.kind === 'concert') || null;
  if (r.kind === 'parking' || (r.cur && r.cur !== 'SEK')) return null;
  const w = r.kind === 'food' ? shopKey(r.place || '').slice(0, 5) : '';
  const fits = i => r.kind !== 'food' || TAKEAWAY_TX.test(i.title || '') || (w.length >= 4 && (shopKey(i.title || '').includes(w) || shopKey(r.place || '').includes(shopKey(i.title || '').slice(0, 5))));
  for (const d of r.kind === 'pickup' ? [0, 1, 2, 3, 4, 5, 6, 7].map(n => addDays(r.date, n)) : r.kind === 'food' ? [0, 1, 2, 3].map(n => addDays(r.date, n)) : [r.date]) {
    const it = on(d).find(i => i.kind === 'transaction' && fits(i) && (r.total ? Math.abs(amountOf(i) - r.total) < 1.5 : MAIL_NAME[r.src]?.test(i.title || '')));
    if (it) return it;
  }
  return null;
}
const mailItems = r => (r.items || []).map(([n, q, a]) => `${q > 1 ? q + ' × ' : ''}${n}${a != null ? ' · ' + mailMoney(a, r.icur || r.cur) : ''}`).join('\n');
async function applyMail() {
  S.mailBy = new Map(); S.mailPark = new Map(); const want = new Map(), taken = new Set(); let changed = 0;
  // the spreadsheet's last purchase: parking after it is counted from the receipts (before it, the spreadsheet has EasyPark already)
  let txEnd = '', bkA = '', bkZ = '';
  for (const it of S.items.values()) if (it.kind === 'transaction') {
    const d = it.payDay || it.day;
    if (it.src === 'transactions' && d > txEnd) txEnd = d;
    if (it.src === 'bank') { if (!bkA || d < bkA) bkA = d; if (d > bkZ) bkZ = d; }
  }
  // a bank export has the charges too: parked from the day before its first row up to the day before its last (that day's charge comes the day after)
  const inBank = d => bkA && d >= addDays(bkA, -1) && d < bkZ;
  const CARM = /VEHICLE|TAXI|DRIVING|MOTORCYC/;
  for (const r of Object.values(S.mail || {})) {
    if (r.kind === 'booking' || r.kind === 'customs') continue;   // see ensureInsp, linkCustoms
    if (r.kind === 'parking' && PARK_SRC.has(r.src)) {
      const rec = await dbGet('days', r.date), t = r.date + 'T' + r.time, acts = rec?.a || [], vis = rec?.v ? dayVisitsOf(rec) : [];
      // the car arrived just before you started paying (or, now and then, a few minutes after)
      const car = acts.filter(a => CARM.test(effMode(a)) && minsBetween(a.e, t) >= -10 && minsBetween(a.e, t) <= 25).sort((x, y) => Math.abs(minsBetween(x.e, t)) - Math.abs(minsBetween(y.e, t)))[0];
      const v = car && (vis.find(v => minsBetween(v.s, t) >= -10 && minsBetween(v.s, t) <= 25 && minsBetween(t, v.e) > 0) || vis.find(v => v.s <= t && t <= v.e));
      const home = v && placeCat(S.places.get(v.pid)) === 'home';
      if (v && !home && !isWorkPlace(S.places.get(v.pid)) && (v.d ?? minsBetween(v.s, v.e)) <= 20) S.mailPark.set(parkKey(v), r);   // a short stop: that was the parking
      else {
        const id = 'mail-' + r.ref, ft = v && v.s.slice(0, 16) <= t ? isoMinus(v.s, 1) : t;   // just before the visit it belongs to
        want.set(id, {ll: null, llSrc: null, tags: [], url: '', created: 0, text: '', kind: 'parking', title: 'Parked', id, src: 'mail', mail: r.ref, day: r.date, t: ft, allDay: false,
          meta: {Start: r.time, 'Paid until': r.end.slice(0, 10) === r.date ? r.end.slice(11) : r.end.replace('T', ' '), Zone: epZone(r), Paid: r.total ? mailMoney(r.total) : 'free', Car: r.car, From: 'your email · ' + MAIL_SRC[r.src]}});
      }
      if (txEnd && r.date > txEnd && !inBank(r.date) && r.total) { const id = 'mail-tx-' + r.ref, a = r.total.toFixed(2) + ' SEK';
        want.set(id, {ll: null, llSrc: null, tags: [], url: '', created: 0, kind: 'transaction', title: MAIL_SRC[r.src], text: a, id, src: 'mail', mail: r.ref, day: r.date, t, allDay: false,
          meta: {Amount: a, Category: 'Bil / Parkering', From: `your ${MAIL_SRC[r.src]} receipt`}}); }
      continue;
    }
    if (r.kind === 'order') { const got = r.total || r.pay ? orderFind(r, taken) : [];
      // a receipt from your folder with no payment anywhere (paid by Swish, invoice or cash): the receipt is the purchase, unless the bank export covers that day; a payment that already holds another receipt is still that purchase
      if (!got.length && r.make && r.total && !inBank(r.date) && !orderFind(r, new Set()).length) { const id = 'mail-tx-' + r.ref, a = r.total.toFixed(2) + ' SEK';
        want.set(id, {ll: null, llSrc: null, tags: [], url: '', created: 0, kind: 'transaction', title: r.shop, text: a, id, src: 'mail', mail: r.ref, day: r.date, t: r.date + 'T' + (r.time || '00:00'), allDay: !r.time,
          meta: {Amount: a, ...(r.cat ? {Category: r.cat} : {}), From: 'your receipts folder, not in your spreadsheet'}}); S.mailBy.set(id, r);
        if (!S.items.get(id)?.link) {   // you were at the shop that day: the purchase was made there, during that visit
          const rec = await dbGet('days', r.date), w = shopKey(r.shop || '').slice(0, 8);
          const v = rec?.v && w.length >= 5 && dayVisitsOf(rec).find(v => shopKey(placeName(v.pid)).includes(w) && (!r.time || (minsBetween(v.s, want.get(id).t) >= -15 && minsBetween(want.get(id).t, v.e) >= -15)));
          if (v) Object.assign(want.get(id), {pid: v.pid, link: 'auto', linkWhy: 'you were at ' + placeName(v.pid) + ' that day', ...(r.time ? {} : {t: v.s.slice(0, 16), allDay: false})}); } }
      for (const it of got) { taken.add(it.id); const pk = S.mailBy.get(it.id); S.mailBy.set(it.id, pk?.kind === 'pickup' && pk.place && !r.place ? {...r, place: (r.shop || MAIL_SRC[pk.src]) + ' · picked up at ' + pk.place} : r);   // otherwise it only adds detail
        if (r.store && r.time && it.mailT !== r.ref && (it.allDay || it.t.slice(11, 16) === '00:00') && it.day === r.date) { it.mailT = r.ref; it.rt = r.date + 'T' + r.time; it.t = it.rt; it.allDay = false; await dbPut('items', it); changed++; } }
      continue; }
    const it = mailFind(r, taken);
    if (it) {
      taken.add(it.id); S.mailBy.set(it.id, r);
      // a purchase from your spreadsheet without a time gets the time from the mail: when you picked up the food or paid in the store
      const tm = r.pickup || r.time;
      if (it.kind === 'transaction' && tm && r.kind !== 'pickup' && it.mailT !== r.ref && (it.allDay || it.t.slice(11, 16) === '00:00') && it.day === r.date) {
        it.mailT = r.ref; it.rt = r.date + 'T' + tm; it.t = it.rt; it.allDay = false; await dbPut('items', it); changed++;
      }
      continue;
    }
    if (r.kind === 'pickup' || (r.kind === 'store' && !r.total) || !r.date) continue;
    const id = 'mail-' + r.ref, from = 'your email · ' + (MAIL_SRC[r.src] || r.src), t = r.date + 'T' + (r.kind === 'food' ? r.pickup || r.time : r.time || '00:00');
    const x = r.kind === 'parking' ? {kind: 'parking', title: 'Parked at ' + r.place, t2: r.end, meta: {Paid: mailMoney(r.total, r.cur), From: from}}
      : r.kind === 'event' ? {kind: 'ticket', title: r.title, meta: {[r.film ? 'Cinema' : 'Venue']: r.place || '', ...(r.total ? {Paid: mailMoney(r.total, r.cur)} : {}), From: from}}
      : {kind: 'receipt', title: r.place || MAIL_SRC[r.src], text: mailItems(r), meta: {Paid: mailMoney(r.total, r.cur), ...(r.tip ? {Tip: mailMoney(r.tip, r.cur)} : {}), ...(r.addr ? {Address: r.addr} : {}), From: from}};
    want.set(id, {ll: null, llSrc: null, tags: [], url: '', created: 0, text: '', ...x, id, src: 'mail', mail: r.ref, day: r.date, t, allDay: !r.time});
    if (x.kind === 'receipt' && !S.items.get(id)?.link) {   // eaten where Google saw you: part of that visit
      const rec = await dbGet('days', r.date), w = shopKey(r.place || '').slice(0, 8);
      const v = rec?.v && w.length >= 6 && dayVisitsOf(rec).find(v => minsBetween(v.s, t) >= -15 && minsBetween(t, v.e) >= -15 && shopKey(placeName(v.pid)).includes(w));
      if (v) Object.assign(want.get(id), {pid: v.pid, link: 'auto', linkWhy: 'the same place and time as the receipt in your email'});
    }
  }
  for (const [r, it] of orderFindLoose(Object.values(S.mail || {}).filter(r => r.kind === 'order' && !r.total), taken)) S.mailBy.set(it.id, r);
  for (const it of [...S.items.values()]) if (it.src === 'mail' && !want.has(it.id)) { await dbDel('items', it.id); S.items.delete(it.id); changed++; }
  for (const [id, it] of want) { const old = S.items.get(id), nu = old?.link ? {...old, ...it, pid: old.pid, link: old.link, linkWhy: old.linkWhy} : {...old, ...it};
    if (JSON.stringify(nu) !== JSON.stringify(old)) { await dbPut('items', nu); S.items.set(id, nu); changed++; } }
  return changed;
}
function mailNote(it) {   // the line under a purchase or concert that a mail tells more about
  const r = S.mailBy?.get(it.id); if (!r) return '';
  if (r.kind === 'event') return ` · 🎫 ticket${r.total ? ' ' + mailMoney(r.total, r.cur) : ''} · ${MAIL_SRC[r.src]}${r.time ? ' · starts ' + r.time : ''}`;
  if (r.kind === 'food') return ` · ✉️ ${r.place && shopKey(r.place) !== shopKey(it.title) ? esc(r.place) + ' · ' : ''}ordered ${r.time}${r.pickup ? ' · ready ' + r.pickup : ''}`;
  if (r.kind === 'pickup') return ` · ✉️ picked up${r.place ? ' at ' + esc(r.place.split(',')[0]) : ''}`;
  if (r.kind === 'order') return r.items.length ? ` · ${r.store ? '🧾' : '📦'} ${esc(r.items[0][0].slice(0, 60))}${r.items.length > 1 ? ` +${r.items.length - 1}` : ''}` : r.seller ? ` · 📦 ${esc(r.seller)}` : '';
  return ` · ✉️ receipt ${r.time || ''}`;
}
async function importMailReceipts(d) {
  const recs = (d.recs || []).filter(r => r.ref && r.date); if (!recs.length) throw new Error('no receipts in this file');
  const old = (await dbGet('meta', 'mail')) || {}, n0 = Object.keys(old).length;
  for (const r of recs) old[r.ref] = r;
  await dbPut('meta', old, 'mail'); await loadState();
  const n = Object.keys(old).length - n0, refs = new Set([...S.mailBy].filter(([id]) => !id.startsWith('mail-tx-')).map(([, r]) => r.ref)), hit = recs.filter(r => refs.has(r.ref)).length, made = recs.filter(r => S.items.has('mail-' + r.ref) || S.items.has('mail-tx-' + r.ref)).length;
  if (recs.every(r => r.kind === 'customs')) { const l = [...(S.custByTx || new Map()).values()].filter(o => recs.some(r => r.ref === o.r.ref)); return `${recs.length} customs fee${recs.length === 1 ? '' : 's'}: ${l.length} found among your purchases, ${l.filter(o => o.order).length} linked to the order they were for`; }
  if (recs.every(r => r.kind === 'booking')) { S.insp = null; await ensureInsp(); const f = recs.filter(r => S.insp.some(o => o.r === S.mail[r.ref] && o.pid)).length; return `${recs.length} car inspection booking${recs.length === 1 ? '' : 's'}${n < recs.length ? ` (${n} new)` : ''}: ${f} found in your timeline, shown as Bilprovningen with the payment`; }
  if (recs.every(r => PARK_SRC.has(r.src))) return `${recs.length} parking${recs.length === 1 ? '' : 's'}${n < recs.length ? ` (${n} new)` : ''}: ${(n => n === 1 ? 'one short stop' : n + ' short stops')((sp => recs.filter(r => sp.has(r.ref)).length)(new Set([...S.mailPark.values()].map(x => x.ref))))} now marked as parking, the rest on their day`;
  return `${recs.length} receipts from your ${recs.every(r => r.src === 'paper') ? 'receipts folder' : 'email'}${n < recs.length ? ` (${n} new)` : ''}: ${hit} add detail to purchases or concerts you had, ${made} ${recs.some(r => r.make) ? `become purchases (no payment for them in Lifelog)` : 'are new on their day'}`;
}
// ---- car inspections (Bilprovningen): the booking from your email, the payment (often days or weeks before) and the stop at the station.
// Google knows the station only by its street address. A booking's stop: a short stay starting near the booked time. Google missed it:
// a stop at the booked time, at a station you went to other times. A payment with no booking mail: the next stop at such a station, within 60 days.
const INSP_TX = /bilprovning/i;
async function ensureInsp() {
  if (S.insp) return S.insp;
  const out = [], used = new Set(), stations = [];
  const tx = [...S.items.values()].filter(i => i.kind === 'transaction' && INSP_TX.test(i.title || '') && !S.dupOf.has(i.id) && !isNeg(i)).sort((a, b) => a.day < b.day ? -1 : 1);
  const dayVis = async d => { let rec = await dbGet('days', d); if (!rec?.v?.length) return null; if (rec.a?.length) rec = withStops(d, rec); return dayVisitsOf(rec); };
  const len = v => minsBetween(v.s, v.e);
  for (const r of Object.values(S.mail || {}).filter(r => r.kind === 'booking').sort((a, b) => a.date < b.date ? -1 : 1)) {
    const o = {r, date: r.date, time: r.time};
    o.tx = tx.find(i => !used.has(i.id) && r.total && Math.abs(amountOf(i) - r.total) < 1 && i.day >= addDays(r.booked || r.date, -3) && i.day <= addDays(r.date, 7)) || null;
    if (o.tx) used.add(o.tx.id);
    const vis = await dayVis(r.date);
    if (vis) {
      const t = minOfDay(r.date + 'T' + r.time, r.date);
      const c = vis.filter(v => { const q = S.places.get(v.pid), m0 = minOfDay(v.s, r.date); return q && placeCat(q) !== 'home' && !isWorkPlace(q) && len(v) <= 150 && m0 >= t - 60 && m0 <= t + 45; })
        .sort((a, b) => Math.abs(minOfDay(a.s, r.date) - t) - Math.abs(minOfDay(b.s, r.date) - t))[0];
      if (c) { Object.assign(o, {s: c.s, e: c.e, pid: c.pid}); stations.push(c.pid); } else o.missed = true;
    }
    out.push(o);
  }
  const isStation = pid => { const b = S.places.get(pid); return stations.includes(pid) || (!!b?.ll && stations.some(id => { const a = S.places.get(id); return a?.ll && hav(a.ll, b.ll) < 120; })); };
  for (const o of out) if (o.missed) {
    const vis = await dayVis(o.date), t = o.date + 'T' + o.time, v = vis?.find(v => v.s <= t && t <= v.e), vq = v && S.places.get(v.pid);
    const st = vq?.ll && placeCat(vq) !== 'home' && stations.map(id => S.places.get(id)).filter(q => q?.ll && hav(q.ll, vq.ll) < 1500).sort((a, b) => hav(a.ll, vq.ll) - hav(b.ll, vq.ll))[0];
    if (st) Object.assign(o, {pid: st.id, s: t, e: addMins(t, 20), guess: true});
  }
  for (const i of tx) {
    if (used.has(i.id)) continue;
    for (let k = 0; k <= 60; k++) {
      const d = addDays(i.day, k); if (!S.summary[d] || out.some(o => o.date === d)) continue;
      const c = (await dayVis(d))?.find(v => isStation(v.pid) && len(v) <= 150);
      if (c) { out.push({date: d, s: c.s, e: c.e, pid: c.pid, tx: i, auto: true}); used.add(i.id); break; }
    }
  }
  S.inspByDay = new Map(); S.inspByTx = new Map();
  for (const o of out) { if (o.pid) { if (!S.inspByDay.has(o.date)) S.inspByDay.set(o.date, []); S.inspByDay.get(o.date).push(o); } if (o.tx) S.inspByTx.set(o.tx.id, o); }
  return S.insp = out;
}
const inspWhen = o => `${fmtDay(o.date, {day: 'numeric', month: 'short', year: 'numeric'})}${o.time ? ', ' + o.time : ''}`;
const inspDay = t => t.replace(/^\d{4}-(\d\d)-(\d\d)/, (m, a, b) => +b + ' ' + MON[+a - 1]);
const inspSub = o => [o.r?.what || 'Car inspection', o.time ? 'booked ' + o.time : null, o.r?.car, o.r?.moved ? `moved from ${inspDay(o.r.moved.from)}` : null].filter(Boolean).join(' · ');
// ---- customs and import VAT (PostNord Tull & Moms, DHL): the fee goes with the order it was for, and counts in that order's group.
// From the receipts' tracking IDs: the order is your PayPal or eBay mail for it, its payment found through that mail or by amount.
function linkCustoms() {
  S.custByTx = new Map(); S.custByOrder = new Map(); txCatCache.clear();
  const txAround = (d, a, b) => { const out = []; for (let k = a; k <= b; k++) out.push(...(S.byDay.get(addDays(d, k)) || [])); return out.filter(i => i.kind === 'transaction' && !S.dupOf.has(i.id)); };
  for (const r of Object.values(S.mail || {}).filter(r => r.kind === 'customs')) {
    const fee = txAround(r.date, -1, 3).find(i => /postnord|\bdhl\b|posten/i.test(i.title || '') && Math.abs(amountOf(i) - r.total) < 1) || null;
    const om = S.mail[r.forRef], oid = om && [...S.mailBy].find(([, x]) => x === om)?.[0];
    const order = (oid && S.items.get(oid)) || (r.forSek ? txAround(r.forDate, 0, 4).find(i => Math.abs(amountOf(i) / r.forSek - 1) < 0.03) : null) || null;
    const o = {r, fee, order};
    if (fee) S.custByTx.set(fee.id, o);
    if (order) { if (!S.custByOrder.has(order.id)) S.custByOrder.set(order.id, []); S.custByOrder.get(order.id).push(o); }
  }
}
const custDay = d => fmtDay(d, {day: 'numeric', month: 'short', year: 'numeric'});
// the line a purchase gets: on the order, what customs added; on the fee, what it was for
function custNote(it) {
  if (it?.kind !== 'transaction') return '';
  const os = S.custByOrder?.get(it.id);
  if (os) return os.map(o => ` <small class="mute">· 📦 + ${fmtMoney(o.r.total)} customs and VAT, ${o.r.src === 'dhl' ? 'DHL' : 'PostNord'} ${esc(custDay(o.r.date))}${o.r.how?.startsWith('probably') ? ' (probably)' : ''} · cost in all ${fmtMoney(amountOf(it) + os.reduce((t, x) => t + x.r.total, 0))}</small>`).slice(0, 1).join('');
  const o = S.custByTx?.get(it.id); if (!o) return '';
  const r = o.r, parts = [r.vat != null ? `${fmtMoney(r.vat)} import VAT` : null, r.duty ? `${fmtMoney(r.duty)} duty` : null, r.fee != null ? `${fmtMoney(r.fee)} declaration fee` : null].filter(Boolean);
  return ` <small class="mute">· 📦 customs and VAT${r.how?.startsWith('probably') ? ', probably' : ''} for <a href="#/day/${o.order?.day || r.forDate}">${esc(r.forText)}, ${esc(custDay(o.order?.day || r.forDate))}</a> · ${esc(TXCATS[txCat(it).cat]?.[1] || '')}${parts.length ? ' · ' + parts.join(', ') : ''} · ${esc(r.track)}</small>`;
}
// ---- EasyPark charges your card the day after you park: one charge for all of that day's parkings (now and then two days, or the
// monthly 49 kr fee added). Each charge goes back to the day you parked: by the receipts where there are any, else to the last day the car was out.
const EP_V = 2, EP_TX = /easy ?park/i, EP_FEE = 49;
async function shiftEasyPark() {
  const byDate = new Map(); for (const r of Object.values(S.mail || {})) if (r.src === 'easypark') { if (!byDate.has(r.date)) byDate.set(r.date, []); byDate.get(r.date).push(r); }
  const sum = d => (byDate.get(d) || []).reduce((a, r) => a + (r.total || 0), 0), near = (x, y) => Math.abs(x - y) < 0.02;
  const carOut = async d => { const r = await dbGet('days', d); return !!r?.a?.some(a => /VEHICLE|TAXI|DRIVING/.test(effMode(a))); };
  let n = 0;
  for (const it of S.items.values()) {
    if (it.kind !== 'transaction' || (it.src !== 'transactions' && it.src !== 'bank') || !EP_TX.test(it.title || '') || it.link === 'manual' || it.link === 'none') continue;
    const B = it.payDay || it.day, A = amountOf(it), d1 = addDays(B, -1), d2 = addDays(B, -2), d3 = addDays(B, -3);
    const sig = `${EP_V}|${[d3, d2, d1].map(d => (byDate.get(d) || []).map(r => r.ref).join(',')).join(';')}`;
    if (it.epSig === sig) continue;
    let D = B, why = '', fee = 0, cover = [];
    if (near(A, EP_FEE)) { why = 'fee'; if (it.link === 'rule' && it.pid) { if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; } it.pid = null; delete it.link; delete it.linkWhy; delete it.rt; it.t = B + 'T00:00'; it.allDay = true; } }
    else {
      for (const set of [[d1], [d2], [d2, d1], [d3], [d3, d2, d1], [d3, d2], [d3, d1]]) {
        const t = set.reduce((a, d) => a + sum(d), 0); if (!t) continue;
        if (near(t, A) || near(t + EP_FEE, A)) { D = set[set.length - 1]; cover = set; fee = near(t + EP_FEE, A) ? 1 : 0; why = 'receipts'; break; }
      }
      if (!why) { if (sum(d1) || (byDate.get(d1) || []).length) { D = d1; why = 'receipts'; cover = [d1]; }
        else if (await carOut(d1)) { D = d1; why = 'car'; } else if (await carOut(d2)) { D = d2; why = 'car'; } }
    }
    const was = it.day;
    it.epSig = sig; it.epWhy = why || undefined; it.epFee = fee || undefined; it.epCover = cover.length > 1 ? cover : undefined;
    if (D !== B) it.payDay = B; else delete it.payDay;
    if (D !== was) {
      it.day = D;
      if (it.pid && ['auto', 'rule', 'geo', 'receipt'].includes(it.link)) { if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; } it.pid = null; delete it.link; delete it.linkWhy; }
      delete it.rt; it.t = D + 'T00:00'; it.allDay = true;
    }
    // the receipts know when: the first parking that day
    const first = why === 'receipts' ? (byDate.get(D) || []).map(r => r.time).sort()[0] : null;
    if (first && !it.pid) { it.rt = D + 'T' + first; it.t = it.rt; it.allDay = false; }
    await dbPut('items', it); n++;
  }
  return n;
}
// the day's EasyPark charge that its parking receipts add up to, and the first parking it is shown on
function epChargeOf(day) {
  const its = S.byDay.get(day) || [], c = its.find(i => i.epWhy === 'receipts' && i.payDay && !i.pid); if (!c) return null;
  const ps = its.filter(i => i.kind === 'parking' && i.meta?.Start).sort((a, b) => a.t < b.t ? -1 : 1);
  return ps.length ? {c, it: ps[0].id, n: ps.length} : null;
}
const epNote = it => it.epWhy === 'fee' ? ' · EasyPark’s monthly fee' : it.payDay ? ` · 🅿️ charged ${fmtDay(it.payDay, {weekday: 'short', day: 'numeric', month: 'short'})}${it.epCover ? `, for ${it.epCover.length} days of parking` : ''}${it.epFee ? ', with the monthly fee' : ''}` : '';
function txReset(it) {   // a purchase without a visit: back to its receipt's time, or to the whole day it was booked (it may have been moved to a visit days before)
  if (it.rt) { it.t = it.rt; it.allDay = false; } else { it.t = (it.bookDay || it.day) + 'T00:00'; it.allDay = true; }
  it.day = dayOf(it.t); if (it.bookDay === it.day) delete it.bookDay;
}
async function applyReceipts(only) {
  matchReceipts(); await syncGapItems();
  const sp = storePlaces(), res = {matched: 0, timed: 0, linked: 0, made: 0};
  const recs = new Map(), getRec = async d => { if (!recs.has(d)) recs.set(d, await dbGet('days', d)); return recs.get(d); }, changed = new Set();
  for (const r of S.rcpt.values()) {
    if (!r.tx || (only && !only.has(r.id))) continue;
    const it = S.items.get(r.tx); if (!it) continue;
    res.matched++;
    const rt = r.date + 'T' + r.time;
    if (it.rt !== rt || it.t !== rt) { if (it.allDay || it.t.slice(11, 16) === '00:00') res.timed++; it.rt = rt; it.t = rt; it.allDay = false; it.day = r.date; }
    it.rcpt = r.id;
    const rec = await getRec(r.date);
    const vis = rec?.v ? dayVisitsOf(rec) : [];
    const st = sp.get(r.store) || {all: new Set()};
    const near = v => minsBetween(v.s, rt) >= -20 && minsBetween(rt, v.e) >= -20;
    const sll = st.pid && S.places.get(st.pid)?.ll, street = shopKey((r.addr || '').split(',')[0]);
    const atStore = pid => { const p = S.places.get(pid); if (!p || placeCat(p) === 'home' || isWorkPlace(p)) return false;
      return st.all.has(pid) || chainPlace(chainOf(r), pid) || (sll && p.ll && hav(sll, p.ll) <= 200) || (street.length > 6 && shopKey(placeName(pid)).includes(street)); };
    const ok = v => near(v) && atStore(v.pid);
    if (it.link === 'none' || it.link === 'manual') { await dbPut('items', it); continue; }
    if (it.pid && vis.some(v => v.pid === rootOf(it.pid) && near(v))) { await dbPut('items', it); continue; }
    if (it.pid) { if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; } it.pid = null; delete it.link; delete it.linkWhy; }
    const v = vis.filter(ok).sort((a, b) => (a.s <= rt && rt <= a.e ? 0 : 1) - (b.s <= rt && rt <= b.e ? 0 : 1))[0];
    if (v) { linkItem(it, v.pid, 'receipt', vis); it.linkWhy = `your receipt from ${r.store} says ${r.time}`; res.linked++; await dbPut('items', it); continue; }
    const pid = st.pid, q = pid && S.places.get(pid);
    if (rec?.v && q?.ll) {
      const s = addMin(rt, -10), e = addMin(rt, 5);
      const ov = vis.filter(v => v.s < e && s < v.e && minsBetween(v.s < s ? s : v.s, v.e < e ? v.e : e) > 3);
      if (ov.every(v => { const p = S.places.get(v.pid); return p?.ll && hav(p.ll, q.ll) > 1000; })) {   // nothing there, or Google has you over a km away: the receipt wins
        const gv = {s, e, pid, d: 15, gps: {note: `not in Google Timeline: your receipt from ${r.store} says you paid at ${r.time}`, tx: [it.id], at: Date.now(), rcpt: 1}};
        rec.v.push(gv); rec.v.sort((a, b) => a.s < b.s ? -1 : 1); changed.add(r.date);
        q.n = (q.n || 0) + 1; q.days = [...new Set([...(q.days || []), r.date])].sort(); await dbPut('places', q);
        linkItem(it, pid, 'receipt', dayVisitsOf(rec)); it.linkWhy = gv.gps.note; res.made++;
      }
    }
    await dbPut('items', it);
  }
  for (const d of changed) { const rec = recs.get(d); await dbPut('days', rec); S.summary[d] = summarizeDay(rec); }
  await saveReceipts(); indexItems();
  return res;
}
async function saveReceipts() { await dbPut('meta', Object.fromEntries(S.rcpt), 'receipts'); }
const rcptList = d => Array.isArray(d) ? d : Object.values(d || {});      // stored as a list up to v76
async function importReceipts(files, onProg) {
  const added = new Set(), bad = []; let dup = 0, n = 0;
  for (const f of files) {
    if (++n % 10 === 0 || n === files.length) onProg?.(`Reading receipts ${n}/${files.length}…`);
    let r = null; try { r = parseReceipt(await pdfTextItems(await f.arrayBuffer())); } catch (e) { console.error(e); }
    if (!r) { bad.push(f.name); continue; }
    if (S.rcpt.has(r.id) || added.has(r.id)) { dup++; r.tx = S.rcpt.get(r.id)?.tx || null; }
    S.rcpt.set(r.id, r); added.add(r.id);
  }
  onProg?.('Matching receipts to your purchases…');
  const res = await applyReceipts();
  return {n: added.size, bad, dup, ...res, unmatched: [...added].filter(id => !S.rcpt.get(id).tx).length};
}
async function removeReceipts() {
  const days = new Set();
  for (const it of [...S.items.values()]) if (ownTx(it)) { await dbDel('items', it.id); S.items.delete(it.id); }
  for (const it of S.items.values()) if (it.rt || it.rcpt) {
    delete it.rt; delete it.rcpt;
    if (it.link === 'receipt') { if (it.llSrc === 'timeline') { it.ll = null; it.llSrc = null; } it.pid = null; delete it.link; delete it.linkWhy; }
    if (!it.pid) { it.t = it.day + 'T00:00'; it.allDay = true; }
    await dbPut('items', it);
  }
  await dropReceiptVisits();
  S.rcpt = new Map(); S.rcptByTx = new Map(); await saveReceipts(); indexItems();
}
async function dropReceiptVisits() {
  for (const d of await dbKeys('days')) { const rec = await dbGet('days', d); if (rec?.v?.some(v => v.gps?.rcpt)) { rec.v = rec.v.filter(v => !v.gps?.rcpt); await dbPut('days', rec); S.summary[d] = summarizeDay(rec); } }
}
// reading one receipt PDF: the receipt, or null when it isn't one
// EasyPark's receipts: one or more parkings, each with its start (reliable), paid-until (often too long), zone and fee
function parseEasyPark(items) {
  const t = items.map(i => i.s).join(' ¦ '); if (!/EasyPark \| Kvitto/.test(t)) return null;
  const out = [];
  for (const m of t.matchAll(/Starttid: (\d\d)\.(\d\d)\.(\d{4}) (\d\d:\d\d) ¦ (.*?) ¦ ([\d ,]+) SEK ¦ [\d,]+ % ¦ [\d,]+ SEK ¦ ([\d ,]+) ¦ Sluttid: (\d\d)\.(\d\d)\.(\d{4}) (\d\d:\d\d) ¦ Regnr\.: (\w+) ¦ Transaktions ID: (\S+)/g)) {
    const op = m[5].split(/\*|Organisationsnummer/)[0].trim(), area = ((m[5].match(/Områdesnamn: (.*)/) || [])[1] || '').trim();
    out.push({kind: 'parking', src: 'easypark', ref: 'ep-' + m[13], date: `${m[3]}-${m[2]}-${m[1]}`, time: m[4], end: `${m[10]}-${m[9]}-${m[8]}T${m[11]}`, op, zone: area, total: rNum(m[7]), car: m[12]});
  }
  return out.length ? out : null;
}
// ePark (Electronic Parking AB): one parking a receipt, from–to, zone and the city or owner that runs it
function parseEPark(items) {
  const t = items.map(i => i.s).join(' ¦ '); if (!/Electronic Parking AB/.test(t)) return null;
  const g = re => (t.match(re) || [])[1], id = g(/Kvitto ¦ #(\d+)/), from = g(/Från ¦ (\d{4}-\d\d-\d\d \d\d:\d\d)/), to = g(/Till ¦ (\d{4}-\d\d-\d\d \d\d:\d\d)/);
  if (!id || !from) return null;
  return [{kind: 'parking', src: 'epark', ref: 'epark-' + id, date: from.slice(0, 10), time: from.slice(11), end: (to || from).replace(' ', 'T'), op: g(/Förvaltare ¦ (.*?) ¦/) || '', zone: g(/Zon ¦ (.*?) ¦/) || '', total: rNum((g(/Totalt ¦ ([\d\s,.]+?)\s*kr/) || '').replace(/\s/g, '')), car: g(/Registreringsnummer ¦ (\w+)/)}];
}
const PARK_SRC = new Set(['easypark', 'epark']);
async function readEasyPark(f) { try { const it = await pdfTextItems(await f.arrayBuffer()); return parseEasyPark(it) || parseEPark(it); } catch (e) { console.warn(e); return null; } }
const epZone = r => { const z = (r.zone || '').replace(/\s*\(\d+\)$/, '').replace(/(\d)(?=[A-ZÅÄÖ])/g, '$1 ').replace(/([a-zåäö])([A-ZÅÄÖ])/g, '$1 $2'), m = z.match(/^Taxa (\w+) Gatuparkering$/i);
  const city = /\(SFV\)/.test(r.op) ? '' : {'TK Stockholm': '', 'Solna Stad': 'Solna'}[r.op] ?? r.op.replace(/ (AB|kommun|Stad)$/i, '');
  return (m ? 'street parking, rate ' + m[1] : z) + (city ? ' · ' + city : ''); };
const isoMinus = (iso, min) => new Date(new Date(iso.slice(0, 16) + ':00Z') - min * 6e4).toISOString().slice(0, 16);
async function readReceipt(f) { try { return parseReceipt(await pdfTextItems(await f.arrayBuffer())); } catch (e) { console.warn(e); return null; } }
// a picked set of files that are all receipts goes here instead of becoming documents
async function receiptFileDialog(files) {
  if (!files.length || !files.every(f => /\.pdf$/i.test(f.name))) return false;
  if (await readEasyPark(files[0])) {
    const recs = []; for (const f of files) recs.push(...((await readEasyPark(f)) || []));
    toast(await importMailReceipts({recs}), 9000); route(); return true;
  }
  try { if (!parseReceipt(await pdfTextItems(await files[0].arrayBuffer()))) return false; } catch { return false; }
  await runReceiptImport(files, m => toast(m, 0));
  return true;
}
async function runReceiptImport(files, prog) {
  const r = await importReceipts(files, prog), own = [...S.rcpt.values()].filter(x => x.tx?.startsWith(RX)).length;
  const msg = `${r.n} receipt${r.n === 1 ? '' : 's'} read${r.dup ? ` (${r.dup} already there)` : ''}. ${r.matched - own} match a purchase${own ? `, ${own} counted from the receipt alone (not in your spreadsheet or bank exports)` : ''}: ${r.timed} got their exact time, ${r.linked} linked to a visit, ${r.made} visit${r.made === 1 ? '' : 's'} added that Google Timeline missed.${r.unmatched ? ` ${r.unmatched} not counted (see Groceries).` : ''}${r.bad.length ? ` ${r.bad.length} could not be read: ${r.bad.slice(0, 3).join(', ')}${r.bad.length > 3 ? '…' : ''}` : ''}`;
  prog(msg); toast(msg, 9000); route();
  return r;
}
async function setProdGroup(k, g) {
  if (!g) delete S.prodGroup[k]; else S.prodGroup[k] = g;
  await dbPut('meta', S.prodGroup, 'prodGroup');
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('button[data-pg]'); if (!b) return;
  e.preventDefault();
  const sel = document.createElement('select'); sel.className = 'pgsel';
  sel.innerHTML = Object.keys(PG).map(g => `<option value="${g}"${g === b.dataset.g ? ' selected' : ''}>${pgI(g)} ${pgL(g)}</option>`).join('');
  sel.onchange = async () => { await setProdGroup(b.dataset.pg, sel.value); toast(`“${b.dataset.n}” is now ${pgL(sel.value)}, on every receipt`); b.dataset.g = sel.value; b.textContent = pgI(sel.value); sel.replaceWith(b); };
  sel.onblur = () => sel.isConnected && sel.replaceWith(b);
  b.replaceWith(sel); sel.focus();
});
document.addEventListener('click', async e => {
  const c = e.target.closest?.('button[data-costfix]'); if (c) { e.preventDefault(); const it = S.items.get(c.dataset.costfix); if (!it) return;
    if (it.costFix) delete it.costFix; else it.costFix = true; await dbPut('items', it); indexItems(); closeModal(); toast(it.costFix ? `${it.title}: counted as a cost` : `${it.title}: money back`); route(); return; }
  const d = e.target.closest?.('button[data-rdup]'); if (d) { e.preventDefault(); const hide = S.items.get(d.dataset.rdup), keep = S.items.get(d.dataset.keep); if (!hide || !keep) return;
    hide.dupOfId = keep.id; delete hide.notDup; await dbPut('items', hide); indexItems(); closeModal(); toast('Counted once: the copy is hidden from the day and the month'); route(); return; }
  const b = e.target.closest?.('button[data-rskip], button[data-rcount]'); if (!b) return;
  e.preventDefault(); const r = S.rcpt.get(b.dataset.rskip || b.dataset.rcount); if (!r) return;
  if (b.dataset.rskip) r.skip = 1; else delete r.skip;
  b.disabled = true; await applyReceipts(); closeModal?.(); toast(b.dataset.rskip ? 'Not counted: the receipt stays, without a purchase' : 'Counted from the receipt'); route();
});
const rcptGroups = lines => { const m = new Map(); for (const l of lines) { const g = prodGroup(l); m.set(g, (m.get(g) || 0) + l.s + (l.d || 0)); } return [...m.entries()].filter(x => Math.abs(x[1]) >= 0.5).sort((a, b) => b[1] - a[1]); };
const rcptN = r => r.lines.filter(l => r.total < 0 ? l.s < 0 : l.s > 0).reduce((t, l) => t + (l.u === 'st' ? Math.max(1, Math.round(Math.abs(l.q))) : 1), 0);
const rcptTop = r => [...r.lines].sort((x, y) => Math.abs(y.s) - Math.abs(x.s))[0];
const rcptBrief = r => rcptBrief0(r) + (r.tx?.startsWith(RX) ? ' · from your receipt, not in your bank files' : '');
const rcptBrief0 = r => { const n = rcptN(r), rt = r.total < 0 ? 'return · ' : '';
  if (!isFood(r)) { const b = rcptTop(r); return `${rt}${n} item${n === 1 ? '' : 's'}${b ? ' · ' + esc(b.n) : ''}`; }
  const g = rcptGroups(r.lines)[0]; return `${n} item${n === 1 ? '' : 's'}${g ? ' · mostly ' + pgL(g[0]).toLowerCase() : ''}`; };
const kr2 = n => n.toLocaleString(LANG, {minimumFractionDigits: 2, maximumFractionDigits: 2});
function receiptHtml(r) {
  const food = isFood(r), gs = food ? rcptGroups(r.lines) : [], items = rcptN(r);
  return `<div class="linkbox rcpt"><b>🧾 ${r.total < 0 ? 'Return' : 'Receipt'} · ${esc(r.store)} · ${r.time}</b> <span class="mute"><small>${items} item${items === 1 ? '' : 's'} · ${kr2(r.total)} kr${r.card ? ' · ' + esc(r.card) : ''}${r.disc ? ` · saved ${kr2(r.disc)} kr on offers` : ''}${r.bonus ? ` · ${kr2(r.bonus)} kr paid with ICA bonus, so the card paid ${kr2(r.paid ?? r.total - r.bonus)} kr` : ''}</small></span>
    ${r.round ? `<p class="rgap"><small>Matched to ${esc(S.items.get(r.tx)?.meta?.Amount || '')} in your spreadsheet: rounded to whole kronor, the receipt says ${kr2(Math.abs(r.paid ?? r.total))} kr.</small></p>` : ''}
    ${r.twin && S.items.get(r.twin) ? `<p class="rgap"><small>Your spreadsheet has this purchase twice (same day, store and amount), but there is one receipt: the second may be a copy-paste slip.</small> <button data-rdup="${esc(r.twin)}" data-keep="${esc(r.tx)}">Count it once</button></p>` : ''}
    ${r.tx?.startsWith(RX) ? `<p class="rgap"><small>Counted from your receipt: no bank purchase${r.card ? ` (${esc(r.card)})` : ''} matches it within four days, and none of about the same amount is within ten. If a bank file brings it later, the bank's purchase takes over.</small> <button data-rskip="${esc(r.id)}">Don't count this</button></p>` : ''}
    <div class="pgchips">${gs.map(([g, s]) => `<span class="chip">${pgI(g)} ${esc(pgL(g))} ${fmtMoney(s)}</span>`).join('')}</div>
    <table class="rlines">${r.lines.map(l => { const g = food && prodGroup(l);
      return `<tr>${food ? `<td><button class="pgb" data-pg="${esc(pgKey(l))}" data-g="${g}" data-n="${esc(l.n)}" title="${esc(pgL(g))}: tap to change">${pgI(g)}</button></td>` : ''}<td>${esc(l.n)}${l.d ? ` <small class="mute">${esc(l.dn || 'offer')} ${kr2(l.d)}</small>` : ''}</td><td class="r mute">${l.u === 'kg' ? kr2(l.q) + ' kg' : l.q !== 1 ? '×' + Math.round(l.q * 100) / 100 : ''}</td><td class="r">${kr2(l.s + (l.d || 0))}</td></tr>`; }).join('')}</table>
    <small class="mute">${food ? `Tap an icon to change a product's group: it changes on every receipt. <a href="#/groceries/${r.date.slice(0, 4)}">Your grocery shopping in ${r.date.slice(0, 4)} →</a>` : `<a href="#/groceries">Your receipts from other stores →</a>`}</small></div>`;
}

// ---- the groceries page
function groMonthHtml(ym) {
  const R = [...S.rcpt.values()].filter(r => r.date.startsWith(ym) && isFood(r)); if (!R.length) return '';
  const gs = rcptGroups(R.flatMap(r => r.lines)).filter(x => x[1] > 0), mx = gs[0]?.[1] || 1, tot = gs.reduce((t, x) => t + x[1], 0);
  return `<div class="card gro"><h3>🛒 In the grocery bags <small class="mute">${R.length} grocery receipt${R.length === 1 ? '' : 's'} · ${fmtMoney(R.reduce((t, r) => t + r.total, 0))}</small></h3>
    ${gs.map(([g, v]) => `<div class="grow"><span>${pgI(g)} ${esc(pgL(g))}</span><div class="gbar"><i style="width:${Math.max(1, v / mx * 100).toFixed(1)}%"></i></div><span class="r">${Math.round(v / tot * 100)} % · ${fmtMoney(v)}</span></div>`).join('')}
    <p class="mute"><small>Already counted under Groceries above; the receipts show what was in the bags. <a href="#/groceries/${ym.slice(0, 4)}">Your grocery shopping in ${ym.slice(0, 4)} →</a></small></p></div>`;
}
function renderGroceries(arg) {
  const el = $('#v-groceries'), every = [...S.rcpt.values()].sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1)), all = every.filter(isFood);
  const other = otherStoresHtml(every.filter(r => !isFood(r)));
  if (!all.length) { el.innerHTML = `<div class="gro"><div class="card"><h3>Groceries</h3><p>Add your digital grocery receipts (the PDFs from the ICA app or Kivra, “Kvittokopia”, or Willys' own receipts) on the <a href="#/data">Data</a> page, or pick them with “Choose files…”. Lifelog reads them on this device and shows what you buy, your prices over time and your shopping habits.</p></div>${other}</div>`; return; }
  const years = [...new Set(all.map(r => r.date.slice(0, 4)))].sort(), y = years.includes(arg) ? arg : null;
  const R = y ? all.filter(r => r.date.startsWith(y)) : all;
  const line = (r, l) => ({...l, r, v: l.s + (l.d || 0), g: prodGroup(l)});
  const L = R.flatMap(r => r.lines.map(l => line(r, l)));
  const sum = R.reduce((t, r) => t + r.total, 0), saved = R.reduce((t, r) => t + (r.disc || 0), 0), bonus = R.reduce((t, r) => t + (r.bonus || 0), 0);
  const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], wdOf = d => (new Date(d + 'T12:00Z').getUTCDay() + 6) % 7;
  const slot = new Map(); for (const r of R) { const h = +r.time.slice(0, 2), k = wdOf(r.date) + ':' + (h - h % 2); slot.set(k, (slot.get(k) || 0) + 1); }
  const top = [...slot.entries()].sort((a, b) => b[1] - a[1])[0], [tw, th] = top[0].split(':').map(Number);
  // what you buy
  const gs = new Map(); for (const l of L) gs.set(l.g, (gs.get(l.g) || 0) + l.v);
  const gList = [...gs.entries()].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), gMax = gList[0]?.[1] || 1, gTot = gList.reduce((t, x) => t + x[1], 0);
  const bar = (lab, v, mx, right, cls = '') => `<div class="grow${cls}"><span>${lab}</span><div class="gbar"><i style="width:${Math.max(1, v / mx * 100).toFixed(1)}%"></i></div><span class="r">${right}</span></div>`;
  // products: by barcode, else by name
  const P = new Map();
  for (const l of all.flatMap(r => r.lines.map(l => line(r, l)))) {
    if (l.g === 'deposit' || l.s <= 0) continue;
    const k = pgKey(l), o = P.get(k) || {k, names: new Map(), g: l.g, rs: new Set(), yr: new Map(), sum: 0, sumY: 0, nY: new Set(), u: l.u};
    o.names.set(l.n, (o.names.get(l.n) || 0) + 1); o.rs.add(l.r.id); o.sum += l.v;
    const yy = l.r.date.slice(0, 4); if (l.p > 0) { if (!o.yr.has(yy)) o.yr.set(yy, []); o.yr.get(yy).push(l.p); }
    if (!y || yy === y) { o.sumY += l.v; o.nY.add(l.r.id); }
    o.byY = o.byY || new Map(); o.byY.set(yy, (o.byY.get(yy) || new Set()).add(l.r.id));
    P.set(k, o);
  }
  const nameOf = o => [...o.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const topP = [...P.values()].filter(o => o.nY.size).sort((a, b) => b.nY.size - a.nY.size || b.sumY - a.sumY).slice(0, 20);
  // your prices: the same product over the years
  const pr = [...P.values()].filter(o => o.yr.size >= 2 && o.rs.size >= 5).sort((a, b) => b.rs.size - a.rs.size).slice(0, 12).map(o => {
    const ys = [...o.yr.keys()].sort(), a = y && o.yr.has(y) && ys.indexOf(y) > 0 ? ys[ys.indexOf(y) - 1] : ys[0], b = y && o.yr.has(y) ? y : ys[ys.length - 1];
    return {o, a, b, pa: median(o.yr.get(a)), pb: median(o.yr.get(b))}; }).filter(x => x.a !== x.b);
  // your basket: products bought most, priced year by year, chained from year to year
  const basket = [...P.values()].filter(o => o.yr.size >= 2).sort((a, b) => b.rs.size - a.rs.size).slice(0, 40);
  const idx = []; let lvl = 100;
  years.forEach((yy, i) => { if (!i) { idx.push([yy, 100]); return; } const prev = years[i - 1]; let s0 = 0, s1 = 0, n = 0;
    for (const o of basket) if (o.yr.has(yy) && o.yr.has(prev)) { s0 += median(o.yr.get(prev)); s1 += median(o.yr.get(yy)); n++; }
    if (n >= 5) { lvl = lvl * s1 / s0; idx.push([yy, lvl, n]); } else idx.push([yy, null, n]); });
  const idxL = idx.filter(x => x[1] != null), idxLast = idxL[idxL.length - 1];
  // habits
  const byWd = WD.map((_, i) => R.filter(r => wdOf(r.date) === i).length), byH = Array.from({length: 24}, (_, h) => R.filter(r => +r.time.slice(0, 2) === h).length);
  const hs = byH.map((n, h) => [h, n]).filter(x => x[1]), hMin = Math.min(...hs.map(x => x[0])), hMax = Math.max(...hs.map(x => x[0]));
  const stores = new Map(); for (const r of R) { const o = stores.get(r.store) || {n: 0, s: 0, big: 0}; o.n++; o.s += r.total; if (r.total >= 600) o.big++; stores.set(r.store, o); }
  const sList = [...stores.entries()].sort((a, b) => b[1].n - a[1].n);
  const big = R.filter(r => r.total >= 600).length, small = R.filter(r => r.total < 150).length;
  // new this year, and gone
  let fresh = [], gone = [];
  if (y) { const prev = years[years.indexOf(y) - 1];
    fresh = [...P.values()].filter(o => (o.byY.get(y)?.size || 0) >= 3 && ![...o.byY.keys()].some(k => k < y)).sort((a, b) => b.byY.get(y).size - a.byY.get(y).size).slice(0, 10);
    if (prev) gone = [...P.values()].filter(o => (o.byY.get(prev)?.size || 0) >= 3 && !o.byY.has(y) && ![...o.byY.keys()].some(k => k > y)).sort((a, b) => b.byY.get(prev).size - a.byY.get(prev).size).slice(0, 10); }
  const unm = R.filter(r => !r.tx), own = R.filter(r => r.tx?.startsWith(RX));
  const pct = (a, b) => { const p = (b / a - 1) * 100; return `<span class="${p > 0.5 ? 'up' : p < -0.5 ? 'down' : 'mute'}">${p > 0 ? '+' : ''}${Math.round(p)} %</span>`; };
  const card = (h, sub, body) => `<div class="card"><h3>${h}${sub ? ` <small class="mute">${sub}</small>` : ''}</h3>${body}</div>`;
  const byYear = !y && years.length > 1 ? card('Year by year', 'from your receipts', `<table class="gtab"><tr><th></th><th>Receipts</th><th>Spent</th><th>A typical shop</th><th>Most on</th></tr>${years.map(yy => { const rr = all.filter(r => r.date.startsWith(yy)), m = new Map();
      for (const r of rr) for (const l of r.lines) { const g = prodGroup(l); m.set(g, (m.get(g) || 0) + l.s + (l.d || 0)); } const tg = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
      return `<tr><td><a href="#/groceries/${yy}">${yy}</a></td><td>${rr.length}</td><td>${fmtMoney(rr.reduce((t, r) => t + r.total, 0))}</td><td>${fmtMoney(median(rr.map(r => r.total)))}</td><td>${tg ? pgI(tg[0]) + ' ' + esc(pgL(tg[0])) : ''}</td></tr>`; }).join('')}</table>`) : '';
  el.innerHTML = `<div class="gro">
    <div class="ghead"><h2>Groceries</h2><div class="yrs"><a href="#/groceries" class="${y ? '' : 'on'}">All years</a>${years.map(yy => `<a href="#/groceries/${yy}" class="${yy === y ? 'on' : ''}">${yy}</a>`).join('')}</div></div>
    <p class="mute"><small>From ${R.length} grocery receipt${R.length === 1 ? '' : 's'}${new Set(R.map(r => chainOf(r).l)).size > 1 ? ` (${[...new Set(R.map(r => chainOf(r).l))].join(', ')})` : ''}${y ? ' in ' + y : `, ${years[0]}–${years[years.length - 1]}`}. These purchases are already counted from your spreadsheet or bank files (or from the receipt, where they are missing); the receipts add what was in the bag.</small></p>
    <div class="gtiles"><div><b>${R.length}</b><span>shops with a receipt · ${fmtMoney(sum)}</span></div><div><b>${fmtMoney(median(R.map(r => r.total)))}</b><span>a typical shop</span></div>
      <div><b>${WD[tw]} ${th}–${th + 2}</b><span>your most usual time</span></div><div><b>${fmtMoney(saved + bonus)}</b><span>saved: ${fmtMoney(saved)} on offers${bonus ? `, ${fmtMoney(bonus)} in ICA bonus` : ''}</span></div></div>
    <div class="datagrid">
    ${card('What you buy', 'share of what your receipts add up to', gList.map(([g, v]) => bar(`${pgI(g)} ${esc(pgL(g))}`, v, gMax, `${Math.round(v / gTot * 100)} % · ${fmtMoney(v)}`)).join('') + `<p class="mute"><small>Products are sorted into groups by name. Open a receipt from a purchase on the day page and tap a product's icon to move it; the change applies to every receipt.</small></p>`)}
    ${byYear}
    ${pr.length ? card('Your prices', 'the same product, by barcode: the middle price paid each year', `<table class="gtab">${pr.map(x => `<tr><td>${pgI(x.o.g)} ${esc(nameOf(x.o))}</td><td class="mute">${kr2(x.pa)} (${x.a}) → ${kr2(x.pb)} (${x.b})${x.o.u === 'kg' ? ' per kg' : ''}</td><td class="r">${pct(x.pa, x.pb)}</td></tr>`).join('')}</table>`) : ''}
    ${idxL.length > 1 ? card('Your basket', `the ${basket.length} products you buy most, priced each year`, `<div class="bidx">${idx.map(([yy, v, n], i) => `<div><span>${yy}</span><b>${v == null ? '–' : Math.round(v)}</b>${!i ? '<small class="mute">= 100</small>' : v == null ? '<small class="mute">too few to compare</small>' : `<small class="mute">${n} products</small>`}</div>`).join('')}</div>
      <p class="mute"><small>${idxLast[1] >= 101.5 ? `Your usual groceries cost ${Math.round(idxLast[1] - 100)} % more in ${idxLast[0]} than in ${idx[0][0]}` : idxLast[1] <= 98.5 ? `Your usual groceries cost ${Math.round(100 - idxLast[1])} % less in ${idxLast[0]} than in ${idx[0][0]}` : `Your usual groceries cost about the same in ${idxLast[0]} as in ${idx[0][0]}`}: your own inflation, from your own products. Each year is compared with the year before, using the products bought in both.</small></p>`) : ''}
    ${card('When you shop', '', `<div class="ghab">${WD.map((d, i) => `<div><i style="height:${(byWd[i] / Math.max(...byWd, 1) * 100).toFixed(0)}%"></i><span>${d}</span></div>`).join('')}</div>
      <div class="ghab hrs">${Array.from({length: hMax - hMin + 1}, (_, k) => hMin + k).map(h => `<div title="${h}:00 · ${byH[h]}"><i style="height:${(byH[h] / Math.max(...byH, 1) * 100).toFixed(0)}%"></i><span>${h % 2 ? '' : h}</span></div>`).join('')}</div>
      <p class="mute"><small>${big} big shop${big === 1 ? '' : 's'} (600 kr or more), ${small} quick one${small === 1 ? '' : 's'} (under 150 kr).</small></p>`)}
    ${card('Where you shop', '', `<table class="gtab"><tr><th></th><th>Times</th><th>Spent</th><th>Typical</th></tr>${sList.map(([s, o]) => `<tr><td>${esc(s)}</td><td>${o.n}</td><td>${fmtMoney(o.s)}</td><td>${fmtMoney(o.s / o.n)}</td></tr>`).join('')}</table>`)}
    ${card('What you buy most', y ? 'in ' + y : 'all years', `<table class="gtab">${topP.map(o => `<tr><td>${pgI(o.g)} ${esc(nameOf(o))}</td><td class="mute">${o.nY.size} time${o.nY.size === 1 ? '' : 's'}</td><td class="r">${fmtMoney(o.sumY)}</td></tr>`).join('')}</table>`)}
    ${fresh.length || gone.length ? card('New and gone', `${y} compared with the years before`, `${fresh.length ? `<p><b>New in ${y}:</b> ${fresh.map(o => `${pgI(o.g)} ${esc(nameOf(o))} <span class="mute">(${o.byY.get(y).size})</span>`).join(', ')}</p>` : ''}${gone.length ? `<p><b>Stopped buying:</b> ${gone.map(o => `${pgI(o.g)} ${esc(nameOf(o))}`).join(', ')}</p>` : ''}`) : ''}
    ${other}
    ${own.length ? card('Counted from receipts', `${own.length} · ${fmtMoney(own.reduce((t, r) => t + (r.paid ?? r.total), 0))}`, `<p class="mute"><small>No bank purchase matches these receipts, so each counts as a purchase of its own, marked “from your receipt”. A bank file that brings the purchase takes over. Most are paid with a card whose purchases aren't all in your bank files, or are newer than your bank files.</small></p>`) : ''}
    ${unm.length ? card('Receipts not counted', `${unm.length}`, Object.keys(GAP).map(k => { const l = unm.filter(r => r.gap === k); return l.length ? `<p><b>${l.length}</b> <small class="mute">${GAP[k]}</small><br>${l.map(r => `<a href="#/day/${r.date}">${esc(fmtDay(r.date, {day: 'numeric', month: 'short', year: 'numeric'}))}</a> ${esc(r.store.replace(/^(Maxi )?ICA /, ''))} ${fmtMoney(r.total)}${k !== 'app' ? ` <button class="mini" data-rcount="${esc(r.id)}">Count</button>` : ''}`).join(' · ')}</p>` : ''; }).join('') + `<div class="btns"><button id="gMatch">Match again</button></div>`) : ''}
    </div></div>`;
  if ($('#gMatch')) $('#gMatch').onclick = async () => { const r = await applyReceipts(); toast(`${r.matched} receipts match a purchase`); renderGroceries(arg); };
}

// where purchases come from, year by year: the bank file, receipts that fill its gaps, receipts not counted
function minusHtml() {
  const L = [...S.items.values()].filter(it => it.kind === 'transaction' && !ownTx(it) && isNeg(it)).sort((a, b) => amountOf(b) - amountOf(a));
  if (!L.length) return '';
  const back = L.filter(isBack), fixed = L.filter(it => it.costFix);
  const row = it => `<tr><td><a href="#/day/${it.day}">${esc(fmtDay(it.day, {day: 'numeric', month: 'short', year: 'numeric'}))}</a></td><td>${esc(nm(it))}</td><td class="r">−${fmtMoney(amountOf(it))}</td><td class="r"><button class="mini" data-costfix="${esc(it.id)}">${it.costFix ? 'Money back' : 'A cost'}</button></td></tr>`;
  return `<div class="card"><h3>Minus amounts in your spreadsheet</h3>
    <p>${back.length} entr${back.length === 1 ? 'y' : 'ies'}, ${fmtMoney(back.reduce((t, i) => t + amountOf(i), 0))}, counted as money back: refunds and money paid back to you, subtracted from what you spent.${fixed.length ? ` ${fixed.length} you marked as costs.` : ''}</p>
    <p class="mute"><small>If a minus was a slip when you typed or pasted the amount, mark it a cost.</small></p>
    <table class="gtab">${L.slice(0, 6).map(row).join('')}</table>
    ${L.length > 6 ? `<details><summary class="mute"><small>Show all ${L.length}</small></summary><table class="gtab">${L.slice(6).map(row).join('')}</table></details>` : ''}</div>`;
}
function sourcesHtml() {
  if (!S.rcpt?.size) return '';
  const Y = new Map(), y = d => { const k = d.slice(0, 4); if (!Y.has(k)) Y.set(k, {bank: 0, own: 0, ownKr: 0, not: 0}); return Y.get(k); };
  const rec = it => it.kind === 'transaction' && !ownTx(it) && it.src !== 'mail';   // your spreadsheet and bank exports
  for (const it of S.items.values()) if (rec(it)) y(it.day).bank++; else if (it.kind === 'transaction' && it.src === 'mail') { const o = y(it.day); o.own++; o.ownKr += amountOf(it); }
  for (const r of S.rcpt.values()) { if (r.tx?.startsWith(RX)) { const o = y(r.date); o.own++; o.ownKr += r.paid ?? r.total; } else if (!r.tx) y(r.date).not++; }
  const ys = [...Y.keys()].filter(k => Y.get(k).own || Y.get(k).not).sort();
  if (!ys.length) return '';
  const own = [...S.rcpt.values()].filter(r => r.tx?.startsWith(RX)), byCard = new Map();
  for (const r of own) { const k = r.card || 'an unknown card'; if (!byCard.has(k)) byCard.set(k, []); byCard.get(k).push(r.date); }
  const top = [...byCard.entries()].sort((a, b) => b[1].length - a[1].length)[0], last = [...S.items.values()].filter(rec).reduce((m, it) => it.day > m ? it.day : m, '');
  const old = top && top[1].filter(d => d <= last).sort(), tip = old?.length >= 3 ? `Most purchases counted from receipts were paid with ${esc(top[0])} (${old.length}, ${old[0].slice(0, 4)}–${old[old.length - 1].slice(0, 4)}): your spreadsheet and bank exports have only some of that card's purchases then.${/amex/i.test(top[0]) ? ' Your American Express invoices (PDF) for those years would fill the rest: add them with “Choose files…” or in the Dropbox Inbox, and the receipts step aside for them.' : ' That card\'s statements for those years would fill the rest; the receipts step aside for them.'}` : '';
  return `<div class="card"><h3>Where your purchases come from</h3>
    <table class="gtab"><tr><th></th><th>Spreadsheet, bank</th><th>From receipts</th><th>Receipts not counted</th></tr>${ys.map(k => { const o = Y.get(k); return `<tr><td>${k}</td><td>${o.bank.toLocaleString(LANG)}</td><td>${o.own ? `+${o.own} · ${fmtMoney(o.ownKr)}` : '–'}</td><td>${o.not || '–'}</td></tr>`; }).join('')}</table>
    <p class="mute"><small>Each purchase counts once: from your spreadsheet or a bank export when they have it, else from its receipt (a digital receipt, or one in your email such as a parking receipt). Only years with receipts are shown.${last ? ` Your spreadsheet and bank exports end ${esc(fmtDay(last, {day: 'numeric', month: 'short', year: 'numeric'}))}; newer receipts count until a bank export brings them.` : ''}</small></p>
    ${tip ? `<p class="warn"><small>${tip}</small></p>` : ''}</div>`;
}
function otherStoresHtml(R) {
  if (!R.length) return '';
  const by = new Map(); for (const r of R) { const k = chainOf(r).l; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const day = d => esc(fmtDay(d, {day: 'numeric', month: 'short', year: 'numeric'}));
  const rows = [...by.entries()].sort((a, b) => b[1].length - a[1].length || b[1].reduce((t, r) => t + r.total, 0) - a[1].reduce((t, r) => t + r.total, 0)).map(([st, rr]) => {
    const n = rr.filter(r => !r.tx).length;
    return `<details><summary><span>${esc(st)}</span><span>${rr.length}</span><span>${fmtMoney(rr.reduce((t, r) => t + r.total, 0))}</span><span class="mute">${day(rr[rr.length - 1].date)}</span></summary>
      <table class="gtab">${[...rr].reverse().map(r => { const b = rcptTop(r);
        return `<tr><td><a href="#/day/${r.date}">${day(r.date)}</a> ${r.time}</td><td>${r.total < 0 ? '<span class="mute">return:</span> ' : ''}${esc(b?.n || '')}${r.lines.length > 1 ? ` <span class="mute">+${r.lines.length - 1}</span>` : ''}</td><td class="r">${fmtMoney(r.total)}${r.tx?.startsWith(RX) ? ' <span class="mute" title="counted from the receipt: not in your bank files">†</span>' : r.tx ? '' : ` <span class="mute" title="${esc(GAP[r.gap] || 'not counted')}">*</span>${r.gap !== 'app' ? ` <button class="mini" data-rcount="${esc(r.id)}">Count</button>` : ''}`}</td></tr>`; }).join('')}</table></details>`; }).join('');
  const un = R.filter(r => !r.tx).length, ow = R.filter(r => r.tx?.startsWith(RX)).length;
  return `<div class="card ostores"><h3>Other stores <small class="mute">${R.length} receipt${R.length === 1 ? '' : 's'}</small></h3>
    <div class="ohead"><span>Store</span><span>Receipts</span><span>Paid</span><span>Last</span></div>${rows}
    <p class="mute"><small>Tap a store to see its receipts.${ow ? ` † ${ow} counted from the receipt: not in your bank files.` : ''}${un ? ` * ${un} not counted.` : ''}</small></p></div>`;
}

// File picking + review
function pickFiles(ctxDay) {
  const inp = $('#fileIn'); inp.value = '';
  inp.onchange = async () => {
    const files = [...inp.files]; if (!files.length) return;
    toast(`Reading ${files.length} file(s)…`, 0);
    if (await bankFileDialog(files)) return;
    if (await receiptFileDialog(files)) return;
    const cands = await analyzeFiles(files, ctxDay);
    $('#toast').hidden = true;
    if (cands.length) reviewImport(cands);
  };
  inp.click();
}
function reviewImport(cands) {
  const kinds = Object.keys(KINDS).filter(k => k !== 'diary');
  const show = cands.slice(0, 200);
  const unsure = cands.filter(c => !c.sure).length;
  modal(`<h2>Add ${cands.length} item${cands.length > 1 ? 's' : ''}</h2>
    <p class="mute"><small>Check the times. ${unsure ? `<b>${unsure}</b> had no timestamp inside the file and got a guessed one (marked ⚠︎).` : 'All times were read from the files.'} Items without GPS get a location from your timeline at that time.</small></p>
    <div class="rev-wrap"><table class="review"><thead><tr><th></th><th>Type</th><th>Time</th><th>Title</th></tr></thead><tbody>
    ${show.map((c, i) => `<tr data-i="${i}"><td>${c.sure ? '' : '⚠︎'}</td>
      <td><select data-f="kind">${[...new Set([...kinds, c.kind])].map(k => `<option ${k === c.kind ? 'selected' : ''} value="${esc(k)}">${esc(kind(k).l)}</option>`).join('')}</select></td>
      <td><input type="datetime-local" data-f="t" value="${esc(c.t)}"></td>
      <td><input data-f="title" value="${esc(c.title || '')}" placeholder="${esc(c.file?.name || '')}"></td></tr>`).join('')}
    </tbody></table>${cands.length > show.length ? `<p class="mute">…and ${cands.length - show.length} more rows (imported as read).</p>` : ''}</div>
    ${cands.some(c => c.kind === 'photo') ? `<label><input type="checkbox" id="rKeep"> Also store original photo files (uses much more space; otherwise a 1600px copy is kept)</label>` : ''}
    <div class="btns"><button class="primary" id="rSave">Add to timeline</button><button id="rCancel">Cancel</button></div>
    <progress id="rProg" value="0" max="1" hidden></progress>`, b => {
    $('#rCancel', b).onclick = closeModal;
    $('#rSave', b).onclick = async () => {
      $$('tr[data-i]', b).forEach(tr => { const c = cands[+tr.dataset.i]; $$('[data-f]', tr).forEach(inp => { if (inp.value || inp.dataset.f === 'title') c[inp.dataset.f] = inp.value; }); });
      $('#rSave', b).disabled = true; const pr = $('#rProg', b); pr.hidden = false;
      await saveCandidates(cands, $('#rKeep', b)?.checked, (i, n) => { pr.value = i; pr.max = n; });
      closeModal();
      const days = [...new Set(cands.map(c => dayOf(c.t)))];
      toast(`Added ${cands.length} item(s) across ${days.length} day(s)`);
      if (days.length === 1) go('#/day/' + days[0]); else route();
    };
  });
}

// ---------------------------------------------------------------- transport modes
const actKey = a => a.s + '|' + a.e;
const effMode = a => S.modeFix[actKey(a)]?.m || a.mode;
function hav(a, b) {
  const R = 6371000, t = x => x * Math.PI / 180;
  const dLat = t(b[0] - a[0]), dLng = t(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(t(a[0])) * Math.cos(t(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const effDist = a => S.modeFix[actKey(a)]?.dist ?? a.m;
const MOTOR = new Set(['IN_PASSENGER_VEHICLE','IN_VEHICLE','IN_TAXI','MOTORCYCLING','IN_BUS','IN_SUBWAY','IN_TRAM','IN_TRAIN','FLYING','BOATING','IN_FERRY']);
function actStats(a) {
  const min = Math.max(1, a.d ?? minsBetween(a.s, a.e));
  const straight = a.a && a.b ? hav(a.a, a.b) : null;
  const path = effDist(a);
  return {min, straight, path, kmhPath: path / 1000 / (min / 60), kmhStraight: straight != null ? straight / 1000 / (min / 60) : null};
}
function suggestMode(kmh, sk, from) {
  if (kmh < 6) return 'WALKING';
  if (!MOTOR.has(from) && kmh < 22) return 'CYCLING';
  if (kmh < 140 || (sk != null && sk < 80)) return 'IN_PASSENGER_VEHICLE';
  if (kmh < 300 && (sk == null || sk < 1000)) return 'IN_TRAIN';
  return 'FLYING';
}
// Returns {msg, sug (mode) | dist (meters)} when a trip looks implausible, else null.
function checkAct(a) {
  const fix = S.modeFix[actKey(a)];
  if (fix?.ok) return null;
  const m = effMode(a), st = actStats(a), sk = st.straight != null ? st.straight / 1000 : null;
  const best = Math.max(st.path, st.straight || 0), kmh = best / 1000 / (st.min / 60);
  if (best < 400 || st.min < 3) return null;                    // too short to judge
  const max = m === 'FLYING' ? 1100 : (CHECKABLE[m] || [0, 300])[1];
  const r = x => Math.round(x);
  // Google's distance glitched (path far longer than the straight line, impossible speed)
  if (st.kmhPath > max && st.straight != null && st.path > 3 * st.straight && st.kmhStraight <= max)
    return {msg: `Distance looks wrong: ${fmtKm(st.path)} in ${fmtDur(st.min)}`, dist: r(st.straight)};
  let msg = null;
  if (m === 'FLYING') {
    if (st.min <= 150 && best < 150000) msg = `Flight of only ${fmtKm(best)}`;
  } else if (m === 'UNKNOWN_ACTIVITY_TYPE') msg = 'Unknown transport mode';
  else if (m === 'WALKING' && best < 800) return null;           // short walks: GPS too noisy
  else if (kmh > max) msg = `${mode(m).l} at ${r(kmh)} km/h`;
  if (!msg) return null;
  let sug = suggestMode(kmh, sk, m);
  if (m === 'FLYING' && sug === 'FLYING') sug = 'IN_TRAIN';
  return {msg, sug: sug === m ? null : sug};
}
function summarizeDay(d) {
  const modes = {}; let km = 0;
  for (const a of d.a) { const m = effMode(a), x = effDist(a); km += x; modes[m] = (modes[m] || 0) + x; }
  return {km: Math.round(km), v: new Set(d.v.filter(v => !(v.cut && v.e <= v.s)).map(resolvePid)).size, modes};
}
// changes: [{rec, a, m?, dist?, reset?}] — any saved change also marks the trip as checked
async function setModes(changes) {
  const recs = new Set();
  for (const {rec, a, m, dist, reset} of changes) {
    const k = actKey(a);
    if (reset) delete S.modeFix[k];
    else { const f = S.modeFix[k] || {}; S.modeFix[k] = {...f, ok: true, ...(m ? {m} : {}), ...(dist != null ? {dist} : {})}; }
    recs.add(rec);
  }
  for (const rec of recs) S.summary[rec.date] = summarizeDay(rec);
  S.drift = null; S.pat = S.qual = null;
  await dbPut('meta', S.modeFix, 'modeFix');
  await dbPut('meta', S.summary, 'summary');
}
function openAct(rec, i) {
  const a = rec.a[i]; if (!a) return;
  const cur = effMode(a), st = actStats(a), iss = checkAct(a), fix = S.modeFix[actKey(a)];
  const kmh = Math.max(st.path, st.straight || 0) / 1000 / (st.min / 60);
  const choices = Object.keys(MODES).filter(k => !['UNKNOWN_ACTIVITY_TYPE', 'IN_FERRY', 'IN_VEHICLE'].includes(k));
  let pick = cur;
  modal(`<div class="mute"><small>${fmtDay(dayOf(a.s))} · ${hm(a.s)}–${hm(a.e)}</small></div>
    <h2>${mode(cur).i} ${esc(mode(cur).l)}</h2>
    <dl class="meta"><dt>Distance</dt><dd>${fmtKm(st.path)}${fix?.dist != null ? ` <span class="mute">(corrected; Google said ${fmtKm(a.m)})</span>` : ''}${st.straight != null ? ` <span class="mute">· ${fmtKm(st.straight)} in a straight line</span>` : ''}</dd>
      <dt>Duration</dt><dd>${fmtDur(st.min)}</dd><dt>Average speed</dt><dd>${Math.round(kmh)} km/h</dd>
      <dt>Google said</dt><dd>${mode(a.mode).i} ${esc(mode(a.mode).l)}${fix && fix.m !== a.mode ? ' · <b>you changed it</b>' : ''}</dd></dl>
    ${iss ? `<div class="warnbox">⚠︎ ${esc(iss.msg)}. ${iss.sug ? `Probably <b>${mode(iss.sug).i} ${esc(mode(iss.sug).l)}</b>?` : ''}${iss.dist != null ? `Probably a GPS glitch. <button id="aDist">Use straight-line distance (${fmtKm(iss.dist)})</button>` : ''}</div>` : ''}
    ${(() => { const day = dayOf(a.s), its = [...(S.byDay.get(day) || []), ...(dayOf(a.e) !== day ? S.byDay.get(dayOf(a.e)) || [] : [])].filter(i => i.kind === 'transaction');
      const mine = its.filter(i => tripFor(i, rec.a)?.a === a), free = its.filter(i => !mine.includes(i) && !i.pid && !S.offDay?.has(i.id));
      return `<h3>Purchases</h3>${mine.length ? `<div class="attached">${mine.map(i => `<span class="att" data-tid="${i.id}">💳 ${esc(nm(i))} <b>${esc(i.meta?.Amount || '')}</b></span>`).join('')}</div>` : '<p class="mute"><small>No purchase linked to this trip.</small></p>'}
        ${free.length ? `<div class="btns"><select id="aTx"><option value="">— link a purchase from this day —</option>${free.map(i => `<option value="${i.id}">${i.allDay ? '' : hm(i.t) + ' '}${esc(nm(i))} · ${esc(i.meta?.Amount || '')}</option>`).join('')}</select><button id="aTxLink">Link</button></div>` : ''}`; })()}
    <h3>Means of transport</h3>
    <div class="chips modechips">${choices.map(k => `<button type="button" data-m="${k}" class="${k === cur ? 'on' : ''}">${MODES[k].i} ${esc(MODES[k].l)}</button>`).join('')}</div>
    <div class="btns"><button class="primary" id="aSave">Save</button>
      ${iss ? '<button id="aOk">Google was right</button>' : ''}
      ${fix ? `<button id="aReset">Reset to Google's data</button>` : ''}
      <button id="aCancel">Cancel</button></div>`, b => {
    $$('.modechips button', b).forEach(btn => btn.onclick = () => { pick = btn.dataset.m; $$('.modechips button', b).forEach(x => x.classList.toggle('on', x === btn)); });
    const done = async ch => { await setModes(ch); closeModal(); route(); };
    $('#aSave', b).onclick = () => done([{rec, a, m: pick}]);
    $('#aCancel', b).onclick = closeModal;
    if ($('#aTxLink', b)) $('#aTxLink', b).onclick = async () => { const it = S.items.get($('#aTx', b).value); if (!it) return toast('Choose a purchase'); it.pid = null; delete it.link; it.trip = actKey(a); await saveItem(it); closeModal(); route(); toast(`${it.title} linked to the trip`); };
    $$('[data-tid]', b).forEach(x => x.onclick = () => openItem(x.dataset.tid));
    if ($('#aOk', b)) $('#aOk', b).onclick = () => done([{rec, a, m: cur}]);
    if ($('#aReset', b)) $('#aReset', b).onclick = () => done([{rec, a, reset: true}]);
    if ($('#aDist', b)) $('#aDist', b).onclick = () => done([{rec, a, dist: iss.dist}]);
  });
}

// Review page: scan all days for implausible modes
async function renderReview() {
  const el = $('#v-review');
  el.innerHTML = '<p class="mute">Checking all trips…</p>';
  const recs = await dbAll('days');
  const found = [];
  for (const rec of recs) rec.a.forEach((a, i) => { const iss = checkAct(a); if (iss) found.push({rec, a, i, iss}); });
  found.sort((x, y) => x.a.s < y.a.s ? 1 : -1);
  const fixedCount = Object.values(S.modeFix).length;
  const grp = f => f.iss.dist != null ? 'Wrong distance' : mode(effMode(f.a)).l;
  const fixable = f => f.iss.sug || f.iss.dist != null;
  const withSug = found.filter(fixable);
  const byMsg = {};
  for (const f of found) { const k = grp(f); byMsg[k] = (byMsg[k] || 0) + 1; }
  S.revFilter = S.revFilter && byMsg[S.revFilter] ? S.revFilter : '';
  const shown = found.filter(f => !S.revFilter || grp(f) === S.revFilter);
  const lim = S.revLimit || 150;
  let lastY = '';
  const rows = shown.slice(0, lim).map(f => {
    const y = f.a.s.slice(0, 4), cur = mode(effMode(f.a)), st = actStats(f.a);
    const fixBtn = f.iss.sug ? `<button class="primary" data-act="sug">${mode(f.iss.sug).i} ${esc(mode(f.iss.sug).l)}</button>` : f.iss.dist != null ? `<button class="primary" data-act="dist">Use ${fmtKm(f.iss.dist)}</button>` : '';
    const hdr = y !== lastY ? `<li class="dayhdr">${y}</li>` : ''; lastY = y;
    return `${hdr}<li class="rev" data-k="${esc(actKey(f.a))}"><span class="tm">${f.a.s.slice(5, 10)}</span><span class="ic">${cur.i}</span>
      <div class="bd"><b>${esc(f.iss.msg)}</b><div class="sub"><a href="#/day/${dayOf(f.a.s)}">${fmtDay(dayOf(f.a.s), {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'})} ${hm(f.a.s)}</a> · ${cur.l} · ${fmtKm(st.path)} in ${fmtDur(st.min)}</div>
      <div class="btns" style="margin-top:.35em">${fixBtn}<button data-act="edit">Other…</button><button data-act="ok">Google was right</button></div></div></li>`;
  }).join('');
  el.innerHTML = `<h2>Transport check</h2>
    <p class="mute">${found.length ? `${found.length.toLocaleString(LANG)} trips look unlikely: a flight inside a city, walking faster than 9 km/h, or a GPS glitch that adds hundreds of kilometres.` : 'No unlikely trips found.'} ${fixedCount ? `You have checked or corrected ${fixedCount.toLocaleString(LANG)} trips.` : ''} Your corrections are kept separately, so they survive re-importing the timeline.</p>
    ${found.length ? `<div class="chips"><button data-f="" class="${!S.revFilter ? 'on' : ''}">All ${found.length}</button>${Object.entries(byMsg).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<button data-f="${esc(k)}" class="${S.revFilter === k ? 'on' : ''}">${esc(k)} ${n}</button>`).join('')}</div>
    ${withSug.length ? `<div class="btns" style="margin-bottom:1em"><button id="revAll">Accept all ${shown.filter(fixable).length} suggestions${S.revFilter ? ' in ' + esc(S.revFilter) : ''}</button></div>` : ''}` : ''}
    <ol class="feed">${rows}</ol>
    ${shown.length > lim ? `<p><button id="revMore">Show more (${shown.length - lim} left)</button></p>` : ''}`;
  const byKey = new Map(found.map(f => [actKey(f.a), f]));
  $$('.chips button[data-f]', el).forEach(b => b.onclick = () => { S.revFilter = b.dataset.f; S.revLimit = 150; renderReview(); });
  const more = $('#revMore', el); if (more) more.onclick = () => { S.revLimit = lim + 300; renderReview(); };
  const all = $('#revAll', el);
  if (all) all.onclick = async () => {
    const list = shown.filter(fixable);
    if (!confirm(`Apply the suggested fix to ${list.length} trips? You can still change or reset each one later.`)) return;
    await setModes(list.map(f => f.iss.sug ? {rec: f.rec, a: f.a, m: f.iss.sug} : {rec: f.rec, a: f.a, dist: f.iss.dist}));
    toast(`Updated ${list.length} trips`); renderReview();
  };
  $('ol.feed', el).onclick = async e => {
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const li = btn.closest('li[data-k]'), f = byKey.get(li.dataset.k);
    if (btn.dataset.act === 'edit') { openAct(f.rec, f.i); return; }
    const act = btn.dataset.act;
    await setModes([act === 'sug' ? {rec: f.rec, a: f.a, m: f.iss.sug} : act === 'dist' ? {rec: f.rec, a: f.a, dist: f.iss.dist} : {rec: f.rec, a: f.a}]);
    li.style.opacity = .35; li.querySelector('.btns').innerHTML = `<small class="mute">Saved: ${mode(effMode(f.a)).i} ${esc(mode(effMode(f.a)).l)} · ${fmtKm(effDist(f.a))}</small>`;
  };
}

// ---------------------------------------------------------------- GPS drift
// Finds GPS points that are probably wrong: spikes (out and straight back), impossible
// jumps when not flying, and points far from the place you were staying at.
const minOfDay = (s, date) => dayOf(s) < date ? 0 : dayOf(s) > date ? 1440 : +s.slice(11, 13) * 60 + +s.slice(14, 16);
function analyzeDrift(rec) {
  const P = rec.p, bad = new Map();             // index -> reason
  if (P.length < 3) return {n: 0, bad, maxErr: 0, pts: P.length};
  // windows of real long-distance travel (flights, even when Google labelled them otherwise)
  const fly = rec.a.filter(a => effMode(a) === 'FLYING' || (a.a && a.b && hav(a.a, a.b) >= 100000)).map(a => [minOfDay(a.s, rec.date) - 10, minOfDay(a.e, rec.date) + 10]);
  const flying = m => fly.some(([x, y]) => m >= x && m <= y);
  // 1. spikes: A -> B -> C where B is far from both but A and C are close together
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1];
    if (c[2] - a[2] > 60 || flying(b[2])) continue;
    const d1 = hav(a, b), d2 = hav(b, c), d13 = hav(a, c);
    if (d1 > 300 && d2 > 300 && d13 < 0.35 * Math.min(d1, d2)) bad.set(i, 'spike');
  }
  // 2. impossible jumps (> 250 km/h) that the next point does not confirm
  for (let i = 1; i < P.length; i++) {
    if (bad.has(i) || bad.has(i - 1) || flying(P[i][2])) continue;
    const d = hav(P[i - 1], P[i]), dt = Math.max(1, P[i][2] - P[i - 1][2]);
    if (d > 1000 && d / 1000 / (dt / 60) > 250 && i < P.length - 1 && hav(P[i - 1], P[i + 1]) < d * 0.5) bad.set(i, 'jump');
  }
  // 3. while staying at a place: stray points more than 500 m away from it.
  //    Only when most points agree with the visit; otherwise Google's visit is what's wrong.
  for (const v of rec.v) {
    const pl = S.places.get(resolvePid(v)); if (!pl) continue;
    const m0 = minOfDay(v.s, rec.date), m1 = minOfDay(v.e, rec.date);
    if (m1 - m0 < 20) continue;
    const idx = []; for (let i = 0; i < P.length; i++) if (P[i][2] > m0 + 3 && P[i][2] < m1 - 3) idx.push(i);
    if (idx.length < 3) continue;
    const ds = idx.map(i => hav(P[i], pl.ll)), sorted = [...ds].sort((a, b) => a - b);
    if (sorted[sorted.length >> 1] > 250) continue;
    idx.forEach((i, k) => { if (!bad.has(i) && ds[k] > 500) bad.set(i, 'stay'); });
  }
  // 4. flip-flop jumps put right: the points at the far-off spot during the stay
  for (const f of rec.flip || []) {
    const X = S.places.get(f.x); if (!X?.ll) continue;
    const m0 = minOfDay(f.ns, rec.date), m1 = minOfDay(f.ne, rec.date);
    for (let i = 0; i < P.length; i++) if (!bad.has(i) && P[i][2] >= m0 && P[i][2] <= m1 && hav(P[i], X.ll) < 250) bad.set(i, 'flip');
    // the other wrong spots it strayed to during the stay, when it lands on them again within the next hour
    for (let i = 0; i < P.length; i++) if (!bad.has(i) && P[i][2] >= m0 && P[i][2] <= m1 + 60 && (f.stray || []).some(q => hav(P[i], q) < 40)) bad.set(i, 'flip');
  }
  // error size: distance from the nearest good point before it
  let maxErr = 0;
  for (const i of bad.keys()) {
    let j = i - 1; while (j >= 0 && bad.has(j)) j--;
    let k = i + 1; while (k < P.length && bad.has(k)) k++;
    const ref = j >= 0 ? P[j] : k < P.length ? P[k] : null;
    if (ref) maxErr = Math.max(maxErr, hav(ref, P[i]));
  }
  // fake movement: how much longer the raw track is than the cleaned one
  let raw = 0, clean = 0, last = null;
  for (let i = 0; i < P.length; i++) {
    if (i) raw += hav(P[i - 1], P[i]);
    if (!bad.has(i)) { if (last) clean += hav(last, P[i]); last = P[i]; }
  }
  return {n: bad.size, bad, maxErr: Math.round(maxErr), pts: P.length, fake: Math.max(0, Math.round(raw - clean))};
}
async function ensureDrift() {
  if (S.drift) return S.drift;
  toast('Analysing GPS points…', 0);
  await sleep(20);
  const m = new Map();
  for (const rec of await dbAll('days')) { const d = analyzeDrift(rec); if (d.n) m.set(rec.date, {n: d.n, maxErr: d.maxErr, pts: d.pts, fake: d.fake}); }
  $('#toast').hidden = true;
  return S.drift = m;
}

// ---------------------------------------------------------------- place clean-up
// Rarely visited places right next to a frequently visited one are probably drift.
// ---------------------------------------------------------------- Flickr: your own albums (public photos, read with your API key)
// The key and the album links stay on this device. Lifelog keeps each photo's details and links to its pictures, never the pictures.
// Calls go only to api.flickr.com, asking for your album: nothing from your timeline is sent.
const FLICKR_API = 'https://api.flickr.com/services/rest/';
const B58 = '123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
function flickrAlbumId(link) {   // an album link, long or short (flic.kr/s/…), or the number itself
  const t = String(link || '').trim(), m = t.match(/albums\/(\d+)/) || t.match(/sets\/(\d+)/) || t.match(/^(\d{6,})$/);
  if (m) return m[1];
  const sh = t.match(/flic\.kr\/s\/([1-9a-zA-Z]+)/); if (!sh) return null;
  let n = 0n; for (const c of sh[1]) { const i = B58.indexOf(c); if (i < 0) return null; n = n * 58n + BigInt(i); }
  return n.toString();
}
async function flickrCall(method, args) {
  const f = S.flickr || {}; if (!f.key) throw new Error('Add your Flickr API key first');
  const u = new URL(FLICKR_API); for (const [k, v] of Object.entries({method, api_key: f.key, format: 'json', nojsoncallback: 1, ...args})) u.searchParams.set(k, v);
  const r = await fetch(u); if (!r.ok) throw new Error('Flickr answered ' + r.status);
  const j = await r.json(); if (j.stat !== 'ok') throw new Error('Flickr: ' + (j.message || 'error'));
  return j;
}
// a photo's time: Flickr keeps the camera's own clock (no time zone). A scan or a photo dated by hand is at midnight: the whole day
const flickrTime = x => {
  const t = (x.datetaken || '').replace(' ', 'T'), g = +x.datetakengranularity || 0;
  return {t: t.slice(0, 19), allDay: g > 0 || x.datetakenunknown === '1' || /T00:00:0\d$/.test(t.slice(0, 19)), gran: g};
};
async function importFlickrAlbum(link, onProg) {
  const id = flickrAlbumId(link); if (!id) throw new Error('That doesn\'t look like a Flickr album link');
  const extras = 'date_taken,geo,url_q,url_z,url_l,description,tags,views,path_alias';
  let page = 1, pages = 1, set = null; const photos = [];
  do {
    onProg?.(`Reading the album${pages > 1 ? ` (page ${page} of ${pages})` : ''}…`);
    const j = await flickrCall('flickr.photosets.getPhotos', {photoset_id: id, extras, per_page: 500, page});
    set = j.photoset; pages = +set.pages || 1; photos.push(...set.photo); page++;
  } while (page <= pages);
  const owner = set.ownername ? set.owner : set.owner, title = set.title || 'Flickr album';
  let n = 0, geo = 0, skip = 0;
  for (const x of photos) {
    if (S.flickr.gone?.[x.id]) continue;   // you deleted it on the Photos page
    const ft = flickrTime(x); if (!ft.t || ft.gran >= 6) { skip++; continue; }   // only the year: no day to show it on
    const old = S.items.get('flickr-' + x.id) || {};   // a place you set from the timeline stays when Flickr has none
    const ll = +x.latitude || +x.longitude ? [+x.latitude, +x.longitude] : old.llSrc === 'timeline' ? old.ll : null; if (ll) geo++;
    const it = {...old, id: 'flickr-' + x.id, kind: 'photo', src: 'flickr', fid: x.id,
      t: old.tFix || (ft.allDay ? ft.t.slice(0, 10) + 'T00:00' : ft.t.slice(0, 16)), allDay: ft.allDay, tFlickr: ft.t, gran: ft.gran,
      title: /\p{L}|\d/u.test(x.title || '') ? x.title : '', text: x.description?._content || '', ll, llSrc: ll ? (+x.latitude || +x.longitude ? 'flickr' : 'timeline') : null, acc: +x.accuracy || null,
      thumb: x.url_q || null, view: x.url_l || x.url_z || x.url_q || null, url: `https://www.flickr.com/photos/${x.pathalias || owner}/${x.id}/`,
      tags: old.tags || [], meta: {Source: 'Flickr · ' + title, ...(ft.allDay ? {Taken: ft.gran === 4 ? 'that month' : 'that day, no time'} : {}), ...(+x.views ? {Views: x.views} : {})},
      created: old.created || Date.now(), album: id};
    it.day = dayOf(it.t);
    if (JSON.stringify(it) !== JSON.stringify(old)) { await saveItem(it); n++; }
  }
  const f = S.flickr; f.albums = {...(f.albums || {}), [id]: {link, title, n: photos.length, at: Date.now()}}; await dbPut('meta', f, 'flickr');
  flickrPts(); indexItems();
  return `${title}: ${photos.length} photos, ${geo} with a place${n ? `, ${n} new or changed` : ''}${skip ? ` (${skip} dated only by year left out)` : ''}`;
}
// geotagged Flickr photos join the photo locations: stops on days with no timeline, pins on the map
function flickrPts() {
  const pp = S.pp || {};
  for (const d of Object.keys(pp)) { pp[d] = pp[d].filter(x => x[4] !== 'flickr'); if (!pp[d].length) delete pp[d]; }
  for (const it of S.items.values()) if (it.src === 'flickr' && it.ll && !it.gone) (pp[it.day] ||= []).push([it.allDay ? it.day + 'T12:00:00' : it.t + ':00', it.ll[0], it.ll[1], null, 'flickr', 'Flickr', it.id, null]);
  for (const a of Object.values(pp)) a.sort((x, y) => x[0] < y[0] ? -1 : 1);
  S.pp = pp; computePpSum();
}
const ppOwn = () => Object.fromEntries(Object.entries(S.pp || {}).map(([d, a]) => [d, a.filter(x => x[4] !== 'flickr')]).filter(([, a]) => a.length));
// where the timeline had you when a Flickr photo was taken: a clock set wrong (a trip in another time zone) shows as a place far away
async function flickrClock(it) {
  if (!(it.src === 'flickr' || it.llSrc === 'file') || it.allDay || !it.ll || it.clockOk) return null;   // your own photos too, when their place came from the photo
  const rec = await dbGet('days', it.day); const P = rec?.p || []; if (P.length < 5) return null;
  const m = minOfDay(it.t, it.day); let best = null;
  for (const pt of P) { const dt = Math.abs(pt[2] - m); if (!best || dt < best.dt) best = {dt, pt}; }
  // where you were then: the track near that minute, else the visit the timeline has you at
  const v = dayVisitsOf(rec).find(v => minOfDay(v.s, it.day) <= m && m <= minOfDay(v.e, it.day)), vll = v && S.places.get(v.pid)?.ll;
  let at = vll || (best && best.dt <= 30 ? [best.pt[0], best.pt[1]] : null);   // a visit is surer than a single track point
  if (!at) return null;   // nothing to compare with
  const off = hav(at, it.ll); if (off < 1000) return null;
  const near = P.map(pt => ({d: hav([pt[0], pt[1]], it.ll), m: pt[2]})).sort((a, b) => a.d - b.d)[0];
  const mhm = x => `${pad(Math.floor(x / 60))}:${pad(Math.floor(x % 60))}`;
  return {off, fix: near && near.d <= 300 ? it.day + 'T' + mhm(near.m) : null, nearD: near?.d};
}

// ---------------------------------------------------------------- a new Timeline export, added day by day
// Google revises and also removes: a day is taken from the new file only when it has at least as much as yours.
const tlGoogle = (rec, base) => {   // the part of a day that came from Google (before the older export filled it in)
  const b = base || rec;
  return {v: b.v.filter(x => !x.gps && !x.back && x.src !== 'old'), a: b.a.filter(x => x.src !== 'old'), p: (b.p || []).filter(q => !q[3])};
};
const tlSig = g => g.v.map(x => x.s).join() + '|' + g.a.map(x => x.s).join();
async function tlMergePlan(B) {
  const fill = S.oldFill && S.oldFill.tlAt === (await dbGet('meta', 'timelineInfo'))?.at ? S.oldFill : null;
  const plan = {add: [], upd: [], keep: [], same: 0, onlyYours: 0}, seen = new Set();
  for (const nd of B.days.values()) {
    seen.add(nd.date);
    const cur = await dbGet('days', nd.date);
    if (!cur || (!cur.v.length && !cur.a.length && !cur.p?.length)) { plan.add.push(nd.date); continue; }
    const g = tlGoogle(cur, fill?.days[nd.date]?.had ? fill.days[nd.date] : null);
    if (fill?.days[nd.date] && !fill.days[nd.date].had) { plan.upd.push(nd.date); continue; }   // only the older export had it
    const nf = {date: nd.date, v: nd.v.map(x => ({...x})), a: nd.a.map(x => ({...x})), p: nd.p}; fixFlips(nd.date, nf);   // as Lifelog would clean it
    const ng = tlGoogle(nf);
    if (tlSig(g) === tlSig(ng) && Math.abs(g.p.length - ng.p.length) <= 2) { plan.same++; continue; }
    if (ng.v.length + ng.a.length >= g.v.length + g.a.length && ng.p.length >= g.p.length * 0.9) plan.upd.push(nd.date);
    else plan.keep.push(nd.date);
  }
  for (const d of Object.keys(S.summary)) if (!seen.has(d)) plan.onlyYours++;
  const ds = [...B.days.keys()].sort(); plan.first = ds[0]; plan.last = ds[ds.length - 1];
  return plan;
}
async function tlMergeApply(B, plan, onProg = () => {}) {
  const info0 = await dbGet('meta', 'timelineInfo');
  const fill = S.oldFill && S.oldFill.tlAt === info0?.at ? S.oldFill : null;
  const over = (x, list) => list.some(y => minsBetween(x.s, y.e) > 5 && minsBetween(y.s, x.e) > 5);
  const changed = [];
  let i = 0;
  for (const d of [...plan.add, ...plan.upd]) {
    if (++i % 50 === 0) { onProg(`Adding ${i} of ${plan.add.length + plan.upd.length} days…`); await sleep(0); }
    const nd = B.days.get(d), cur = await dbGet('days', d), f = fill?.days[d];
    const rec = {date: d, v: [...nd.v], a: [...nd.a], p: [...nd.p]};
    if (cur) {   // what the older export added stays, where it still fits
      const basePts = f ? new Set((f.p || []).map(q => q.join())) : null;
      for (const x of cur.v) if (x.src === 'old' && !over(x, rec.v)) rec.v.push(x);
      for (const x of cur.a) if (x.src === 'old' && !over(x, [...rec.a, ...nd.v])) rec.a.push(x);
      for (const q of cur.p || []) if ((q[3] || (basePts && !basePts.has(q.join()))) && !nd.p.some(r => Math.abs(r[2] - q[2]) < 2)) rec.p.push(q[3] ? q : [...q, 1]);
      rec.v.sort((x, y) => x.s < y.s ? -1 : 1); rec.a.sort((x, y) => x.s < y.s ? -1 : 1); rec.p.sort((x, y) => x[2] - y[2]);
      if (f) fill.days[d] = {had: true, v: nd.v, a: nd.a, p: nd.p};   // removing the older export now leaves Google's new day
    }
    await dbPut('days', rec); changed.push(d);
  }
  onProg('Adding new places…');
  for (const p of B.places.values()) if (!S.places.has(p.id)) await dbPut('places', {...p, n: 0, days: []});
  await recountPlaces(await dbAll('days'));
  S.places = new Map((await dbAll('places')).map(p => [p.id, p]));
  { const have = new Set(S.trips.map(t => t.s)), add = B.trips.filter(t => !have.has(t.s)).map(t => ({...t, id: 'trip' + t.s}));
    if (add.length) { await dbPutMany('trips', add); S.trips = await dbAll('trips'); } }
  onProg('Checking the new days…');
  for (const d of changed) { const rec = await dbGet('days', d); fixFlips(d, rec); await cutLongLunches(d, rec); await dbPut('days', rec); S.summary[d] = summarizeDay(rec); }
  await dbPut('meta', S.summary, 'summary');
  const at = Date.now();
  await dbPut('meta', {...(info0 || {}), at, imp: at, visits: B.n.visits.length, acts: B.n.acts.length, pts: B.n.pts.length, added: {at, add: plan.add.length, upd: plan.upd.length, keep: plan.keep.length}}, 'timelineInfo');
  if (fill) { fill.tlAt = at; await dbPut('meta', fill, 'oldFill'); S.oldFill = fill; }
  S.drift = null; S.pat = S.qual = null; computeEff();
  if (Object.keys(S.shopGeo || {}).length) { onProg('Checking shops you placed on the map…'); await applyGeo(); }
  if (S.rcpt?.size) { onProg('Placing your receipts…'); indexItems(); await applyReceipts(); }
  const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return `${pl(plan.add.length, 'new day')}, ${plan.upd.length} updated, ${plan.keep.length} kept as you had them`;
}
async function tlStart(file) {   // the Data page: compare first, then ask
  go('#/data'); await sleep(50);
  const pr = m => { if ($('#tlProg')) $('#tlProg').textContent = m; };
  try { const B = await buildTimeline(await file.text(), pr); pr('Comparing with your timeline…'); S.tlPlan = {B, plan: await tlMergePlan(B), name: file.name}; renderData(); }
  catch (e) { console.error(e); pr('Could not read it: ' + e.message); }
}
function tlPlanHtml() {
  const T = S.tlPlan; if (!T) return '';
  const P = T.plan, fd = d => esc(fmtDay(d, {day: 'numeric', month: 'short', year: 'numeric'}));
  const span = a => { if (!a.length) return ''; const s = [...a].sort(); return s.length === 1 ? ` (${fd(s[0])})` : s.length <= 40 && s[0].slice(0, 7) === s[s.length - 1].slice(0, 7) ? ` (${fd(s[0])} – ${fd(s[s.length - 1])})` : ''; };
  const list = (a, why) => a.map(d => `<tr><td><a href="#/day/${d}">${fd(d)}</a></td><td class="mute">${why}</td></tr>`).join('');
  return `<div class="tlplan"><p><b>${esc(T.name)}</b> · ${fd(P.first)} – ${fd(P.last)}. Compared with your timeline, day by day:</p>
    <ul class="mlist"><li>📅 <b>${P.add.length} new day${P.add.length === 1 ? '' : 's'}</b>${span(P.add)}: added</li>
      <li>✏️ <b>${P.upd.length} day${P.upd.length === 1 ? '' : 's'}</b> Google has changed or added to: updated</li>
      <li>🛡️ <b>${P.keep.length} day${P.keep.length === 1 ? '' : 's'}</b> where Google now has less than you: kept as you have them</li>
      <li>✓ <b>${P.same.toLocaleString(LANG)} days</b> the same: untouched${P.onlyYours ? ` · ${P.onlyYours.toLocaleString(LANG)} day${P.onlyYours === 1 ? '' : 's'} only you have: kept` : ''}</li></ul>
    <p class="mute"><small>${S.oldFill ? 'What the older export filled in stays, also on updated days, where it fits in the gaps. ' : ''}Your names and corrections are kept as always.</small></p>
    ${P.add.length + P.upd.length + P.keep.length ? `<details><summary class="mute"><small>Show the changed days</small></summary><table class="gtab">${list(P.add, 'new')}${list(P.upd, 'updated')}${list(P.keep, 'Google has less: kept')}</table></details>` : ''}
    <div class="btns"><button class="primary" id="tlAdd"${P.add.length + P.upd.length ? '' : ' disabled'}>Add what's new</button><button id="tlCancel">Cancel</button><button class="linkish" id="tlAll">Replace everything instead</button></div></div>`;
}

// ---------------------------------------------------------------- older location history (an old Takeout's Records.json / Platshistorik.json)
// Fills in only what today's timeline lacks: flights, trips and stops in the gaps between your visits and trips,
// and the GPS points of days with few. Visits, names and corrections are never changed. Everything added is
// marked (src 'old') and the days as they were are kept, so "Remove what it added" puts them back exactly.
const OLD_BANDS = [[-180, -114, 'America/Los_Angeles'], [-114, -101, 'America/Denver'], [-101, -84.5, 'America/Chicago'], [-84.5, -50, 'America/New_York'],
  [-50, -12, null], [-12, -5.5, 'Europe/Dublin'], [-5.5, 2, 'Europe/London'], [2, 22, 'Europe/Stockholm'], [22, 30, 'Europe/Athens'], [30, 45, 'Europe/Istanbul'],
  [45, 60, 'Asia/Dubai'], [60, 100, 'Asia/Kolkata'], [100, 125, 'Asia/Shanghai'], [125, 150, 'Asia/Tokyo'], [150, 181, 'Australia/Sydney']];
// the old file has only UTC times: the local time comes from where you were (each zone keeps its own summer time)
const oldZone = (la, lo) => { if (la >= 36 && la <= 72 && lo >= 2 && lo < 32) return lo < 22 || la > 54 ? 'Europe/Stockholm' : 'Europe/Athens'; const b = OLD_BANDS.find(([a, z]) => lo >= a && lo < z); return b ? b[2] : null; };
const oldFmt = {}, oldOffC = new Map();
function oldLocal(t, zone) {   // -> 'YYYY-MM-DDTHH:MM' in that zone
  const k = zone + '|' + Math.floor(t / 1.8e6); let off = oldOffC.get(k);
  if (off == null) {
    const f = oldFmt[zone] ||= new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'});
    const q = Object.fromEntries(f.formatToParts(new Date(t)).map(x => [x.type, x.value]));
    off = Date.UTC(+q.year, q.month - 1, +q.day, +q.hour, +q.minute) - Math.floor(t / 60000) * 60000; oldOffC.set(k, off);
  }
  return new Date(t + off).toISOString().slice(0, 16);
}
// read the points without building the whole file as objects (it can be hundreds of MB)
function oldPoints(text) {
  const out = [], re = /"(?:timestampMs"\s*:\s*"(\d+)|timestamp"\s*:\s*"([^"]+))"\s*,\s*"latitudeE7"\s*:\s*(-?\d+)\s*,\s*"longitudeE7"\s*:\s*(-?\d+)(?:\s*,\s*"accuracy"\s*:\s*(\d+))?/g;
  let m; while ((m = re.exec(text))) { const t = m[1] ? +m[1] : Date.parse(m[2]); if (t) out.push([t, m[3] / 1e7, m[4] / 1e7, m[5] ? +m[5] : 999]); }
  return out.sort((a, b) => a[0] - b[0]);
}
async function oldPlan(text, onProg) {
  onProg('Reading the points…'); await sleep(20);
  const P = oldPoints(text); text = null; if (!P.length) throw new Error('No location points in this file');
  onProg(`Placing ${P.length.toLocaleString(LANG)} points in local time…`); await sleep(20);
  const byDay = new Map(), flights = []; let zone = 'Europe/Stockholm', prev = null;
  for (const [t, la, lo, acc] of P) {
    zone = oldZone(la, lo) || zone; const l = oldLocal(t, zone), d = l.slice(0, 10);
    if (acc <= 200) { let x = byDay.get(d); if (!x) byDay.set(d, x = []); x.push([la, lo, +l.slice(11, 13) * 60 + +l.slice(14, 16), acc, l]); }
    if (prev && acc <= 1000) {
      const dist = hav([prev.la, prev.lo], [la, lo]), dt = (t - prev.t) / 1000;
      if (dist > 300000 && dt > 0 && dist / dt * 3.6 > 150 && (dist / dt * 3.6 < 1100 || dt > 20 * 3600)) {   // a flight: far, faster than any car, slower than a plane (a jump of the GPS is not)
        const last = flights[flights.length - 1];
        if (last && last.e === prev.l && last.air) { last.e = l; last.tE = t; last.b = [la, lo]; last.m += dist; last.air = false; }   // a point over the sea splits one flight in two
        else flights.push({s: prev.l, e: l, tS: prev.t, tE: t, a: [prev.la, prev.lo], b: [la, lo], m: dist, gap: dt > 20 * 3600, air: !oldZone(la, lo)});
      }
    }
    if (acc <= 1000) prev = {t, la, lo, l};
  }
  onProg('Comparing with your timeline…'); await sleep(20);
  const days = [], first = [...byDay.keys()].sort()[0], last = [...byDay.keys()].sort().pop();
  const known = [...S.places.values()].filter(q => q.ll && !q.alias);
  const nearPlace = ll => { let best = null; for (const q of known) { if (Math.abs(q.ll[0] - ll[0]) > 0.003) continue; const d = hav(q.ll, ll); if (d < 150 && (!best || d < best.d)) best = {id: q.id, d}; } return best?.id; };
  const fl = new Map(); for (const f of flights) { const d = f.s.slice(0, 10); if (!fl.has(d)) fl.set(d, []); fl.get(d).push(f); }
  for (const d of [...new Set([...byDay.keys(), ...fl.keys()])].sort()) {
    const rec = (await dbGet('days', d)) || null, pts = (byDay.get(d) || []).filter(x => x[3] <= 100);
    const cur = rec?.p?.length || 0, had = !!(rec && (rec.v.length || rec.a.length || cur)), curKm = (S.summary[d]?.km || 0) / 1000;
    let km = 0, lp = null; for (const x of pts) { if (lp && hav(lp, x) >= 50) { km += hav(lp, x); lp = x; } else if (!lp) lp = x; } km /= 1000;
    const why = !had ? (pts.length >= 20 ? 'missing' : null) : cur < 20 && pts.length >= 100 ? 'thin' : km > Math.max(5, curKm * 2) && km - curKm > 5 ? 'travel' : null;
    // flights today's timeline doesn't have (it often has them, sometimes a day either side)
    const addF = [];
    for (const f of fl.get(d) || []) {
      let have = false;
      for (const k of [-1, 0, 1]) { const r = k ? await dbGet('days', addDays(d, k)) : rec; if ((r?.a || []).some(a => /FLY/.test(effMode(a)) && a.e >= f.s && a.s <= f.e)) have = true; }
      if (!have) addF.push(f);
    }
    if (!why && !addF.length) continue;
    // stays and moves in the old points; only those in a gap of today's timeline
    const busy = [...(rec?.v || []), ...(rec?.a || [])].map(x => [minOfDay(x.s, d), minOfDay(x.e, d)]);
    for (const f of addF) busy.push([f.s.slice(0, 10) === d ? minOfDay(f.s, d) : 0, f.e.slice(0, 10) === d ? minOfDay(f.e, d) : 1440]);
    const free = (m0, m1) => !busy.some(([a, b]) => Math.min(b, m1) - Math.max(a, m0) > 5);
    const stays = []; let i = 0;
    while (i < pts.length) { let j = i; while (j + 1 < pts.length && hav(pts[i], pts[j + 1]) < 150) j++;
      if (pts[j][2] - pts[i][2] >= 10) stays.push({m0: pts[i][2], m1: pts[j][2], i, j, ll: [median(pts.slice(i, j + 1).map(x => x[0])), median(pts.slice(i, j + 1).map(x => x[1]))]});
      i = j + 1; }
    const addV = [], addA = [];
    for (const st of stays) { const pid = nearPlace(st.ll); if (pid && free(st.m0, st.m1) && st.m1 - st.m0 >= 10) addV.push({s: pts[st.i][4], e: pts[st.j][4], d: st.m1 - st.m0, pid, src: 'old'}); }
    const ends = [{j: -1, m1: pts[0]?.[2]}, ...stays, {i: pts.length, m0: pts[pts.length - 1]?.[2]}];
    for (let k = 0; k + 1 < ends.length; k++) {
      const a = Math.max(0, ends[k].j ?? 0), b = Math.min(pts.length - 1, ends[k + 1].i ?? pts.length - 1); if (b - a < 2) continue;
      let m = 0; for (let q = a + 1; q <= b; q++) m += hav(pts[q - 1], pts[q]);
      const m0 = pts[a][2], m1 = pts[b][2], kmh = m / 1000 / Math.max(1, m1 - m0) * 60;
      if (m < 800 || m1 - m0 < 3 || !free(m0, m1) || kmh > 200) continue;
      addA.push({s: pts[a][4], e: pts[b][4], d: m1 - m0, mode: kmh < 7 ? 'WALKING' : 'IN_VEHICLE', m: Math.round(m), a: [pts[a][0], pts[a][1]], b: [pts[b][0], pts[b][1]], src: 'old'});
    }
    for (const f of addF) addA.push({s: f.s, e: f.e, d: Math.round((f.tE - f.tS) / 60000), mode: 'FLYING', m: Math.round(f.m), a: f.a, b: f.b, src: 'old', ...(f.gap ? {gap: 1} : {})});
    // the points: only for days chosen above, thinned like an import (one a minute or so)
    let addP = [];
    if (why) { const seen = new Set((rec?.p || []).map(x => x[2] + ':' + x[0].toFixed(4))); let lk = null;
      for (const x of pts) { if (lk && x[2] - lk[2] < 2 && hav(lk, x) < 200) continue; lk = x; const k = x[2] + ':' + x[0].toFixed(4); if (!seen.has(k)) addP.push([x[0], x[1], x[2], 1]); } }
    if (!addV.length && !addA.length && !addP.length) continue;
    days.push({d, why: addF.length && !why ? 'flight' : why, km: Math.round(km), curKm: Math.round(curKm), v: addV, a: addA, p: addP});
  }
  return {n: P.length, first, last, days, at: Date.now()};
}
async function oldApply(plan, onProg) {
  const keep = (await dbGet('meta', 'oldFill')) || {days: {}};
  let i = 0;
  for (const x of plan.days) {
    if (++i % 25 === 0) { onProg(`Filling in ${i} of ${plan.days.length} days…`); await sleep(0); }
    const rec = (await dbGet('days', x.d)) || {date: x.d, v: [], a: [], p: []};
    if (!keep.days[x.d]) keep.days[x.d] = {had: !!(await dbGet('days', x.d)), v: rec.v, a: rec.a, p: rec.p || []};
    rec.v = [...rec.v, ...x.v].sort((a, b) => a.s < b.s ? -1 : 1);
    rec.a = [...rec.a, ...x.a].sort((a, b) => a.s < b.s ? -1 : 1);
    rec.p = [...(rec.p || []), ...x.p].sort((a, b) => a[2] - b[2]);
    await dbPut('days', rec); S.summary[x.d] = summarizeDay(rec);
  }
  keep.at = Date.now(); keep.file = {first: plan.first, last: plan.last, n: plan.n};
  keep.count = {days: Object.keys(keep.days).length, fly: plan.days.reduce((t, x) => t + x.a.filter(a => a.mode === 'FLYING').length, 0) + (keep.count?.fly || 0)};
  keep.tlAt = await oldDone(); await dbPut('meta', keep, 'oldFill');
}
async function oldRemove() {
  const keep = await dbGet('meta', 'oldFill'); if (!keep || keep.tlAt !== (await dbGet('meta', 'timelineInfo'))?.at) return 0;
  for (const [d, o] of Object.entries(keep.days)) {
    if (!o.had) { await dbDel('days', d); delete S.summary[d]; continue; }
    const rec = await dbGet('days', d); if (!rec) continue;
    rec.v = o.v; rec.a = o.a; rec.p = o.p; await dbPut('days', rec); S.summary[d] = summarizeDay(rec);
  }
  await dbDel('meta', 'oldFill'); await oldDone();
  return Object.keys(keep.days).length;
}
async function oldDone() {   // the timeline changed: save, and let sync share it as a new timeline
  await dbPut('meta', S.summary, 'summary');
  // at: when it changed (for sync); imp: when it was imported
  const info = (await dbGet('meta', 'timelineInfo')) || {}; info.imp ||= info.at; info.at = Date.now(); await dbPut('meta', info, 'timelineInfo');
  S.pat = S.qual = null; S.drift = null; computeEff();
  return info.at;
}
const isOldRecords = head => /"locations"\s*:\s*\[/.test(head) && !/semanticSegments|timelineObjects/.test(head);
const hasTimeline = () => Object.keys(S.summary || {}).length > 0;
async function oldStart(file) {   // a file is chosen: work out what it adds, and show it on the Data page
  go('#/data'); await sleep(50);
  const pr = () => $('#oldProg');
  try { S.oldPlan = await oldPlan(await file.text(), m => { if (pr()) pr().textContent = m; else toast(m, 0); }); $('#toast').hidden = true; renderData(); setTimeout(() => $('#oldCard')?.scrollIntoView({block: 'start'}), 50); }
  catch (e) { toast('Could not read it: ' + e.message, 8000); }
}
// ---- Your old finance archive (summaries, account exports, salary file), checked against your spreadsheet and given as one file:
// purchases and bills it lacks become purchases; salary, benefits, sales and money from family become income (not spending).
const INC_L = {salary: 'Salary', benefit: 'Benefit', sale: 'Sale', family: 'From family', other: 'Money in'};
async function applyArchive() {
  // a device without the archive file (a restore, a device the rows reached by sync) leaves the rows alone: only a new file or Remove changes them
  if (!S.archive?.recs) return 0;
  const want = new Map();
  for (const r of S.archive?.recs || []) {
    const id = 'arc-' + r.ref, base = {ll: null, llSrc: null, url: '', created: 0, text: '', id, src: 'archive', day: r.date, t: r.date + 'T00:00', allDay: true};
    const From = 'your finance archive · ' + r.file;
    want.set(id, r.inc ? {...base, kind: 'income', title: r.title, inc: r.inc, tags: [], meta: {Amount: Math.abs(r.amount).toFixed(2) + ' SEK', Kind: INC_L[r.inc] || INC_L.other, From}}
      : {...base, kind: 'transaction', title: r.title, tags: r.cat ? [r.cat] : [], meta: {Amount: r.amount.toFixed(2) + ' SEK', ...(r.cat ? {Category: r.cat} : {}), From}});
  }
  let changed = 0;
  for (const it of [...S.items.values()]) if (it.src === 'archive' && !want.has(it.id)) { await dbDel('items', it.id); S.items.delete(it.id); changed++; }
  const add = [...want.values()].filter(it => !S.items.has(it.id));   // what you changed on one that is already here stays
  if (add.length) { await dbPutMany('items', add); for (const it of add) S.items.set(it.id, it); changed += add.length; }
  return changed;
}
async function importArchive(d) {
  const recs = (d.recs || []).filter(r => r.ref && r.date && isFinite(r.amount)); if (!recs.length) throw new Error('no rows in this file');
  const n0 = S.archive?.recs?.length || 0;
  S.archive = {at: Date.now(), src: d.source || '', recs}; await dbPut('meta', S.archive, 'archive'); await loadState();
  const tx = recs.filter(r => !r.inc), inc = recs.filter(r => r.inc), copies = tx.filter(r => S.dupOf?.has('arc-' + r.ref)).length;
  return `Finance archive: ${tx.length.toLocaleString(LANG)} purchases and bills, ${inc.length.toLocaleString(LANG)} payments in${copies ? ` · ${copies} turned out to be copies of purchases you had, counted once` : ''}${n0 ? ' (replaced the earlier archive file)' : ''}`;
}
async function archiveRemove() {   // the rows go here and, by sync, on your other devices; so does the file
  const n = S.archive?.recs?.length || 0;
  for (const it of [...S.items.values()]) if (it.src === 'archive') { await dbDel('items', it.id); S.items.delete(it.id); }
  S.archive = null; await dbPut('meta', {}, 'archive'); await loadState(); return n;
}
function archiveCardHtml() {
  const A = S.archive; if (!A?.recs?.length) return '';
  const tx = A.recs.filter(r => !r.inc), inc = A.recs.filter(r => r.inc), bills = tx.filter(r => r.bill).length, sum = a => a.reduce((t, r) => t + Math.abs(r.amount), 0);
  const buy = tx.filter(r => !r.bill && r.amount > 0), back = tx.filter(r => r.amount < 0);
  const by = k => inc.filter(r => r.inc === k), ds = A.recs.map(r => r.date).sort(), copies = tx.filter(r => S.dupOf?.has('arc-' + r.ref)).length;
  const yr = d => d.slice(0, 4);
  return `<div class="card" id="arcCard"><h3>Finance archive ${yr(ds[0])}–${yr(ds[ds.length - 1])}</h3>
    <p>Added ${esc(fmtDay(new Date(A.at).toISOString().slice(0, 10)))} from your old summaries, account exports and salary file${A.src ? ` (${esc(A.src)})` : ''}: what your spreadsheet did not have.</p>
    <table class="mtable small"><tr><td>Purchases</td><td class="r">${buy.length.toLocaleString(LANG)}</td><td class="r">${fmtMoney(sum(buy))}</td></tr>
      ${back.length ? `<tr><td>Money back from shops</td><td class="r">${back.length.toLocaleString(LANG)}</td><td class="r">${fmtMoney(sum(back))}</td></tr>` : ''}
      <tr><td>Bills and fees</td><td class="r">${bills.toLocaleString(LANG)}</td><td class="r">${fmtMoney(sum(tx.filter(r => r.bill)))}</td></tr>
      ${Object.keys(INC_L).filter(k => by(k).length).map(k => `<tr><td>💰 ${INC_L[k]}</td><td class="r">${by(k).length.toLocaleString(LANG)}</td><td class="r">${fmtMoney(sum(by(k)))}</td></tr>`).join('')}</table>
    <p class="mute"><small>Only yours: rows marked as someone else’s, their accounts and the joint card were left out, and so were transfers between your accounts and cash.${copies ? ` ${copies} turned out to be copies of purchases you already had, and are counted once.` : ''}</small></p>
    <div class="btns"><button id="arcUndo">Remove what it added</button></div></div>`;
}
function oldCardHtml() {
  const P = S.oldPlan, F = S.oldFill;
  if (!P && !F) return '';
  const nf = P ? P.days.reduce((t, x) => t + x.a.filter(a => a.mode === 'FLYING').length, 0) : 0, by = w => P ? P.days.filter(x => x.why === w).length : 0;
  const nT = P ? P.days.filter(x => x.a.some(a => a.mode !== 'FLYING') || x.v.length).length : 0;
  const row = x => `<tr><td><a href="#/day/${x.d}">${esc(fmtDay(x.d, {day: 'numeric', month: 'short', year: 'numeric'}))}</a></td><td>${[
    ...x.a.filter(a => a.mode === 'FLYING').map(a => `✈️ ${fmtKm(a.m)}${a.gap ? ' (time unknown)' : ''}`),
    x.a.filter(a => a.mode !== 'FLYING').length ? `${x.a.filter(a => a.mode !== 'FLYING').length} trip${x.a.filter(a => a.mode !== 'FLYING').length > 1 ? 's' : ''}` : '',
    x.v.length ? `${x.v.length} stop${x.v.length > 1 ? 's' : ''}` : '', x.p.length ? `+${x.p.length} points` : ''].filter(Boolean).join(' · ')}</td><td class="r mute">${x.why === 'missing' ? 'not in your timeline' : x.why === 'travel' ? `${x.km} km, now ${x.curKm}` : x.why === 'thin' ? 'few points now' : ''}</td></tr>`;
  return `<div class="card" id="oldCard"><h3>Older location history</h3>
    ${F ? `<p>Filled in ${esc(fmtDay(new Date(F.at).toISOString().slice(0, 10)))} from an older Google export (${esc(F.file?.first || '')} – ${esc(F.file?.last || '')}): ${F.count?.days || Object.keys(F.days).length} days${F.count?.fly ? `, ${F.count.fly} flights` : ''}. Its trips and flights are marked “from your older Google export”.</p>
      <div class="btns"><button id="oldUndo">Remove what it added</button></div>` : ''}
    ${P ? `<p>${P.n.toLocaleString(LANG)} points, ${esc(fmtDay(P.first, {day: 'numeric', month: 'short', year: 'numeric'}))} – ${esc(fmtDay(P.last, {day: 'numeric', month: 'short', year: 'numeric'}))}. It can fill in, without changing anything you have:</p>
      <ul class="mlist"><li>✈️ <b>${nf} flight${nf === 1 ? '' : 's'}</b> your timeline lacks</li><li>📍 <b>${by('travel')} days</b> with travel your timeline missed (${nT} days get trips or stops in their gaps)</li>
        <li>〰️ <b>${by('thin')} days</b> with few GPS points: a fuller route</li><li>📅 <b>${by('missing')} days</b> your timeline doesn't have</li></ul>
      <p class="mute"><small>Only in the gaps: never over a visit or trip you have. Stops only at places Lifelog knows. Visits, place names and your corrections stay as they are, and everything added can be removed again in one go.${F ? ' Days already filled in are filled again only with what they still lack.' : ''}</small></p>
      <details><summary class="mute"><small>Show the ${P.days.length} days</small></summary><table class="gtab">${P.days.map(row).join('')}</table></details>
      <div class="btns"><button class="primary" id="oldGo">Fill in</button><button id="oldNo">Not now</button></div>` : ''}
    <p id="oldProg" class="mute"></p></div>`;
}

// ---------------------------------------------------------------- photo points (made on your computer by tools/photo_points.py)
// S.pp: {date: [[localTime, lat, lng, accuracy, kind, camera, path], ...]}, never sent anywhere
async function importPhotoPoints(d, onProg) {
  onProg('Reading photo locations…');
  // only your own cameras: a camera with just a few photos is usually someone else's phone (shared or received pictures)
  const camN = {};
  for (const x of d.points) camN[x[6] || ''] = (camN[x[6] || ''] || 0) + 1;
  const own = c => (camN[c || ''] || 0) >= 30, skipped = Object.entries(camN).filter(([c]) => !own(c));
  const by = {};
  for (const [t, off, lat, lng, acc, kind, cam, path] of d.points) {
    if (!t || t < '1990' || !own(cam)) continue;
    (by[t.slice(0, 10)] ||= []).push([t, lat, lng, acc, kind, cam, path, off]);
  }
  for (const a of Object.values(by)) a.sort((x, y) => x[0] < y[0] ? -1 : 1);
  await dbPut('meta', by, 'photoPts');
  S.pp = by; flickrPts(); S.phantoms = null; findPhantoms().catch(console.error);
  const n = Object.values(by).reduce((t, a) => t + a.length, 0), days = Object.keys(by).length, gap = Object.keys(by).filter(x => !S.summary[x]).length;
  return `Added ${n.toLocaleString(LANG)} photo locations on ${days.toLocaleString(LANG)} days, ${gap.toLocaleString(LANG)} of them with no Google Timeline${skipped.length ? `. Left out ${skipped.reduce((t, [, k]) => t + k, 0)} photos from cameras that are probably not yours (${skipped.map(([c, k]) => `${c || 'unknown'}: ${k}`).join(', ')})` : ''}`;
}
function clusterPhotos(pts, date) {          // photos taken close together, in place and time
  const out = [];
  for (const p of pts) {
    const ll = [p[1], p[2]], m = minOfDay(p[0], date), c = out[out.length - 1];
    if (c && m - c.m1 <= 90 && hav(ll, c.ll) <= 250) { c.pts.push(p); c.m1 = m; }
    else out.push({pts: [p], m0: m, m1: m, ll, t0: p[0]});
  }
  for (const c of out) { c.ll = [median(c.pts.map(x => x[1])), median(c.pts.map(x => x[2]))]; c.t1 = c.pts[c.pts.length - 1][0]; }
  return out;
}
function computePpSum() {
  S.ppSum = {};
  S.ppCl = null;
  for (const [d, pts] of Object.entries(S.pp || {})) S.ppSum[d] = {n: pts.filter(x => x[4] !== 'flickr').length, c: clusterPhotos(pts, d).length};   // a Flickr photo is counted as the photo itself
}
function photoStays(date, rec) {
  const pts = S.pp?.[date]; if (!pts?.length) return [];
  const cl = clusterPhotos(pts, date);
  for (const c of cl) {
    c.visit = rec.v.find(v => minOfDay(v.s, date) - 10 <= c.m1 && c.m0 <= minOfDay(v.e, date) + 10);
    c.act = !c.visit && rec.a.find(a => minOfDay(a.s, date) - 5 <= c.m1 && c.m0 <= minOfDay(a.e, date) + 5);
    let near = null;
    for (const q of S.places.values()) { if (q.alias || !q.ll || Math.abs(q.ll[0] - c.ll[0]) > 0.01) continue; const d = hav(q.ll, c.ll); if (d < 150 && (!near || d < near.d)) near = {id: q.id, d}; }
    c.near = near?.id;
  }
  return cl;
}
function photoCheck(v, date) {   // where your photos say you were during a visit
  const p = S.places.get(v.pid); if (!p?.ll) return null;
  const m0 = minOfDay(v.s, date), m1 = minOfDay(v.e, date);
  const pad = m1 - m0 > 40 ? 10 : 0;    // Google's start and end times are often a few minutes off
  const pts = (S.pp?.[date] || []).filter(x => { const m = minOfDay(x[0], date); return m >= m0 + pad && m <= m1 - pad; });
  if (!pts.length) return null;
  // the phone changed time zone that day (travel): its clock and Google's may disagree by hours
  if (new Set((S.pp[date] || []).map(x => x[7]).filter(x => x != null)).size > 1) return null;
  const c = [median(pts.map(x => x[1])), median(pts.map(x => x[2]))], off = hav(c, p.ll);
  const sure = pts.length >= 2 || (pts[0][3] != null && pts[0][3] <= 50);
  return {n: pts.length, off, far: off > 500 && sure, ll: c};
}

// ---------------------------------------------------------------- roads (opt-in): snap trips to the most likely roads
// OSRM map matching on the OpenStreetMap routing servers. Each trip's points are sent once and the
// result is kept in this browser, so a day you've seen never needs the network again.
const SNAP_PROFILE = {IN_PASSENGER_VEHICLE: 'car', IN_VEHICLE: 'car', IN_TAXI: 'car', IN_BUS: 'car', MOTORCYCLING: 'car', DRIVING: 'car',
  CYCLING: 'bike', WALKING: 'foot', RUNNING: 'foot', ON_FOOT: 'foot', HIKING: 'foot'};
const snapKey = a => `snap:${actKey(a)}|${effMode(a)}`;
async function snapTrip(a, pts, date) {
  const prof = SNAP_PROFILE[effMode(a)]; if (!prof) return null;
  let line = [...(a.a ? [{ll: a.a, m: minOfDay(a.s, date)}] : []), ...pts, ...(a.b ? [{ll: a.b, m: minOfDay(a.e, date)}] : [])];
  if (line.length < 2) return null;
  // the public server takes at most 10 points per lookup, so long trips are matched in overlapping pieces
  if (line.length > 37) { const step = (line.length - 1) / 36; line = [...Array(37)].map((_, i) => line[Math.round(i * step)]); }
  const t0 = Date.parse(a.s + ':00Z') / 1000, m0 = minOfDay(a.s, date);
  const ts = line.map((x, i) => Math.round(t0 + (x.m - m0) * 60 + i));      // strictly increasing
  const g = []; let dist = 0, ok = 0, tries = 0;
  for (let i = 0; i < line.length - 1; i += 9) {
    const seg = line.slice(i, i + 10), st = ts.slice(i, i + 10);
    const u = `https://routing.openstreetmap.de/routed-${prof}/match/v1/driving/${seg.map(x => x.ll[1].toFixed(5) + ',' + x.ll[0].toFixed(5)).join(';')}` +
      `?overview=full&geometries=geojson&gaps=ignore&tidy=true&timestamps=${st.join(';')}&radiuses=${seg.map(() => 40).join(';')}`;
    let j = null;
    for (; !j && tries < 3; tries++) {
      try { const r = await fetch(u, {signal: AbortSignal.timeout(30000)}); if (r.status === 429) { await sleep(5000); continue; } j = await r.json(); }
      catch (e) { await sleep(2000); }
    }
    if (j?.code === 'Ok' && j.matchings?.length) {
      ok++; dist += j.matchings.reduce((t, m) => t + m.distance, 0);
      for (const m of j.matchings) for (const c of m.geometry.coordinates) g.push([+c[1].toFixed(5), +c[0].toFixed(5)]);
    } else for (const x of seg) g.push(x.ll);          // this piece couldn't be matched: keep its GPS points
    await sleep(1000);
  }
  const want = effDist(a);
  let out = {fail: 1};
  // a wildly different length means the match went wrong: keep the GPS line instead
  if (ok && g.length >= 2 && (!want || (dist > want * 0.5 && dist < want * 1.8))) out = {g, dist: Math.round(dist), prof};
  await dbPut('meta', out, snapKey(a));
  return out;
}
let snapBusy = false;
async function snapDay(date, rec, todo) {
  if (snapBusy) return; snapBusy = true;
  try {
    for (const [i, [a, pts]] of todo.entries()) {
      if (S.day !== date) break;
      toast(`Finding roads · trip ${i + 1} of ${todo.length}…`);
      await snapTrip(a, pts, date);
      if (S.day === date && i < todo.length - 1) { snapBusy = 'redraw'; renderDay(date); snapBusy = true; }
    }
  } catch (e) { console.warn('snap', e); }
  snapBusy = false;
  if (S.day === date && $('#v-day').classList.contains('on')) renderDay(date);
}

// ---------------------------------------------------------------- weather (Open-Meteo, opt-in)
const WX = {0: ['☀️', 'Clear'], 1: ['🌤', 'Mostly clear'], 2: ['⛅', 'Partly cloudy'], 3: ['☁️', 'Overcast'], 45: ['🌫', 'Fog'], 48: ['🌫', 'Freezing fog'],
  51: ['🌦', 'Light drizzle'], 53: ['🌦', 'Drizzle'], 55: ['🌦', 'Heavy drizzle'], 56: ['🌧', 'Freezing drizzle'], 57: ['🌧', 'Freezing drizzle'],
  61: ['🌧', 'Light rain'], 63: ['🌧', 'Rain'], 65: ['🌧', 'Heavy rain'], 66: ['🌧', 'Freezing rain'], 67: ['🌧', 'Freezing rain'],
  71: ['🌨', 'Light snow'], 73: ['🌨', 'Snow'], 75: ['❄️', 'Heavy snow'], 77: ['🌨', 'Snow grains'], 80: ['🌦', 'Showers'], 81: ['🌧', 'Showers'],
  82: ['⛈', 'Heavy showers'], 85: ['🌨', 'Snow showers'], 86: ['❄️', 'Heavy snow showers'], 95: ['⛈', 'Thunderstorm'], 96: ['⛈', 'Thunderstorm with hail'], 99: ['⛈', 'Thunderstorm with hail']};
const wxIcon = c => (WX[c] || ['·'])[0], wxLabel = c => (WX[c] || [, ''])[1];
// locations are rounded to 0.2° squares (about 20 × 10 km here) before anything is sent
const CELL = 0.2;
const cellOf = ll => `${(Math.round(ll[0] / CELL) * CELL).toFixed(1)},${(Math.round(ll[1] / CELL) * CELL).toFixed(1)}`;
const cellLL = c => c.split(',').map(Number);
function dayCellMinutes(rec) {      // minutes spent in each square that day
  const m = new Map();
  for (const v of rec.v) {
    const p = S.places.get(resolvePid(v)); if (!p?.ll) continue;
    const min = minOfDay(v.e, rec.date) - minOfDay(v.s, rec.date); if (min <= 0) continue;
    const c = cellOf(p.ll); m.set(c, (m.get(c) || 0) + min);
  }
  return m;
}
async function planWeather() {
  const last = addDays(todayStr(), -6), need = new Map(), dayCells = {};
  for (const rec of await dbAll('days')) {
    if (rec.date > last) continue;
    const arr = [...dayCellMinutes(rec)].sort((a, b) => b[1] - a[1]); if (!arr.length) continue;
    dayCells[rec.date] = arr.filter(([, min], i) => i === 0 || min >= 60).map(([c]) => c);
    for (const c of dayCells[rec.date]) { if (!need.has(c)) need.set(c, new Set()); need.get(c).add(rec.date); }
  }
  const reqs = [];
  for (const [cell, set] of need) {
    const byYear = new Map();
    for (const d of set) { const y = d.slice(0, 4); if (!byYear.has(y)) byYear.set(y, []); byYear.get(y).push(d); }
    for (const [y, ds] of byYear) {
      const doc = await dbGet('meta', `wx:${cell}:${y}`);
      const miss = ds.filter(d => !doc?.d?.[d]).sort(); if (!miss.length) continue;
      if (set.size > 60) { reqs.push({cell, s: y + '-01-01', e: (y + '-12-31') < last ? y + '-12-31' : last}); continue; }   // whole year: hides which days
      let run = null;
      for (const d of miss) {
        if (run && minsBetween(run.e + 'T00:00', d + 'T00:00') <= 3 * 1440) run.e = d;
        else { run = {cell, s: d, e: d}; reqs.push(run); }
      }
    }
  }
  return {reqs, dayCells, cells: need.size};
}
async function fetchWeather(plan, onProg) {
  const {reqs} = plan;
  for (let i = 0; i < reqs.length; i++) {
    const r = reqs[i], [lat, lng] = r.cell.split(',');
    const u = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${r.s}&end_date=${r.e}` +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,wind_speed_10m_max,sunshine_duration,sunrise,sunset' +
      '&hourly=temperature_2m,precipitation,weather_code&timezone=auto&wind_speed_unit=ms';
    let res = await fetch(u);
    for (let tries = 0; res.status === 429 && tries < 8; tries++) { onProg(`Open-Meteo's free service needs a short break (${i} of ${reqs.length} done), continuing in a minute…`); await sleep(65000); res = await fetch(u); }
    if (!res.ok) throw new Error('Open-Meteo answered ' + res.status);
    const j = await res.json(), docs = new Map();
    const doc = async y => { if (!docs.has(y)) docs.set(y, (await dbGet('meta', `wx:${r.cell}:${y}`)) || {d: {}, h: {}}); return docs.get(y); };
    const Dy = j.daily;
    for (let k = 0; k < Dy.time.length; k++) {
      if (Dy.temperature_2m_max[k] == null) continue;
      (await doc(Dy.time[k].slice(0, 4))).d[Dy.time[k]] = [Dy.temperature_2m_max[k], Dy.temperature_2m_min[k], Dy.precipitation_sum[k], Dy.snowfall_sum[k],
        Dy.wind_speed_10m_max[k], Dy.weather_code[k], Dy.sunshine_duration[k], (Dy.sunrise[k] || '').slice(11, 16), (Dy.sunset[k] || '').slice(11, 16)];
    }
    const H = j.hourly;
    for (let k = 0; k < H.time.length; k++) {
      if (H.temperature_2m[k] == null) continue;
      const date = H.time[k].slice(0, 10), hh = +H.time[k].slice(11, 13), dc = await doc(date.slice(0, 4));
      const a = dc.h[date] || (dc.h[date] = [[], [], []]);
      a[0][hh] = H.temperature_2m[k]; a[1][hh] = H.precipitation[k]; a[2][hh] = H.weather_code[k];
    }
    for (const [y, dc] of docs) await dbPut('meta', dc, `wx:${r.cell}:${y}`);
    onProg(`Fetched ${i + 1} of ${reqs.length}…`);
    // Open-Meteo counts long requests as several calls (about 1.2 per 2 weeks here); stay well under 600 a minute
    const days = minsBetween(r.s + 'T00:00', r.e + 'T00:00') / 1440 + 1;
    await sleep(Math.max(350, 1.2 * Math.max(1, days / 14) * 160));
  }
  await buildWxDays(plan.dayCells);
}
async function buildWxDays(dayCells) {
  const out = {}, cache = new Map();
  const get = async (c, y) => { const k = c + ':' + y; if (!cache.has(k)) cache.set(k, await dbGet('meta', 'wx:' + k)); return cache.get(k); };
  for (const [date, cells] of Object.entries(dayCells)) {
    const row = (await get(cells[0], date.slice(0, 4)))?.d?.[date];
    if (row) out[date] = {c: cells, d: row};
  }
  S.wxDays = out; await dbPut('meta', out, 'wxDays');
}
async function updateWeatherQuietly() {
  if (!S.settings.wx || S.wxBusy) return;
  S.wxBusy = true;
  try { const plan = await planWeather(); if (plan.reqs.length && plan.reqs.length <= 30) await fetchWeather(plan, () => {}); }
  catch (e) { console.warn('weather update', e); } finally { S.wxBusy = false; }
}
// sunrise/sunset on the device (NOAA formula) for days without fetched weather
function sunTimes(date, lat, lng) {
  const rad = Math.PI / 180, d = new Date(date + 'T12:00:00Z'), n = Math.floor((d - Date.UTC(2000, 0, 1, 12)) / 864e5);
  const Js = n - lng / 360, M = (357.5291 + 0.98560028 * Js) % 360, C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const lam = (M + C + 180 + 102.9372) % 360, Jt = Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lam * rad);
  const dec = Math.asin(Math.sin(lam * rad) * Math.sin(23.44 * rad));
  const cosw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  if (cosw < -1 || cosw > 1) return null;      // midnight sun or polar night
  const w = Math.acos(cosw) / rad / 360, noon = Date.UTC(2000, 0, 1, 12) + Jt * 864e5;
  return [noon - w * 864e5, noon + w * 864e5];
}
function sunLocal(date, ll) {
  const off = -new Date(date + 'T12:00').getTimezoneOffset();          // this device's time zone that day
  if (Math.abs(ll[1] - off / 4) > 25) return null;                        // too far away to trust the device's zone
  const t = sunTimes(date, ll[0], ll[1]); if (!t) return null;
  return t.map(ms => new Date(ms + off * 6e4).toISOString().slice(11, 16));
}
const tempColor = t => t <= -10 ? '#2c4f8f' : t <= -5 ? '#3f74c0' : t <= 0 ? '#7fa9df' : t <= 5 ? '#c5d9ee' : t <= 10 ? '#f3e3b5' : t <= 15 ? '#f2c27b' : t <= 20 ? '#ec9550' : t <= 25 ? '#e0662f' : '#c43c22';

// ---- Places at the wrong spot: Google's coordinates for a place id can be wrong (a business
// moved, closed, or its id now points elsewhere). Found by comparing with your phone's own GPS.
const median = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
async function findPhantoms() {
  const acc = new Map();
  for (const d of await dbAll('days')) for (const v of d.v) {
    const p = S.places.get(v.pid); if (!p?.ll || p.llGoogle || p.phOk) continue;
    const m0 = minOfDay(v.s, d.date), m1 = minOfDay(v.e, d.date);
    const ph = (S.pp?.[d.date] || []).filter(x => { const m = minOfDay(x[0], d.date); return m >= m0 && m <= m1; });
    const pts = ph.length ? [] : d.p.filter(x => x[2] >= m0 - 5 && x[2] <= m1 + 5); if (!ph.length && pts.length < 3) continue;
    const c = ph.length ? [median(ph.map(x => x[1])), median(ph.map(x => x[2]))] : [median(pts.map(x => x[0])), median(pts.map(x => x[1]))];
    let a = acc.get(v.pid); if (!a) acc.set(v.pid, a = {n: 0, far: [], days: [], ph: 0});
    a.n++; if (ph.length) a.ph++; if (hav(c, p.ll) > 1000) { a.far.push(c); a.days.push(d.date); }
  }
  const out = [];
  for (const [pid, a] of acc) {
    if (a.n < 3 || a.far.length / a.n < 0.7) continue;
    const ll = [median(a.far.map(c => c[0])), median(a.far.map(c => c[1]))];
    if (median(a.far.map(c => hav(c, ll))) > 400) continue;     // scattered: drift, not a moved place
    const p = S.places.get(pid), days = [...new Set(a.days)].sort();
    // what you paid for on those days hints at the real name
    const shops = new Map();
    const NOT_A_PLACE = /bil|kollektivtrafik|telefoni|bostad|internet|tv\/|bredband|fack|bank|försäkring|övrigt/i;
    for (const day of days) for (const t of new Set((S.byDay.get(day) || []).filter(i => i.kind === 'transaction' && !i.pid && !/taxi|parker|easypark|betala p/i.test(i.title) && !(i.tags || []).some(t => NOT_A_PLACE.test(t))).map(i => i.title))) shops.set(t, (shops.get(t) || 0) + 1);
    const top = [...shops].sort((x, y) => y[1] - x[1])[0];
    const shop = top && top[1] >= Math.max(3, days.length * 0.4) ? {title: top[0], days: top[1],
      food: [...S.items.values()].some(i => i.kind === 'transaction' && i.title === top[0] && (i.tags || []).some(t => /lunch|restaurang/i.test(t)))} : null;
    let near = null;
    for (const q of S.places.values()) { if (q.alias || q.id === pid || (q.en ?? q.n ?? 0) < 5) continue; const d = hav(q.ll, ll); if (d < 400 && (!near || d < near.d)) near = {id: q.id, d}; }
    out.push({pid, n: a.n, far: a.far.length, ll, off: hav(ll, p.ll), days, shop, near, photos: a.ph});
  }
  S.phantoms = out.sort((x, y) => y.far - x.far);
  S.phantomIds = new Set(out.map(x => x.pid));
  return S.phantoms;
}
async function movePlace(ph, name) {
  const p = S.places.get(ph.pid);
  p.llGoogle = p.ll; p.ll = ph.ll; if (p.g) { p.gGoogle = p.g; delete p.g; }
  if (name) p.name = name;
  if (ph.shop && name === ph.shop.title && ph.shop.food && !p.cat) p.cat = 'restaurant';
  await dbPut('places', p);
  // purchases at this shop on those days become part of the visits
  let n = 0;
  if (ph.shop && name === ph.shop.title) {
    for (const it of S.items.values()) {
      if (it.kind !== 'transaction' || it.pid || it.link === 'none' || it.title !== ph.shop.title || !ph.days.includes(it.day)) continue;
      const rec = await dbGet('days', it.day); if (!rec || !dayVisitsOf(rec).some(v => v.pid === p.id && visitFitsTx(it, v))) continue;
      linkItem(it, p.id, 'auto', dayVisitsOf(rec)); it.linkWhy = 'same shop as your visits here'; await dbPut('items', it); n++;
      S.shopFix[itemShopKey(it)] = p.id;
    }
    await dbPut('meta', S.shopFix, 'shopFix');
  }
  computeEff(); indexItems(); S.phantoms = null; S.phantomIds?.delete(p.id);
  return n;
}
async function unmovePlace(p) {
  p.ll = p.llGoogle; delete p.llGoogle; if (p.gGoogle) { p.g = p.gGoogle; delete p.gGoogle; }
  await dbPut('places', p); computeEff(); S.phantoms = null;
}

function mergeSuggestions() {
  const roots = [...S.places.values()].filter(p => !p.alias && p.en > 0);
  const out = [];
  for (const p of roots) {
    if (p.keep || p.name || p.cat || p.en > 3 || FOOD.has(placeCat(p))) continue;
    let best = null;
    for (const q of roots) {
      if (q === p || q.en < Math.max(5, 4 * p.en)) continue;
      const d = hav(p.ll, q.ll); if (d > 250) continue;
      if (!best || q.en / (1 + d / 100) > best.q.en / (1 + best.d / 100)) best = {q, d};
    }
    if (best) out.push({p, ...best});
  }
  return out.sort((a, b) => b.q.en - a.q.en || a.d - b.d);
}
async function renderCleanup() {
  const el = $('#v-cleanup');
  if (!S.phantoms) { el.innerHTML = '<p class="mute">Checking places against your GPS…</p>'; await findPhantoms(); }
  const phs = S.phantoms;
  const sug = mergeSuggestions(), lim = S.cuLimit || 100;
  const merged = [...S.places.values()].filter(p => p.alias).length, vfix = Object.keys(S.visitFix).length;
  el.innerHTML = `<p><a href="#/places">← Places</a></p><h2>Clean up places</h2>
    ${phs.length ? `<h3>Places at the wrong spot</h3>
    <p class="mute">Google put these visits at a place where your phone wasn't: every time, your GPS was in one other spot. This happens when a business moves or closes and its Google place now points somewhere else. Moving the place puts its visits where you really were.</p>
    <ol class="feed" id="cuPh">${phs.map((x, i) => `<li class="rev" data-i="${i}"><span class="ic">⚠️</span><div class="bd">
      <b>${esc(placeName(x.pid))}</b> <span class="mute"><small>· ${x.n} visits, ${x.days[0].slice(0, 4)}${x.days.at(-1).slice(0, 4) !== x.days[0].slice(0, 4) ? '–' + x.days.at(-1).slice(0, 4) : ''}</small></span>
      <div class="sub">Your phone was ${fmtKm(x.off)} away in ${x.far} of ${x.n} visits${x.photos ? ` (photos taken on ${x.photos} of the visits)` : ''}${x.near ? `, ${fmtKm(x.near.d)} from ${esc(placeName(x.near.id))}` : ''} · <a href="#/day/${x.days.at(-1)}">see a day</a></div>
      ${x.shop ? `<div class="sub">💳 You paid at <b>${esc(x.shop.title)}</b> on ${x.shop.days} of these days.</div>` : ''}
      <div class="form" style="margin-top:.35em"><label>Real name</label><input data-name value="${esc(x.shop?.title || '')}" placeholder="Name of the place you were at (optional)"></div>
      <div class="btns" style="margin-top:.35em"><button class="primary" data-act="move">Move to where I was</button><button data-act="ok">Google is right</button></div></div></li>`).join('')}</ol>
    <h3>Drift</h3>` : ''}
    <p class="mute">${sug.length ? `${sug.length} rarely visited spots lie within 250 m of a place you visit often. They are probably GPS drift. Merging one moves its visits to the real place: they stay in your timeline, but not at that spot on the map.` : 'No suggestions right now.'}
    ${merged || vfix ? ` You have merged ${merged} place${merged === 1 ? '' : 's'}${vfix ? ` and reassigned ${vfix} single visit${vfix === 1 ? '' : 's'}` : ''}; open the target place to undo.` : ''}</p>
    ${sug.length ? `<div class="btns" style="margin-bottom:1em"><button id="cuAll">Merge all ${sug.length}</button></div>` : ''}
    <ol class="feed">${sug.slice(0, lim).map(x => `<li class="rev" data-p="${esc(x.p.id)}"><span class="ic">${placeIcon(x.p.id)}</span><div class="bd">
      <b>${esc(placeName(x.p.id))}</b> <span class="mute"><small>· ${x.p.en} visit${x.p.en > 1 ? 's' : ''}, last <a href="#/day/${x.p.edays[x.p.edays.length - 1]}">${x.p.edays[x.p.edays.length - 1]}</a></small></span>
      <div class="sub">→ probably ${placeIcon(x.q.id)} <b>${esc(placeName(x.q.id))}</b> · ${x.q.en.toLocaleString(LANG)} visits · ${fmtKm(x.d)} away</div>
      <div class="btns" style="margin-top:.35em"><button class="primary" data-act="merge" data-q="${esc(x.q.id)}">Merge into ${esc(placeName(x.q.id))}</button><button data-act="keep">Keep separate</button><button data-act="open">Details…</button></div></div></li>`).join('')}</ol>
    ${sug.length > lim ? `<p><button id="cuMore">Show more (${sug.length - lim} left)</button></p>` : ''}`;
  const all = $('#cuAll', el);
  if (all) all.onclick = async () => {
    if (!confirm(`Merge ${sug.length} spots into the nearby place suggested for each? You can undo each one from the target place.`)) return;
    for (const x of sug) { x.p.alias = x.q.id; await dbPut('places', x.p); }
    computeEff(); await recomputeSummaries(); toast(`Merged ${sug.length} spots`); renderCleanup();
  };
  const more = $('#cuMore', el); if (more) more.onclick = () => { S.cuLimit = lim + 200; renderCleanup(); };
  const phl = $('#cuPh', el);
  if (phl) phl.onclick = async e => {
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const li = btn.closest('li[data-i]'), x = phs[+li.dataset.i], p = S.places.get(x.pid), was = placeName(x.pid);
    btn.disabled = true;
    if (btn.dataset.act === 'move') {
      const n = await movePlace(x, $('[data-name]', li).value.trim());
      await recomputeSummaries(x.days);
      li.querySelector('.btns').innerHTML = `<small class="mute">Moved “${esc(was)}” to where you were${n ? ` · ${n} purchases joined the visits` : ''} · undo from the place</small>`;
    } else { p.phOk = true; await dbPut('places', p); S.phantomIds?.delete(p.id); li.querySelector('.btns').innerHTML = '<small class="mute">Kept</small>'; }
    li.style.opacity = .5; $('[data-name]', li)?.closest('.form')?.remove();
  };
  const sugList = [...el.querySelectorAll('ol.feed')].find(o => o.id !== 'cuPh');
  if (sugList) sugList.onclick = async e => {
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const li = btn.closest('li[data-p]'), p = S.places.get(li.dataset.p);
    if (btn.dataset.act === 'open') return openPlace(p.id);
    if (btn.dataset.act === 'merge') await mergePlace(p.id, btn.dataset.q);
    else { p.keep = true; await dbPut('places', p); }
    li.style.opacity = .35; li.querySelector('.btns').innerHTML = `<small class="mute">${btn.dataset.act === 'merge' ? 'Merged' : 'Kept separate'}</small>`;
  };
}

// ---------------------------------------------------------------- places view
let pMap, pLayer, phLayer;
// ---- Places page: grouped by theme, then kind; the chips filter the map too; map and list select each other
const PTHEMES = ['food', 'grocery', 'shop', 'culture', 'nature', 'travel', 'service', 'people', 'homework', 'otherk', '-'];
const PTHEME_L = {...VG_STYLE_L, service: 'Services', people: 'People', homework: 'Home and work', otherk: 'Other kinds', '-': 'No category'};
const pThemeOf = p => { const c = placeCat(p); return isWorkPlace(p) || c === 'home' || c === 'work' ? 'homework' : !c ? '-' : VGROUP_OF[c] || 'otherk'; };
const pKindOf = p => isWorkPlace(p) ? 'work' : placeCat(p) || '-';
const PS = {marks: new Map(), sel: null, linking: false, lq: ''};
// spots with the same name close together: probably one place Google split up
function pSameNear(list) {
  const by = new Map(), out = new Map();
  for (const p of list) { if (!p.ll || !(p.name || p.g?.name)) continue; const k = placeName(p.id).toLowerCase(); if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
  for (const ps of by.values()) if (ps.length > 1) for (const p of ps) {
    const q = ps.filter(o => o !== p).map(o => [o, hav(o.ll, p.ll)]).filter(([, m]) => m <= 150).sort((a, b) => a[1] - b[1])[0];
    if (q) out.set(p.id, {q: q[0], m: Math.round(q[1])});
  }
  return out;
}
function pLinkCands(p) {
  const q = PS.lq.trim().toLowerCase(), nm0 = placeName(p.id).toLowerCase();
  return [...S.places.values()].filter(o => o !== p && !o.alias && o.ll && rootOf(o.id) !== p.id && (q ? placeName(o.id).toLowerCase().includes(q) : hav(o.ll, p.ll) <= 400))
    .map(o => ({o, m: hav(o.ll, p.ll), same: placeName(o.id).toLowerCase() === nm0}))
    .sort((a, b) => (b.same - a.same) || a.m - b.m).slice(0, 8);
}
const fmtM = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km';
function pRowHtml(p, near) {
  const sub = esc(placeSub(p.id)) + (p.edays?.length ? ' · last ' + p.edays[p.edays.length - 1] : ''), merged = mergedInto(p.id);
  if (PS.sel !== p.id) return `<li data-pid="${esc(p.id)}"><span>${placeIcon(p.id)} ${esc(placeName(p.id))}<br><small class="mute">${merged.length ? `${merged.length + 1} spots linked · ` : ''}${sub}${near ? ` · <a href="#" class="plnear" data-pid="${esc(p.id)}">same name ${near.m} m away: link?</a>` : ''}</small></span><span class="mute">${p.en}</span></li>`;
  const cands = PS.linking ? pLinkCands(p) : [];
  return `<li data-pid="${esc(p.id)}" class="sel"><div class="prow">
    <div class="prt"><span>${placeIcon(p.id)}</span><input class="plname" value="${esc(p.name || placeName(p.id))}" aria-label="Name"><span class="mute">${p.en}</span></div>
    <small class="mute">${merged.length ? `Linked: ${merged.length + 1} spots count as one · ` : ''}${sub}</small>
    <div class="btns"><button data-pa="open">Open place</button><button data-pa="link" class="${PS.linking ? 'on' : ''}">Link a spot…</button></div>
    ${merged.length ? `<div class="plinks">${merged.map(q => `<div><small>${esc(placeName(q.id))} · ${fmtM(hav(q.ll, p.ll))} away · ${q.n || 0} visit${q.n === 1 ? '' : 's'}</small> <button class="link" data-unlink="${esc(q.id)}"><small>Unlink</small></button></div>`).join('')}</div>` : ''}
    ${PS.linking ? `<div class="plinks"><input type="search" class="plq" placeholder="Search by name, or pick one nearby" value="${esc(PS.lq)}">
      ${cands.map(({o, m, same}) => `<div><small>${placeIcon(o.id)} ${esc(placeName(o.id))} · ${fmtM(m)}${same ? ' · same name' : ''} · ${o.en || 0} visit${o.en === 1 ? '' : 's'}</small> <button data-linkto="${esc(o.id)}"><small>Link</small></button></div>`).join('') || '<small class="mute">Nothing nearby. Search by name.</small>'}
      <small class="mute">A linked spot's visits count here, and it shows under this name everywhere.</small></div>` : ''}
  </div></li>`;
}
function renderPlaces() {
  if (!pMap) { pMap = L.map('pMap', {preferCanvas: true}); tiles().addTo(pMap); pLayer = L.layerGroup().addTo(pMap); phLayer = L.layerGroup().addTo(pMap); }
  setTimeout(() => pMap.invalidateSize(), 0);
  const all = [...S.places.values()].filter(p => !p.alias && p.en && p.ll);
  if (PS.sel && !all.some(p => p.id === PS.sel)) PS.sel = null;
  const sugg = mergeSuggestions().length, nph = S.phantomIds?.size || 0;
  const hasPh = Object.keys(S.pp || {}).length > 0, phOn = hasPh && S.settings.ppMap;
  $('#pTools').innerHTML = `<a href="#/placeshops"><button>🏪 Place your shops</button></a><a href="#/cleanup"><button>🧹 Clean up places${sugg || nph ? ` (${[nph ? nph + ' at the wrong spot' : '', sugg ? sugg + ' suggestions' : ''].filter(Boolean).join(', ')})` : ''}</button></a>`
    + (hasPh ? ` <button id="pPh" class="${phOn ? 'on' : ''}" title="Show where your photos were taken: one purple dot for each group of photos taken close together">📷 Photos${phOn ? ' · on' : ''}</button>` : '');
  if (hasPh) $('#pPh').onclick = async () => { S.settings.ppMap = !S.settings.ppMap; await dbPut('meta', S.settings, 'settings'); renderPlaces(); };
  // themes, then the kinds of the chosen theme
  const th = {}; for (const p of all) { const t = pThemeOf(p); th[t] = (th[t] || 0) + 1; }
  if (S.pTheme && !th[S.pTheme]) S.pTheme = '';
  const kinds = {}; if (S.pTheme) for (const p of all) if (pThemeOf(p) === S.pTheme) { const k = pKindOf(p); kinds[k] = (kinds[k] || 0) + (p.en || 0); }
  if (S.pCat && !kinds[S.pCat]) S.pCat = '';
  const kn = k => k === '-' ? 'No category' : cat(k).l, ki = k => k === '-' ? '' : cat(k).i + ' ';
  $('#pCats').innerHTML = `<div><button data-t="" class="${!S.pTheme ? 'on' : ''}">All <small>${all.length}</small></button>` + PTHEMES.filter(t => th[t])
    .map(t => `<button data-t="${t}" class="${S.pTheme === t ? 'on' : ''}">${esc(PTHEME_L[t])} <small>${th[t]}</small></button>`).join('') + '</div>'
    + (S.pTheme && Object.keys(kinds).length > 1 ? `<div class="pkinds"><button data-k="" class="${!S.pCat ? 'on' : ''}">All ${esc(PTHEME_L[S.pTheme].toLowerCase())}</button>` + Object.entries(kinds).sort((a, b) => b[1] - a[1])
      .map(([k]) => `<button data-k="${esc(k)}" class="${S.pCat === k ? 'on' : ''}">${ki(k)}${esc(kn(k))} <small>${all.filter(p => pThemeOf(p) === S.pTheme && pKindOf(p) === k).length}</small></button>`).join('') + '</div>' : '');
  $('#pCats').onclick = e => { const bt = e.target.closest('button'); if (!bt) return;
    if (bt.dataset.t !== undefined) { S.pTheme = bt.dataset.t; S.pCat = ''; } else S.pCat = bt.dataset.k; PS.fit = true; renderPlaces(); };
  // order: theme, then kind (most visited kind first), then visits
  const kindTot = {}; for (const p of all) { const k = pKindOf(p); kindTot[k] = (kindTot[k] || 0) + (p.en || 0); }
  const tIdx = Object.fromEntries(PTHEMES.map((t, i) => [t, i]));
  all.sort((a, b) => (tIdx[pThemeOf(a)] - tIdx[pThemeOf(b)]) || (pKindOf(a) === pKindOf(b) ? 0 : (kindTot[pKindOf(b)] - kindTot[pKindOf(a)]) || (pKindOf(a) < pKindOf(b) ? -1 : 1)) || b.en - a.en);
  const near = pSameNear(all);
  const max = Math.max(1, ...all.map(p => p.en));
  const shownOf = () => { const q = $('#pFilter').value.toLowerCase();
    return all.filter(p => (!S.pTheme || pThemeOf(p) === S.pTheme) && (!S.pCat || pKindOf(p) === S.pCat) && (!q || (placeName(p.id) + ' ' + placeSub(p.id) + ' ' + (p.g?.display || '')).toLowerCase().includes(q))); };
  const style = p => p.id === PS.sel ? {radius: 4 + 12 * Math.sqrt(p.en / max), weight: 3, color: '#fff', fillColor: '#ea580c', fillOpacity: 1}
    : {radius: 3 + 12 * Math.sqrt(p.en / max), weight: 1, color: '#075e55', fillColor: '#14b8a6', fillOpacity: .55};
  const drawMap = shown => {
    pLayer.clearLayers(); PS.marks.clear();
    for (const p of shown) { const m = L.circleMarker(p.ll, style(p)).bindTooltip(`${esc(placeName(p.id))} · ${p.en} visits`).on('click', () => select(p.id, true)).addTo(pLayer); PS.marks.set(p.id, m); }
    PS.marks.get(PS.sel)?.bringToFront();
    if (shown.length && (PS.fit || !pMap._fitted)) { pMap.fitBounds(L.latLngBounds(shown.map(p => p.ll)).pad(0.05), {maxZoom: 15}); pMap._fitted = true; }
    if (!shown.length && !pMap._fitted) pMap.setView([30, 0], 2);
    PS.fit = false;
  };
  const drawList = shown => {
    let h = '', lastT = '', lastK = '', n = 0;
    for (const p of shown) {
      if (n++ >= 600 && p.id !== PS.sel) continue;
      const t = pThemeOf(p), k = pKindOf(p);
      if (!S.pTheme && t !== lastT) { h += `<li class="pth">${esc(PTHEME_L[t])}</li>`; lastK = ''; }
      if (k !== lastK && t !== '-' && !S.pCat) h += `<li class="pkh">${ki(k)}${esc(kn(k))}</li>`;
      lastT = t; lastK = k; h += pRowHtml(p, near.get(p.id));
    }
    if (shown.length > 600) h += `<li class="empty">${shown.length - 600} more: filter or choose a kind to see them</li>`;
    $('#pList').innerHTML = h || '<li class="empty">No places match</li>';
    const inp = $('#pList .plname');
    if (inp) {
      const save = async () => { const p = S.places.get(PS.sel), v = inp.value.trim(); if (!p || v === placeName(p.id) || (!v && !p.name)) return;
        p.name = v || undefined; await dbPut('places', p); nameCatCache.clear(); computeEff(); toast(v ? `Renamed to ${v}` : 'Name removed'); PS.marks.get(p.id)?.setTooltipContent(`${esc(placeName(p.id))} · ${p.en} visits`); };
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } if (e.key === 'Escape') { inp.value = placeName(PS.sel); inp.blur(); } };
      inp.onchange = save;
    }
    const lq = $('#pList .plq'); if (lq) { lq.oninput = () => { PS.lq = lq.value; const p = S.places.get(PS.sel); const li = lq.closest('li'); li.outerHTML = pRowHtml(p, near.get(p.id)); drawList(shownOf()); const l2 = $('#pList .plq'); l2.focus(); l2.setSelectionRange(l2.value.length, l2.value.length); }; }
  };
  const select = (pid, fromMap) => {
    const prev = PS.sel; PS.sel = pid; PS.linking = false; PS.lq = '';
    for (const id of [prev, pid]) { const m = PS.marks.get(id), p = S.places.get(id); if (m && p) m.setStyle(style(p)); }
    PS.marks.get(pid)?.bringToFront();
    drawList(shownOf());
    const li = $(`#pList li[data-pid="${CSS.escape(pid)}"]`); li?.scrollIntoView({block: 'nearest', behavior: fromMap ? 'smooth' : 'auto'});
    const p = S.places.get(pid); if (!fromMap && p) pMap.setView(p.ll, Math.max(pMap.getZoom(), 15));
  };
  PS.select = select;
  // your photos, one purple dot per group: a click selects the place you were at that day, nearest the photos
  phLayer.clearLayers();
  if (phOn) {
    if (!S.ppCl) { S.ppCl = []; for (const [d, pts] of Object.entries(S.pp)) for (const c of clusterPhotos(pts, d)) S.ppCl.push({d, ll: c.ll, n: c.pts.length}); }
    for (const c of S.ppCl) L.circleMarker(c.ll, {radius: 2.5 + Math.min(4, Math.sqrt(c.n) / 2), weight: .8, color: '#fff', opacity: .7, fillColor: '#a855f7', fillOpacity: .85})
      .bindTooltip(`📷 ${c.n} photo${c.n > 1 ? 's' : ''} · ${esc(fmtDay(c.d, {day: 'numeric', month: 'short', year: 'numeric'}))}`)
      .on('click', () => {
        const p = all.filter(o => o.edays?.includes(c.d)).map(o => [o, hav(o.ll, c.ll)]).filter(([, m]) => m <= 1000).sort((a, b) => a[1] - b[1])[0]?.[0];
        const html = `📷 ${c.n} photo${c.n > 1 ? 's' : ''} · ${esc(fmtDay(c.d, {day: 'numeric', month: 'short', year: 'numeric'}))}${p ? `<br><small>at ${esc(placeName(p.id))}</small>` : ''}<br><a href="#/day/${c.d}">Open the day →</a>`;
        if (p && !shownOf().includes(p)) { S.pTheme = S.pCat = ''; $('#pFilter').value = ''; PS.sel = p.id; PS.linking = false; renderPlaces(); }
        else if (p) select(p.id, true);
        L.popup().setLatLng(c.ll).setContent(html).openOn(pMap);
      })
      .addTo(phLayer);
  }
  const redraw = () => { const s = shownOf(); drawMap(s); drawList(s); };
  $('#pFilter').oninput = () => { PS.fit = true; redraw(); };
  $('#pList').onclick = async e => {
    const nr = e.target.closest('a.plnear'); if (nr) { e.preventDefault(); select(nr.dataset.pid); PS.linking = true; PS.lq = ''; drawList(shownOf()); return; }
    if (e.target.closest('input')) return;
    const li = e.target.closest('li[data-pid]'); if (!li) return;
    const pid = li.dataset.pid, a = e.target.closest('button');
    if (!a) return pid === PS.sel ? null : select(pid);
    if (a.dataset.pa === 'open') return openPlace(pid);
    if (a.dataset.pa === 'link') { PS.linking = !PS.linking; PS.lq = ''; drawList(shownOf()); return; }
    if (a.dataset.linkto) { const o = S.places.get(a.dataset.linkto); a.disabled = true; await mergePlace(o.id, pid); toast(`${placeName(o.id)} linked to ${placeName(pid)}`); PS.linking = false; return renderPlaces(); }
    if (a.dataset.unlink) { a.disabled = true; await mergePlace(a.dataset.unlink, null); toast(`${placeName(a.dataset.unlink)} unlinked`); return renderPlaces(); }
  };
  redraw();
  if (PS.sel) { const li = $(`#pList li[data-pid="${CSS.escape(PS.sel)}"]`); li?.scrollIntoView({block: 'nearest'}); }
}

// ---------------------------------------------------------------- search
function renderSearch() {
  const q = $('#sQ');
  if (S.searchQ) { q.value = S.searchQ; S.searchQ = null; }
  const kinds = [...new Set([...S.items.values()].map(i => i.kind))].sort();
  S.sKind = S.sKind && kinds.includes(S.sKind) ? S.sKind : '';
  $('#sKinds').innerHTML = `<button data-k="" class="${!S.sKind ? 'on' : ''}">All</button>` + kinds.map(k => `<button data-k="${esc(k)}" class="${S.sKind === k ? 'on' : ''}">${kind(k).i} ${esc(kind(k).l)}</button>`).join('');
  $$('#sKinds button').forEach(b => b.onclick = () => { S.sKind = b.dataset.k; renderSearch(); });
  const run = () => {
    const s = q.value.trim().toLowerCase();
    let res = [...S.items.values()].filter(i => !S.sKind || i.kind === S.sKind);
    if (s.startsWith('#')) res = res.filter(i => (i.tags || []).some(t => t.toLowerCase() === s.slice(1)));
    else if (s) res = res.filter(i => [i.title, i.text, i.fname, i.url, ...(i.tags || []), ...Object.values(i.meta || {})].join(' ').toLowerCase().includes(s));
    else if (!S.sKind) res = [];
    res.sort((a, b) => a.t < b.t ? 1 : -1);
    const places = s && !s.startsWith('#') && !S.sKind ? [...S.places.values()].filter(p => !p.alias && (placeName(p.id) + ' ' + (p.g?.display || '') + ' ' + (cat(placeCat(p))?.l || '')).toLowerCase().includes(s)).sort((a, b) => b.en - a.en).slice(0, 20) : [];
    const webHits = s && s.length > 1 && !s.startsWith('#') && !S.sKind && WEB.rows ? WEB.rows.filter(r => (r[3] ? (webQ() ? r[3] : '') : r[2]).toLowerCase().includes(s)).sort((a, b) => a[0] < b[0] ? 1 : -1) : [];
    const ytHits = s && s.length > 1 && !s.startsWith('#') && !S.sKind && YT.rows ? YT.rows.filter(r => (r[2] + ' ' + r[3]).toLowerCase().includes(s)).sort((a, b) => a[0] < b[0] ? 1 : -1) : [];
    let html = places.map(p => `<li data-pid="${esc(p.id)}"><span class="tm"></span><span class="ic">${placeIcon(p.id)}</span><div class="bd"><b>${esc(placeName(p.id))}</b><div class="sub">${p.en} visits · ${esc(placeSub(p.id))}</div></div></li>`).join('');
    let lastY = '';
    for (const i of res.slice(0, 400)) {
      const y = i.day.slice(0, 7);
      if (y !== lastY) { html += `<li class="dayhdr">${toDate(i.day).toLocaleDateString(LANG, {month: 'long', year: 'numeric', timeZone: 'UTC'})}</li>`; lastY = y; }
      html += `<li class="item" data-id="${i.id}"><span class="tm">${i.day.slice(8)}</span><span class="ic">${kind(i.kind).i}</span><div class="bd"><b>${esc(nm(i) || i.fname || kind(i.kind).l)}</b>${i.text ? `<div class="sub">${esc(i.text.slice(0, 160))}</div>` : ''}</div></li>`;
    }
    if (ytHits.length) html += `<li class="dayhdr">YouTube · ${ytHits.length.toLocaleString(LANG)} view${ytHits.length > 1 ? 's' : ''}${ytHits.length > 100 ? ', the latest 100' : ''}</li>` + ytHits.slice(0, 100).map(r => `<li data-ytday="${r[0].slice(0, 10)}"><span class="tm">${r[0].slice(2, 10)}</span><span class="ic">${r[4] ? '🎵' : '▶️'}</span><div class="bd"><b>${esc(r[2] || 'Removed video')}</b><div class="sub">${esc(r[3])} · ${hm(r[0])}</div></div></li>`).join('');
    if (webHits.length) html += `<li class="dayhdr">Browsing · ${webHits.length.toLocaleString(LANG)} page${webHits.length > 1 ? 's' : ''}${webHits.length > 100 ? ', the latest 100' : ''}</li>` + webHits.slice(0, 100).map(r => `<li data-ytday="${r[0].slice(0, 10)}"><span class="tm">${r[0].slice(2, 10)}</span><span class="ic">🌐</span><div class="bd"><b>${webLine(r)}</b><div class="sub">${esc(r[1])} · ${hm(r[0])}</div></div></li>`).join('');
    $('#sRes').innerHTML = html || (s || S.sKind ? '<li class="empty">No matches</li>' : '<li class="empty">Type to search everything you have added, plus place names. Use #tag for tags.</li>');
  };
  q.oninput = run;
  $('#sRes').onclick = e => { const li = e.target.closest('li'); if (li?.dataset.ytday) return go('#/day/' + li.dataset.ytday); if (li?.dataset.id) openItem(li.dataset.id); else if (li?.dataset.pid) openPlace(li.dataset.pid); };
  run();
  if (matchMedia('(min-width:800px)').matches) q.focus();
}

// ---------------------------------------------------------------- data view
// light or dark: 'auto' follows the device, or your choice on the Data page
const darkQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = S.settings.theme || 'auto', dk = t === 'dark' || (t === 'auto' && darkQ.matches);
  try { localStorage.setItem('lifelog-theme', t); } catch (e) {}
  document.documentElement.classList.toggle('dark', dk);
  document.querySelector('meta[name=theme-color]').content = dk ? '#050505' : '#eeeee8';
}
darkQ.addEventListener?.('change', () => applyTheme());
// ---- Storage: the browser only reports one total for the whole web address, which Lifelog shares with Crate and Drift
// (deeptimemaze.github.io). So Lifelog measures what every app there keeps, and takes its part of the real total:
// offline files exactly, and the database total (stored compressed) split by how much each database holds.
const rawSize = v => { if (v == null) return 0; if (v instanceof Blob) return v.size; if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) return v.byteLength;
  if (typeof v === 'string') return v.length; if (typeof v !== 'object') return 8; let n = 0; if (Array.isArray(v)) { for (const x of v) n += rawSize(x) + 1; return n; } for (const k in v) n += k.length + rawSize(v[k]); return n; };
async function idbRawSize(name) {
  const d = await new Promise((res, rej) => { const r = indexedDB.open(name); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onupgradeneeded = () => { r.transaction.abort(); }; });
  let n = 0;
  try { for (const st of d.objectStoreNames) n += await new Promise((res, rej) => { let b = 0; const q = d.transaction(st).objectStore(st).openCursor();
    q.onsuccess = () => { const c = q.result; if (!c) return res(b); b += rawSize(c.key) + rawSize(c.value); c.continue(); }; q.onerror = () => rej(q.error); }); }
  finally { d.close(); }
  return n;
}
async function storageShare(mineDb, mineCache) {
  const est = await navigator.storage.estimate(); if (!indexedDB.databases) return {est, mine: null};
  let cacheAll = 0, cacheMine = 0;
  if (self.caches) for (const k of await caches.keys()) { let b = 0; const c = await caches.open(k);
    for (const r of await c.keys()) { const x = await c.match(r); b += +x.headers.get('content-length') || (await x.blob()).size; }
    cacheAll += b; if (mineCache(k)) cacheMine += b; }
  let rawAll = 0, rawMine = 0;
  for (const {name} of await indexedDB.databases()) { if (!name) continue; const n = await idbRawSize(name).catch(() => 0); rawAll += n; if (mineDb(name)) rawMine += n; }
  const idb = est.usageDetails?.indexedDB ?? Math.max(0, est.usage - cacheAll);
  const mine = Math.min(est.usage, (rawAll ? idb * rawMine / rawAll : 0) + cacheMine);
  return {est, mine, others: Math.max(0, est.usage - mine)};
}
const fmtMB = b => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB';
async function fillStorageUse() {
  const el = $('#stoUse'); if (!el) return;
  try { const {est, mine, others} = await storageShare(n => n.startsWith('lifelog'), k => k.startsWith('lifelog-'));
    if (!$('#stoUse')) return;
    $('#stoUse').innerHTML = mine == null ? `This web address uses ${fmtMB(est.usage)} of ${fmtMB(est.quota)} the browser allows, shared with Crate and Drift.`
      : `Lifelog uses about ${fmtMB(mine)} on this device, of ${fmtMB(est.quota)} the browser allows.${others > 1e6 ? `<br><span class="mute"><small>Crate and Drift share this web address and use about ${fmtMB(others)} more.</small></span>` : ''}`;
  } catch (e) { el.textContent = ''; }
}
async function renderData() {
  const info = await dbGet('meta', 'timelineInfo');
  const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
  const named = [...S.places.values()].filter(p => p.g).length;
  $('#v-data').innerHTML = `<div class="datagrid">
    <div class="card"><h3>Coverage</h3><p>How complete each kind of data is, year by year, and where the blind spots are.</p><div class="btns"><a class="btn" href="#/coverage">Open coverage</a></div></div>
    <div class="card" id="syncCard"></div>
    <div class="card"><h3>Appearance</h3>
      <p class="mute"><small>Light or dark. “Same as device” switches with your phone or computer.</small></p>
      ${[['auto', 'Same as device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<label><input type="radio" name="theme" value="${v}" ${(S.settings.theme || 'auto') === v ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <div class="card"><h3>Google Timeline</h3>
      <p>${info ? `${info.added ? 'Last added to' : 'Imported'} ${new Date(info.imp || info.at).toLocaleString(LANG)}${info.added ? ` (${info.added.add} new days, ${info.added.upd} updated)` : ''}: ${info.visits.toLocaleString(LANG)} visits, ${info.acts.toLocaleString(LANG)} trips, ${info.pts.toLocaleString(LANG)} GPS points.` : 'Not imported yet.'}</p>
      <p class="mute"><small>Export on your phone: Settings → Location → Location services → Timeline → Export Timeline data (Android), or Google Maps → your picture → Your Timeline → ⋯ → Location and privacy settings → Export Timeline data (iPhone). Or put the file in the Dropbox Inbox. Old Google Takeout files (Semantic Location History, Records.json) also work. Re-importing replaces the timeline but keeps your place names and items.</small></p>
      <input type="file" id="tlIn" accept=".json,application/json" hidden>
      ${info ? `<p class="mute"><small>An older Google export with raw points (Records.json, or Platshistorik.json in Swedish)? Choose it here too: Lifelog shows what it would fill in.</small></p>` : ''}
      ${S.tlPlan ? tlPlanHtml() : `<button class="primary" id="tlBtn">${info ? 'Add a new' : 'Import'} Timeline JSON</button>`}
      <p id="tlProg" class="mute"></p></div>

    ${oldCardHtml()}
    ${archiveCardHtml()}
    <div class="card"><h3>Add photos, receipts, tickets, emails…</h3>
      <p>Pick any files. Times are read from photo EXIF, email headers, calendar files, or dates in file names; you can check them before saving.</p>
      <p class="mute"><small>Photos · videos · PDFs and documents (receipts, tickets) · .eml emails · .ics calendars · .csv/.json tables (needs a time/date column; title, text, lat, lng, type columns are used if present) · setlist.fm concert exports.</small></p>
      <button class="primary" id="addBtn">Choose files…</button></div>

    ${sourcesHtml()}
    ${minusHtml()}
    <div class="card"><h3>Digital receipts</h3>
      <p>Add receipt copies from Kivra or the ICA app (the “Kvittokopia” PDFs), from any store, and Willys' own receipts (PDF). Each receipt is matched to its purchase in your spreadsheet or bank export, which gets the exact time and, where it fits, the visit to the store. Grocery receipts also show what you buy, your prices over time and your shopping habits. Receipts are never counted as costs of their own.</p>
      <p class="mute"><small>Read on this device. You can also put them in the Dropbox Inbox; with sync on, your other devices get them, encrypted like the rest. ${S.rcpt.size ? (() => { const all = [...S.rcpt.values()], f = all.filter(isFood).length, o = all.length - f; return `Now: ${f ? `${f} grocery receipt${f === 1 ? '' : 's'}` : ''}${f && o ? ', ' : ''}${o ? `${o} from other stores` : ''}; ${all.filter(r => r.tx && !r.tx.startsWith(RX)).length} matched to a purchase, ${all.filter(r => r.tx?.startsWith(RX)).length} counted from the receipt alone. <a href="#/groceries">Open Groceries →</a>`; })() : ''}</small></p>
      <div class="btns"><label class="btn primary"><input type="file" id="rcIn" accept=".pdf,application/pdf" multiple hidden>Add receipts…</label>${S.rcpt.size ? '<button id="rcDel">Remove all receipts</button>' : ''}</div>
      <p id="rcProg" class="mute"></p></div>

    <div class="card"><h3>Place names</h3>
      <p>Google's phone export has no place names (old Takeout files do). You can name places yourself (tap any visit), or look up addresses from OpenStreetMap.</p>
      <p class="mute"><small>Looking up sends the coordinates of each place (not times) to nominatim.openstreetmap.org, one per second. ${named.toLocaleString(LANG)} of ${S.places.size.toLocaleString(LANG)} looked up.</small></p>
      <label><input type="checkbox" id="geoAuto" ${S.settings.geoAuto ? 'checked' : ''}> Look up places automatically on days I open</label>
      <div class="btns">${S.places.size > named ? `<button id="geoAll">Look up the other ${(S.places.size - named).toLocaleString(LANG)} (≈${Math.max(1, Math.ceil((S.places.size - named) * 1.1 / 60))} min)</button>` : ''}<button id="geoStop" ${geo.busy ? '' : 'hidden'}>Stop</button></div>
      <p id="geoProg" class="mute"></p></div>

    <div class="card"><h3>Locations from your photos</h3>
      <p>Your photos know where and when they were taken. Lifelog uses that to fill gaps where Google Timeline has nothing (including the years before it started) and to check visits: if your photos were taken somewhere else, the visit is flagged.</p>
      <p class="mute"><small>Run <code>python3 tools/photo_points.py "&lt;photo folder&gt;" …</code> on your computer (the tools folder next to Lifelog's app folder). It reads only the time and GPS position stored in each photo and video, nothing is uploaded, and writes <code>photo-points.json</code>. Add that file here, or put it in the Dropbox Inbox. With sync on, the locations reach your other devices, encrypted. ${Object.keys(S.pp || {}).length ? `Now: ${Object.values(S.ppSum || {}).reduce((t, x) => t + x.n, 0).toLocaleString(LANG)} photo locations on ${Object.keys(S.pp).length.toLocaleString(LANG)} days.` : ''}</small></p>
      <div class="btns"><label class="btn"><input type="file" id="ppIn" accept=".json" hidden>${Object.keys(S.pp || {}).length ? 'Replace photo locations…' : 'Add photo-points.json…'}</label>${Object.keys(S.pp || {}).length ? '<button id="ppDel">Remove photo locations</button>' : ''}</div>
      <p id="ppProg" class="mute"></p></div>

    <div class="card"><h3>Photos from Flickr</h3>
      <p>Your public Flickr albums, shown on the day each photo was taken: in the visit where you took it, or as a stop of its own on days with no timeline. Geotagged photos get a pin on the day's map.</p>
      <p class="mute"><small>Uses your own Flickr API key, kept on this device only (not synced, not in backups). Lifelog asks api.flickr.com only for the album's photos and keeps their details and picture links, not the pictures; with sync on, the photos reach your other devices. Nothing from your timeline is sent.</small></p>
      <div class="form"><label>API key</label>${S.flickr?.key ? `<p style="margin:.2em 0"><small>✓ Saved on this device (…${esc(S.flickr.key.slice(-4))}) <a href="#" id="fkChange">change</a></small></p>` : ''}<input id="fkKey" class="nopw" type="text" name="flickr-api-key" autocomplete="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true" value="" placeholder="from flickr.com/services/apps"${S.flickr?.key ? ' hidden' : ''}>
        <label>Album link</label><input id="fkAlbum" value="" placeholder="https://flic.kr/s/… or …/albums/7217…"></div>
      ${Object.entries(S.flickr?.albums || {}).map(([id, a]) => `<p><small>📷 <b>${esc(a.title)}</b> · ${a.n} photos · read ${esc(fmtDay(new Date(a.at).toISOString().slice(0, 10)))} <button data-fkagain="${esc(id)}">Check again</button></small></p>`).join('')}
      <div class="btns"><button class="primary" id="fkGo">Add album</button></div>
      <p id="fkProg" class="mute"></p></div>

    <div class="card"><h3>Weather</h3>
      <p>Show each day's weather: high and low, rain, snow, wind, sunshine, sunrise and sunset, plus an hourly strip on the day page. Historical data from Open-Meteo.</p>
      <p class="mute"><small>Fetching sends rounded locations (squares of about 20 × 10 km, never exact places) and date ranges to archive-api.open-meteo.com. Areas where you spend a lot of time are fetched a whole year at a time, so the requests don't show which days you were there; places you visited briefly, such as trips, are fetched for those days. Nothing else is sent. ${Object.keys(S.wxDays || {}).length.toLocaleString(LANG)} days have weather. Weather isn't synced: each device fetches its own, or include it in a backup file.</small></p>
      <label><input type="checkbox" id="wxAuto" ${S.settings.wx ? 'checked' : ''}> Keep weather up to date when I open Lifelog</label>
      <div class="btns"><button id="wxGo">${Object.keys(S.wxDays || {}).length ? 'Fetch missing weather…' : 'Fetch weather…'}</button></div>
      <p id="wxProg" class="mute"></p></div>

    <div class="card"><h3>Backup & move to another device</h3>
      <p>${SY.on ? 'Your data is kept in this browser and, with sync on, in your own Dropbox, encrypted with your passphrase (see Sync and backup above). A backup file is an extra copy you keep yourself, or a way to move your data to a device without sync.' : 'Your data is kept in this browser on this device. Turn on sync above to keep it in your own Dropbox too, encrypted with your passphrase; or export a backup file to keep it safe, or to move it to another device and restore it there.'}</p>
      <p class="mute"><small>A backup file is not encrypted: keep it somewhere private.</small></p>
      <p class="mute"><small>This is Lifelog v${APP_V}. Restore on a device running the same version or newer: an older version skips what it doesn't know about.</small></p>
      <p class="mute"><small>Always included: ${[...S.items.values()].filter(i => i.kind === 'transaction').length.toLocaleString(LANG)} purchases and their links to visits, your shop rules, ${[...S.items.values()].filter(i => i.kind !== 'transaction').length.toLocaleString(LANG)} notes, photos, concerts and other items, place names, categories, merges and moves, places you named for single visits, visit and transport corrections, lunches you removed, how you sorted purchases (boxes, who pays, who it was for, names), bills, parking corrections, shop places on the map, receipts and email order details. Not your Flickr key or Dropbox passphrase.</small></p>
      <label><input type="checkbox" id="bkTl" checked> Include timeline data</label>
      <label><input type="checkbox" id="bkPp" ${Object.keys(S.pp || {}).length ? 'checked' : 'disabled'}> Include photo locations${Object.keys(S.pp || {}).length ? ` (${Object.values(S.ppSum || {}).reduce((t, x) => t + x.n, 0).toLocaleString(LANG)})` : ' (none added)'}</label>
      <label><input type="checkbox" id="bkWx" ${Object.keys(S.wxDays || {}).length ? 'checked' : 'disabled'}> Include weather${Object.keys(S.wxDays || {}).length ? ` (${Object.keys(S.wxDays).length.toLocaleString(LANG)} days, saves fetching it again)` : ' (none fetched)'}</label>
      <label><input type="checkbox" id="bkFiles" checked> Include photos and files</label>
      <div class="btns"><button class="primary" id="bkOut">Export backup</button><button id="bkInBtn">Restore backup or import file…</button></div>
      <input type="file" id="bkIn" accept=".json,.lifelog" hidden><p id="bkProg" class="mute"></p></div>

    <div class="card"><h3>Shop locations</h3><p>Purchases are linked to a visit when Lifelog knows where the shop is. Put shops on the map yourself, one purchase at a time or every purchase with the same name, and they link to the visit there. ${Object.keys(S.shopGeo || {}).length} shops placed by you.</p><div class="btns"><button data-geolist>Place shops on the map…</button></div></div>

    <div class="card"><h3>Purchases away from your visits</h3><p>Purchases you linked to a place or put on the map, on a day you weren't near it. Usually the bank booked the payment a day or a few after you paid.</p><div class="btns"><button id="awList">Check…</button></div></div>

    <div class="card"><h3>Bills and off the timeline</h3><p>Bills, and purchases with no real place or time (online shopping, gifts, Swish, money paid back), are counted on the month page instead of in the day's timeline. ${S.recurPayee?.size || 0} payees count as bills, ${Object.values(S.billFix || {}).filter(v => v === 'off').length} are off the timeline by your choice.</p><div class="btns"><button data-bills>Manage…</button></div></div>

    <div class="card"><h3>Storage</h3>
      <p id="stoUse">${est ? 'Measuring…' : ''}</p>${persisted ? '<p>✓ Protected from automatic cleanup.</p>' : ''}
      ${persisted ? '' : '<p class="mute"><small>Browsers may clear site data that is not used for a while. Ask for protection, and on iPhone add Lifelog to your Home Screen.</small></p><button id="persist">Protect my data</button>'}
      <div class="btns"><button class="danger" id="wipe">Delete everything…</button></div></div>
  </div>`;
  $('#rcIn').onchange = async e => { const f = [...e.target.files]; if (f.length) await runReceiptImport(f, m => { const p = $('#rcProg'); if (p) p.textContent = m; }); };
  if ($('#rcDel')) $('#rcDel').onclick = async () => { if (!confirm(`Remove all ${S.rcpt.size} receipts? Purchases keep their bank details; times and visits that came from receipts are removed.`)) return; await removeReceipts(); toast('Receipts removed'); renderData(); };
  if ($('#oldGo')) $('#oldGo').onclick = async () => { $('#oldGo').disabled = true; await oldApply(S.oldPlan, m => $('#oldProg').textContent = m); const n = S.oldPlan.days.length; S.oldPlan = null; S.oldFill = await dbGet('meta', 'oldFill'); toast(`Filled in ${n} days from the older export`, 6000); renderData(); };
  if ($('#oldNo')) $('#oldNo').onclick = () => { S.oldPlan = null; renderData(); };
  if ($('#arcUndo')) $('#arcUndo').onclick = async () => { if (!confirm('Remove everything the finance archive added (its purchases, bills and income)?')) return; const n = await archiveRemove(); toast(`Removed ${n.toLocaleString(LANG)} rows from the finance archive`); route(); };
  if ($('#oldUndo')) $('#oldUndo').onclick = async () => { if (!confirm('Remove everything the older export added? Those days go back to exactly how they were.')) return; const n = await oldRemove(); S.oldFill = null; toast(`${n} days back as they were`); renderData(); };
  const tlIn = $('#tlIn');
  if ($('#tlBtn')) $('#tlBtn').onclick = () => tlIn.click();
  if ($('#tlCancel')) $('#tlCancel').onclick = () => { S.tlPlan = null; renderData(); };
  if ($('#tlAdd')) $('#tlAdd').onclick = async () => { const T = S.tlPlan; $('#tlAdd').disabled = $('#tlAll').disabled = true;
    try { const msg = await tlMergeApply(T.B, T.plan, m => $('#tlProg').textContent = m); S.tlPlan = null; toast('Timeline: ' + msg, 8000); renderData(); }
    catch (e) { console.error(e); $('#tlProg').textContent = 'Failed: ' + e.message; } };
  if ($('#tlAll')) $('#tlAll').onclick = async () => { const T = S.tlPlan;
    if (!confirm(`Replace your whole timeline with ${T.name}? Days Google no longer has${S.oldFill ? ', and what the older export filled in,' : ''} will be gone. Your names and corrections are kept.`)) return;
    $('#tlAdd').disabled = $('#tlAll').disabled = true;
    try { await saveTimeline(T.B, m => $('#tlProg').textContent = m); S.tlPlan = null; toast('Timeline replaced'); setTimeout(() => go('#/overview'), 800); }
    catch (e) { console.error(e); $('#tlProg').textContent = 'Failed: ' + e.message; } };
  tlIn.onchange = async () => {
    const f = tlIn.files[0]; if (!f) return;
    if (hasTimeline() && isOldRecords(await f.slice(0, 400).text())) return oldStart(f);
    if (hasTimeline()) return tlStart(f);
    const pr = $('#tlProg'); $('#tlBtn').disabled = true;
    try { await importTimelineText(await f.text(), m => pr.textContent = m); toast('Timeline imported'); setTimeout(() => go('#/overview'), 800); }
    catch (e) { console.error(e); pr.textContent = 'Import failed: ' + e.message; $('#tlBtn').disabled = false; }
  };
  $('#addBtn').onclick = () => pickFiles(null);
  $('#geoAuto').onchange = async e => { S.settings.geoAuto = e.target.checked; await dbPut('meta', S.settings, 'settings'); };
  const gp = $('#geoProg');
  geo.onEach = p => { gp.textContent = geo.busy ? `Looked up ${geo.done}… ${geo.q.length} left${p?.g ? ' · ' + p.g.name : ''}` : `Done (${[...S.places.values()].filter(x => x.g).length} named)`; $('#geoStop').hidden = !geo.busy; };
  if ($('#geoAll')) $('#geoAll').onclick = () => { geo.done = 0; queueGeo([...S.places.values()].sort((a, b) => b.n - a.n).map(p => p.id)); $('#geoStop').hidden = false; };
  $('#geoStop').onclick = () => { geo.stop = true; geo.q = []; };
  const fkRun = async link => {
    const key = $('#fkKey').value.trim() || S.flickr?.key; if (!key) return toast('Add your Flickr API key first');
    S.flickr = {...(S.flickr || {}), key}; await dbPut('meta', S.flickr, 'flickr');
    try { const m = await importFlickrAlbum(link, t => $('#fkProg').textContent = t); toast(m, 6000); renderData(); }
    catch (e) { $('#fkProg').textContent = String(e.message || e); }
  };
  if ($('#fkChange')) $('#fkChange').onclick = e => { e.preventDefault(); e.target.closest('p').hidden = true; $('#fkKey').hidden = false; $('#fkKey').focus(); };
  $('#fkGo').onclick = () => { const l = $('#fkAlbum').value.trim(); if (!l) return toast('Paste the album link'); fkRun(l); };
  $$('[data-fkagain]').forEach(b => b.onclick = () => fkRun(S.flickr.albums[b.dataset.fkagain].link));
  $('#ppIn').onchange = async e => { const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (d.format !== 'lifelog-photopoints') throw new Error('this is not a photo-points.json file');
      const msg = await importPhotoPoints(d, m => $('#ppProg').textContent = m); toast(msg); renderData(); }
    catch (er) { $('#ppProg').textContent = 'Could not add: ' + er.message; } };
  if ($('#ppDel')) $('#ppDel').onclick = async () => { if (!confirm('Remove all photo locations from Lifelog? Your photos are not touched, and you can add the file again.')) return;
    await dbPut('meta', {}, 'photoPts'); S.pp = {}; flickrPts(); S.phantoms = null; toast('Photo locations removed'); renderData(); };
  $('#wxAuto').onchange = async e => { S.settings.wx = e.target.checked; await dbPut('meta', S.settings, 'settings'); };
  $('#wxGo').onclick = async () => {
    const pr = $('#wxProg'), btn = $('#wxGo'); btn.disabled = true; pr.textContent = 'Working out which areas and dates are needed…';
    try {
      const plan = await planWeather();
      if (!plan.reqs.length) { await buildWxDays(plan.dayCells); pr.textContent = `All ${Object.keys(S.wxDays).length.toLocaleString(LANG)} days have weather.`; btn.disabled = false; return; }
      if (!confirm(`Fetch weather for ${plan.cells} area${plan.cells > 1 ? 's' : ''} in ${plan.reqs.length} request${plan.reqs.length > 1 ? 's' : ''} to Open-Meteo?`)) { pr.textContent = ''; btn.disabled = false; return; }
      S.wxBusy = true;
      await fetchWeather(plan, m => pr.textContent = m);
      pr.textContent = `Done: ${Object.keys(S.wxDays).length.toLocaleString(LANG)} days have weather.`;
    } catch (e) { console.error(e); pr.textContent = 'Stopped: ' + e.message + '. Press again to continue where it left off.'; }
    S.wxBusy = false; btn.disabled = false;
  };
  $('#bkOut').onclick = () => exportBackup($('#bkTl').checked, $('#bkFiles').checked, m => $('#bkProg').textContent = m, {pp: $('#bkPp').checked, wx: $('#bkWx').checked});
  $('#bkInBtn').onclick = () => $('#bkIn').click();
  if ($('#awList')) $('#awList').onclick = () => openAway();
  $('#bkIn').onchange = async e => { const f = e.target.files[0]; if (f) { try { const msg = await importBackup(f, m => $('#bkProg').textContent = m); $('#bkProg').textContent = msg || ''; toast(msg || 'Backup restored'); } catch (er) { $('#bkProg').textContent = 'Restore failed: ' + er.message; } } };
  fillStorageUse();
  const ps = $('#persist'); if (ps) ps.onclick = async () => { const ok = await navigator.storage.persist(); toast(ok ? 'Data protected' : 'The browser declined. On iPhone, add to Home Screen first.'); renderData(); };
  $('#wipe').onclick = async () => {
    if (!confirm(SY.on ? 'Delete ALL Lifelog data on this device: timeline, places, notes, photos and files? Your encrypted copy in Dropbox is kept, and this device fills up again from it while sync is on (disconnect first to keep it empty).' : 'Delete ALL Lifelog data on this device: timeline, places, notes, photos and files? This cannot be undone.')) return;
    for (const s of ['days', 'places', 'trips', 'items', 'blobs', 'meta']) await dbClear(s);
    await syncForgetLocal();      // still connected: Dropbox fills this device up again
    location.reload();
  };
  renderSyncCard();
}

async function exportBackup(withTl, withFiles, onProg, opt = {}) {
  onProg('Collecting…');
  const parts = [`{"format":"lifelog-backup","v":${BACKUP_V},"app":${APP_V},"exported":${JSON.stringify(new Date().toISOString())}`];
  const items = [...S.items.values()];
  const places = [...S.places.values()].map(({en, edays, ...p}) => p);     // counts are worked out again on restore
  parts.push(`,"items":${JSON.stringify(items)}`, `,"places":${JSON.stringify(places)}`, `,"settings":${JSON.stringify(S.settings)}`, `,"modeFix":${JSON.stringify(S.modeFix)}`, `,"visitFix":${JSON.stringify(S.visitFix)}`, `,"shopFix":${JSON.stringify(S.shopFix)}`, `,"noLunch":${JSON.stringify(S.noLunch || {})}`, `,"mail":${JSON.stringify(S.mail)}`, `,"billFix":${JSON.stringify(S.billFix || {})}`, `,"parkFix":${JSON.stringify(S.parkFix || {})}`, `,"spendFix":${JSON.stringify(S.spendFix || {})}`, `,"whoFix":${JSON.stringify(S.whoFix || {})}`, `,"payerFix":${JSON.stringify(S.payerFix || {})}`, `,"stopFix":${JSON.stringify(S.stopFix || {})}`, `,"tripSheets":${JSON.stringify(S.tripSheets || {})}`, `,"people":${JSON.stringify(S.people || {})}`, `,"nameFix":${JSON.stringify(S.nameFix || {})}`, `,"shopGeo":${JSON.stringify(S.shopGeo || {})}`, `,"receipts":${JSON.stringify([...S.rcpt.values()])}`, `,"prodGroup":${JSON.stringify(S.prodGroup || {})}`);
  if (S.archive?.recs) parts.push(`,"archive":${JSON.stringify(S.archive)}`);
  if (YT.rows?.length) parts.push(`,"youtube":${JSON.stringify(YT.rows)}`);
  if (WEB.rows?.length) parts.push(`,"web":${JSON.stringify(WEB.rows)}`);
  if (opt.pp && Object.keys(ppOwn()).length) parts.push(`,"photoPts":${JSON.stringify(ppOwn())}`);
  if (opt.wx && Object.keys(S.wxDays || {}).length) {
    onProg('Packing weather…');
    const wx = {}; for (const k of await dbKeys('meta')) if (String(k).startsWith('wx:')) wx[k] = await dbGet('meta', k);
    parts.push(`,"weather":${JSON.stringify({days: S.wxDays, docs: wx})}`);
  }
  if (withTl) {
    parts.push(`,"trips":${JSON.stringify(S.trips)}`, `,"summary":${JSON.stringify(S.summary)}`, `,"timelineInfo":${JSON.stringify(await dbGet('meta', 'timelineInfo') || null)}`);
    parts.push(`,"days":${JSON.stringify(await dbAll('days'))}`);
  }
  if (withFiles) {
    parts.push(`,"blobs":{`);
    const ids = items.flatMap(i => [i.thumb, i.view, i.blob]).filter(x => x && !/^https:/.test(x));
    let n = 0;
    for (const id of ids) {
      const b = await dbGet('blobs', id); if (!b) continue;
      const du = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
      parts.push(`${n ? ',' : ''}${JSON.stringify(id)}:${JSON.stringify(du)}`);
      if (++n % 20 === 0) onProg(`Packing files ${n}/${ids.length}…`);
    }
    parts.push('}');
  }
  parts.push('}');
  const blob = new Blob(parts, {type: 'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `lifelog-backup-${todayStr()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  onProg(`Backup ready (${(blob.size / 1e6).toFixed(1)} MB).`);
}
async function importBackup(file, onProg) {
  onProg('Reading backup…');
  const d = JSON.parse(await file.text());
  if (d.format === 'lifelog-photopoints') return importPhotoPoints(d, onProg);
  if (d.format === 'lifelog-mailreceipts') return importMailReceipts(d);
  if (d.format === 'lifelog-archive') return importArchive(d);
  if (d.format === 'lifelog-youtube') return importYouTube(d.views || []);
  if (d.format === 'lifelog-web') return importWeb(d.visits || []);
  if (d.format === 'lifelog-tripsheet') return importTripSheet(d);
  if (Array.isArray(d['Browser History'])) return importWeb(webFromChrome(d));
  if (Array.isArray(d) && d.some(o => o?.titleUrl && o?.time)) return importYouTube(ytFromJson(d));
  if (d.format !== 'lifelog-backup') throw new Error('Not a Lifelog backup file');
  if ((d.v || 1) > BACKUP_V || (d.app || 0) > APP_V) throw new Error(`this backup was made by a newer version of Lifelog${d.app ? ' (v' + d.app + ')' : ''} than this one (v${APP_V}). Reload Lifelog to update it (on a phone: close the app fully and open it again), then restore again, so nothing in the backup is skipped`);
  if (d.days) { onProg('Restoring timeline…'); await dbClear('days'); await dbClear('trips'); await dbPutMany('days', d.days); await dbPutMany('trips', d.trips || []); await dbPut('meta', d.summary || {}, 'summary'); if (d.timelineInfo) await dbPut('meta', d.timelineInfo, 'timelineInfo'); }
  if (d.places) { // merge: keep names from either side
    // works for full backups and for partial files that only carry {id, name, cat}
    const merged = d.places.map(p => { const o = S.places.get(p.id); if (!o) return p.ll ? p : null;
      const {en, edays, ...base} = o;
      return {...base, ...p, name: p.name || o.name, cat: p.cat || o.cat, alias: p.alias || o.alias, keep: p.keep || o.keep, g: p.g || o.g,
        ll: p.ll || o.ll, n: p.n ?? o.n, days: p.days || o.days, type: p.type || o.type}; }).filter(Boolean);
    await dbPutMany('places', merged);
  }
  if (d.blobs) {
    const ent = Object.entries(d.blobs); let n = 0;
    for (const [id, du] of ent) { await dbPut('blobs', await (await fetch(du)).blob(), id); if (++n % 20 === 0) onProg(`Restoring files ${n}/${ent.length}…`); }
  }
  if (d.items) { // keep links you made or removed yourself when the same item is imported again
    const keep = d.items.map(n => { const o = S.items.get(n.id);
      const mv = o?.bookDay || o?.away ? {bookDay: o.bookDay, away: o.away, t: o.t, day: o.day, allDay: o.allDay} : {};
      return o && (o.link === 'manual' || o.link === 'none') ? {...n, pid: o.pid, link: o.link, ll: o.ll, llSrc: o.llSrc, t: o.t, allDay: o.allDay, ...mv} : {...n, ...mv}; });
    await dbPutMany('items', keep);
  }
  if (d.shopFix) await dbPut('meta', {...S.shopFix, ...d.shopFix}, 'shopFix');
  if (d.billFix) await dbPut('meta', {...S.billFix, ...d.billFix}, 'billFix');
  for (const F of ['spendFix', 'whoFix', 'payerFix', 'nameFix', 'stopFix', 'tripSheets', 'people']) if (d[F]) await dbPut('meta', {...(S[F] || {}), ...d[F]}, F);
  if (d.shopGeo) await dbPut('meta', {...S.shopGeo, ...d.shopGeo}, 'shopGeo');
  if (d.settings) await dbPut('meta', d.settings, 'settings');
  if (d.modeFix) await dbPut('meta', {...S.modeFix, ...d.modeFix}, 'modeFix');
  if (d.visitFix) await dbPut('meta', {...S.visitFix, ...d.visitFix}, 'visitFix');
  if (d.noLunch) await dbPut('meta', {...S.noLunch, ...d.noLunch}, 'noLunch');
  if (d.parkFix) await dbPut('meta', {...S.parkFix, ...d.parkFix}, 'parkFix');
  if (d.mail) await dbPut('meta', {...S.mail, ...d.mail}, 'mail');
  if (Array.isArray(d.youtube)) await ytMerge(d.youtube);
  if (Array.isArray(d.web)) await webMerge(d.web);
  if (rcptList(d.receipts).length) { const m = new Map(rcptList(await dbGet('meta', 'receipts')).map(r => [r.id, r])); for (const r of rcptList(d.receipts)) m.set(r.id, r); await dbPut('meta', Object.fromEntries(m), 'receipts'); }
  if (d.prodGroup) await dbPut('meta', {...((await dbGet('meta', 'prodGroup')) || {}), ...d.prodGroup}, 'prodGroup');
  if (d.archive?.recs && !S.archive?.recs) await dbPut('meta', d.archive, 'archive');   // the finance archive file, unless this device has one
  if (d.photoPts) { onProg('Restoring photo locations…'); await dbPut('meta', {...ppOwn(), ...d.photoPts}, 'photoPts'); }
  if (d.weather) {
    onProg('Restoring weather…');
    for (const [k, v] of Object.entries(d.weather.docs || {})) await dbPut('meta', v, k);
    await dbPut('meta', {...(S.wxDays || {}), ...(d.weather.days || {})}, 'wxDays');
  }
  await loadState();
  S.phantoms = null; S.homeLL = null; S.txP = null;
  if (d.items || d.shopFix) (await applyShopRules()) + (await applyGeo());
  const nTx = (d.items || []).filter(i => i.kind === 'transaction').length, nLinked = (d.items || []).filter(i => i.kind === 'transaction' && i.pid).length;
  const msg = [`${(d.items?.length || 0).toLocaleString(LANG)} items (${nTx.toLocaleString(LANG)} purchases, ${nLinked.toLocaleString(LANG)} linked to visits)`,
    d.days && `${d.days.length.toLocaleString(LANG)} timeline days`, d.places && `${d.places.filter(p => p.name).length} named places`,
    d.photoPts && `${Object.values(d.photoPts).reduce((t, a) => t + a.length, 0).toLocaleString(LANG)} photo locations`, d.weather && `weather for ${Object.keys(d.weather.days || {}).length.toLocaleString(LANG)} days`].filter(Boolean);
  onProg(`Restored ${msg.join(', ')}.`);
  return `Restored ${msg.join(', ')}.`;
}

// ---------------------------------------------------------------- boot
async function loadState() {
  S.insp = null;
  S.summary = (await dbGet('meta', 'summary')) || {};
  S.settings = {geoAuto: false, ...((await dbGet('meta', 'settings')) || {})}; applyTheme();
  S.places = new Map((await dbAll('places')).map(p => [p.id, p]));
  if (!S.settings.cats147) {     // once: places put under Shop, Sport or Second hand before these kinds existed
    const fix = [...S.places.values()].filter(p => { const n = nameCat(p.name || p.g?.name); return (n === 'mall' && p.cat === 'shop') || (n === 'bath' && p.cat === 'sport') || (n === 'recycling' && (!p.cat || p.cat === 'secondhand' || p.cat === 'other')); });
    for (const p of fix) { p.cat = nameCat(p.name || p.g?.name); await dbPut('places', p); } S.settings.cats147 = 1; await dbPut('meta', S.settings, 'settings');
  }
  S.items = new Map((await dbAll('items')).map(i => [i.id, i]));
  for (const it of S.items.values()) if (it.box === 'work') { delete it.box; it.payer = 'work'; it.updated = Date.now(); await dbPut('items', it); }   // "for work" was a box
  for (const it of S.items.values()) if (it.kind === 'transaction' && it.bookDay && !it.pid && it.link === 'none' && !it.rt) { txReset(it); it.updated = Date.now(); await dbPut('items', it); }   // v130: unlinked before it went back to the day it was booked
  S.trips = await dbAll('trips');
  S.modeFix = (await dbGet('meta', 'modeFix')) || {};
  S.stopFix = (await dbGet('meta', 'stopFix')) || {};
  S.tripSheets = (await dbGet('meta', 'tripSheets')) || {};
  S.visitFix = (await dbGet('meta', 'visitFix')) || {};
  S.shopFix = (await dbGet('meta', 'shopFix')) || {};
  S.wxDays = (await dbGet('meta', 'wxDays')) || {};
  S.pp = (await dbGet('meta', 'photoPts')) || {}; S.flickr = (await dbGet('meta', 'flickr')) || {}; flickrPts(); S.oldFill = (await dbGet('meta', 'oldFill')) || null;
  if (S.oldFill) { const info = await dbGet('meta', 'timelineInfo');
    // v122 filled in without saving when: the fill is the newest change, so set it now (and sync shares it)
    if (info && S.oldFill.tlAt > info.at) { info.imp ||= info.at; info.at = S.oldFill.tlAt; await dbPut('meta', info, 'timelineInfo'); }
    else if (S.oldFill.tlAt !== info?.at) { await dbDel('meta', 'oldFill'); S.oldFill = null; } }
  S.noLunch = (await dbGet('meta', 'noLunch')) || {};
  S.parkFix = (await dbGet('meta', 'parkFix')) || {};
  S.mail = (await dbGet('meta', 'mail')) || {};
  S.billFix = (await dbGet('meta', 'billFix')) || {};
  S.spendFix = (await dbGet('meta', 'spendFix')) || {};
  S.whoFix = (await dbGet('meta', 'whoFix')) || {}; S.payerFix = (await dbGet('meta', 'payerFix')) || {};
  await loadPeople();
  // "for work" was a box; it is now who pays in the end
  if (Object.values(S.spendFix).includes('work')) { for (const [k, v] of Object.entries(S.spendFix)) if (v === 'work') { S.payerFix[k] = 'work'; delete S.spendFix[k]; } await dbPut('meta', S.spendFix, 'spendFix'); await dbPut('meta', S.payerFix, 'payerFix'); }
  S.nameFix = (await dbGet('meta', 'nameFix')) || {};
  S.shopGeo = (await dbGet('meta', 'shopGeo')) || {}; geoKeyCache.clear();
  { const d = await dbGet('meta', 'receipts'); S.rcpt = new Map(rcptList(d).map(r => [r.id, r])); if (Array.isArray(d)) await saveReceipts(); }
  S.rcptByTx = new Map([...S.rcpt.values()].filter(r => r.tx).map(r => [r.tx, r]));
  S.prodGroup = (await dbGet('meta', 'prodGroup')) || {}; pgCache.clear();
  computeEff();
  indexItems();
  S.archive = (await dbGet('meta', 'archive')) || null;
  if (await applyArchive()) indexItems();
  if (await applyMail()) indexItems();
  await ytLoad();
  await webLoad();
  linkCustoms();
  if (await shiftEasyPark()) { indexItems(); await applyShopRules(); }
}
async function boot() {
  phoneSetup();
  await openDB();
  await loadState();
  cleanBankNames().then(n => { if (n) { toast(`${n} bank purchase${n > 1 ? 's' : ''} now named as before, with their category and address`, 6000); route(); } }).catch(console.error);
  syncStart().catch(e => console.warn('sync', e));
  setTimeout(() => findPhantoms().catch(console.error), 2500);
  setTimeout(() => updateWeatherQuietly(), 6000);
  // shops placed before visits from the GPS track were saved: save them once
  // Systembolaget is alcohol: its places and its purchases (new bank rows copy the tag from these)
  // purchases you placed yourself but that kept an older "not linked" mark: let them find their stop
  setTimeout(async () => { if ((await dbGet('meta', 'placedNoneV')) >= 72) return; const days = new Set();
    for (const it of S.items.values()) if (it.kind === 'transaction' && it.llSrc === 'manual' && it.ll && !it.pid && it.link === 'none') { delete it.link; delete it.linkWhy; await dbPut('items', it); days.add(it.day); }
    for (const d of days) { const rec = await dbGet('days', d); if (rec) await persistGpsVisits(d, rec); }
    await dbPut('meta', 72, 'placedNoneV'); if (days.size) { indexItems(); route(); } }, 9000);
  setTimeout(async () => { if ((await dbGet('meta', 'alcCatV')) >= 68) return; let n = 0;
    for (const p of S.places.values()) if (/systembolag/i.test([p.name, p.g?.name].join(' ')) && (!p.cat || p.cat === 'grocery' || p.cat === 'shop')) { if (p.cat) { p.cat = 'alcohol'; await dbPut('places', p); } n++; }
    for (const it of S.items.values()) if (it.kind === 'transaction' && /systembolag/i.test(it.title) && !(it.tags || []).includes('Alkohol')) { it.tags = [...(it.tags || []).filter(t => t !== 'Livsmedel'), 'Alkohol']; it.updated = Date.now(); await dbPut('items', it); n++; }
    await dbPut('meta', 68, 'alcCatV'); if (n) { indexItems(); route(); } }, 8000);
  setTimeout(async () => { if ((await dbGet('meta', 'txFitV')) >= 64) return; const n = await unlinkMisfits(); await dbPut('meta', 64, 'txFitV'); if (n) { toast(`${n} purchase${n > 1 ? 's' : ''} no longer tied to a pass-by or a visit outside lunch time`, 6000); route(); } }, 7000);
  setTimeout(async () => { if ((await dbGet('meta', 'flipV')) >= 82) return; const n = await fixAllFlips(); await dbPut('meta', 82, 'flipV'); if (n) { toast(`${n} day${n > 1 ? 's' : ''} where GPS jumps had become visits put right`, 6000); route(); } }, 9000);
  setTimeout(async () => { if ((await dbGet('meta', 'lunchCutV')) >= 141) return; const n = await cutAllLongLunches(); await dbPut('meta', 141, 'lunchCutV'); if (n) { toast(`${n} day${n > 1 ? 's' : ''} where Google kept you at a restaurant too long, or put you at one right after lunch, fixed: that time counts as work`, 6000); route(); } }, 6000);
  setTimeout(async () => { if (!Object.keys(S.shopGeo).length || (await dbGet('meta', 'gpsVisitsV')) >= 46) return;
    const n = await applyGeo(); await dbPut('meta', 46, 'gpsVisitsV'); if (n) { toast(`${n} purchase${n > 1 ? 's' : ''} at shops you placed linked to visits`); route(); } }, 4500);
  setTimeout(() => learnLunch().then(() => { if ($('#v-day').classList.contains('on') && S.day) renderDay(S.day); }).catch(console.error), 3500);
  wireDay();
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('.mclose')) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
  // drag & drop anywhere to add files
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', async e => {
    e.preventDefault();
    const files = [...e.dataTransfer.files]; if (!files.length) return;
    if (files.length === 1 && /\.json$/i.test(files[0].name) && /^\{"format":\s*"lifelog-photopoints"/.test(await files[0].slice(0, 60).text())) {
      toast('Adding photo locations…', 0); toast(await importPhotoPoints(JSON.parse(await files[0].text()), m => toast(m, 0))); return route();
    }
    if (files.length === 1 && /\.json$/i.test(files[0].name) && /^\{"format":\s*"lifelog-archive"/.test(await files[0].slice(0, 60).text())) {
      toast('Adding your finance archive…', 0); toast(await importArchive(JSON.parse(await files[0].text())), 9000); return route();
    }
    if (files.length === 1 && /\.json$/i.test(files[0].name) && /^\{"format":\s*"lifelog-mailreceipts"/.test(await files[0].slice(0, 60).text())) {
      toast(await importMailReceipts(JSON.parse(await files[0].text())), 9000); return route();
    }
    if (files.length === 1 && /\.json$/i.test(files[0].name) && hasTimeline() && isOldRecords(await files[0].slice(0, 400).text())) return oldStart(files[0]);
    if (files.length === 1 && /\.json$/i.test(files[0].name) && files[0].size > 1e6 && hasTimeline() && /semanticSegments|timelineObjects|"startTime"|^\s*\[/.test(await files[0].slice(0, 400).text())) return tlStart(files[0]);
    if (files.length === 1 && /\.json$/i.test(files[0].name) && files[0].size > 1e6 && confirm('Import this as Google Timeline data?')) {
      toast('Importing timeline…', 0); await importTimelineText(await files[0].text(), m => toast(m, 0)); toast('Timeline imported'); return go('#/overview');
    }
    if (await bankFileDialog(files)) return;
    if (await receiptFileDialog(files)) return;
    const c = await analyzeFiles(files, $('#v-day').classList.contains('on') ? S.day : null); if (c.length) reviewImport(c);
  });
  window.addEventListener('hashchange', route);
  route();
  // status line in the header
  const hud = window.hudRefresh = () => { $('#hud').textContent = `${Object.keys(S.summary).length.toLocaleString(LANG)} days · ${[...S.places.values()].filter(p => !p.alias).length.toLocaleString(LANG)} places · ${S.items.size.toLocaleString(LANG)} items · v${APP_V}`; };
  hud(); setInterval(hud, 60000); syncHud();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // an open page keeps running its old code: look for a new version when you come back to it, and say so
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(reg => document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); })).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!had) return;
      const t = $('#toast'); t.innerHTML = 'A new version of Lifelog is ready. <button id="upd">Reload</button>'; t.hidden = false;
      $('#upd').onclick = () => location.reload();
    });
  }
}
window.LL = {importTimelineURL, S, analyzeDrift, resolveVisit, importPhotoPoints, photoStays, photoCheck, resolvePid, learnLunch, inferLunch, visitPurpose, snapTrip, snapKey, ensurePatterns};
boot().catch(e => { console.error(e); document.body.insertAdjacentHTML('afterbegin', `<p style="padding:1em;color:#c0392b">Could not start: ${esc(e.message)}</p>`); });
