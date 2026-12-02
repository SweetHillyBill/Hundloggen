import { sb, state, $, $$, esc, nl2br, fmtDate, todayISO, age, toast, setTitle, friendlyError, openModal, closeModal,
  confirmBox, discName, behavior, activeDogs, reloadDogs, reloadBehaviors } from './core.js';
import { rate } from './pass.js';

// ============ hundar ============
export function viewDogs(app) {
  setTitle('Hundar');
  const arch = state.dogs.filter(d => d.archived);
  app.innerHTML = `
    <div class="btns"><a class="btn" href="#/hundar/ny">＋ Lägg till hund</a></div>
    ${activeDogs().map(dogCard).join('') || '<div class="empty">Inga hundar ännu.</div>'}
    ${arch.length ? `<details><summary class="muted">Arkiverade (${arch.length})</summary>${arch.map(dogCard).join('')}</details>` : ''}`;
  $$('.card[data-id]', app).forEach(c => c.onclick = () => { location.hash = `#/hundar/${c.dataset.id}`; });
}
const dogCard = d => `<div class="card link" data-id="${d.id}"><div class="row between"><strong>${esc(d.name)}</strong>
  <span class="muted small">${esc(age(d.birth_date))}</span></div><div class="small muted">${esc(d.breed || '')}</div></div>`;

export function viewDogForm(app, id) {
  const d = id ? state.dogs.find(x => x.id === id) : {};
  if (id && !d) { app.innerHTML = '<div class="empty">Hunden hittades inte.</div>'; return; }
  setTitle(id ? 'Ändra hund' : 'Ny hund', true);
  app.innerHTML = `<form id="f" class="card">
    <label>Namn</label><input name="name" required value="${esc(d.name || '')}">
    <div class="grid2">
      <div><label>Ras</label><input name="breed" value="${esc(d.breed || '')}"></div>
      <div><label>Född</label><input type="date" name="birth_date" value="${d.birth_date || ''}"></div>
      <div><label>Kön</label><select name="sex"><option value="">Välj</option>
        <option value="hane" ${d.sex === 'hane' ? 'selected' : ''}>Hane</option><option value="tik" ${d.sex === 'tik' ? 'selected' : ''}>Tik</option></select></div>
      <div><label>Vikt (kg)</label><input type="number" step="0.1" inputmode="decimal" name="weight_kg" value="${d.weight_kg ?? ''}"></div>
    </div>
    <label>Chip eller ID nummer</label><input name="chip" value="${esc(d.chip || '')}">
    <label>Belöningar, bäst först</label><textarea name="rewards" placeholder="t.ex. 1. kamp med trasa 2. korv 3. torrfoder">${esc(d.rewards || '')}</textarea>
    <label>MH eller BPH, mentalitet</label><textarea name="mentality" placeholder="Resultat och egna iakttagelser">${esc(d.mentality || '')}</textarea>
    <label>Övrigt</label><textarea name="notes">${esc(d.notes || '')}</textarea>
    ${id ? `<label class="row" style="color:var(--ink)"><input type="checkbox" name="archived" ${d.archived ? 'checked' : ''}> Arkivera (döljs i listor)</label>` : ''}
    <div class="btns"><button class="btn">Spara</button>${id ? '<button type="button" class="btn danger" id="del">Ta bort</button>' : ''}</div>
  </form>`;
  $('#f', app).onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const row = { name: f.get('name').trim(), breed: f.get('breed') || null, birth_date: f.get('birth_date') || null,
      sex: f.get('sex') || null, weight_kg: f.get('weight_kg') ? +f.get('weight_kg') : null, chip: f.get('chip') || null,
      rewards: f.get('rewards') || null, mentality: f.get('mentality') || null, notes: f.get('notes') || null,
      archived: id ? f.get('archived') === 'on' : false };
    const r = id ? await sb.from('dogs').update(row).eq('id', id).select().single()
                 : await sb.from('dogs').insert({ ...row, owner_id: state.user.id }).select().single();
    if (r.error) return toast(friendlyError(r.error));
    await reloadDogs(); toast('Sparat');
    location.hash = `#/hundar/${r.data.id}`;
  };
  if (id) $('#del', app).onclick = async () => {
    if (!await confirmBox(`Ta bort ${d.name} och alla pass, nivåer och anteckningar? Arkivera i stället om du vill spara historiken.`, 'Ta bort allt')) return;
    const r = await sb.from('dogs').delete().eq('id', id);
    if (r.error) return toast(friendlyError(r.error));
    await reloadDogs(); toast('Borttagen'); location.hash = '#/hundar';
  };
}

