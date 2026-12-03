import { activeDog } from './core.js';
import { makeMap, pickPlace, placeHtml, drawPlace } from './karta.js';
import { MK, applyLaid, pickLaidTrack } from './spar.js';
import { openGuide } from './ovning.js';
import { mediaBlock, pendingThumbs, addPending, flushPending } from './media.js';
import { sb, state, $, $$, esc, nl2br, fmtDate, toLocalInput, toast, setTitle, friendlyError, openModal, closeModal,
  confirmBox, discName, dogName, behavior, activeDogs, cacheGet, cacheSet, cacheDel, queueSave, CATS, discIcon, dogAvatar, personAvatar } from './core.js';

// ============ hjälp ============
export function rate(trials) {
  if (!trials?.length) return null;
  return Math.round(100 * trials.filter(Boolean).length / trials.length);
}
export function suggestion(trials) {
  if (!trials || trials.length < 5) return null;
  const last = trials.slice(-5), ok = last.filter(Boolean).length;
  if (ok === 5) return 'hoj';
  if (ok === 4) return 'stanna';
  return 'sank';
}
const DEC = { hoj: 'Höj nivån', stanna: 'Stanna på nivån', sank: 'Sänk nivån' };
const TRACK_KIND = { bruksspar: 'Bruksspår', viltspar: 'Viltspår', igp: 'IGP spår', sok: 'Sök', ovrigt: 'Övrigt' };

