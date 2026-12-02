import { sb, state, $, $$, esc, nl2br, fmtDate, toLocalInput, toast, setTitle, friendlyError, openModal, closeModal,
  confirmBox, discName, dogName, behavior, activeDogs, cacheGet, cacheSet, cacheDel, queueSave } from './core.js';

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
  const map = L.map(el, { zoomControl: true, attributionControl: true });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  const layers = [];
  if (laid.length) layers.push(L.polyline(laid, { color: '#b8742a', weight: 4 }).addTo(map));
  if (dog.length) layers.push(L.polyline(dog, { color: '#2f4a3a', weight: 3, dashArray: '6 6' }).addTo(map));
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
    r = await sb.from('session_shares').delete().eq('session_id', session.id); if (r.error) throw r.error;
    if (shares.length) { r = await sb.from('session_shares').insert(shares.map(g => ({ session_id: session.id, group_id: g }))); if (r.error) throw r.error; }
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
    <div class="btns"><a class="btn" href="#/pass/ny">＋ Nytt pass</a><a class="btn secondary" href="#/pass/ny?status=planerad">Planera pass</a></div>
    <div class="tabs" id="vyTabs">
      <button data-v="gjorda" class="${tab === 'gjorda' ? 'on' : ''}">Genomförda</button>
      <button data-v="planerade" class="${tab === 'planerade' ? 'on' : ''}">Planerade</button>
    </div>
    <div class="tabs" id="dogTabs">
      <button data-d="" class="${!dogF ? 'on' : ''}">Alla hundar</button>
      ${activeDogs().map(d => `<button data-d="${d.id}" class="${dogF === d.id ? 'on' : ''}">${esc(d.name)}</button>`).join('')}
    </div>
    <div id="list"><p class="muted">Hämtar…</p></div>`;
  const go = (v, d) => { location.hash = `#/pass?vy=${v}${d ? '&hund=' + d : ''}`; };
  $$('#vyTabs button', app).forEach(b => b.onclick = () => go(b.dataset.v, dogF));
  $$('#dogTabs button', app).forEach(b => b.onclick = () => go(tab, b.dataset.d));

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
  list.innerHTML = data.map(sessionCard).join('');
  $$('.card[data-id]', list).forEach(c => c.onclick = () => {
    location.hash = c.dataset.status === 'planerad' ? `#/pass/${c.dataset.id}/redigera` : `#/pass/${c.dataset.id}`;
  });
}

export function sessionCard(s, showOwner) {
  const ex = s.session_exercises || [];
  const all = ex.flatMap(e => e.trials || []);
  const r = rate(all);
  const tr = (s.tracks || [])[0];
  return `<div class="card link" data-id="${s.id}" data-status="${s.status}">
    <div class="row between"><strong>${esc(fmtDate(s.date, true))}</strong>
      <span class="pill ${s.status === 'planerad' ? 'orange' : 'green'}">${s.status === 'planerad' ? 'Planerad' : s.status === 'installd' ? 'Inställd' : (r !== null ? r + ' %' : 'Klar')}</span></div>
    <div class="small muted">${esc(showOwner ? showOwner : dogName(s.dog_id))}${s.place ? ' · ' + esc(s.place) : ''}</div>
    <div class="small">${ex.map(e => esc(e.title)).join(', ') || '<span class="muted">Inga övningar</span>'}</div>
    ${tr ? `<span class="pill">${esc(TRACK_KIND[tr.kind] || tr.kind)}${tr.length_m ? ' ' + tr.length_m + ' m' : ''}</span>` : ''}
  </div>`;
}