export async function viewDog(app, id) {
  const d = state.dogs.find(x => x.id === id);
  if (!d) { app.innerHTML = '<div class="empty">Hunden hittades inte.</div>'; return; }
  setTitle(d.name, true);
  const since = new Date(Date.now() - 56 * 864e5).toISOString();
  const [prog, goals, health, sess] = await Promise.all([
    sb.from('dog_progress').select('*').eq('dog_id', id),
    sb.from('goals').select('*').eq('dog_id', id).order('done').order('target_date', { nullsFirst: false }),
    sb.from('health_events').select('*').eq('dog_id', id).order('date', { ascending: false }).limit(30),
    sb.from('sessions').select('id, date, stress, status, session_exercises(behavior_id, trials)').eq('dog_id', id).eq('status', 'genomford').gte('date', since).order('date'),
  ]);
  const sessions = sess.data || [];
  // pass per vecka, 8 veckor
  const weeks = Array.from({ length: 8 }, (_, i) => ({ start: Date.now() - (8 - i) * 7 * 864e5, n: 0, stress: [] }));
  for (const s of sessions) { const t = new Date(s.date).getTime(); const w = weeks.find(w => t >= w.start && t < w.start + 7 * 864e5); if (w) { w.n++; if (s.stress) w.stress.push(s.stress); } }
  const maxN = Math.max(1, ...weeks.map(w => w.n));
  const bar = weeks.map((w, i) => `<rect x="${i * 12.5 + 1.5}" y="${100 - w.n / maxN * 90}" width="9.5" height="${w.n / maxN * 90}" rx="1.5" fill="#4e7a5f"><title>${w.n} pass</title></rect>
    <text x="${i * 12.5 + 6.25}" y="${96 - w.n / maxN * 90}" font-size="6" text-anchor="middle" fill="#1f2a24">${w.n || ''}</text>`).join('');
  // lyckandegrad per beteende senaste 8 veckorna
  const per = {};
  for (const s of sessions) for (const e of s.session_exercises) if (e.behavior_id) (per[e.behavior_id] ||= []).push(...(e.trials || []));
  const progRows = (prog.data || []).map(p => ({ ...p, b: behavior(p.behavior_id) })).filter(p => p.b)
    .sort((a, b) => discName(a.b.discipline_id).localeCompare(discName(b.b.discipline_id), 'sv'));

  app.innerHTML = `
    <div class="card">
      <div class="row between"><div><strong>${esc(d.name)}</strong><div class="small muted">${esc([d.breed, age(d.birth_date), d.sex].filter(Boolean).join(' · '))}</div></div>
      <a class="btn small secondary" href="#/hundar/${id}/andra">Ändra</a></div>
      ${d.rewards ? `<h3>Belöningar</h3><div class="small">${nl2br(d.rewards)}</div>` : ''}
      ${d.mentality ? `<h3>Mentalitet</h3><div class="small">${nl2br(d.mentality)}</div>` : ''}
    </div>
    <div class="btns"><a class="btn" href="#/pass/ny?hund=${id}">＋ Nytt pass</a><a class="btn secondary" href="#/pass?hund=${id}">Alla pass</a><a class="btn secondary" href="#/planer?hund=${id}">Planer</a></div>

    <h2>Pass per vecka</h2>
    <div class="card"><svg class="chart" viewBox="0 0 100 104">${bar}</svg>
      <div class="small muted">Senaste 8 veckorna, ${sessions.length} pass.</div></div>

    <h2>Nivåer</h2>
    ${progRows.length ? `<div class="card">${progRows.map(p => {
      const r = rate(per[p.behavior_id]); const max = p.b.levels.length || 1;
      const cur = p.b.levels.find(l => l.nr === p.level);
      return `<div class="list-item"><div class="grow"><div class="row between"><strong class="small">${esc(p.b.name)}</strong>
        <span class="small">${p.level}/${max}${r !== null ? ` · ${r} %` : ''}</span></div>
        <div class="bar"><i style="width:${Math.round(p.level / max * 100)}%"></i></div>
        <div class="small muted">${esc(discName(p.b.discipline_id))}${cur ? ': ' + esc(cur.text) : ''}</div></div></div>`;
    }).join('')}</div>` : '<p class="muted small">Nivåer sparas när du loggar övningar från biblioteket och väljer höj, stanna eller sänk.</p>'}

    <h2>Mål</h2>
    <div class="card" id="goals">${(goals.data || []).map(g => `<label class="row" style="color:var(--ink)"><input type="checkbox" data-g="${g.id}" ${g.done ? 'checked' : ''}>
      <span class="grow" style="${g.done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(g.title)}${g.target_date ? ` <span class="small muted">${fmtDate(g.target_date)}</span>` : ''}</span>
      <button class="btn ghost small" data-delg="${g.id}">✕</button></label>`).join('') || '<p class="muted small">Inga mål.</p>'}
      <form id="gform" class="row" style="margin-top:.5rem"><input name="t" placeholder="Nytt mål, t.ex. Godkänd i lägre klass spår" class="grow"><input type="date" name="d" style="width:9.5rem"><button class="btn small">＋</button></form></div>

    <h2>Hälsa</h2>
    <div class="card">
      ${(health.data || []).map(h => `<div class="list-item"><div class="grow"><strong class="small">${esc(HK[h.kind] || h.kind)}</strong>
        <span class="small muted">${fmtDate(h.date)}${h.value != null ? ' · ' + h.value + (h.kind === 'vikt' ? ' kg' : '') : ''}</span>
        ${h.notes ? `<div class="small">${esc(h.notes)}</div>` : ''}</div><button class="btn ghost small" data-delh="${h.id}">✕</button></div>`).join('') || '<p class="muted small">Inga anteckningar.</p>'}
      <button class="btn secondary small" id="addH" style="margin-top:.5rem">＋ Ny anteckning</button></div>`;

  $$('#goals input[type=checkbox]', app).forEach(c => c.onchange = async () => {
    await sb.from('goals').update({ done: c.checked }).eq('id', c.dataset.g); viewDog(app, id); });
  $$('[data-delg]', app).forEach(b => b.onclick = async e => { e.preventDefault();
    if (await confirmBox('Ta bort målet?', 'Ta bort')) { await sb.from('goals').delete().eq('id', b.dataset.delg); viewDog(app, id); } });
  $('#gform', app).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
    if (!f.get('t').trim()) return;
    const r = await sb.from('goals').insert({ dog_id: id, title: f.get('t').trim(), target_date: f.get('d') || null });
    if (r.error) return toast(friendlyError(r.error)); viewDog(app, id); };
  $$('[data-delh]', app).forEach(b => b.onclick = async () => {
    if (await confirmBox('Ta bort anteckningen?', 'Ta bort')) { await sb.from('health_events').delete().eq('id', b.dataset.delh); viewDog(app, id); } });
  $('#addH', app).onclick = () => openModal(`<h2>Hälsa</h2><form id="hf">
      <label>Typ</label><select name="kind">${Object.entries(HK).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <div class="grid2"><div><label>Datum</label><input type="date" name="date" value="${todayISO()}"></div>
      <div><label>Värde (t.ex. vikt)</label><input type="number" step="0.1" name="value" inputmode="decimal"></div></div>
      <label>Anteckning</label><textarea name="notes"></textarea>
      <div class="btns"><button class="btn">Spara</button><button type="button" class="btn secondary" id="hc">Avbryt</button></div></form>`, s => {
    $('#hc', s).onclick = closeModal;
    $('#hf', s).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
      const r = await sb.from('health_events').insert({ dog_id: id, kind: f.get('kind'), date: f.get('date'), value: f.get('value') ? +f.get('value') : null, notes: f.get('notes') || null });
      if (r.error) return toast(friendlyError(r.error));
      if (f.get('kind') === 'vikt' && f.get('value')) { await sb.from('dogs').update({ weight_kg: +f.get('value') }).eq('id', id); await reloadDogs(); }
      closeModal(); viewDog(app, id); };
  });
}
const HK = { vikt: 'Vikt', skada: 'Skada eller hälta', lop: 'Löp', vaccination: 'Vaccination', veterinar: 'Veterinärbesök', avmaskning: 'Avmaskning', ovrigt: 'Övrigt' };