function haversine(a, b) {
  const R = 6371000, r = x => x * Math.PI / 180;
  const dLat = r(b[0] - a[0]), dLng = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export function pathLength(p) { let s = 0; for (let i = 1; i < (p?.length || 0); i++) s += haversine(p[i - 1], p[i]); return Math.round(s); }

export function drawMap(el, track) {
  if (!window.L || !el) return;
  const laid = track?.laid_path || [], dog = track?.dog_path || [];
  if (!laid.length && !dog.length) { el.hidden = true; return; }
  el.hidden = false;
  const map = makeMap(el);
  const layers = [];
  if (laid.length) layers.push(L.polyline(laid, { color: '#b8742a', weight: 4 }).addTo(map));
  if (dog.length) layers.push(L.polyline(dog, { color: '#2f4a3a', weight: 3, dashArray: '6 6' }).addTo(map));
  let nr = 0;
  for (const m of track?.markers || []) { const num = m.type === 'apport' ? ++nr : 0;
    layers.push(L.marker([m.lat, m.lng], { icon: L.divIcon({ className: 'mk', html: `<span>${MK[m.type]?.i || '📍'}${num ? `<i>${num}</i>` : ''}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(map)); }
  const b = L.featureGroup(layers).getBounds();
  map.fitBounds(b.pad(0.2));
  setTimeout(() => map.invalidateSize(), 150);
  return map;
}

// ============ spara (med kö om nätet saknas) ============
async function pushSession(p) {
  const { session, exercises, track, shares, progress } = p;
  let r = await sb.from('sessions').upsert(session); if (r.error) throw r.error;
  r = await sb.from('session_exercises').delete().eq('session_id', session.id); if (r.error) throw r.error;
  if (exercises.length) { r = await sb.from('session_exercises').insert(exercises); if (r.error) throw r.error; }
  if (track) { r = await sb.from('tracks').upsert(track); if (r.error) throw r.error; }
  else { r = await sb.from('tracks').delete().eq('session_id', session.id); if (r.error) throw r.error; }
  if (shares) {
    const groups = Array.isArray(shares) ? shares : shares.groups || [], users = Array.isArray(shares) ? [] : shares.users || [];
    r = await sb.from('session_shares').delete().eq('session_id', session.id); if (r.error) throw r.error;
    const rows = [...groups.map(g => ({ session_id: session.id, group_id: g })), ...users.map(u => ({ session_id: session.id, user_id: u }))];
    if (rows.length) { r = await sb.from('session_shares').insert(rows); if (r.error) throw r.error; }
  }
  if (progress.length) {
    r = await sb.from('dog_progress').upsert(progress.map(x => ({ ...x, updated_at: new Date().toISOString() })));
    if (r.error) throw r.error;
  }
}
function isNetErr(e) { return !navigator.onLine || /Failed to fetch|NetworkError|Load failed/i.test(e?.message || ''); }

export async function flushQueue() {
  const q = cacheGet('queue') || [];
  if (!q.length || !navigator.onLine) return 0;
  const left = []; let done = 0;
  for (const p of q) {
    try { await pushSession(p); done++; } catch (e) { if (isNetErr(e)) left.push(p); else { console.error(e); left.push(p); } }
  }
  cacheSet('queue', left);
  if (done) toast(`${done} pass som väntade är nu sparade`);
  return done;
}

// ============ lista ============
export async function viewPassList(app, params) {
  setTitle('Pass');
  const tab = params.get('vy') || 'gjorda';
  const dogF = params.get('hund') || '';
  const pending = (cacheGet('queue') || []).length;
  app.innerHTML = `
    ${pending ? `<div class="notice">${pending} pass väntar på att sparas när du har nät.</div>` : ''}
    <div class="btns"><a class="btn" href="#/pass/ny">＋ Logga pass</a><a class="btn secondary" href="#/pass/ny?status=planerad">Planera pass</a></div>
    <div class="tabs" id="vyTabs">
      <button data-v="gjorda" class="${tab === 'gjorda' ? 'on' : ''}">Gjorda</button>
      <button data-v="planerade" class="${tab === 'planerade' ? 'on' : ''}">Planerade</button>
      <button data-v="tillmig" class="${tab === 'tillmig' ? 'on' : ''}">Till mig</button>
      <button data-v="spar">Spår</button>
    </div>
    ${activeDogs().length > 1 ? `<div class="chips" id="dogTabs">
      <button class="chip ${!dogF ? 'on' : ''}" data-d="">Alla</button>
      ${activeDogs().map(d => `<button class="chip ${dogF === d.id ? 'on' : ''}" data-d="${d.id}">${dogAvatar(d, 24)}${esc(d.name)}</button>`).join('')}
    </div>` : ''}
    <div id="list"><p class="muted">Hämtar…</p></div>`;
  const go = (v, d) => { history.replaceState(null, '', `#/pass?vy=${v}${d ? '&hund=' + d : ''}`); window.dispatchEvent(new HashChangeEvent('hashchange')); };
  $$('#vyTabs button', app).forEach(b => b.onclick = () => b.dataset.v === 'spar' ? (location.hash = '#/spar') : go(b.dataset.v, dogF));
  $$('#dogTabs button', app).forEach(b => b.onclick = () => go(tab, b.dataset.d));

  if (tab === 'tillmig') return sharedToMe(app);
  const dr = draftRows(tab === 'planerade' ? 'planerad' : 'genomford');
  if (dr) { const box = document.createElement('div'); box.innerHTML = `<h2 style="margin-top:4px">Utkast</h2><div class="list">${dr}</div><h2>${tab === 'planerade' ? 'Planerade' : 'Gjorda'}</h2>`;
    $('#list', app).before(box); bindDrafts(box, () => viewPassList(app, params)); }
  let q = sb.from('sessions').select('*, session_exercises(title, trials, decision, level), tracks(kind, length_m)')
    .eq('owner_id', state.user.id);
  if (dogF) q = q.eq('dog_id', dogF);
  if (tab === 'planerade') q = q.eq('status', 'planerad').order('date', { ascending: true });
  else q = q.neq('status', 'planerad').order('date', { ascending: false }).limit(100);
  const { data, error } = await q;
  const list = $('#list', app);
  if (error) { list.innerHTML = `<p class="muted">${esc(friendlyError(error))}</p>`; return; }
  if (!data.length) {
    list.innerHTML = `<div class="empty">${tab === 'planerade' ? 'Inga planerade pass.' : 'Inga pass loggade ännu.'}<br>
      ${state.dogs.length ? '' : '<a href="#/hundar/ny">Lägg först till en hund</a>'}</div>`;
    return;
  }
  list.innerHTML = `<div class="list">${data.map(x => sessionCard(x)).join('')}</div>`;
  $$('[data-id]', list).forEach(c => c.onclick = () => openSession(c));
}

async function sharedToMe(app) {
  const list = $('#list', app);
  const { data, error } = await sb.from('sessions').select('*, session_exercises(title, trials, decision, level), tracks(kind, length_m), session_shares(user_id, group_id)')
    .neq('owner_id', state.user.id).order('date', { ascending: false }).limit(60);
  if (error) { list.innerHTML = `<p class="muted">${esc(friendlyError(error))}</p>`; return; }
  if (!data.length) { list.innerHTML = '<div class="card center small muted">Inga pass delade med dig ännu. När en vän eller din grupp skapar eller delar ett pass syns det här.</div>'; return; }
  const ids = [...new Set(data.map(x => x.owner_id))];
  const { data: ps } = await sb.from('profiles').select('id, display_name, photo_url').in('id', ids);
  const pm = Object.fromEntries((ps || []).map(p => [p.id, p]));
  const row = x => { const p = pm[x.owner_id]; const direct = x.session_shares.some(z => z.user_id === state.user.id);
    const grp = x.session_shares.map(z => state.groups.find(g => g.id === z.group_id)?.name).filter(Boolean)[0];
    return `<div class="item link" data-sid="${x.id}">${personAvatar(p, 40)}<div class="grow"><b>${x.for_others ? '🎁 ' : ''}${esc(p?.display_name || '')}${direct ? '' : grp ? ' · ' + esc(grp) : ''}</b>
      <div class="sub">${esc(fmtDate(x.date, true))} · ${esc(x.session_exercises.map(e => e.title).join(', ') || x.notes || 'Pass')}</div></div>
      ${x.for_others ? '<span class="pill orange">Till dig</span>' : x.status === 'planerad' ? '<span class="pill">Planerat</span>' : '<span class="chev">›</span>'}</div>`; };
  list.innerHTML = `<div class="list">${data.map(row).join('')}</div>`;
  $$('[data-sid]', list).forEach(r => r.onclick = () => { location.hash = `#/pass/${r.dataset.sid}`; });
}

export function sessionCard(s, showOwner) {
  const ex = s.session_exercises || [];
  const all = ex.flatMap(e => e.trials || []);
  const r = rate(all);
  const tr = (s.tracks || [])[0];
  const dog = state.dogs.find(d => d.id === s.dog_id);
  const right = s.status === 'planerad' ? '<span class="pill orange">Planerat</span>' : s.status === 'installd' ? '<span class="pill">Inställt</span>'
    : (r !== null ? `<span class="pill green">${r}%</span>` : '');
  const what = ex.map(e => e.title).join(', ') + (tr ? `${ex.length ? ' · ' : ''}${TRACK_KIND[tr.kind] || 'Spår'}${tr.length_m ? ' ' + tr.length_m + ' m' : ''}` : '');
  return `<div class="item link" data-id="${s.id}" data-status="${s.status}">${dog ? dogAvatar(dog, 40) : '<span class="ico">🐾</span>'}
    <div class="grow"><b>${esc(fmtDate(s.date, true))}</b><div class="sub">${esc(showOwner || dogName(s.dog_id))}${what ? ' · ' + esc(what) : ''}</div></div>${right}</div>`;
}
export const openSession = el => { location.hash = el.dataset.status === 'planerad' ? `#/pass/${el.dataset.id}/redigera` : `#/pass/${el.dataset.id}`; };

// ============ detalj ============
export async function viewPassDetail(app, id) {
  setTitle('Pass', true);
  const { data: s, error } = await sb.from('sessions')
    .select('*, session_exercises(*), tracks(*), session_shares(group_id, user_id), group_events(title)').eq('id', id).maybeSingle();
  if (error || !s) { app.innerHTML = `<div class="empty">Passet hittades inte.</div>`; return; }
  const mine = s.owner_id === state.user.id;
  let owner = '', dog = dogName(s.dog_id);
  if (!mine) {
    const [p, d] = await Promise.all([
      sb.from('profiles').select('display_name').eq('id', s.owner_id).maybeSingle(),
      s.dog_id ? sb.from('dogs').select('name, breed').eq('id', s.dog_id).maybeSingle() : { data: { name: 'Pass till dig' } }]);
    owner = p.data?.display_name || ''; dog = d.data?.name || '';
  }
  const ex = (s.session_exercises || []).sort((a, b) => a.position - b.position);
  const tr = (s.tracks || [])[0];
  const dogObj = mine ? state.dogs.find(d => d.id === s.dog_id) : { name: dog };
  app.innerHTML = `
    <div class="card"><div class="row">${dogAvatar(dogObj, 48)}<div class="grow"><div class="title">${esc(fmtDate(s.date, true))}</div>
      <div class="sub muted small">${esc(dog)}${owner ? ' · ' + esc(owner) : ''}${s.place ? ' · ' + esc(s.place) : ''}</div></div></div>
      ${s.group_events ? `<div class="small" style="margin-top:6px">👥 ${esc(s.group_events.title)}</div>` : ''}
      ${(s.weather || s.duration_min || s.form || s.stress) ? `<div style="margin-top:6px">
        ${s.duration_min ? `<span class="pill">${s.duration_min} min</span>` : ''}${s.weather ? `<span class="pill">${esc(s.weather)}</span>` : ''}
        ${s.form ? `<span class="pill">Dagsform ${s.form}/5</span>` : ''}${s.stress ? `<span class="pill">Stress ${s.stress}/5</span>` : ''}</div>` : ''}
      ${s.notes ? `<p class="small">${nl2br(s.notes)}</p>` : ''}</div>
    ${s.place_lat != null ? `<h2>Plats${s.place ? ': ' + esc(s.place) : ''}</h2><div class="card" style="padding:8px">${placeHtml(s.place_lat, s.place_lng, '', 'pmap')}</div>` : ''}
    ${ex.length ? `<h2>Övningar</h2><div class="list">${ex.map(e => {
      const b = behavior(e.behavior_id); const lv = b?.levels?.find(l => l.nr === e.level); const r = rate(e.trials);
      return `<div class="item"><div class="grow"><div class="row between"><b>${b ? discIcon(b.discipline_id) + ' ' : ''}${esc(e.title)}</b>${r !== null ? `<span class="pill green">${r}%</span>` : ''}</div>
        ${e.level ? `<div class="sub">Nivå ${e.level}${lv ? ': ' + esc(lv.text) : ''}</div>` : ''}
        ${(e.trials || []).length ? `<div class="trials">${e.trials.map(t => `<span class="trial ${t ? 'y' : 'n'}">${t ? '✓' : '✗'}</span>`).join('')}</div>` : ''}
        ${e.decision ? `<div class="sub">Beslut: ${DEC[e.decision]}</div>` : ''}
        ${e.reward || e.notes ? `<div class="sub">${esc([e.reward && 'Belöning: ' + e.reward, e.notes].filter(Boolean).join(' · '))}</div>` : ''}</div></div>`;
    }).join('')}</div>` : ''}
    ${tr ? `<h2>${esc(TRACK_KIND[tr.kind] || 'Spår')}</h2><div class="card">
      <div>${tr.length_m ? `<span class="pill">${tr.length_m} m</span>` : ''}
        ${tr.laid_at && tr.started_at ? `<span class="pill">Ålder ${Math.round((new Date(tr.started_at) - new Date(tr.laid_at)) / 60000)} min</span>` : ''}
        ${tr.angles != null ? `<span class="pill">${tr.angles} vinklar</span>` : ''}${tr.blood_dl ? `<span class="pill">${tr.blood_dl} dl blod</span>` : ''}
        ${tr.articles != null ? `<span class="pill">Apporter ${tr.articles_found ?? '?'}/${tr.articles}</span>` : ''}
        ${tr.wind ? `<span class="pill">Vind: ${esc(tr.wind)}</span>` : ''}${tr.ground ? `<span class="pill">${esc(tr.ground)}</span>` : ''}</div>
      <div class="map" id="map"></div>
      ${tr.laid_path?.length || tr.dog_path?.length ? '<div class="small muted">Brun linje: spårläggning. Grön streckad: hunden.</div>' : ''}
      ${tr.result ? `<p class="small">${nl2br(tr.result)}</p>` : ''}
      ${tr.laid_track_id ? `<a class="btn secondary small block" style="margin-top:8px" href="#/spar/${tr.laid_track_id}">👣 Öppna spåret i spårläggaren</a>` : ''}</div>` : ''}
    <div id="dmedwrap"><h2>📷 Bilder och film</h2><div id="dmed"></div></div>
    ${mine ? `<div class="btns" style="margin-top:4px"><a class="btn" href="#/pass/${s.id}/redigera">Ändra</a><button class="btn secondary" id="share">Dela</button><button class="btn secondary" id="copy">Gör om</button></div>
      <div class="small muted center">${s.session_shares?.length ? 'Delat med ' + s.session_shares.map(x => esc(x.group_id ? state.groups.find(g => g.id === x.group_id)?.name || '' : (state.friends || []).find(f => f.id === x.user_id)?.display_name || '')).join(', ') : 'Inte delat'}</div>
      <div class="dangerzone"><button class="btn danger small" id="del">Ta bort passet</button></div>`
    : `<div class="btns" style="margin-top:4px"><a class="btn" href="#/pass/ny?fran=${s.id}">▶ Gör passet nu</a><a class="btn secondary" href="#/pass/ny?fran=${s.id}&status=planerad">Lägg i min plan</a></div>
      <div class="small muted center">Övningarna läggs in för din hund på din egen nivå.</div>`}`;
  if (tr) drawMap($('#map', app), tr);
  if (s.place_lat != null) drawPlace($('#pmap', app), s.place_lat, s.place_lng);
  mediaBlock($('#dmed', app), { session_id: s.id }, { canAdd: mine, meta: { session_id: s.id, dog_id: s.dog_id } })
    .then(f => { if (!f.length && !mine) $('#dmedwrap', app)?.remove(); });
  if (!mine) return;
  $('#del', app).onclick = async () => {
    if (!await confirmBox('Ta bort passet? Det går inte att ångra.', 'Ta bort')) return;
    const { error } = await sb.from('sessions').delete().eq('id', s.id);
    if (error) return toast(friendlyError(error));
    toast('Passet borttaget'); location.hash = '#/pass';
  };
  $('#copy', app).onclick = () => { location.hash = `#/pass/ny?fran=${s.id}`; };
  $('#share', app).onclick = () => shareDialog(s.id, s.session_shares || []);
}

function shareDialog(sid, current) {
  const fr = state.friends || [];
  if (!state.groups.length && !fr.length) return toast('Lägg till vänner eller gå med i en grupp för att kunna dela.');
  const hasG = new Set(current.filter(x => x.group_id).map(x => x.group_id)), hasU = new Set(current.filter(x => x.user_id).map(x => x.user_id));
  openModal(`<h2>Dela passet</h2><p class="small muted" style="margin-top:0">De du delar med ser passet, övningarna och spåret och kan göra det med sin egen hund.</p>
    ${shareChoices(hasG, hasU)}
    <div class="btns"><button class="btn" id="ok">Spara</button><button class="btn secondary" id="no">Avbryt</button></div>`, s => {
    $('#no', s).onclick = closeModal;
    $('#ok', s).onclick = async () => {
      const g = $$('[data-sg]:checked', s).map(i => i.dataset.sg), u = $$('[data-su]:checked', s).map(i => i.dataset.su);
      let r = await sb.from('session_shares').delete().eq('session_id', sid);
      const rows = [...g.map(x => ({ session_id: sid, group_id: x })), ...u.map(x => ({ session_id: sid, user_id: x }))];
      if (!r.error && rows.length) r = await sb.from('session_shares').insert(rows);
      if (r.error) return toast(friendlyError(r.error));
      closeModal(); toast(rows.length ? 'Delat' : 'Delning borttagen');
      route_reload();
    };
  });
}
const route_reload = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
function shareChoices(hasG, hasU) {
  const fr = state.friends || [];
  return `${fr.length ? `<h2>Vänner</h2><div class="list">${fr.map(p => `<label class="item check">${personAvatar(p, 32)}<span class="grow">${esc(p.display_name)}</span><input type="checkbox" data-su="${p.id}" ${hasU.has(p.id) ? 'checked' : ''}></label>`).join('')}</div>` : ''}
    ${state.groups.length ? `<h2>Grupper</h2><div class="list">${state.groups.map(g => `<label class="item check"><span class="ico">👥</span><span class="grow">${esc(g.name)}</span><input type="checkbox" data-sg="${g.id}" ${hasG.has(g.id) ? 'checked' : ''}></label>`).join('')}</div>` : ''}`;
}

// ============ redigera / nytt pass ============
let ed = null;      // passet som redigeras
let watchId = null, wakeLock = null, recording = null;

function blankSession(status) {
  return {
    session: { id: crypto.randomUUID(), owner_id: state.user.id, dog_id: activeDog()?.id || null, status: status || 'genomford',
      date: new Date().toISOString(), place: '', weather: '', form: null, stress: null, duration_min: null, notes: '',
      plan_id: null, group_event_id: null },
    exercises: [], track: null, shares: [], userShares: [], progressMap: {}, isNew: true,
  };
}

async function loadProgress(dogId) {
  if (!dogId) return {};
  const { data } = await sb.from('dog_progress').select('behavior_id, level').eq('dog_id', dogId);
  return Object.fromEntries((data || []).map(r => [r.behavior_id, r.level]));
}

export async function viewPassEdit(app, id, params) {
  stopRecording();
  setTitle(id ? 'Ändra pass' : (params.get('status') === 'planerad' ? 'Planera pass' : 'Nytt pass'), true);
  if (!state.dogs.length) { app.innerHTML = `<div class="empty">Lägg till en hund först.<br><br><a class="btn" href="#/hundar/ny">Lägg till hund</a></div>`; return; }

  if (id) {
    const { data: s, error } = await sb.from('sessions').select('*, session_exercises(*), tracks(*), session_shares(group_id, user_id)').eq('id', id).maybeSingle();
    if (error || !s || s.owner_id !== state.user.id) { app.innerHTML = `<div class="empty">Passet hittades inte.</div>`; return; }
    const { session_exercises, tracks, session_shares, ...sess } = s;
    ed = { session: sess, exercises: session_exercises.sort((a, b) => a.position - b.position), track: tracks[0] || null,
      shares: session_shares.filter(x => x.group_id).map(x => x.group_id), userShares: session_shares.filter(x => x.user_id).map(x => x.user_id), isNew: false };
    if (sess.status === 'planerad') { ed.wasPlanned = true; }
  } else {
    const draft = params.get('utkast') ? getDrafts()[params.get('utkast')] : null;
    if (draft) {
      ed = draft;
    } else {
      ed = blankSession(params.get('status'));
      if (params.get('hund')) ed.session.dog_id = params.get('hund');
      if (params.get('traff')) {
        const { data: ev } = await sb.from('group_events').select('*').eq('id', params.get('traff')).maybeSingle();
        if (ev) {
          ed.session.group_event_id = ev.id; ed.session.place = ev.place || ''; ed.session.date = ev.starts_at;
          ed.shares = [ev.group_id];
          const sign = await sb.from('event_signups').select('dog_id').eq('event_id', ev.id).eq('user_id', state.user.id).maybeSingle();
          if (sign.data?.dog_id) ed.session.dog_id = sign.data.dog_id;
        }
      }
      if (params.get('fran')) {
        const { data: src } = await sb.from('sessions').select('*, session_exercises(*), tracks(*)').eq('id', params.get('fran')).maybeSingle();
        if (src) {
          const other = src.owner_id !== state.user.id;
          ed.session.dog_id = other || !src.dog_id ? (params.get('hund') || activeDog()?.id || null) : src.dog_id; ed.session.place = src.place; ed.session.place_lat = src.place_lat; ed.session.place_lng = src.place_lng;
          if (other) { ed.session.notes = src.notes || ''; ed.session.date = src.date > new Date().toISOString() ? src.date : ed.session.date; ed.fromOther = true; }
          ed.exercises = src.session_exercises.sort((a, b) => a.position - b.position)
            .map(e => ({ behavior_id: e.behavior_id, title: e.title, level: e.level, trials: [], reward: e.reward, notes: '', decision: null }));
          if (src.tracks[0]) { const t = src.tracks[0]; ed.track = { kind: t.kind, length_m: t.length_m, angles: t.angles, articles: t.articles, blood_dl: t.blood_dl }; }
        }
      }
    }
  }
  ed.progressMap = await loadProgress(ed.session.dog_id);
  if (ed.pickDisc === undefined) ed.pickDisc = null;
  // förslag: övningar som ska vara med från start, med föreslagen nivå
  if (ed.isNew && params.get('ovning')) {
    for (const part of params.get('ovning').split(',')) {
      const [bid, lvl] = part.split(':'); const b = behavior(bid);
      if (b && !ed.exercises.some(e => e.behavior_id === b.id))
        ed.exercises.push({ behavior_id: b.id, title: b.name, level: +lvl || ed.progressMap[b.id] || 1, trials: [], reward: '', notes: '', decision: null });
    }
    saveDraft();
  }
  // planerat pass som öppnas för att genomföras
  if (ed.wasPlanned && params.get('gor') === '1') { ed.session.status = 'genomford'; ed.session.date = new Date().toISOString(); }
  renderEditor(app);
}

// Utkast: varje påbörjat nytt pass sparas i telefonen och syns i passlistan tills det sparas eller kastas
export function getDrafts() {
  const d = cacheGet('drafts') || {};
  const old = cacheGet('draft');
  if (old?.session?.id) { d[old.session.id] = old; cacheDel('draft'); cacheSet('drafts', d); }
  return d;
}
function delDraft(id) { const d = getDrafts(); delete d[id]; cacheSet('drafts', d); }
function saveDraft() {
  if (!ed?.isNew) return;
  const s = ed.session;
  const empty = !ed.exercises.length && !s.notes && !ed.track && !s.place;
  if (empty) return delDraft(s.id);
  const d = getDrafts(); ed.savedAt = Date.now(); const { media, ...keep } = ed; d[s.id] = keep; cacheSet('drafts', d);
}
export function draftRows(status) {
  const list = Object.values(getDrafts()).filter(x => status ? (status === 'planerad') === (x.session.status === 'planerad') : true)
    .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  return list.map(x => { const dog = state.dogs.find(d => d.id === x.session.dog_id);
    return `<div class="item link" data-draft="${x.session.id}">${dog ? dogAvatar(dog, 40) : '<span class="ico">📝</span>'}<div class="grow"><b>Utkast · ${esc(fmtDate(x.session.date, true))}</b>
      <div class="sub">${esc([x.session.for_others ? 'Åt någon annan' : dog?.name, x.exercises.map(e => e.title).join(', ') || x.session.notes].filter(Boolean).join(' · '))}</div></div>
      <span class="pill">${x.session.status === 'planerad' ? 'Planering' : 'Pass'}</span><button class="btn ghost small" data-deldraft="${x.session.id}">✕</button></div>`; }).join('');
}
export function bindDrafts(root, after) {
  $$('[data-draft]', root).forEach(r => r.onclick = () => { location.hash = `#/pass/ny?utkast=${r.dataset.draft}`; });
  $$('[data-deldraft]', root).forEach(b => b.onclick = async ev => { ev.stopPropagation();
    if (await confirmBox('Kasta utkastet?', 'Kasta')) { delDraft(b.dataset.deldraft); after && after(); } });
}

function renderEditor(app) {
  const s = ed.session;
  ed.media ||= [];
  const planned = s.status === 'planerad';
  const dog = state.dogs.find(d => d.id === s.dog_id);
  const discOfEx = ed.exercises.map(e => behavior(e.behavior_id)?.discipline_id).filter(Boolean);
  const hasTrackDisc = discOfEx.some(id => state.disciplines.find(d => d.id === id)?.has_track);
  const picking = ed.picking ?? !ed.exercises.length;
  const anyDetail = s.form || s.stress || s.duration_min || s.weather || s.notes;
  app.innerHTML = `
    ${planned && ed.wasPlanned ? `<a class="btn block" href="#/pass/${s.id}/redigera?gor=1" style="margin-bottom:.6rem">▶ Kör passet nu</a>` : ''}
    ${activeDogs().length > 1 || planned ? `<div class="chips">${activeDogs().map(d => `<button type="button" class="chip ${d.id === s.dog_id ? 'on' : ''}" data-dog="${d.id}">${dogAvatar(d, 26)}${esc(d.name)}</button>`).join('')}
      ${planned ? `<button type="button" class="chip ${s.for_others ? 'on' : ''}" data-dog="andra">🎁 Åt någon annan</button>` : ''}</div>` : ''}
    ${s.for_others ? '<div class="notice tip">Passet skapas åt en vän eller en grupp. Välj vem längst ner. De lägger in det för sin egen hund.</div>' : ''}
    ${ed.fromOther ? '<div class="notice tip">Passet kommer från någon annan. Nivåerna är satta efter din hund.</div>' : ''}


    ${(() => { const st = !ed.exercises.length ? 1 : planned ? 2 : ed.exercises.some(e => e.trials?.length) ? 3 : 2;
      const names = planned ? ['Välj övningar', 'Spara'] : ['Välj övning', 'Träna', 'Spara'];
      return `<div class="stepper">${names.map((n, i) => `<div class="${i + 1 === st ? 'on' : i + 1 < st ? 'done' : ''}"><span>${i + 1 < st ? '✓' : i + 1}</span>${n}</div>`).join('')}</div>`; })()}
    ${ed.exercises.length && !planned ? `<h2 class="stephead"><span>2</span>Träna${ed.exercises.length > 1 ? ' övningarna' : ''}</h2>` : ''}
    <div id="exs">${ed.exercises.map((e, i) => exerciseCard(e, i, planned)).join('')}</div>

    ${picking ? picker() : `<div class="btns"><button class="btn secondary" id="openPick">＋ Lägg till en övning till</button></div>`}

    ${ed.track ? `<h2>Spår</h2>${trackForm(ed.track, planned)}`
      : (hasTrackDisc ? `<button class="btn secondary block" id="addTrack">👣 Lägg till spår med längd och GPS</button>` : '')}

    <details class="box" id="when"><summary><span>📅 När och var: ${esc(fmtDate(s.date, true))}${s.place ? ' · ' + esc(s.place) : ''}${planned ? ' · <b>Planerat</b>' : ''}</span></summary>
      <div class="grid2">
        <div><label>Datum och tid</label><input type="datetime-local" id="date" value="${toLocalInput(s.date)}"></div>
        <div><label>Plats</label><input id="place" value="${esc(s.place)}" placeholder="t.ex. skogen"></div>
      </div>
      <button type="button" class="btn secondary small block" style="margin-top:8px" id="pin">📍 ${s.place_lat != null ? 'Plats på kartan vald · ändra' : 'Sätt plats på kartan'}</button>
      <label>Typ av pass</label><select id="status">
        <option value="genomford" ${s.status === 'genomford' ? 'selected' : ''}>Gjort pass</option>
        <option value="planerad" ${planned ? 'selected' : ''}>Planerat pass</option>
        <option value="installd" ${s.status === 'installd' ? 'selected' : ''}>Inställt</option></select>
    </details>
    <details class="box" id="medbox" ${ed.media.length ? 'open' : ''}><summary><span>📷 Bilder, film och filer${ed.media.length ? ` (${ed.media.length} nya)` : ''}</span></summary>
      ${ed.isNew ? '' : '<div id="smed"></div>'}
      <div id="pmed">${pendingThumbs(ed.media.map((p, i) => ({ ...p, i })).filter(p => !p.behavior_id))}</div>
      <button type="button" class="btn secondary block" id="addMed">📷 Lägg till bild, film eller fil</button>
      <div class="small muted center" style="margin-top:4px">Sparas när du sparar passet. Film högst 50 MB.</div></details>

    ${planned ? `<label>Anteckning</label><textarea id="notes" placeholder="Vad ska tränas?">${esc(s.notes)}</textarea>` : `
    <details class="box" ${anyDetail ? 'open' : ''}><summary><span>📝 Hur gick passet?</span></summary>
      <label>Hundens dagsform (1 dålig, 5 toppen)</label>
      <div class="scale" id="form">${[1,2,3,4,5].map(n => `<button type="button" class="${s.form === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>
      <label>Stress (1 avslappnad, 5 stark stress)</label>
      <div class="scale" id="stress">${[1,2,3,4,5].map(n => `<button type="button" class="${s.stress === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>
      <div class="grid2">
        <div><label>Längd (min)</label><input type="number" id="dur" inputmode="numeric" value="${s.duration_min ?? ''}"></div>
        <div><label>Väder</label><input id="weather" value="${esc(s.weather)}" placeholder="+5, lätt regn"></div>
      </div>
      <label>Anteckningar</label><textarea id="notes" placeholder="Vad gick bra, vad ändrar du till nästa gång?">${esc(s.notes)}</textarea>
    </details>`}

    ${state.groups.length || (state.friends || []).length ? `<details class="box" ${ed.shares.length || ed.userShares?.length || s.for_others ? 'open' : ''}><summary><span>${s.for_others ? '🎁 Till vem?' : '👥 Dela med vänner och grupper'}${(ed.shares.length + (ed.userShares?.length || 0)) ? ` (${ed.shares.length + (ed.userShares?.length || 0)})` : ''}</span></summary>
      ${shareChoices(new Set(ed.shares), new Set(ed.userShares || []))}</details>` : ''}

    ${ed.exercises.length ? `<h2 class="stephead"><span>${planned ? 2 : 3}</span>${planned ? 'Spara' : 'Klara? Spara passet'}</h2>` : ''}
    <div class="savebar"><button class="btn" id="save">Spara ${planned ? 'planerat pass' : 'passet'}</button>
      ${ed.isNew ? '<button class="btn secondary" id="discard" style="flex:0 0 auto">Avbryt</button>' : `<a class="btn secondary" style="flex:0 0 auto" href="#/pass/${s.id}">Avbryt</a>`}</div>`;

  const on = (sel, ev, fn) => { const el = $(sel, app); if (el) el[ev] = fn; };
  $$('[data-dog]', app).forEach(b => b.onclick = async () => {
    if (b.dataset.dog === 'andra') { s.dog_id = null; s.for_others = true; ed.showAll = true; ed.pickDisc = null; ed.progressMap = {}; saveDraft(); return renderEditor(app); }
    s.for_others = false;
    if (b.dataset.dog === s.dog_id) return renderEditor(app);
    s.dog_id = b.dataset.dog; ed.pickDisc = null; ed.showAll = false; ed.progressMap = await loadProgress(s.dog_id);
    ed.exercises.forEach(x => { if (x.behavior_id && !x.trials.length) x.level = ed.progressMap[x.behavior_id] || 1; });
    saveDraft(); renderEditor(app);
  });
  on('#status', 'onchange', e => { s.status = e.target.value; saveDraft(); renderEditor(app); });
  on('#date', 'onchange', e => { s.date = new Date(e.target.value).toISOString(); saveDraft(); });
  on('#place', 'oninput', e => { s.place = e.target.value; saveDraft(); });
  on('#pin', 'onclick', () => pickPlace(s.place_lat != null ? { lat: s.place_lat, lng: s.place_lng } : null, p => {
    s.place_lat = p?.lat ?? null; s.place_lng = p?.lng ?? null; saveDraft(); renderEditor(app); setTimeout(() => { const w = $('#when', app); if (w) w.open = true; }, 0); }));
  on('#weather', 'oninput', e => { s.weather = e.target.value; saveDraft(); });
  on('#dur', 'oninput', e => { s.duration_min = e.target.value ? +e.target.value : null; saveDraft(); });
  on('#notes', 'oninput', e => { s.notes = e.target.value; saveDraft(); });
  for (const k of ['form', 'stress']) $$(`#${k} button`, app).forEach(b => b.onclick = () => { s[k] = s[k] === +b.dataset.n ? null : +b.dataset.n; saveDraft(); renderEditor(app); });
  $$('[data-sg], [data-su]', app).forEach(c => c.onchange = () => { ed.shares = $$('[data-sg]:checked', app).map(x => x.dataset.sg); ed.userShares = $$('[data-su]:checked', app).map(x => x.dataset.su); saveDraft(); });
  on('#openPick', 'onclick', () => { ed.picking = true; renderEditor(app); $('#picker', app)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  on('#addTrack', 'onclick', () => {
    const disc = discOfEx.find(id => state.disciplines.find(d => d.id === id)?.has_track);
    ed.track = { id: crypto.randomUUID(), kind: disc === 'viltspar' ? 'viltspar' : disc === 'igp' ? 'igp' : 'bruksspar', laid_path: [], dog_path: [] };
    saveDraft(); renderEditor(app);
  });
  on('#discard', 'onclick', async () => { if (await confirmBox('Kasta passet utan att spara?', 'Kasta')) { stopRecording(); delDraft(s.id); location.hash = '#/pass'; } });
  on('#save', 'onclick', () => save(app));
  on('#addMed', 'onclick', async () => { if (await addPending(ed.media)) { renderEditor(app); $('#medbox', app).open = true; } });
  $$('#pmed [data-prm]', app).forEach(x => x.onclick = () => { URL.revokeObjectURL(ed.media[+x.dataset.prm].url); ed.media.splice(+x.dataset.prm, 1); renderEditor(app); $('#medbox', app).open = true; });
  if (!ed.isNew) mediaBlock($('#smed', app), { session_id: s.id }, { canAdd: false });
  bindPicker(app);

  $$('.ex[data-i]', app).forEach(card => bindEx(app, card));
  if (ed.track) bindTrack(app);
}


function refreshEx(app, i) {
  const old = $(`.ex[data-i="${i}"]`, app); if (!old) return renderEditor(app);
  const tmp = document.createElement('div'); tmp.innerHTML = exerciseCard(ed.exercises[i], i, ed.session.status === 'planerad');
  const card = tmp.firstElementChild; old.replaceWith(card); bindEx(app, card);
  // stegvisaren följer med: steg 3 när första försöket är gjort
  const sp = $('.stepper', app); if (sp && ed.session.status !== 'planerad') { const st = ed.exercises.some(e => e.trials?.length) ? 3 : 2;
    [...sp.children].forEach((d, k) => { d.className = k + 1 === st ? 'on' : k + 1 < st ? 'done' : ''; d.firstElementChild.textContent = k + 1 < st ? '✓' : k + 1; }); }
}
function bindEx(app, card) {
  const i = +card.dataset.i, e = ed.exercises[i];
  const q = sel => $(sel, card);
  const tap = (el, fn) => { if (!el) return; el.addEventListener('click', ev => { ev.preventDefault(); fn(); }); };
  const re = () => { saveDraft(); refreshEx(app, i); };
  tap(q('.bigbtns .y'), () => { e.trials.push(true); autoDecision(e); re(); if (navigator.vibrate) navigator.vibrate(15); });
  tap(q('.bigbtns .n'), () => { e.trials.push(false); autoDecision(e); re(); if (navigator.vibrate) navigator.vibrate([10, 40, 10]); });
  tap(q('.bigbtns .u'), () => { e.trials.pop(); autoDecision(e); re(); });
  tap(q('.lvlbtn'), () => { e._lvl = !e._lvl; refreshEx(app, i); });
  tap(q('[data-ov]'), () => openGuide(q('[data-ov]').dataset.ov));
  $$('[data-lv]', card).forEach(li => tap(li, () => { e.level = +li.dataset.lv; e.trials = []; e.decision = null; e.manual = false; e._lvl = false; re(); }));
  $$('.decision button', card).forEach(b => tap(b, () => { e.decision = e.decision === b.dataset.d ? null : b.dataset.d; e.manual = true; re(); }));
  tap(q('.notesbtn'), () => { e._notes = true; refreshEx(app, i); });
  tap(q('.exmed'), async () => { const tmp = []; if (await addPending(tmp)) { ed.media.push(...tmp.map(p => ({ ...p, behavior_id: e.behavior_id }))); refreshEx(app, i); } });
  $$('[data-prm]', card).forEach(x => tap(x, () => { URL.revokeObjectURL(ed.media[+x.dataset.prm].url); ed.media.splice(+x.dataset.prm, 1); refreshEx(app, i); }));
  q('.reward') && (q('.reward').oninput = ev => { e.reward = ev.target.value; saveDraft(); });
  q('.exnotes') && (q('.exnotes').oninput = ev => { e.notes = ev.target.value; saveDraft(); });
  tap(q('.rm'), async () => { if (!e.trials.length || await confirmBox(`Ta bort ${e.title} från passet?`, 'Ta bort')) { ed.exercises.splice(i, 1); saveDraft(); renderEditor(app); } });
}

const capDisc = id => { const t = (state.disciplines.find(x => x.id === id)?.name || id).replace(/^Bruks: /, '').replace(/ \(.*\)$/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
// Inbyggd väljare: först gren, sedan grenens övningar med hundens nivå
function picker() {
  const dog = state.dogs.find(d => d.id === ed.session.dog_id);
  const mine = dog?.disciplines?.length ? dog.disciplines : [];
  // Utan hund (eller åt någon annan) visas alla grenar direkt, med senast använda gren vald
  if (!dog) { ed.showAll = true; if (ed.pickDisc == null) ed.pickDisc = cacheGet('lastDisc') || state.disciplines[0]?.id || null; }
  if (ed.pickDisc == null && !ed.showAll) ed.pickDisc = mine.includes(cacheGet('lastDisc')) ? cacheGet('lastDisc') : (mine[0] || null);
  const disc = ed.pickDisc;
  const chipsDiscs = ed.showAll ? state.disciplines.map(d => d.id) : mine;
  const inPass = new Set(ed.exercises.map(e => e.behavior_id));
  const list = disc ? state.behaviors.filter(b => b.discipline_id === disc) : [];
  return `<div id="picker">
    <h2 class="stephead" style="margin-top:4px"><span>1</span>${ed.exercises.length ? 'Lägg till en övning till' : 'Välj vad ni ska träna'}</h2>
    <div class="thow">${ed.exercises.length ? 'Tryck på en övning, eller tryck Klar.' : 'Välj gren och tryck sedan på en övning. Du kan lägga till fler efteråt.'}</div>
    ${!mine.length && !ed.showAll && dog ? `<div class="card small">Välj vilka grenar ${esc(dog?.name || 'hunden')} tränar, så visas bara de övningarna här.
      <div class="btns" style="margin:8px 0 0"><a class="btn small" href="#/hundar/${dog?.id}/andra">Välj grenar</a><button class="btn small secondary" id="showAll">Visa alla</button></div></div>` : ''}
    ${chipsDiscs.length && ed.showAll && chipsDiscs.length > 6 && disc && !ed.discOpen
      // Vald gren visas ensam, med en knapp för att byta. Då hamnar övningarna direkt under.
      ? `<div class="row" style="gap:8px;align-items:center;margin:4px 0 10px"><span class="chip on" style="cursor:default">${discIcon(disc)} ${esc(capDisc(disc))}</span>
          <button type="button" class="btn secondary small" id="discOpen">Byt gren</button></div>`
      : chipsDiscs.length ? (ed.showAll && chipsDiscs.length > 6
      // Många grenar: grupperade per kategori och radbrutna, inget sidledsscroll
      ? Object.entries(CATS).map(([c, n]) => { const ids = chipsDiscs.filter(id => state.disciplines.find(d => d.id === id)?.category === c); return ids.length
          ? `<div class="catlabel">${esc(n)}</div><div class="chips wrap">${ids.map(id => `<button type="button" class="chip ${id === disc ? 'on' : ''}" data-disc="${id}">${discIcon(id)} ${esc(capDisc(id))}</button>`).join('')}</div>` : ''; }).join('')
      : `<div class="chips wrap">${chipsDiscs.map(id => `<button type="button" class="chip ${id === disc ? 'on' : ''}" data-disc="${id}">${discIcon(id)} ${esc(capDisc(id))}</button>`).join('')}
      ${mine.length && !ed.showAll ? '<button type="button" class="chip" id="showAll">Fler grenar…</button>' : ''}</div>`) : ''}
    ${disc ? `<div class="list">${list.map(b => {
      const lv = ed.progressMap[b.id] || 1, cur = b.levels.find(l => l.nr === lv);
      return `<div class="item link ${inPass.has(b.id) ? 'added' : ''}" data-add="${b.id}"><button type="button" class="info" data-info="${b.id}" aria-label="Läs om övningen">?</button><div class="grow"><b>${esc(b.name)}</b>
        <div class="sub">Nivå ${lv}/${b.levels.length} · ${esc(cur?.text || '')}</div></div><span class="pickpill ${inPass.has(b.id) ? 'on' : ''}">${inPass.has(b.id) ? '✓ Vald' : 'Välj'}</span></div>`;
    }).join('') || '<div class="item small muted">Inga övningar i grenen.</div>'}</div>` : ''}
    <div class="btns">${ed.exercises.length ? '<button class="btn" id="closePick">Klar</button>' : ''}<button class="btn secondary" id="addFree">＋ Egen övning</button></div></div>`;
}

function bindPicker(app) {
  const p = $('#picker', app); if (!p) return;
  $$('[data-disc]', p).forEach(t => t.onclick = () => { ed.pickDisc = t.dataset.disc; ed.discOpen = false; cacheSet('lastDisc', ed.pickDisc); renderEditor(app); });
  const dop = $('#discOpen', p); if (dop) dop.onclick = () => { ed.discOpen = true; renderEditor(app); };
  $$('#showAll', p).forEach(x => x.onclick = () => { ed.showAll = true; renderEditor(app); });
  const close = $('#closePick', p); if (close) close.onclick = () => { ed.picking = false; saveDraft(); renderEditor(app); };
  $$('[data-how]', p).forEach(x => x.addEventListener('click', ev => { ev.stopPropagation(); openGuide(x.dataset.how); }));
  $$('[data-info]', p).forEach(x => x.addEventListener('click', ev => { ev.stopPropagation(); openGuide(x.dataset.info); }));
  $$('[data-add]', p).forEach(r => r.onclick = () => {
    const b = behavior(r.dataset.add);
    if (ed.exercises.some(e => e.behavior_id === b.id)) return toast('Övningen finns redan i passet');
    ed.exercises.push({ behavior_id: b.id, title: b.name, level: ed.progressMap[b.id] || 1, trials: [], reward: '', notes: '', decision: null });
    ed.picking = false; saveDraft(); renderEditor(app); toast(`${b.name} tillagd`);
  });
  const free = $('#addFree', p); if (free) free.onclick = () => {
    openModal(`<h2>Egen övning</h2><input id="t" placeholder="Vad tränades?"><div class="btns"><button class="btn" id="ok">Lägg till</button></div>`, sh => {
      $('#t', sh).focus();
      $('#ok', sh).onclick = () => { const t = $('#t', sh).value.trim(); if (!t) return; closeModal();
        ed.exercises.push({ behavior_id: null, title: t, level: null, trials: [], reward: '', notes: '', decision: null }); ed.picking = false; saveDraft(); renderEditor(app); };
    });
  };
}

// Repetition: övning på lägre nivå än hunden redan har. Påverkar aldrig hundens nivå.
const isRep = e => !!(e.behavior_id && e.level && (ed.progressMap?.[e.behavior_id] || 0) > e.level);
function autoDecision(e) { if (isRep(e)) { e.decision = null; return; } if (!e.manual) e.decision = suggestion(e.trials); }

function exerciseCard(e, i, planned) {
  const b = behavior(e.behavior_id);
  const levels = b?.levels || [];
  const lv = levels.find(l => l.nr === e.level);
  const sug = suggestion(e.trials);
  const ok = e.trials.filter(Boolean).length, n = e.trials.length;
  const showNotes = e._notes || e.reward || e.notes;
  const rep = isRep(e), cur = ed.progressMap?.[e.behavior_id] || 0;
  return `<div class="card ex" data-i="${i}">
    <div class="exhead">${b ? `<span>${discIcon(b.discipline_id)}</span>` : ''}<strong class="grow"${b ? ` data-ov="${b.id}" style="cursor:pointer"` : ''}>${esc(e.title)}${b ? ' <span class="muted small">ⓘ</span>' : ''}</strong>
      ${levels.length ? `<button class="badge lvlbtn" style="border:0;cursor:pointer">Nivå ${e.level}/${levels.length} ▾</button>` : ''}
      <button class="btn ghost small rm" title="Ta bort">✕</button></div>
    ${rep && !e._lvl ? `<div class="notice" style="margin:6px 0">🔁 <b>Repetition.</b> Ni tränar nivå ${e.level} igen. Hundens nivå (${cur}) påverkas inte.</div>` : ''}
    ${lv && !e._lvl ? `<div class="task"><div class="tlabel">${planned ? 'Ni ska träna' : 'Gör så här nu'}</div><div class="ttext">${esc(lv.text)}</div>
      ${planned ? '' : `<div class="thow">Gör övningen en gång. Tryck sedan <b>Lyckades</b> eller <b>Missade</b>. Gör ungefär fem försök.</div>`}
      ${b ? `<button type="button" class="linkbtn howbtn" data-how="${b.id}">📖 Visa hur man tränar ${esc(e.title)}</button>` : ''}</div>` : ''}
    ${!lv && !e._lvl && !planned ? '<div class="thow">Gör övningen en gång. Tryck sedan <b>Lyckades</b> eller <b>Missade</b>.</div>' : ''}
    ${e._lvl ? `${cur > 1 ? `<div class="small muted" style="margin:6px 2px">Välj en lägre nivå för att repetera. Det påverkar inte hundens nivå (${cur}).</div>` : ''}<ul class="ladder">${levels.map(l => `<li data-lv="${l.nr}" style="cursor:pointer" class="${l.nr < e.level ? 'done' : l.nr === e.level ? 'cur' : ''}"><span class="n">${l.nr}</span><span>${esc(l.text)}${cur && l.nr < cur ? ' <span class="muted small">· repetition</span>' : l.nr === cur ? ' <span class="muted small">· hundens nivå</span>' : ''}</span></li>`).join('')}</ul>` : ''}
    ${planned ? '' : `
      <div class="trials">${e.trials.map(t => `<span class="trial ${t ? 'y' : 'n'}">${t ? '✓' : '✗'}</span>`).join('')}</div>
      <div class="bigbtns lbl"><button class="y" aria-label="Lyckades"><span>✓</span>Lyckades</button><button class="n" aria-label="Missade"><span>✗</span>Missade</button><button class="u" aria-label="Ångra senaste"><span>↶</span>Ångra</button></div>
      <div class="tcount">${n ? `<b>${ok} av ${n}</b> lyckades` : 'Inga försök ännu'}${b && levels.length && n < 5 && !rep ? `. ${5 - n === 1 ? 'Ett försök' : `${5 - n} försök`} kvar till ett förslag om nästa steg.` : ''}</div>
      ${b && levels.length && n >= 5 && !rep ? `<div class="suggest">Senaste 5: ${e.trials.slice(-5).filter(Boolean).length} av 5 → <b>${DEC[sug]}</b>${sug === 'hoj' && e.level >= levels.length ? ' (högsta nivån är nådd)' : ''}</div>
        <div class="decision">${['sank', 'stanna', 'hoj'].map(d => `<button type="button" data-d="${d}" class="${e.decision === d ? 'on' : ''}">${{ sank: 'Sänk', stanna: 'Stanna', hoj: 'Höj' }[d]}</button>`).join('')}</div>` : ''}
      ${showNotes ? `<div class="grid2"><div><label>Belöning</label><input class="reward" value="${esc(e.reward || '')}" placeholder="korv, kamp"></div>
        <div><label>Anteckning</label><input class="exnotes" value="${esc(e.notes || '')}"></div></div>`
        : '<button class="linkbtn notesbtn">＋ Belöning och anteckning</button>'}`}
    ${b ? `${pendingThumbs((ed.media || []).map((p, j) => ({ ...p, i: j })).filter(p => p.behavior_id === b.id))}<button type="button" class="linkbtn exmed">📷 Bild eller film på övningen</button>` : ''}
  </div>`;
}

function trackForm(t, planned) {
  const n = (k) => t[k] ?? '';
  return `<div class="card">
    <div class="grid2">
      <div><label>Typ</label><select id="tKind">${Object.entries(TRACK_KIND).map(([k, v]) => `<option value="${k}" ${t.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label>Längd (m)</label><input type="number" inputmode="numeric" id="tLen" value="${n('length_m')}"></div>
      <div><label>Lagt</label><input type="datetime-local" id="tLaid" value="${t.laid_at ? toLocalInput(t.laid_at) : ''}"></div>
      <div><label>Start med hund</label><input type="datetime-local" id="tStart" value="${t.started_at ? toLocalInput(t.started_at) : ''}"></div>
      <div><label>Vinklar</label><input type="number" inputmode="numeric" id="tAng" value="${n('angles')}"></div>
      <div><label>Apporter (lagda)</label><input type="number" inputmode="numeric" id="tArt" value="${n('articles')}"></div>
      <div><label>Apporter (hittade)</label><input type="number" inputmode="numeric" id="tFound" value="${n('articles_found')}"></div>
      <div><label>Blod (dl)</label><input type="number" step="0.1" inputmode="decimal" id="tBlood" value="${n('blood_dl')}"></div>
      <div><label>Vind</label><input id="tWind" value="${esc(n('wind'))}" placeholder="t.ex. sidvind"></div>
      <div><label>Underlag</label><input id="tGround" value="${esc(n('ground'))}" placeholder="t.ex. hygge, åker"></div>
    </div>
    ${t.laid_track_id ? `<div class="small" style="margin-top:8px">👣 Kopplat till spårläggaren · <a href="#/spar/${t.laid_track_id}">öppna spåret</a></div>`
      : `<div class="btns" style="margin-top:10px"><button class="btn secondary small" id="fromLaid">👣 Hämta lagt spår</button><a class="btn secondary small" href="#/spar/ny">Lägg nytt spår</a></div>
        <div class="small muted">Spår med GPS läggs i spårläggaren. Där markerar du föremål och vinklar och kan gå spåret med hunden.</div>`}
    <div class="map" id="tmap" hidden></div>
    ${planned ? '' : `<label>Resultat och kommentar</label><textarea id="tRes">${esc(n('result'))}</textarea>`}
    <button class="btn ghost small" id="tRemove">Ta bort spåret</button>
  </div>`;
}

function bindTrack(app) {
  const t = ed.track;
  const num = (sel, key, f = Number) => { const el = $(sel, app); if (el) el.oninput = e => { t[key] = e.target.value === '' ? null : f(e.target.value); saveDraft(); }; };
  $('#tKind', app).onchange = e => { t.kind = e.target.value; saveDraft(); };
  num('#tLen', 'length_m'); num('#tAng', 'angles'); num('#tArt', 'articles'); num('#tFound', 'articles_found'); num('#tBlood', 'blood_dl');
  num('#tWind', 'wind', String); num('#tGround', 'ground', String); num('#tRes', 'result', String);
  $('#tLaid', app).onchange = e => { t.laid_at = e.target.value ? new Date(e.target.value).toISOString() : null; saveDraft(); };
  $('#tStart', app).onchange = e => { t.started_at = e.target.value ? new Date(e.target.value).toISOString() : null; saveDraft(); };
  $('#tRemove', app).onclick = async () => { if (await confirmBox('Ta bort spåret från passet?', 'Ta bort')) { stopRecording(); ed.track = null; saveDraft(); renderEditor(app); } };
  $('#fromLaid', app) && ($('#fromLaid', app).onclick = () => pickLaidTrack(lt => { applyLaid(t, lt); saveDraft(); renderEditor(app); }));
  drawMap($('#tmap', app), t);
}

export function stopRecording() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = null; recording = null;
  try { wakeLock?.release(); } catch {} wakeLock = null;
}

async function save(app) {
  const s = ed.session;
  if (!s.dog_id && !s.for_others) return toast('Välj hund');
  if (s.for_others && !ed.shares.length && !(ed.userShares || []).length) return toast('Välj vem passet är till');
  if (s.for_others) s.status = 'planerad';
  const done = s.status === 'genomford';
  const exercises = ed.exercises.map((e, i) => ({
    session_id: s.id, behavior_id: e.behavior_id, title: e.title, level: e.level, trials: e.trials || [],
    reward: e.reward || null, notes: e.notes || null, decision: e.decision || null, position: i }));
  const progress = [];
  if (done) for (const e of ed.exercises) {
    if (!e.behavior_id || !e.decision || !e.level || isRep(e)) continue;
    const max = behavior(e.behavior_id)?.levels?.length || e.level;
    const lvl = e.decision === 'hoj' ? Math.min(e.level + 1, max) : e.decision === 'sank' ? Math.max(e.level - 1, 1) : e.level;
    progress.push({ dog_id: s.dog_id, behavior_id: e.behavior_id, level: lvl });
  }
  const track = ed.track ? { ...ed.track, id: ed.track.id || crypto.randomUUID(), session_id: s.id } : null;
  const { session_exercises, tracks, session_shares, group_events, ...session } = s;
  const payload = { session, exercises, track, shares: { groups: ed.shares, users: ed.userShares || [] }, progress };
  $('#save', app).disabled = true;
  stopRecording();
  try {
    await pushSession(payload);
    delDraft(s.id);
    if (ed.media?.length) { const btn = $('#save', app); const n = await flushPending(ed.media, { session_id: s.id, dog_id: s.dog_id }, t => { btn.textContent = t; }); if (n) toast(`${n} bild${n > 1 ? 'er och filmer' : ' eller film'} sparade`); }
    const up = progress.filter(p => p.level !== ed.progressMap[p.behavior_id]).length;
    toast(up ? `Sparat. ${up} nivå${up > 1 ? 'er' : ''} uppdaterade.` : 'Sparat');
    if (s.for_others) toast('Passet är skickat', 2500);
    location.hash = s.for_others ? `#/pass/${s.id}` : s.status === 'planerad' ? '#/pass?vy=planerade' : `#/pass/${s.id}`;
  } catch (e) {
    if (isNetErr(e)) {
      queueSave(payload); delDraft(s.id);
      toast(ed.media?.length ? 'Inget nät. Passet sparas när du är uppkopplad igen, men bilderna och filmerna kom inte med. Lägg till dem på passet sedan.' : 'Inget nät. Passet sparas automatiskt när du är uppkopplad igen.', 6000);
      location.hash = '#/pass';
    } else { $('#save', app).disabled = false; toast(friendlyError(e), 4000); }
  }
}