// ============ detalj ============
export async function viewPassDetail(app, id) {
  setTitle('Pass', true);
  const { data: s, error } = await sb.from('sessions')
    .select('*, session_exercises(*), tracks(*), session_shares(group_id), group_events(title)').eq('id', id).maybeSingle();
  if (error || !s) { app.innerHTML = `<div class="empty">Passet hittades inte.</div>`; return; }
  const mine = s.owner_id === state.user.id;
  let owner = '', dog = dogName(s.dog_id);
  if (!mine) {
    const [p, d] = await Promise.all([
      sb.from('profiles').select('display_name').eq('id', s.owner_id).maybeSingle(),
      sb.from('dogs').select('name, breed').eq('id', s.dog_id).maybeSingle()]);
    owner = p.data?.display_name || ''; dog = d.data?.name || '';
  }
  const ex = (s.session_exercises || []).sort((a, b) => a.position - b.position);
  const tr = (s.tracks || [])[0];
  app.innerHTML = `
    <div class="card">
      <h2 style="margin-top:0">${esc(fmtDate(s.date, true))}</h2>
      <div class="muted">${esc(dog)}${owner ? ' · ' + esc(owner) : ''}${s.place ? ' · ' + esc(s.place) : ''}</div>
      ${s.group_events ? `<div class="small">Från träffen: ${esc(s.group_events.title)}</div>` : ''}
      <div class="row wrap small" style="margin-top:.4rem">
        ${s.weather ? `<span class="pill">${esc(s.weather)}</span>` : ''}
        ${s.duration_min ? `<span class="pill">${s.duration_min} min</span>` : ''}
        ${s.form ? `<span class="pill">Dagsform ${s.form}/5</span>` : ''}
        ${s.stress ? `<span class="pill">Stress ${s.stress}/5</span>` : ''}
      </div>
      ${s.notes ? `<p>${nl2br(s.notes)}</p>` : ''}
    </div>
    ${ex.map(e => {
      const b = behavior(e.behavior_id); const lv = b?.levels?.find(l => l.nr === e.level);
      const r = rate(e.trials);
      return `<div class="card ex">
        <div class="row between"><strong>${esc(e.title)}</strong>${r !== null ? `<span class="pill green">${r} %</span>` : ''}</div>
        ${e.level ? `<div class="level">Nivå <b>${e.level}</b>${lv ? ': ' + esc(lv.text) : ''}</div>` : ''}
        <div class="trials">${(e.trials || []).map(t => `<span class="trial ${t ? 'y' : 'n'}">${t ? '✓' : '✗'}</span>`).join('')}</div>
        ${e.decision ? `<div class="small">Beslut: <b>${DEC[e.decision]}</b></div>` : ''}
        ${e.reward ? `<div class="small muted">Belöning: ${esc(e.reward)}</div>` : ''}
        ${e.notes ? `<div class="small">${nl2br(e.notes)}</div>` : ''}
      </div>`;
    }).join('')}
    ${tr ? `<div class="card"><h3 style="margin-top:0">${esc(TRACK_KIND[tr.kind] || 'Spår')}</h3>
      <div class="row wrap small">
        ${tr.length_m ? `<span class="pill">${tr.length_m} m</span>` : ''}
        ${tr.laid_at && tr.started_at ? `<span class="pill">Ålder ${Math.round((new Date(tr.started_at) - new Date(tr.laid_at)) / 60000)} min</span>` : ''}
        ${tr.angles != null ? `<span class="pill">${tr.angles} vinklar</span>` : ''}
        ${tr.blood_dl ? `<span class="pill">${tr.blood_dl} dl blod</span>` : ''}
        ${tr.articles != null ? `<span class="pill">Apporter ${tr.articles_found ?? '?'}/${tr.articles}</span>` : ''}
        ${tr.wind ? `<span class="pill">Vind: ${esc(tr.wind)}</span>` : ''}
        ${tr.ground ? `<span class="pill">${esc(tr.ground)}</span>` : ''}
      </div>
      <div class="map" id="map"></div>
      <div class="small muted">Brun linje: spårläggning. Grön streckad: hunden.</div>
      ${tr.result ? `<p>${nl2br(tr.result)}</p>` : ''}</div>` : ''}
    ${mine ? `<div class="btns">
      <a class="btn" href="#/pass/${s.id}/redigera">Ändra</a>
      <button class="btn secondary" id="share">Dela med grupp</button>
      <button class="btn secondary" id="copy">Gör om passet</button>
      <button class="btn danger" id="del">Ta bort</button></div>
      <div class="small muted">${s.session_shares?.length ? 'Delat med: ' + s.session_shares.map(x => esc(state.groups.find(g => g.id === x.group_id)?.name || '')).join(', ') : 'Inte delat.'}</div>` : ''}`;
  if (tr) drawMap($('#map', app), tr);
  if (!mine) return;
  $('#del', app).onclick = async () => {
    if (!await confirmBox('Ta bort passet? Det går inte att ångra.', 'Ta bort')) return;
    const { error } = await sb.from('sessions').delete().eq('id', s.id);
    if (error) return toast(friendlyError(error));
    toast('Passet borttaget'); location.hash = '#/pass';
  };
  $('#copy', app).onclick = () => { location.hash = `#/pass/ny?fran=${s.id}`; };
  $('#share', app).onclick = () => shareDialog(s.id, (s.session_shares || []).map(x => x.group_id));
}