// ============ bibliotek ============
export function viewLibrary(app, params) {
  setTitle('Bibliotek', true);
  const disc = params.get('gren');
  const cats = { vardag: 'Vardag', sport: 'Sport', bruks: 'Bruks och IGP', jakt: 'Jakt', ovrigt: 'Övrigt' };
  if (!disc) {
    app.innerHTML = `<p class="small muted">Varje övning har en nivåstege. Appen föreslår när hunden ska upp eller ner en nivå.</p>
      <div class="btns"><a class="btn" href="#/bibliotek/ny">＋ Egen övning</a></div>
      ${Object.entries(cats).map(([c, n]) => `<h2>${n}</h2>${state.disciplines.filter(d => d.category === c).map(d => {
        const cnt = state.behaviors.filter(b => b.discipline_id === d.id).length;
        return `<div class="card link" data-d="${d.id}"><div class="row between"><strong>${esc(d.name)}</strong><span class="small muted">${cnt} övningar</span></div>
          ${d.classes?.length ? `<div class="small muted">${esc(d.classes.join(', '))}</div>` : ''}</div>`;
      }).join('')}`).join('')}`;
    $$('.card[data-d]', app).forEach(c => c.onclick = () => { location.hash = `#/bibliotek?gren=${c.dataset.d}`; });
    return;
  }
  setTitle(discName(disc), true);
  const list = state.behaviors.filter(b => b.discipline_id === disc);
  app.innerHTML = `<div class="btns"><a class="btn secondary" href="#/bibliotek/ny?gren=${disc}">＋ Egen övning i grenen</a></div>
    ${list.map(b => `<div class="card"><div class="row between"><strong>${esc(b.name)}</strong>${b.owner_id ? `<a class="btn ghost small" href="#/bibliotek/${b.id}">Ändra</a>` : ''}</div>
      ${b.description ? `<div class="small">${esc(b.description)}</div>` : ''}
      ${b.technique ? `<div class="small muted">Teknik: ${esc(b.technique)}</div>` : ''}
      <ol class="small" style="margin:.4rem 0 0;padding-left:1.2rem">${b.levels.map(l => `<li>${esc(l.text)}</li>`).join('')}</ol></div>`).join('') || '<div class="empty">Inga övningar ännu.</div>'}`;
}

