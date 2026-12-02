import { makeMap, directions } from './karta.js';
import { sb, state, $, $$, esc, fmtDate, fmtTime, toast, setTitle, friendlyError, openModal, closeModal, confirmBox, cacheGet, cacheSet, cacheDel, activeDog, activeDogs, personAvatar, dogAvatar } from './core.js';

// ============ Spårläggaren: lägg spår med GPS, markera föremål, dela, gå spåret med hund ============
export const MK = {
  start: { i: '🚩', n: 'Start' }, apport: { i: '🧤', n: 'Föremål' }, vinkel: { i: '↪️', n: 'Vinkel' }, godis: { i: '🍖', n: 'Godis' },
  blod: { i: '🩸', n: 'Blod' }, snitsel: { i: '🎗️', n: 'Snitsel' }, slut: { i: '🦌', n: 'Slut' }, ovrigt: { i: '📍', n: 'Annat' },
};
const KIND = { viltspar: '🦌 Viltspår', bruksspar: '👣 Bruksspår', personsok: '🔎 Personspår', sok: '🌲 Sök', ovrigt: '📍 Övrigt' };

const R = 6371000, rad = x => x * Math.PI / 180;
export function dist(a, b) {
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const pathLen = p => Math.round(p.reduce((s, pt, i) => i ? s + dist(p[i - 1], pt) : 0, 0));
export function ago(t) {
  const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60); if (h < 48) return `${h} h ${m % 60} min`;
  return `${Math.floor(h / 24)} dygn`;
}
const dur = (a, b) => { const m = Math.round((new Date(b) - new Date(a)) / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

// ---------- koppling till pass ----------
const TRK = { viltspar: 'viltspar', bruksspar: 'bruksspar', personsok: 'bruksspar', sok: 'sok', ovrigt: 'ovrigt' };
export function applyLaid(t, lt) {
  const items = (lt.markers || []).filter(m => m.type === 'apport').length;
  Object.assign(t, { kind: TRK[lt.kind] || 'ovrigt', laid_at: lt.laid_at, length_m: lt.length_m, laid_path: lt.path, markers: lt.markers, laid_track_id: lt.id,
    articles: items || t.articles, angles: (lt.markers || []).filter(m => m.type === 'vinkel').length || t.angles, wind: lt.wind || t.wind, ground: lt.ground || t.ground });
}
export async function pickLaidTrack(onPick) {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data, error } = await sb.from('laid_tracks').select('*, profiles!laid_tracks_owner_id_fkey(display_name)').gte('laid_at', since).order('laid_at', { ascending: false }).limit(30);
  if (error) return toast(friendlyError(error));
  openModal(`<h2>Välj spår</h2>${data.length ? `<div class="list">${data.map(t => `<div class="item link" data-p="${t.id}"><span class="ico">${KIND[t.kind]?.split(' ')[0] || '👣'}</span><div class="grow"><b>${esc(t.title)}</b>
      <div class="sub">${t.owner_id === state.user.id ? '' : esc(t.profiles?.display_name || '') + ' · '}${fmtDate(t.laid_at)} ${fmtTime(t.laid_at)}${t.length_m ? ' · ' + t.length_m + ' m' : ''} · ${ago(t.laid_at)} gammalt</div></div><span class="chev">›</span></div>`).join('')}</div>`
    : '<div class="card small muted">Inga spår lagda de senaste 30 dagarna.</div>'}<div class="btns"><button class="btn secondary" id="cl">Avbryt</button></div>`, s => {
    $('#cl', s).onclick = closeModal;
    $$('[data-p]', s).forEach(r => r.onclick = () => { closeModal(); onPick(data.find(x => x.id === r.dataset.p)); });
  });
}

// ---------- karta med vanlig karta och flygfoto ----------
const mkIcon = (m, n) => L.divIcon({ className: 'mk', html: `<span>${MK[m.type]?.i || '📍'}${n ? `<i>${n}</i>` : ''}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] });
// Spår som bara delats med startpunkten
async function startOnly(id) {
  const { data } = await sb.rpc('laid_track_starts', { p_id: id });
  const x = (data || [])[0]; if (!x) return null;
  return { ...x, profiles: { display_name: x.display_name, photo_url: x.photo_url }, path: [], markers: [], start_only: true };
}
function drawStart(map, t) {
  if (!t.start) return;
  L.marker(t.start, { icon: L.divIcon({ className: 'mk', html: '<span>🚩</span>', iconSize: [30, 30], iconAnchor: [15, 15] }) }).bindPopup('Start').addTo(map);
  map.setView(t.start, 17);
}

function drawTrack(map, t, runs = []) {
  const layers = [];
  if (t.path?.length) layers.push(L.polyline(t.path, { color: '#b8742a', weight: 5, opacity: .9 }).addTo(map));
  let n = 0;
  for (const m of t.markers || []) {
    const num = m.type === 'apport' ? ++n : 0;
    layers.push(L.marker([m.lat, m.lng], { icon: mkIcon(m, num) }).bindPopup(`<b>${MK[m.type]?.n || ''}${num ? ' ' + num : ''}</b>${m.note ? '<br>' + esc(m.note) : ''}<br>${fmtTime(m.t)}`).addTo(map));
  }
  const colors = ['#2f4a3a', '#2b6cb0', '#8e44ad', '#c0392b'];
  runs.forEach((r, i) => { if (r.path?.length) layers.push(L.polyline(r.path, { color: colors[i % colors.length], weight: 3, dashArray: '6 6' }).addTo(map)); });
  if (layers.length) map.fitBounds(L.featureGroup(layers).getBounds().pad(0.15), { maxZoom: 18 });
  return layers;
}

// ---------- GPS ----------
let watch = null, lock = null;
async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (watch != null && document.visibilityState === 'visible') keepAwake(); });
export function stopGps() {
  if (watch != null) navigator.geolocation.clearWatch(watch); watch = null;
  try { lock?.release(); } catch {} lock = null;
}
function startGps(onPoint, onAcc) {
  stopGps(); keepAwake();
  watch = navigator.geolocation.watchPosition(p => {
    onAcc(p.coords.accuracy, [p.coords.latitude, p.coords.longitude]);
    if (p.coords.accuracy > 30) return;
    onPoint([+p.coords.latitude.toFixed(6), +p.coords.longitude.toFixed(6)]);
  }, err => { if (err.code === 1) toast('Tillåt platsåtkomst för appen i webbläsaren', 4000); else if (err.code === 2) toast('Ingen GPS position just nu', 2500); }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
}

// ============ lista ============
export async function viewTracks(app) {
  setTitle('Spår');
  const [mine, shared, starts] = await Promise.all([
    sb.from('laid_tracks').select('id, title, kind, laid_at, length_m, markers, track_runs(id)').eq('owner_id', state.user.id).order('laid_at', { ascending: false }).limit(60),
    sb.from('laid_tracks').select('id, title, kind, laid_at, length_m, markers, owner_id, profiles!laid_tracks_owner_id_fkey(display_name, photo_url)').neq('owner_id', state.user.id).order('laid_at', { ascending: false }).limit(60),
    sb.rpc('laid_track_starts'),
  ]);
  const sharedAll = [...(shared.data || []), ...(starts.data || []).map(x => ({ ...x, markers: [], start_only: true, profiles: { display_name: x.display_name, photo_url: x.photo_url } }))]
    .sort((a, b) => new Date(b.laid_at) - new Date(a.laid_at));
  if (mine.error) { app.innerHTML = `<div class="empty">${esc(friendlyError(mine.error))}</div>`; return; }
  const draft = cacheGet('laidDraft');
  const row = (t, who) => {
    const items = t.start_only ? +t.items : (t.markers || []).filter(m => m.type === 'apport').length;
    return `<div class="item link" data-t="${t.id}">${who ? personAvatar(who, 40) : `<span class="ico">${KIND[t.kind]?.split(' ')[0] || '👣'}</span>`}<div class="grow"><b>${esc(t.title)}</b>
      <div class="sub">${t.start_only ? '🙈 Bara startpunkt · ' : ''}${who ? esc(who.display_name) + ' · ' : ''}${fmtDate(t.laid_at)} ${fmtTime(t.laid_at)}${t.length_m ? ' · ' + t.length_m + ' m' : ''}${items ? ' · ' + items + ' föremål' : ''}</div></div>
      ${t.track_runs?.length ? `<span class="pill green">${t.track_runs.length} gång${t.track_runs.length > 1 ? 'er' : ''}</span>` : '<span class="chev">›</span>'}</div>`;
  };
  app.innerHTML = `
    <div class="tabs" id="vyTabs"><button data-h="#/pass">Genomförda</button><button data-h="#/pass?vy=planerade">Planerade</button><button data-h="#/pass?vy=tillmig">Till mig</button><button class="on">Spår</button></div>
    ${draft ? `<div class="notice">Du har ett spår som inte är avslutat. <a href="#/spar/ny">Fortsätt</a></div>` : ''}
    <div class="btns"><a class="btn" href="#/spar/ny">👣 Lägg nytt spår</a></div>
    <h2>Mina spår</h2>
    ${mine.data.length ? `<div class="list">${mine.data.map(t => row(t)).join('')}</div>` : '<div class="card center small muted">Tryck Lägg nytt spår och gå. Appen ritar spåret med GPS och du trycker där du lägger föremål, vinklar eller godis.</div>'}
    ${sharedAll.length ? `<h2>Delade med mig</h2><div class="list">${sharedAll.map(t => row(t, t.profiles)).join('')}</div>` : ''}`;
  $$('[data-t]', app).forEach(r => r.onclick = () => { location.hash = `#/spar/${r.dataset.t}`; });
  $$('[data-h]', app).forEach(b => b.onclick = () => { location.hash = b.dataset.h; });
}

// ============ lägg spår ============
export function viewLay(app) {
  setTitle('Lägg spår', true);
  let d = cacheGet('laidDraft');
  if (!d) return layStart(app);
  layRecord(app, d);
}
function layStart(app) {
  const now = new Date();
  let kind = cacheGet('lastKind') || 'viltspar';
  app.innerHTML = `<div class="card">
    <label style="margin-top:0">Namn på spåret</label><input id="tt" value="Spår ${now.getDate()}/${now.getMonth() + 1} ${fmtTime(now)}">
    <label>Typ</label><div class="chips" id="kk">${Object.entries(KIND).map(([k, v]) => `<button type="button" class="chip ${k === kind ? 'on' : ''}" data-k="${k}">${v}</button>`).join('')}</div>
    <p class="small muted" style="margin-bottom:0">Ha skärmen tänd medan du går. Appen håller skärmen vaken så länge sidan är öppen. Tryck på knapparna när du lägger något, eller tryck på kartan efteråt.</p></div>
    <div class="btns"><button class="btn" id="go">▶ Starta spårläggning</button></div>`;
  $$('#kk [data-k]', app).forEach(b => b.onclick = () => { kind = b.dataset.k; $$('#kk [data-k]', app).forEach(x => x.classList.toggle('on', x === b)); });
  $('#go', app).onclick = () => {
    if (!navigator.geolocation) return toast('GPS saknas i den här enheten');
    cacheSet('lastKind', kind);
    const d = { id: crypto.randomUUID(), title: $('#tt', app).value.trim() || 'Spår', kind, laid_at: new Date().toISOString(), path: [], markers: [] };
    cacheSet('laidDraft', d); layRecord(app, d);
  };
}
function layRecord(app, d) {
  app.innerHTML = `
    <div class="recbar"><span class="recdot"></span><b id="len">${pathLen(d.path)} m</b><span id="tim"></span><span id="acc" class="muted">Söker GPS…</span></div>
    <div class="mapfull" id="lm"></div>
    <div class="mkgrid">${Object.entries(MK).map(([k, v]) => `<button data-m="${k}"><span>${v.i}</span>${v.n}</button>`).join('')}</div>
    <div class="btns"><button class="btn secondary" id="undo">↶ Ångra senaste</button><button class="btn" id="fin">■ Avsluta spåret</button></div>
    <div class="dangerzone"><button class="btn ghost small" id="discard">Kasta spåret</button></div>`;
  const map = makeMap($('#lm', app));
  const line = L.polyline(d.path, { color: '#b8742a', weight: 5 }).addTo(map);
  const mlayer = L.layerGroup().addTo(map);
  const me = L.circleMarker([0, 0], { radius: 8, color: '#fff', weight: 3, fillColor: '#2b6cb0', fillOpacity: 1 });
  let last = d.path[d.path.length - 1] || null, centered = false;
  const redrawMarkers = () => { mlayer.clearLayers(); let n = 0; d.markers.forEach(m => L.marker([m.lat, m.lng], { icon: mkIcon(m, m.type === 'apport' ? ++n : 0) }).addTo(mlayer)); };
  redrawMarkers();
  if (last) map.setView(last, 18); else map.setView([59.3, 16.5], 6);
  const save = () => cacheSet('laidDraft', d);
  const tick = () => { const t = $('#tim', app); if (!t) return clearInterval(iv); t.textContent = dur(d.laid_at, new Date()); };
  const iv = setInterval(tick, 15000); tick();
  startGps(pt => {
    if (!last || dist(last, pt) >= 2) { d.path.push(pt); last = pt; line.setLatLngs(d.path); save(); $('#len', app).textContent = pathLen(d.path) + ' m'; }
  }, (acc, pos) => {
    const a = $('#acc', app); if (a) a.textContent = `±${Math.round(acc)} m`;
    me.setLatLng(pos); if (!map.hasLayer(me)) me.addTo(map);
    if (!centered) { map.setView(pos, 18); centered = true; } else if (!map.getBounds().pad(-0.2).contains(pos)) map.panTo(pos);
  });
  state.cleanup.push(() => { stopGps(); clearInterval(iv); });
  const drop = (type, at) => {
    const pos = at || (me.getLatLng().lat ? [me.getLatLng().lat, me.getLatLng().lng] : last);
    if (!pos) return toast('Väntar på GPS');
    d.markers.push({ id: crypto.randomUUID(), type, lat: +(+pos[0]).toFixed(6), lng: +(+pos[1]).toFixed(6), t: new Date().toISOString() });
    save(); redrawMarkers(); if (navigator.vibrate) navigator.vibrate(30);
    toast(`${MK[type].i} ${MK[type].n} markerat`, 1400);
  };
  $$('[data-m]', app).forEach(b => b.addEventListener('click', e => { e.preventDefault(); drop(b.dataset.m); }));
  map.on('click', e => openModal(`<h2>Markera här</h2><div class="mkgrid">${Object.entries(MK).map(([k, v]) => `<button data-mm="${k}"><span>${v.i}</span>${v.n}</button>`).join('')}</div>
    <div class="btns"><button class="btn secondary" id="cl">Avbryt</button></div>`, s => {
    $('#cl', s).onclick = closeModal;
    $$('[data-mm]', s).forEach(b => b.onclick = () => { closeModal(); drop(b.dataset.mm, [e.latlng.lat, e.latlng.lng]); });
  }));
  $('#undo', app).onclick = () => { if (!d.markers.length) return toast('Inga markeringar att ångra'); const m = d.markers.pop(); save(); redrawMarkers(); toast(`${MK[m.type].n} borttaget`); };
  $('#discard', app).onclick = async () => { if (!await confirmBox('Kasta spåret utan att spara?', 'Kasta')) return; stopGps(); cacheDel('laidDraft'); location.hash = '#/spar'; };
  $('#fin', app).onclick = async () => {
    if (d.path.length < 2 && !d.markers.length) return toast('Spåret är tomt ännu');
    stopGps();
    const row = { id: d.id, owner_id: state.user.id, title: d.title, kind: d.kind, laid_at: d.laid_at, finished_at: new Date().toISOString(), path: d.path, markers: d.markers, length_m: pathLen(d.path) };
    const { error } = await sb.from('laid_tracks').upsert(row);
    if (error) { toast('Kunde inte spara nu. Spåret ligger kvar i telefonen, försök igen när du har nät.', 5000); return; }
    cacheDel('laidDraft'); toast('Spåret sparat'); location.hash = `#/spar/${d.id}?ny=1`;
  };
}

// ============ visa spår ============
export async function viewTrack(app, id, params) {
  let { data: t, error } = await sb.from('laid_tracks').select('*, profiles!laid_tracks_owner_id_fkey(display_name, photo_url), laid_track_shares(user_id, group_id, start_only)').eq('id', id).maybeSingle();
  if (!t && !error) t = await startOnly(id);
  if (t?.start_only) return viewStartOnly(app, t);
  if (error || !t) { app.innerHTML = `<div class="empty">${esc(error ? friendlyError(error) : 'Spåret hittades inte eller är inte delat med dig.')}</div>`; return; }
  const { data: runs } = await sb.from('track_runs').select('*, profiles(display_name)').eq('track_id', id).order('started_at');
  const mine = t.owner_id === state.user.id;
  setTitle(t.title, true);
  const items = (t.markers || []).filter(m => m.type === 'apport');
  const shareN = t.laid_track_shares?.length || 0;
  let n = 0;
  app.innerHTML = `
    <div class="card"><div class="row between"><div><b>${KIND[t.kind] || ''}</b><div class="small muted">${mine ? 'Lagt av dig' : 'Lagt av ' + esc(t.profiles?.display_name || '')} · ${fmtDate(t.laid_at)} ${fmtTime(t.laid_at)}</div></div>
      <span class="pill orange" id="age">${ago(t.laid_at)}</span></div>
      <div style="margin-top:6px">${t.length_m ? `<span class="pill">${t.length_m} m</span>` : ''}<span class="pill">${items.length} föremål</span>
        ${t.finished_at ? `<span class="pill">Lagt på ${dur(t.laid_at, t.finished_at)}</span>` : ''}${t.wind ? `<span class="pill">Vind: ${esc(t.wind)}</span>` : ''}${t.ground ? `<span class="pill">${esc(t.ground)}</span>` : ''}</div>
      ${t.notes ? `<div class="small" style="margin-top:6px">${esc(t.notes)}</div>` : ''}</div>
    <div class="mapfull short" id="vm"></div>
    <div class="btns"><a class="btn" href="#/spar/${id}/ga">🐕 Gå spåret med hund</a>${mine ? `<button class="btn secondary" id="share">Dela${shareN ? ' (' + shareN + ')' : ''}</button>` : ''}</div>
    ${t.markers?.length ? `<h2>Markeringar</h2><div class="list">${t.markers.map(m => { const num = m.type === 'apport' ? ++n : 0;
      return `<div class="item link" data-mk="${m.lat},${m.lng}"><span class="ico">${MK[m.type]?.i || '📍'}</span><div class="grow"><b class="small">${MK[m.type]?.n || ''}${num ? ' ' + num : ''}</b>
        <div class="sub">${fmtTime(m.t)}${t.path?.length ? ' · ca ' + nearestAlong(t.path, [m.lat, m.lng]) + ' m in i spåret' : ''}${m.note ? ' · ' + esc(m.note) : ''}</div></div></div>`; }).join('')}</div>` : ''}
    ${runs?.length ? `<h2>Gånger med hund</h2><div class="list">${runs.map((r, i) => `<div class="item"><span class="runc" style="background:${['#2f4a3a', '#2b6cb0', '#8e44ad', '#c0392b'][i % 4]}"></span>
      <div class="grow"><b class="small">${esc(r.dog_name || 'Hund')} · ${esc(r.profiles?.display_name || '')}</b>
      <div class="sub">${fmtDate(r.started_at)} · ålder ${dur(t.laid_at, r.started_at)}${r.path?.length ? ' · ' + pathLen(r.path) + ' m' : ''}${items.length ? ` · hittade ${(r.found || []).length} av ${items.length}` : ''}${r.notes ? ' · ' + esc(r.notes) : ''}</div></div>
      ${r.session_id && r.user_id === state.user.id ? `<a class="btn ghost small" href="#/pass/${r.session_id}">Pass</a>` : ''}
      ${r.user_id === state.user.id || mine ? `<button class="btn ghost small" data-delrun="${r.id}">✕</button>` : ''}</div>`).join('')}</div>` : ''}
    ${mine ? `<details class="box"><summary>Vind, underlag och anteckning</summary><form id="ef">
      <div class="grid2"><div><label>Vind</label><input name="wind" value="${esc(t.wind || '')}" placeholder="t.ex. sidvind"></div><div><label>Underlag</label><input name="ground" value="${esc(t.ground || '')}" placeholder="t.ex. hygge"></div></div>
      <label>Anteckning</label><textarea name="notes">${esc(t.notes || '')}</textarea><div class="btns"><button class="btn small">Spara</button></div></form></details>
      <div class="dangerzone"><button class="btn danger small" id="del">Ta bort spåret</button></div>` : ''}`;
  const map = makeMap($('#vm', app)); drawTrack(map, t, runs || []);
  $$('[data-mk]', app).forEach(r => r.onclick = () => { map.setView(r.dataset.mk.split(',').map(Number), 19); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  const iv = setInterval(() => { const a = $('#age', app); if (!a) return clearInterval(iv); a.textContent = ago(t.laid_at); }, 30000);
  state.cleanup.push(() => clearInterval(iv));
  $$('[data-delrun]', app).forEach(b => b.onclick = async () => { if (await confirmBox('Ta bort gången?', 'Ta bort')) { await sb.from('track_runs').delete().eq('id', b.dataset.delrun); viewTrack(app, id, params); } });
  if (mine) {
    $('#share', app).onclick = () => shareDialog(t, () => viewTrack(app, id, params));
    $('#del', app).onclick = async () => { if (await confirmBox('Ta bort spåret för alla som har det?', 'Ta bort')) { await sb.from('laid_tracks').delete().eq('id', id); location.hash = '#/spar'; } };
    $('#ef', app).onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      const r = await sb.from('laid_tracks').update({ wind: f.wind || null, ground: f.ground || null, notes: f.notes || null }).eq('id', id);
      if (r.error) return toast(friendlyError(r.error)); toast('Sparat'); viewTrack(app, id, params); };
    if (params?.get('ny')) { history.replaceState(null, '', `#/spar/${id}`); setTimeout(() => shareDialog(t, () => viewTrack(app, id, new URLSearchParams())), 400); }
  }
}
function viewStartOnly(app, t) {
  setTitle(t.title, true);
  app.innerHTML = `
    <div class="card"><div class="row between"><div><b>${KIND[t.kind] || ''}</b><div class="small muted">Lagt av ${esc(t.profiles?.display_name || '')} · ${fmtDate(t.laid_at)} ${fmtTime(t.laid_at)}</div></div>
      <span class="pill orange" id="age">${ago(t.laid_at)}</span></div>
      <div style="margin-top:6px">${t.length_m ? `<span class="pill">${t.length_m} m</span>` : ''}${+t.items ? `<span class="pill">${t.items} föremål</span>` : ''}
        ${t.wind ? `<span class="pill">Vind: ${esc(t.wind)}</span>` : ''}${t.ground ? `<span class="pill">${esc(t.ground)}</span>` : ''}</div></div>
    <div class="notice tip">🙈 Spåret är dolt. Du ser bara var det börjar. När du har gått spåret med din hund visas hela spåret, så att ni kan jämföra.</div>
    ${t.start ? '<div class="mapfull short" id="vm"></div>' : '<div class="card small muted center">Startpunkten saknas för det här spåret.</div>'}
    <div class="btns"><a class="btn" href="#/spar/${t.id}/ga">🐕 Gå spåret med hund</a>${t.start ? `<a class="btn secondary" href="${directions(t.start[0], t.start[1])}" target="_blank" rel="noopener">🧭 Vägbeskrivning</a>` : ''}</div>`;
  if (t.start) drawStart(makeMap($('#vm', app)), t);
  const iv = setInterval(() => { const a = $('#age', app); if (!a) return clearInterval(iv); a.textContent = ago(t.laid_at); }, 30000);
  state.cleanup.push(() => clearInterval(iv));
}

function nearestAlong(path, pt) {
  let best = 0, bd = Infinity, acc = 0;
  path.forEach((p, i) => { if (i) acc += dist(path[i - 1], p); const dd = dist(p, pt); if (dd < bd) { bd = dd; best = acc; } });
  return Math.round(best / 5) * 5;
}

async function shareDialog(t, done) {
  const { data: fr } = await sb.from('friendships').select('requester, addressee, status, req:profiles!friendships_requester_fkey(id, display_name, photo_url), adr:profiles!friendships_addressee_fkey(id, display_name, photo_url)').eq('status', 'van');
  const friends = (fr || []).map(f => f.requester === state.user.id ? f.adr : f.req).sort((a, b) => a.display_name.localeCompare(b.display_name, 'sv'));
  const cur = t.laid_track_shares || [];
  const hasU = new Set(cur.filter(s => s.user_id).map(s => s.user_id)), hasG = new Set(cur.filter(s => s.group_id).map(s => s.group_id));
  const wasStart = cur.length > 0 && cur.every(x => x.start_only);
  openModal(`<h2>Dela spåret</h2>
    <label class="item check" style="border:1px solid var(--line);border-radius:12px;margin-bottom:8px"><span class="ico">🙈</span><span class="grow"><b>Visa bara startpunkten</b><span class="sub" style="display:block">Spåret och föremålen döljs tills de har gått spåret med sin hund.</span></span><input type="checkbox" id="so" ${wasStart ? 'checked' : ''}></label>
    ${friends.length ? `<h2>Vänner</h2><div class="list">${friends.map(p => `<label class="item check">${personAvatar(p, 32)}<span class="grow">${esc(p.display_name)}</span><input type="checkbox" data-u="${p.id}" ${hasU.has(p.id) ? 'checked' : ''}></label>`).join('')}</div>` : ''}
    ${state.groups.length ? `<h2>Grupper</h2><div class="list">${state.groups.map(g => `<label class="item check"><span class="ico">👥</span><span class="grow">${esc(g.name)}</span><input type="checkbox" data-g="${g.id}" ${hasG.has(g.id) ? 'checked' : ''}></label>`).join('')}</div>` : ''}
    ${!friends.length && !state.groups.length ? '<div class="card small muted">Lägg till vänner eller gå med i en grupp för att kunna dela.</div>' : ''}
    <div class="btns"><button class="btn" id="ok">Klar</button></div>`, s => {
    $('#ok', s).onclick = async () => {
      const ops = [], so = $('#so', s).checked;
      if (cur.length && so !== wasStart) ops.push(sb.from('laid_track_shares').update({ start_only: so }).eq('track_id', t.id));
      $$('[data-u]', s).forEach(c => { const u = c.dataset.u;
        if (c.checked && !hasU.has(u)) ops.push(sb.from('laid_track_shares').insert({ track_id: t.id, user_id: u, start_only: so }));
        if (!c.checked && hasU.has(u)) ops.push(sb.from('laid_track_shares').delete().eq('track_id', t.id).eq('user_id', u)); });
      $$('[data-g]', s).forEach(c => { const g = c.dataset.g;
        if (c.checked && !hasG.has(g)) ops.push(sb.from('laid_track_shares').insert({ track_id: t.id, group_id: g, start_only: so }));
        if (!c.checked && hasG.has(g)) ops.push(sb.from('laid_track_shares').delete().eq('track_id', t.id).eq('group_id', g)); });
      const res = await Promise.all(ops); const bad = res.find(r => r.error);
      closeModal(); if (bad) toast(friendlyError(bad.error)); else if (ops.length) toast('Delning uppdaterad');
      done && done();
    };
  });
}

// ============ gå spåret med hund ============
export async function viewRun(app, id) {
  let { data: t } = await sb.from('laid_tracks').select('*').eq('id', id).maybeSingle();
  if (!t) t = await startOnly(id);
  if (!t) { app.innerHTML = '<div class="empty">Spåret hittades inte.</div>'; return; }
  setTitle('Gå spåret', true);
  const dogs = activeDogs(); let dogId = activeDog()?.id || null;
  const run = { id: crypto.randomUUID(), track_id: id, user_id: state.user.id, dog_name: activeDog()?.name || '', started_at: null, path: [], found: [] };
  const items = t.start_only ? Array.from({ length: +t.items || 0 }, (_, i) => ({ id: 'n' + (i + 1) })) : (t.markers || []).filter(m => m.type === 'apport');
  app.innerHTML = `
    ${t.start_only ? '<div class="notice tip small">🙈 Spåret är dolt. Hela spåret visas när du har sparat gången.</div>' : ''}
    <div class="recbar"><span class="recdot off" id="dot"></span><b id="len">Ålder ${ago(t.laid_at)}</b><span id="acc" class="muted"></span></div>
    <div class="mapfull" id="rm"></div>
    ${items.length ? `<div class="chips" id="fnd">${items.map((m, i) => `<button type="button" class="chip" data-f="${m.id}">🧤 ${i + 1}</button>`).join('')}</div>
      <div class="small muted" style="margin:-4px 2px 8px">Tryck på föremålen hunden hittar.</div>` : ''}
    <div class="card" style="padding:10px">
      ${dogs.length ? `<div class="chips" id="dg" style="margin:0 0 6px">${dogs.map(x => `<button type="button" class="chip ${x.id === dogId ? 'on' : ''}" data-dog="${x.id}">${dogAvatar(x, 24)}${esc(x.name)}</button>`).join('')}
        <button type="button" class="chip ${dogId ? '' : 'on'}" data-dog="">Annan hund</button></div>` : ''}
      <div class="grid2"><div id="dnw" ${dogId ? 'hidden' : ''}><label style="margin-top:0">Hundens namn</label><input id="dn" value=""></div>
      <div style="grid-column:1/-1"><label style="margin-top:0">Anteckning</label><input id="rn" data-mic placeholder="t.ex. tappade vid vinkel 2"></div></div>
      <label class="check" id="asPassW" ${dogId ? '' : 'hidden'}><input type="checkbox" id="asPass" checked> Spara även som pass i hundens logg</label></div>
    <div class="btns" id="ctl"><button class="btn" id="st">▶ Starta hundens spår</button></div>`;
  const map = makeMap($('#rm', app)); if (t.start_only) drawStart(map, t); else drawTrack(map, t);
  const line = L.polyline([], { color: '#2f4a3a', weight: 4, dashArray: '6 6' }).addTo(map);
  const me = L.circleMarker([0, 0], { radius: 8, color: '#fff', weight: 3, fillColor: '#2b6cb0', fillOpacity: 1 });
  let last = null;
  $$('#dg [data-dog]', app).forEach(b => b.onclick = () => {
    dogId = b.dataset.dog || null; $$('#dg [data-dog]', app).forEach(x => x.classList.toggle('on', x === b));
    $('#dnw', app).hidden = !!dogId; $('#asPassW', app).hidden = !dogId;
  });
  $$('[data-f]', app).forEach(b => b.onclick = () => { const i = run.found.indexOf(b.dataset.f); if (i >= 0) run.found.splice(i, 1); else run.found.push(b.dataset.f); b.classList.toggle('on', i < 0); });
  state.cleanup.push(stopGps);
  const finish = async () => {
    stopGps();
    const own = dogs.find(x => x.id === dogId);
    run.dog_id = own?.id || null; run.dog_name = own?.name || $('#dn', app).value.trim() || null; run.notes = $('#rn', app).value.trim() || null;
    if (!run.started_at) run.started_at = new Date().toISOString();
    let sid = null;
    if (own && $('#asPass', app)?.checked) {
      sid = crypto.randomUUID();
      const mins = Math.max(1, Math.round((Date.now() - new Date(run.started_at)) / 60000));
      let r = await sb.from('sessions').insert({ id: sid, owner_id: state.user.id, dog_id: own.id, status: 'genomford', date: run.started_at, duration_min: mins, notes: run.notes });
      if (r.error) return toast(friendlyError(r.error));
      const tr = { id: crypto.randomUUID(), session_id: sid, started_at: run.started_at, dog_path: run.path, articles_found: items.length ? run.found.length : null, result: run.notes };
      applyLaid(tr, t);
      r = await sb.from('tracks').insert(tr);
      if (r.error) return toast(friendlyError(r.error));
      run.session_id = sid;
    }
    const { error } = await sb.from('track_runs').insert(run);
    if (error) return toast(friendlyError(error));
    if (sid) { toast('Sparat som pass. Lägg till övning och försök om du vill.', 3500); location.hash = `#/pass/${sid}/redigera`; }
    else { toast('Gången sparad'); location.hash = `#/spar/${id}`; }
  };
  $('#st', app).onclick = () => {
    run.started_at = new Date().toISOString(); $('#dot', app).classList.remove('off');
    $('#ctl', app).innerHTML = '<button class="btn" id="fin">■ Avsluta och spara</button>';
    $('#fin', app).onclick = finish;
    startGps(pt => { if (!last || dist(last, pt) >= 2) { run.path.push(pt); last = pt; line.setLatLngs(run.path); $('#len', app).textContent = pathLen(run.path) + ' m'; } },
      (acc, pos) => { const a = $('#acc', app); if (a) a.textContent = `±${Math.round(acc)} m`; me.setLatLng(pos); if (!map.hasLayer(me)) me.addTo(map); });
  };
}