function shareDialog(sid, current) {
  if (!state.groups.length) return toast('Du är inte med i någon grupp ännu.');
  openModal(`<h2>Dela passet</h2><p class="small muted">Gruppens medlemmar kan se passet, övningarna och spåret.</p>
    ${state.groups.map(g => `<label class="row"><input type="checkbox" value="${g.id}" ${current.includes(g.id) ? 'checked' : ''}> ${esc(g.name)}</label>`).join('')}
    <div class="btns"><button class="btn" id="ok">Spara</button><button class="btn secondary" id="no">Avbryt</button></div>`, s => {
    $('#no', s).onclick = closeModal;
    $('#ok', s).onclick = async () => {
      const sel = $$('input:checked', s).map(i => i.value);
      let r = await sb.from('session_shares').delete().eq('session_id', sid);
      if (!r.error && sel.length) r = await sb.from('session_shares').insert(sel.map(g => ({ session_id: sid, group_id: g })));
      if (r.error) return toast(friendlyError(r.error));
      closeModal(); toast(sel.length ? 'Delat' : 'Delning borttagen');
      location.reload();
    };
  });
}

// ============ redigera / nytt pass ============
let ed = null;      // passet som redigeras
let watchId = null, wakeLock = null, recording = null;

function blankSession(status) {
  return {
    session: { id: crypto.randomUUID(), owner_id: state.user.id, dog_id: activeDogs()[0]?.id || null, status: status || 'genomford',
      date: new Date().toISOString(), place: '', weather: '', form: null, stress: null, duration_min: null, notes: '',
      plan_id: null, group_event_id: null },
    exercises: [], track: null, shares: [], progressMap: {}, isNew: true,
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
    const { data: s, error } = await sb.from('sessions').select('*, session_exercises(*), tracks(*), session_shares(group_id)').eq('id', id).maybeSingle();
    if (error || !s || s.owner_id !== state.user.id) { app.innerHTML = `<div class="empty">Passet hittades inte.</div>`; return; }
    const { session_exercises, tracks, session_shares, ...sess } = s;
    ed = { session: sess, exercises: session_exercises.sort((a, b) => a.position - b.position), track: tracks[0] || null,
      shares: session_shares.map(x => x.group_id), isNew: false };
    if (sess.status === 'planerad') { ed.wasPlanned = true; }
  } else {
    const draft = cacheGet('draft');
    if (draft && !params.get('fran') && !params.get('traff') && draft.session?.dog_id &&
        await confirmBox(`Du har ett osparat pass från ${fmtDate(draft.session.date, true)}. Fortsätta med det?`, 'Fortsätt')) {
      ed = draft;
    } else {
      cacheDel('draft');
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
          ed.session.dog_id = src.dog_id; ed.session.place = src.place;
          ed.exercises = src.session_exercises.sort((a, b) => a.position - b.position)
            .map(e => ({ behavior_id: e.behavior_id, title: e.title, level: e.level, trials: [], reward: e.reward, notes: '', decision: null }));
          if (src.tracks[0]) { const t = src.tracks[0]; ed.track = { kind: t.kind, length_m: t.length_m, angles: t.angles, articles: t.articles, blood_dl: t.blood_dl }; }
        }
      }
    }
  }
  ed.progressMap = await loadProgress(ed.session.dog_id);
  // planerat pass som öppnas för att genomföras
  if (ed.wasPlanned && params.get('gor') === '1') { ed.session.status = 'genomford'; ed.session.date = new Date().toISOString(); }
  renderEditor(app);
}

function saveDraft() { if (ed?.isNew) cacheSet('draft', ed); }