export function viewBehaviorForm(app, id, params) {
  const b = id ? behavior(id) : { discipline_id: params.get('gren') || 'vardag', levels: [] };
  if (id && (!b || b.owner_id !== state.user.id)) { app.innerHTML = '<div class="empty">Övningen kan inte ändras.</div>'; return; }
  setTitle(id ? 'Ändra övning' : 'Egen övning', true);
  app.innerHTML = `<form id="f" class="card">
    <label>Gren</label><select name="d">${state.disciplines.map(d => `<option value="${d.id}" ${d.id === b.discipline_id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
    <label>Namn</label><input name="name" required value="${esc(b.name || '')}">
    <label>Beskrivning</label><textarea name="desc">${esc(b.description || '')}</textarea>
    <label>Teknik</label><input name="tech" value="${esc(b.technique || '')}" placeholder="t.ex. formning, target, kedja baklänges">
    <label>Nivåer, en per rad, lättast först</label><textarea name="levels" style="min-height:8rem" placeholder="Inomhus utan störning&#10;Gården&#10;Ny plats med störning">${esc(b.levels.map(l => l.text).join('\n'))}</textarea>
    <div class="btns"><button class="btn">Spara</button>${id ? '<button type="button" class="btn danger" id="del">Ta bort</button>' : ''}</div></form>`;
  $('#f', app).onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target);
    const levels = f.get('levels').split('\n').map(s => s.trim()).filter(Boolean).map((t, i) => ({ nr: i + 1, text: t }));
    if (!levels.length) return toast('Ange minst en nivå');
    const row = { discipline_id: f.get('d'), name: f.get('name').trim(), description: f.get('desc') || null, technique: f.get('tech') || null, levels };
    const r = id ? await sb.from('behaviors').update(row).eq('id', id) : await sb.from('behaviors').insert({ ...row, owner_id: state.user.id });
    if (r.error) return toast(friendlyError(r.error));
    await reloadBehaviors(); toast('Sparat'); location.hash = `#/bibliotek?gren=${row.discipline_id}`;
  };
  if (id) $('#del', app).onclick = async () => {
    if (!await confirmBox('Ta bort övningen? Loggade pass behåller namnet men tappar kopplingen.', 'Ta bort')) return;
    const r = await sb.from('behaviors').delete().eq('id', id);
    if (r.error) return toast(friendlyError(r.error));
    await reloadBehaviors(); location.hash = `#/bibliotek?gren=${b.discipline_id}`;
  };
}

// ============ planer ============
const PHASE = { grund: 'Grundträning', uppbyggnad: 'Uppbyggnad', tavlingsforberedelse: 'Tävlingsförberedelse', tavling: 'Tävling', vila: 'Vila' };

export async function viewPlans(app, params) {
  setTitle('Planer', true);
  const dogF = params.get('hund') || '';
  let q = sb.from('plans').select('*').eq('owner_id', state.user.id).order('start_date', { ascending: false });
  if (dogF) q = q.eq('dog_id', dogF);
  const { data, error } = await q;
  if (error) { app.innerHTML = `<p>${esc(friendlyError(error))}</p>`; return; }
  app.innerHTML = `<p class="small muted">En plan samlar en period med mål, fokusövningar och antal pass per vecka. Appen kan lägga ut planerade pass åt dig.</p>
    <div class="btns"><a class="btn" href="#/planer/ny${dogF ? '?hund=' + dogF : ''}">＋ Ny plan</a></div>
    ${data.map(p => `<div class="card link" data-id="${p.id}"><div class="row between"><strong>${esc(p.title)}</strong><span class="pill">${esc(PHASE[p.phase] || '')}</span></div>
      <div class="small muted">${esc(state.dogs.find(d => d.id === p.dog_id)?.name || '')} · ${p.start_date ? fmtDate(p.start_date) : ''}${p.end_date ? ' till ' + fmtDate(p.end_date) : ''} · ${p.sessions_per_week || '?'} pass/vecka</div></div>`).join('') || '<div class="empty">Inga planer ännu.</div>'}`;
  $$('.card[data-id]', app).forEach(c => c.onclick = () => { location.hash = `#/planer/${c.dataset.id}`; });
}