function renderEditor(app) {
  const s = ed.session;
  const planned = s.status === 'planerad';
  const hasTrackDisc = ed.exercises.some(e => state.disciplines.find(d => d.id === behavior(e.behavior_id)?.discipline_id)?.has_track);
  app.innerHTML = `
    <div class="card">
      ${planned && ed.wasPlanned ? `<a class="btn block" href="#/pass/${s.id}/redigera?gor=1">▶ Genomför passet nu</a>` : ''}
      <div class="grid2">
        <div><label>Hund</label><select id="dog">${activeDogs().map(d => `<option value="${d.id}" ${d.id === s.dog_id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></div>
        <div><label>Status</label><select id="status">
          <option value="genomford" ${s.status === 'genomford' ? 'selected' : ''}>Genomfört</option>
          <option value="planerad" ${planned ? 'selected' : ''}>Planerat</option>
          <option value="installd" ${s.status === 'installd' ? 'selected' : ''}>Inställt</option></select></div>
      </div>
      <div class="grid2">
        <div><label>Datum och tid</label><input type="datetime-local" id="date" value="${toLocalInput(s.date)}"></div>
        <div><label>Plats</label><input id="place" value="${esc(s.place)}" placeholder="t.ex. klubben, skogen"></div>
      </div>
      ${planned ? '' : `
      <div class="grid2">
        <div><label>Väder</label><input id="weather" value="${esc(s.weather)}" placeholder="t.ex. +5, lätt regn"></div>
        <div><label>Längd (min)</label><input type="number" id="dur" inputmode="numeric" value="${s.duration_min ?? ''}"></div>
      </div>
      <label>Hundens dagsform (1 dålig, 5 toppen)</label>
      <div class="scale" id="form">${[1,2,3,4,5].map(n => `<button type="button" class="${s.form === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>
      <label>Stress (1 avslappnad, 5 stark stress)</label>
      <div class="scale" id="stress">${[1,2,3,4,5].map(n => `<button type="button" class="${s.stress === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>`}
    </div>

    <h2>Övningar</h2>
    <div id="exs">${ed.exercises.map((e, i) => exerciseCard(e, i, planned)).join('') || '<p class="muted small">Inga övningar ännu.</p>'}</div>
    <div class="btns"><button class="btn secondary" id="addLib">＋ Från biblioteket</button><button class="btn secondary" id="addFree">＋ Egen övning</button></div>

    <h2>Spår</h2>
    ${ed.track ? trackForm(ed.track, planned) : `<button class="btn secondary" id="addTrack">＋ Lägg till spår${hasTrackDisc ? ' (rekommenderas)' : ''}</button>`}

    <label>Anteckningar</label>
    <textarea id="notes" placeholder="Vad gick bra, vad ska ändras till nästa gång?">${esc(s.notes)}</textarea>

    ${state.groups.length ? `<label>Dela med grupp</label>
      ${state.groups.map(g => `<label class="row small" style="color:var(--ink)"><input type="checkbox" class="share" value="${g.id}" ${ed.shares.includes(g.id) ? 'checked' : ''}> ${esc(g.name)}</label>`).join('')}` : ''}

    <div class="btns"><button class="btn" id="save">Spara</button>
      ${ed.isNew ? '<button class="btn secondary" id="discard">Kasta</button>' : `<a class="btn secondary" href="#/pass/${s.id}">Avbryt</a>`}</div>`;

  // bindningar
  const on = (sel, ev, fn) => { const el = $(sel, app); if (el) el[ev] = fn; };
  on('#dog', 'onchange', async e => { s.dog_id = e.target.value; ed.progressMap = await loadProgress(s.dog_id);
    ed.exercises.forEach(x => { if (x.behavior_id && !x.trials.length) x.level = ed.progressMap[x.behavior_id] || 1; });
    saveDraft(); renderEditor(app); });
  on('#status', 'onchange', e => { s.status = e.target.value; saveDraft(); renderEditor(app); });
  on('#date', 'onchange', e => { s.date = new Date(e.target.value).toISOString(); saveDraft(); });
  on('#place', 'oninput', e => { s.place = e.target.value; saveDraft(); });
  on('#weather', 'oninput', e => { s.weather = e.target.value; saveDraft(); });
  on('#dur', 'oninput', e => { s.duration_min = e.target.value ? +e.target.value : null; saveDraft(); });
  on('#notes', 'oninput', e => { s.notes = e.target.value; saveDraft(); });
  for (const k of ['form', 'stress']) $$(`#${k} button`, app).forEach(b => b.onclick = () => { s[k] = s[k] === +b.dataset.n ? null : +b.dataset.n; saveDraft(); renderEditor(app); });
  $$('.share', app).forEach(c => c.onchange = () => { ed.shares = $$('.share:checked', app).map(x => x.value); saveDraft(); });
  on('#addLib', 'onclick', () => pickBehavior(b => { ed.exercises.push({ behavior_id: b.id, title: b.name, level: ed.progressMap[b.id] || 1, trials: [], reward: '', notes: '', decision: null }); saveDraft(); renderEditor(app); }));
  on('#addFree', 'onclick', () => {
    openModal(`<h2>Egen övning</h2><input id="t" placeholder="Vad tränades?"><div class="btns"><button class="btn" id="ok">Lägg till</button></div>`, sh => {
      $('#t', sh).focus();
      $('#ok', sh).onclick = () => { const t = $('#t', sh).value.trim(); if (!t) return; closeModal();
        ed.exercises.push({ behavior_id: null, title: t, level: null, trials: [], reward: '', notes: '', decision: null }); saveDraft(); renderEditor(app); };
    });
  });
  on('#addTrack', 'onclick', () => {
    const disc = ed.exercises.map(e => behavior(e.behavior_id)?.discipline_id).find(Boolean);
    ed.track = { id: crypto.randomUUID(), kind: disc === 'viltspar' ? 'viltspar' : disc === 'igp' ? 'igp' : 'bruksspar', laid_path: [], dog_path: [] };
    saveDraft(); renderEditor(app);
  });
  on('#discard', 'onclick', async () => { if (await confirmBox('Kasta passet utan att spara?', 'Kasta')) { stopRecording(); cacheDel('draft'); location.hash = '#/pass'; } });
  on('#save', 'onclick', () => save(app));

  // övningar
  $$('.ex[data-i]', app).forEach(card => {
    const i = +card.dataset.i, e = ed.exercises[i];
    const q = sel => $(sel, card);
    q('.y') && (q('.y').onclick = () => { e.trials.push(true); autoDecision(e); saveDraft(); renderEditor(app); });
    q('.n') && (q('.n').onclick = () => { e.trials.push(false); autoDecision(e); saveDraft(); renderEditor(app); });
    q('.u') && (q('.u').onclick = () => { e.trials.pop(); autoDecision(e); saveDraft(); renderEditor(app); });
    q('.lvl') && (q('.lvl').onchange = ev => { e.level = +ev.target.value; e.trials = []; e.decision = null; saveDraft(); renderEditor(app); });
    $$('.decision button', card).forEach(b => b.onclick = () => { e.decision = e.decision === b.dataset.d ? null : b.dataset.d; e.manual = true; saveDraft(); renderEditor(app); });
    q('.reward') && (q('.reward').oninput = ev => { e.reward = ev.target.value; saveDraft(); });
    q('.exnotes') && (q('.exnotes').oninput = ev => { e.notes = ev.target.value; saveDraft(); });
    q('.rm').onclick = () => { ed.exercises.splice(i, 1); saveDraft(); renderEditor(app); };
    q('.up') && (q('.up').onclick = () => { if (i > 0) { [ed.exercises[i - 1], ed.exercises[i]] = [ed.exercises[i], ed.exercises[i - 1]]; saveDraft(); renderEditor(app); } });
  });

  // spår
  if (ed.track) bindTrack(app);
}

function autoDecision(e) { if (!e.manual) e.decision = suggestion(e.trials); }

function exerciseCard(e, i, planned) {
  const b = behavior(e.behavior_id);
  const levels = b?.levels || [];
  const lv = levels.find(l => l.nr === e.level);
  const sug = suggestion(e.trials), r = rate(e.trials);
  return `<div class="card ex" data-i="${i}">
    <div class="row between"><strong class="grow">${esc(e.title)}</strong>
      ${i > 0 ? '<button class="btn ghost small up" title="Flytta upp">↑</button>' : ''}
      <button class="btn ghost small rm" title="Ta bort">✕</button></div>
    ${b ? `<div class="small muted">${esc(discName(b.discipline_id))}${b.technique ? ' · ' + esc(b.technique) : ''}</div>` : ''}
    ${levels.length ? `<label>Nivå</label><select class="lvl">${levels.map(l => `<option value="${l.nr}" ${l.nr === e.level ? 'selected' : ''}>${l.nr}. ${esc(l.text)}</option>`).join('')}</select>` : ''}
    ${planned ? '' : `
      <div class="trials">${e.trials.map(t => `<span class="trial ${t ? 'y' : 'n'}">${t ? '✓' : '✗'}</span>`).join('') || '<span class="small muted">Tryck efter varje försök</span>'}</div>
      <div class="bigbtns"><button class="y" aria-label="Lyckat">✓</button><button class="n" aria-label="Missat">✗</button><button class="u" aria-label="Ångra">↶</button></div>
      ${e.trials.length ? `<div class="small muted" style="margin-top:.3rem">${e.trials.filter(Boolean).length} av ${e.trials.length} lyckade (${r} %)</div>` : ''}
      ${b && levels.length ? `<div class="suggest">${sug
          ? `Senaste 5 försöken: ${e.trials.slice(-5).filter(Boolean).length} av 5. Förslag: <b>${DEC[sug]}</b>${sug === 'hoj' && e.level >= levels.length ? ' (högsta nivån är nådd)' : ''}.`
          : 'Gör minst 5 försök så föreslår appen nästa steg (5 av 5 höj, 4 stanna, 3 eller färre sänk).'}</div>
        <div class="decision">${['sank', 'stanna', 'hoj'].map(d => `<button type="button" data-d="${d}" class="${e.decision === d ? 'on' : ''}">${{ sank: 'Sänk', stanna: 'Stanna', hoj: 'Höj' }[d]}</button>`).join('')}</div>` : ''}
      <label>Belöning</label><input class="reward" value="${esc(e.reward || '')}" placeholder="t.ex. korv, kamp, apport">
      <label>Anteckning</label><input class="exnotes" value="${esc(e.notes || '')}">`}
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
    <h3>GPS</h3>
    <div class="small muted">Låt skärmen vara på medan du spelar in. Spårläggning: ${pathLength(t.laid_path)} m (${t.laid_path?.length || 0} punkter). Hunden: ${pathLength(t.dog_path)} m.</div>
    <div class="btns">
      ${recording ? `<button class="btn danger" id="recStop">■ Stoppa inspelning (${recording === 'laid_path' ? 'spårläggning' : 'hunden'})</button><span class="small" id="recInfo"></span>`
        : `<button class="btn secondary" id="recLaid">● Spela in spårläggning</button>${planned ? '' : '<button class="btn secondary" id="recDog">● Spela in hundens spår</button>'}`}
    </div>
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
  const start = key => startRecording(key, app);
  $('#recLaid', app) && ($('#recLaid', app).onclick = () => start('laid_path'));
  $('#recDog', app) && ($('#recDog', app).onclick = () => start('dog_path'));
  $('#recStop', app) && ($('#recStop', app).onclick = () => { stopRecording(); if (!t.length_m && t.laid_path?.length) t.length_m = pathLength(t.laid_path); saveDraft(); renderEditor(app); });
  drawMap($('#tmap', app), t);
}

async function startRecording(key, app) {
  if (!navigator.geolocation) return toast('GPS saknas i den här enheten');
  const t = ed.track;
  if (t[key]?.length && !await confirmBox('Det finns redan en inspelning. Börja om?', 'Börja om')) return;
  t[key] = [];
  if (key === 'laid_path') t.laid_at = new Date().toISOString(); else t.started_at = new Date().toISOString();
  recording = key;
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {}
  watchId = navigator.geolocation.watchPosition(p => {
    if (p.coords.accuracy > 35) return;
    const pt = [+p.coords.latitude.toFixed(6), +p.coords.longitude.toFixed(6)];
    const arr = ed.track[key]; const last = arr[arr.length - 1];
    if (!last || haversine(last, pt) >= 2) { arr.push(pt); saveDraft(); }
    const info = $('#recInfo'); if (info) info.textContent = `${pathLength(arr)} m · noggrannhet ${Math.round(p.coords.accuracy)} m`;
  }, err => toast('GPS: ' + err.message), { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  renderEditor(app);
}
export function stopRecording() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = null; recording = null;
  try { wakeLock?.release(); } catch {} wakeLock = null;
}

function pickBehavior(onPick) {
  const cats = { vardag: 'Vardag', sport: 'Sport', bruks: 'Bruks och IGP', jakt: 'Jakt', ovrigt: 'Övrigt' };
  let disc = cacheGet('lastDisc') || state.disciplines[0]?.id;
  const render = sh => {
    const list = state.behaviors.filter(b => b.discipline_id === disc);
    sh.innerHTML = `<h2>Välj övning</h2>
      <select id="disc">${Object.entries(cats).map(([c, n]) => `<optgroup label="${n}">${state.disciplines.filter(d => d.category === c)
        .map(d => `<option value="${d.id}" ${d.id === disc ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</optgroup>`).join('')}</select>
      <div style="margin-top:.5rem">${list.map(b => `<div class="list-item link" data-id="${b.id}" style="cursor:pointer">
        <div class="grow"><strong>${esc(b.name)}</strong>${b.owner_id ? ' <span class="pill">Egen</span>' : ''}
        <div class="small muted">${esc(b.description || '')}</div>
        ${ed.progressMap[b.id] ? `<div class="small">Hundens nivå: ${ed.progressMap[b.id]} av ${b.levels.length}</div>` : ''}</div><span>＋</span></div>`).join('') || '<p class="muted">Inga övningar i grenen. Skapa egna under Mer, Bibliotek.</p>'}</div>
      <div class="btns"><button class="btn secondary" id="close">Stäng</button></div>`;
    $('#disc', sh).onchange = e => { disc = e.target.value; cacheSet('lastDisc', disc); render(sh); };
    $('#close', sh).onclick = closeModal;
    $$('.list-item', sh).forEach(li => li.onclick = () => { closeModal(); onPick(behavior(li.dataset.id)); });
  };
  openModal('', render);
}

async function save(app) {
  const s = ed.session;
  if (!s.dog_id) return toast('Välj hund');
  const done = s.status === 'genomford';
  const exercises = ed.exercises.map((e, i) => ({
    session_id: s.id, behavior_id: e.behavior_id, title: e.title, level: e.level, trials: e.trials || [],
    reward: e.reward || null, notes: e.notes || null, decision: e.decision || null, position: i }));
  const progress = [];
  if (done) for (const e of ed.exercises) {
    if (!e.behavior_id || !e.decision || !e.level) continue;
    const max = behavior(e.behavior_id)?.levels?.length || e.level;
    const lvl = e.decision === 'hoj' ? Math.min(e.level + 1, max) : e.decision === 'sank' ? Math.max(e.level - 1, 1) : e.level;
    progress.push({ dog_id: s.dog_id, behavior_id: e.behavior_id, level: lvl });
  }
  const track = ed.track ? { ...ed.track, id: ed.track.id || crypto.randomUUID(), session_id: s.id } : null;
  const { session_exercises, tracks, session_shares, group_events, ...session } = s;
  const payload = { session, exercises, track, shares: ed.shares, progress };
  $('#save', app).disabled = true;
  stopRecording();
  try {
    await pushSession(payload);
    cacheDel('draft');
    const up = progress.filter(p => p.level !== ed.progressMap[p.behavior_id]).length;
    toast(up ? `Sparat. ${up} nivå${up > 1 ? 'er' : ''} uppdaterade.` : 'Sparat');
    location.hash = s.status === 'planerad' ? '#/pass?vy=planerade' : `#/pass/${s.id}`;
  } catch (e) {
    if (isNetErr(e)) {
      queueSave(payload); cacheDel('draft');
      toast('Inget nät. Passet sparas automatiskt när du är uppkopplad igen.', 4000);
      location.hash = '#/pass';
    } else { $('#save', app).disabled = false; toast(friendlyError(e), 4000); }
  }
}