export async function viewPlanForm(app, id, params) {
  let p = { dog_id: params.get('hund') || activeDogs()[0]?.id, phase: 'grund', start_date: todayISO(), sessions_per_week: 3, focus: [] };
  if (id) { const r = await sb.from('plans').select('*').eq('id', id).maybeSingle(); if (!r.data) { app.innerHTML = '<div class="empty">Planen hittades inte.</div>'; return; } p = r.data; }
  if (!activeDogs().length) { app.innerHTML = '<div class="empty">Lägg till en hund först.</div>'; return; }
  setTitle(id ? 'Ändra plan' : 'Ny plan', true);
  app.innerHTML = `<form id="f" class="card">
    <label>Hund</label><select name="dog">${activeDogs().map(d => `<option value="${d.id}" ${d.id === p.dog_id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
    <label>Namn på planen</label><input name="title" required value="${esc(p.title || '')}" placeholder="t.ex. Inför viltspår anlagsklass">
    <div class="grid2">
      <div><label>Fas</label><select name="phase">${Object.entries(PHASE).map(([k, v]) => `<option value="${k}" ${p.phase === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label>Pass per vecka</label><input type="number" name="spw" min="1" max="14" value="${p.sessions_per_week || 3}"></div>
      <div><label>Start</label><input type="date" name="start" value="${p.start_date || ''}"></div>
      <div><label>Slut</label><input type="date" name="end" value="${p.end_date || ''}"></div>
    </div>
    <label>Fokusövningar</label>
    <div id="focus">${p.focus.map(fid => `<span class="pill green" data-f="${fid}">${esc(behavior(fid)?.name || '?')} ✕</span>`).join('')}</div>
    <button type="button" class="btn secondary small" id="addF">＋ Välj övningar</button>
    <label>Anteckningar</label><textarea name="notes">${esc(p.notes || '')}</textarea>
    <div class="btns"><button class="btn">Spara</button>${id ? '<button type="button" class="btn secondary" id="week">Lägg ut kommande vecka</button><button type="button" class="btn danger" id="del">Ta bort</button>' : ''}</div></form>`;
  let focus = [...p.focus];
  const drawFocus = () => { $('#focus', app).innerHTML = focus.map(fid => `<span class="pill green" data-f="${fid}" style="cursor:pointer">${esc(behavior(fid)?.name || '?')} ✕</span>`).join('');
    $$('#focus [data-f]', app).forEach(x => x.onclick = () => { focus = focus.filter(f => f !== x.dataset.f); drawFocus(); }); };
  drawFocus();
  $('#addF', app).onclick = () => openModal(`<h2>Fokusövningar</h2>${state.disciplines.map(d => {
      const l = state.behaviors.filter(b => b.discipline_id === d.id); if (!l.length) return '';
      return `<details><summary>${esc(d.name)}</summary>${l.map(b => `<label class="row small" style="color:var(--ink)"><input type="checkbox" value="${b.id}" ${focus.includes(b.id) ? 'checked' : ''}> ${esc(b.name)}</label>`).join('')}</details>`;
    }).join('')}<div class="btns"><button class="btn" id="ok">Klar</button></div>`, s => {
    $('#ok', s).onclick = () => { focus = $$('input:checked', s).map(i => i.value); closeModal(); drawFocus(); };
  });
  $('#f', app).onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target);
    const row = { dog_id: f.get('dog'), title: f.get('title').trim(), phase: f.get('phase'), sessions_per_week: +f.get('spw') || 3,
      start_date: f.get('start') || null, end_date: f.get('end') || null, notes: f.get('notes') || null, focus };
    const r = id ? await sb.from('plans').update(row).eq('id', id).select().single() : await sb.from('plans').insert({ ...row, owner_id: state.user.id }).select().single();
    if (r.error) return toast(friendlyError(r.error));
    toast('Sparat'); location.hash = `#/planer/${r.data.id}`;
  };
  if (id) {
    $('#del', app).onclick = async () => { if (await confirmBox('Ta bort planen? Passen finns kvar.', 'Ta bort')) { await sb.from('plans').delete().eq('id', id); location.hash = '#/planer'; } };
    $('#week', app).onclick = () => layOutWeek(p, focus);
  }
}

// Lägger ut planerade pass jämnt över kommande 7 dagar, max 3 fokusövningar per pass, med vila mellan
async function layOutWeek(p, focus) {
  if (!focus.length) return toast('Välj fokusövningar först');
  const n = Math.min(p.sessions_per_week || 3, 7);
  const prog = await sb.from('dog_progress').select('behavior_id, level').eq('dog_id', p.dog_id);
  const lv = Object.fromEntries((prog.data || []).map(r => [r.behavior_id, r.level]));
  const step = 7 / n, sessions = [], exercises = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(); d.setDate(d.getDate() + 1 + Math.floor(i * step)); d.setHours(17, 0, 0, 0);
    const sid = crypto.randomUUID();
    sessions.push({ id: sid, owner_id: state.user.id, dog_id: p.dog_id, plan_id: p.id, status: 'planerad', date: d.toISOString() });
    // rotera fokusövningarna
    const pick = [0, 1, 2].map(k => focus[(i * 2 + k) % focus.length]).filter((v, k, a) => a.indexOf(v) === k);
    pick.forEach((bid, pos) => exercises.push({ session_id: sid, behavior_id: bid, title: behavior(bid)?.name || '', level: lv[bid] || 1, trials: [], position: pos }));
  }
  if (!await confirmBox(`Lägga ut ${n} planerade pass de kommande 7 dagarna?`, 'Lägg ut')) return;
  let r = await sb.from('sessions').insert(sessions); if (r.error) return toast(friendlyError(r.error));
  r = await sb.from('session_exercises').insert(exercises); if (r.error) return toast(friendlyError(r.error));
  toast(`${n} pass planerade`); location.hash = '#/pass?vy=planerade';
}
