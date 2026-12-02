import { sb, state, $, $$, esc, nl2br, fmtDate, todayISO, age, toast, setTitle, friendlyError, openModal, closeModal,
  confirmBox, discName, behavior, activeDogs, reloadDogs, reloadBehaviors, CATS, discIcon, dogAvatar, uploadDogPhoto, setActiveDog, compressImage, addMics } from './core.js';
import { rate } from './pass.js';
import { openGuide } from './ovning.js';
import { filesBlock, addFileDialog, uploadFile, FK } from './filer.js';
import { mediaBlock, pendingThumbs, addPending, flushPending } from './media.js';
import { KLASSER, klass, readiness } from './klasser.js';

export const shortDisc = id => { const t = discName(id).replace(/^Bruks: /, '').replace(/ \(.*\)$/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };

// ============ hundar ============
export const dogTile = d => `<div class="dogtile" data-id="${d.id}">${dogAvatar(d, 64)}<b>${esc(d.name)}</b>
  <span>${esc(age(d.birth_date) || d.breed || '')}</span></div>`;

export async function viewDogForm(app, id) {
  const d = id ? state.dogs.find(x => x.id === id) : { disciplines: [] };
  if (id && !d) { app.innerHTML = '<div class="empty">Hunden hittades inte.</div>'; return; }
  setTitle(id ? 'Ändra hund' : 'Ny hund', true);
  let photoFile = null;
  const chosen = new Set(d.disciplines || []);
  app.innerHTML = `<form id="f">
    <div class="card">
      <div class="photo-pick"><span id="av">${dogAvatar(d, 72)}</span>
        <div class="grow"><label class="btn secondary small" style="margin:0;color:var(--ink);display:inline-flex">📷 ${d.photo_url ? 'Byt bild' : 'Lägg till bild'}
          <input type="file" id="photo" accept="image/*" hidden></label></div></div>
      <label>Namn</label><input name="name" required value="${esc(d.name || '')}">
      <div class="grid2">
        <div><label>Ras</label><input name="breed" value="${esc(d.breed || '')}"></div>
        <div><label>Född</label><input type="date" name="birth_date" value="${d.birth_date || ''}"></div>
        <div><label>Kön</label><select name="sex"><option value="">Välj</option>
          <option value="hane" ${d.sex === 'hane' ? 'selected' : ''}>Hane</option><option value="tik" ${d.sex === 'tik' ? 'selected' : ''}>Tik</option></select></div>
        <div><label>Vikt (kg)</label><input type="number" step="0.1" inputmode="decimal" name="weight_kg" value="${d.weight_kg ?? ''}"></div>
      </div>
    </div>

    <details class="box fold" id="discbox" ${chosen.size ? '' : 'open'}><summary><span>🐾 Grenar ni tränar <small class="muted" id="discsum"></small></span></summary>
      <p class="small muted" style="margin-top:4px">Tryck på grenarna ni tränar. Bara de visas när du loggar och planerar pass.</p>
      ${Object.entries(CATS).map(([c, n]) => `<div class="cat">${n}</div><div class="tiles">${state.disciplines.filter(x => x.category === c)
        .map(x => `<button type="button" class="tile ${chosen.has(x.id) ? 'on' : ''}" data-disc="${x.id}"><span class="ic">${discIcon(x.id)}</span><span class="nm">${esc(shortDisc(x.id))}</span></button>`).join('')}</div>`).join('')}
    </details>

    <div id="exsel"></div>

    <details class="box"><summary><span>Mer om hunden</span></summary>
      <label>Chip eller ID nummer</label><input name="chip" value="${esc(d.chip || '')}">
      <label>Belöningar, bäst först</label><textarea name="rewards" placeholder="1. kamp 2. korv 3. torrfoder">${esc(d.rewards || '')}</textarea>
      <label>MH eller BPH, mentalitet</label><textarea name="mentality">${esc(d.mentality || '')}</textarea>
      <label>Övrigt</label><textarea name="notes">${esc(d.notes || '')}</textarea>
      ${id ? `<label class="check"><input type="checkbox" name="archived" ${d.archived ? 'checked' : ''}> Arkivera hunden</label>` : ''}
    </details>
    <div class="savebar"><button class="btn">Spara</button>${id ? '<button type="button" class="btn secondary" id="cancel">Avbryt</button>' : ''}</div>
    ${id ? '<div class="dangerzone"><button type="button" class="btn danger small" id="del">Ta bort hunden</button></div>' : ''}
  </form>`;
  // nivå per övning i valda grenar
  const lv = {}, before = {};
  if (id) { const { data } = await sb.from('dog_progress').select('behavior_id, level').eq('dog_id', id); for (const p of data || []) { lv[p.behavior_id] = p.level; before[p.behavior_id] = p.level; } }
  const openDc = new Set(); let openB = null;
  const discSum = () => { $('#discsum', app).textContent = chosen.size ? `(${[...chosen].map(shortDisc).join(', ')})` : '(inga valda)'; };
  const renderEx = () => {
    const el = $('#exsel', app);
    el.innerHTML = (chosen.size ? `<h2>Var är ${esc(f_name())} i dag?</h2><p class="small muted" style="margin:-4px 2px 8px">Varje övning tränas i steg, från lätt till svårt. Tryck på en gren och sedan <b>Ändra</b> för att välja var hunden är.</p>` : '') +
      [...chosen].map(dc => { const bs = state.behaviors.filter(b => b.discipline_id === dc); if (!bs.length) return '';
      const set = bs.filter(b => lv[b.id]).length;
      return `<details class="box fold" data-dc="${dc}" ${openDc.has(dc) ? 'open' : ''}><summary><span>${discIcon(dc)} ${esc(shortDisc(dc))} <small class="muted">${set ? `${set} av ${bs.length} övningar har nivå` : `${bs.length} övningar, ingen nivå satt`}</small></span></summary>
        <div class="list" style="margin-top:6px">${bs.map(b => { const cur = lv[b.id] || 0, txt = b.levels.find(l => l.nr === cur)?.text;
          return `<div class="item lvitem"><div class="grow">
          <button type="button" class="lvhead" data-open="${b.id}"><span class="grow"><b>${esc(b.name)}</b>
            <span class="lvnow ${cur ? '' : 'none'}">${cur ? `Steg ${cur} av ${b.levels.length}: ${esc(txt || '')}` : 'Inte börjat än'}</span></span>
            <span class="lvbtn">${openB === b.id ? 'Stäng' : 'Ändra'}</span></button>
          ${openB === b.id ? `<p class="small muted" style="margin:8px 0 4px">Välj det steg ${esc(f_name())} klarar säkert i dag. Steg 1 är lättast.</p>
          <ul class="ladder pick big">
            <li data-b="${b.id}" data-l="0" class="${!cur ? 'cur' : ''}"><span class="n">–</span><span>Inte börjat än</span></li>
            ${b.levels.map(l => `<li data-b="${b.id}" data-l="${l.nr}" class="${l.nr < cur ? 'done' : l.nr === cur ? 'cur' : ''}"><span class="n">${l.nr}</span><span>${esc(l.text)}</span></li>`).join('')}</ul>` : ''}
        </div></div>`; }).join('')}</div></details>`; }).join('');
    $$('details[data-dc]', el).forEach(dt => dt.ontoggle = () => { dt.open ? openDc.add(dt.dataset.dc) : openDc.delete(dt.dataset.dc); });
    $$('[data-open]', el).forEach(x => x.onclick = () => { openB = openB === x.dataset.open ? null : x.dataset.open; renderEx(); });
    $$('[data-b]', el).forEach(x => x.onclick = () => { lv[x.dataset.b] = +x.dataset.l; openB = null; renderEx(); });
  };
  const f_name = () => ($('[name=name]', app).value || 'hunden').trim();
  renderEx(); discSum();
  $$('.tile[data-disc]', app).forEach(t => t.onclick = () => {
    const k = t.dataset.disc; if (chosen.has(k)) { chosen.delete(k); openDc.delete(k); } else chosen.add(k);
    t.classList.toggle('on', chosen.has(k)); discSum(); renderEx(); });
  $('#photo', app).onchange = e => {
    photoFile = e.target.files[0]; if (!photoFile) return;
    $('#av', app).innerHTML = `<img class="avatar" style="width:72px;height:72px" src="${URL.createObjectURL(photoFile)}">`;
  };
  const c = $('#cancel', app); if (c) c.onclick = () => history.back();
  $('#f', app).onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const row = { name: f.get('name').trim(), breed: f.get('breed') || null, birth_date: f.get('birth_date') || null,
      sex: f.get('sex') || null, weight_kg: f.get('weight_kg') ? +f.get('weight_kg') : null, chip: f.get('chip') || null,
      rewards: f.get('rewards') || null, mentality: f.get('mentality') || null, notes: f.get('notes') || null,
      archived: id ? f.get('archived') === 'on' : false, disciplines: [...chosen] };
    const btn = $('.savebar .btn', app); btn.disabled = true;
    const r = id ? await sb.from('dogs').update(row).eq('id', id).select().single()
                 : await sb.from('dogs').insert({ ...row, owner_id: state.user.id }).select().single();
    if (r.error) { btn.disabled = false; return toast(friendlyError(r.error)); }
    const dogId = r.data.id;
    const ups = Object.entries(lv).filter(([b, l]) => l > 0 && l !== before[b]).map(([b, l]) => ({ dog_id: dogId, behavior_id: b, level: l, updated_at: new Date().toISOString() }));
    const dels = Object.entries(lv).filter(([b, l]) => !l && before[b]).map(([b]) => b);
    if (ups.length) await sb.from('dog_progress').upsert(ups);
    if (dels.length) await sb.from('dog_progress').delete().eq('dog_id', dogId).in('behavior_id', dels);
    if (photoFile) { try { await uploadDogPhoto(r.data.id, photoFile); } catch (err) { toast('Bilden kunde inte sparas: ' + friendlyError(err), 4000); } }
    await reloadDogs(); toast('Sparat');
    if (!id) setActiveDog(r.data.id);
    location.hash = `#/hundar/${r.data.id}`;
  };
  if (id) $('#del', app).onclick = async () => {
    if (!await confirmBox(`Ta bort ${d.name} och alla pass, nivåer och anteckningar? Arkivera i stället om du vill spara historiken.`, 'Ta bort allt')) return;
    const r = await sb.from('dogs').delete().eq('id', id);
    if (r.error) return toast(friendlyError(r.error));
    await reloadDogs(); toast('Borttagen'); location.hash = '#/uppgifter';
  };
}

// Flikar på hundsidan. Utveckling och Arkiv har underflikar.
const DTABS = [
  ['utv', 'Utveckling', [['niva', 'Nivåer'], ['meriter', 'Meriter'], ['mal', 'Mål']]],
  ['arkiv', 'Arkiv', [['bilder', 'Bilder och film'], ['papper', 'Papper']]],
  ['halsa', 'Hälsa'], ['info', 'Info']];

export async function viewDog(app, id, tabArg) {
  const d = state.dogs.find(x => x.id === id);
  if (!d) { app.innerHTML = '<div class="empty">Hunden hittades inte.</div>'; return; }
  setTitle(d.name, true); setActiveDog(id);
  const tab = tabArg || new URLSearchParams(location.hash.split('?')[1] || '').get('flik') || 'niva';
  const since = new Date(Date.now() - 56 * 864e5).toISOString();
  const [prog, goals, health, sess] = await Promise.all([
    sb.from('dog_progress').select('*').eq('dog_id', id),
    sb.from('goals').select('*').eq('dog_id', id).order('done').order('target_date', { nullsFirst: false }),
    sb.from('health_events').select('*').eq('dog_id', id).order('date', { ascending: false }).limit(30),
    sb.from('sessions').select('id, date, status, session_exercises(behavior_id, trials)').eq('dog_id', id).eq('status', 'genomford').gte('date', since).order('date'),
  ]);
  const sessions = sess.data || [];
  const weekAgo = Date.now() - 7 * 864e5;
  const allTrials = sessions.flatMap(s => s.session_exercises.flatMap(e => e.trials || []));
  const per = {};
  for (const s of sessions) for (const e of s.session_exercises) if (e.behavior_id) (per[e.behavior_id] ||= []).push(...(e.trials || []));
  const progMap = Object.fromEntries((prog.data || []).map(p => [p.behavior_id, p.level]));
  const discs = d.disciplines?.length ? d.disciplines : [];
  const r = rate(allTrials);

  app.innerHTML = `
    <div class="hero"><div class="row">${dogAvatar(d, 60)}<div class="grow"><div class="hi">${esc(d.name)}</div>
      <div class="sub">${esc([d.breed, age(d.birth_date), d.sex].filter(Boolean).join(' · '))}</div></div>
      <a class="btn small secondary" href="#/hundar/${id}/andra">Ändra</a></div>
      <div class="stats"><div class="stat"><b>${sessions.filter(s => new Date(s.date) > weekAgo).length}</b><span>pass i veckan</span></div>
        <div class="stat"><b>${sessions.length}</b><span>pass 8 veckor</span></div>
        <div class="stat"><b>${r === null ? '–' : r + '%'}</b><span>lyckade försök</span></div></div></div>
    <div class="btns"><a class="btn" href="#/pass/ny?hund=${id}">＋ Logga pass</a><a class="btn secondary" href="#/pass/ny?status=planerad&hund=${id}">Planera pass</a></div>
    <div class="tabs" id="dt">${DTABS.map(([k, v, subs]) => `<button data-t="${subs ? subs[0][0] : k}" class="${(subs ? subs.some(x => x[0] === tab) : tab === k) ? 'on' : ''}">${v}</button>`).join('')}</div>
    ${(() => { const g = DTABS.find(x => x[2]?.some(y => y[0] === tab)); return g ? `<div class="seg" id="ds">${g[2].map(([k, v]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${v}</button>`).join('')}</div>` : ''; })()}
    <div id="db"></div>`;
  $$('#dt button, #ds button', app).forEach(b => b.onclick = () => { history.replaceState(null, '', `#/hundar/${id}?flik=${b.dataset.t}`); window.dispatchEvent(new HashChangeEvent('hashchange')); });
  const body = $('#db', app);

  if (tab === 'niva') {
    if (!discs.length) { body.innerHTML = `<div class="card center"><p>Välj vilka grenar ${esc(d.name)} tränar, så visas övningar och nivåer här.</p><a class="btn" href="#/hundar/${id}/andra">Välj grenar</a></div>`; return; }
    body.innerHTML = discs.map(dc => {
      const bs = state.behaviors.filter(b => b.discipline_id === dc);
      return `<h2>${discIcon(dc)} ${esc(shortDisc(dc))}</h2><div class="list">${bs.map(b => {
        const lv = progMap[b.id] || 0, max = b.levels.length || 1, rr = rate(per[b.id]);
        const cur = b.levels.find(l => l.nr === Math.max(lv, 1));
        return `<div class="item link" data-ov="${b.id}"><div class="grow"><div class="row between"><b class="small">${esc(b.name)}</b>
          <span class="small muted">${lv ? `Nivå ${lv}/${max}` : 'Inte börjat'}${rr !== null ? ` · ${rr}%` : ''}</span></div>
          <div class="bar"><i style="width:${Math.round(lv / max * 100)}%"></i></div>
          <div class="sub">${esc(cur?.text || '')}</div></div></div>`;
      }).join('') || '<div class="item muted small">Inga övningar ännu.</div>'}</div>`;
    }).join('');
    $$('[data-ov]', body).forEach(r => r.onclick = () => openGuide(r.dataset.ov, () => viewDog(app, id, 'niva')));
    return;
  }
  if (tab === 'bilder') {
    body.innerHTML = `<div id="gal"><p class="muted small">Hämtar…</p></div>`;
    return mediaBlock($('#gal', body), { dog_id: id }, { kinds: ['bild', 'film'], mineOnly: true, empty: `Samla bilder och filmer på ${esc(d.name)} här. Bilder och filmer du lägger till på pass och övningar hamnar också här.` });
  }
  if (tab === 'papper') {
    body.innerHTML = `<p class="muted small">Intyg, registreringsbevis, försäkring, protokoll och andra papper för ${esc(d.name)}.</p><div id="pf"></div>`;
    return filesBlock($('#pf', body), { dog_id: id }, { dog_id: id });
  }
  if (tab === 'meriter') return results(app, body, d);
  if (tab === 'mal') {
    body.innerHTML = `<div class="list">${(goals.data || []).map(g => `<label class="item" style="margin:0;font-weight:400;font-size:15px;color:var(--ink)">
        <input type="checkbox" data-g="${g.id}" ${g.done ? 'checked' : ''}>
        <span class="grow" style="${g.done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(g.title)}
        ${g.target_date ? `<span class="sub" style="display:block">${fmtDate(g.target_date)}</span>` : ''}</span>
        <button class="btn ghost small" data-delg="${g.id}">✕</button></label>`).join('') || '<div class="item muted small">Inga mål ännu.</div>'}</div>
      <form id="gform" class="card"><label style="margin-top:0">Nytt mål</label><input name="t" placeholder="t.ex. Godkänd anlagsklass viltspår">
        <div class="grid2"><div><label>Senast</label><input type="date" name="d"></div><div><label>&nbsp;</label><button class="btn block">Lägg till</button></div></div></form>`;
    $$('input[data-g]', body).forEach(c => c.onchange = async () => { await sb.from('goals').update({ done: c.checked }).eq('id', c.dataset.g); viewDog(app, id, 'mal'); });
    $$('[data-delg]', body).forEach(b => b.onclick = async e => { e.preventDefault();
      if (await confirmBox('Ta bort målet?', 'Ta bort')) { await sb.from('goals').delete().eq('id', b.dataset.delg); viewDog(app, id, 'mal'); } });
    $('#gform', body).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
      if (!f.get('t').trim()) return;
      const rr = await sb.from('goals').insert({ dog_id: id, title: f.get('t').trim(), target_date: f.get('d') || null });
      if (rr.error) return toast(friendlyError(rr.error)); viewDog(app, id, 'mal'); };
    return;
  }
  if (tab === 'halsa') {
    body.innerHTML = `<div class="list">${(health.data || []).map(h => `<div class="item"><span class="ico">${HI[h.kind] || '📝'}</span><div class="grow"><b class="small">${esc(HK[h.kind] || h.kind)}</b>
        <div class="sub">${fmtDate(h.date)}${h.value != null ? ' · ' + h.value + (h.kind === 'vikt' ? ' kg' : '') : ''}${h.notes ? ' · ' + esc(h.notes) : ''}</div></div>
        <button class="btn ghost small" data-delh="${h.id}">✕</button></div>`).join('') || '<div class="item muted small">Inga anteckningar.</div>'}</div>
      <div class="btns"><button class="btn secondary" id="addH">＋ Ny anteckning</button></div>`;
    $$('[data-delh]', body).forEach(b => b.onclick = async () => {
      if (await confirmBox('Ta bort anteckningen?', 'Ta bort')) { await sb.from('health_events').delete().eq('id', b.dataset.delh); viewDog(app, id, 'halsa'); } });
    $('#addH', body).onclick = () => openModal(`<h2>Hälsa</h2><form id="hf">
        <label>Typ</label><select name="kind">${Object.entries(HK).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <div class="grid2"><div><label>Datum</label><input type="date" name="date" value="${todayISO()}"></div>
        <div><label>Värde (t.ex. vikt)</label><input type="number" step="0.1" name="value" inputmode="decimal"></div></div>
        <label>Anteckning</label><textarea name="notes"></textarea>
        <div class="btns"><button class="btn">Spara</button><button type="button" class="btn secondary" id="hc">Avbryt</button></div></form>`, s => {
      $('#hc', s).onclick = closeModal;
      $('#hf', s).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
        const rr = await sb.from('health_events').insert({ dog_id: id, kind: f.get('kind'), date: f.get('date'), value: f.get('value') ? +f.get('value') : null, notes: f.get('notes') || null });
        if (rr.error) return toast(friendlyError(rr.error));
        if (f.get('kind') === 'vikt' && f.get('value')) { await sb.from('dogs').update({ weight_kg: +f.get('value') }).eq('id', id); await reloadDogs(); }
        closeModal(); viewDog(app, id, 'halsa'); };
    });
    return;
  }
  body.innerHTML = `<div class="list">
      ${row('Grenar', discs.map(shortDisc).join(', ') || 'Inga valda')}
      ${row('Vikt', d.weight_kg ? d.weight_kg + ' kg' : '')}
      ${row('Chip', d.chip)}
      ${row('Belöningar', d.rewards)}
      ${row('Mentalitet', d.mentality)}
      ${row('Övrigt', d.notes)}</div>
    <h2>Papper och filer</h2><div id="dfiles"><p class="muted small">Hämtar…</p></div>
    <div class="btns"><a class="btn secondary" href="#/pass?hund=${id}">Alla pass</a><a class="btn secondary" href="#/planer?hund=${id}">Planer</a></div>`;
  filesBlock($('#dfiles', body), { dog_id: id }, { dog_id: id, kind: 'vaccination' });
}
// ============ meriter: tävlingar, prov, titlar ============
const RK = { tavling: 'Tävling', prov: 'Prov', utstallning: 'Utställning', titel: 'Titel eller championat', ovrigt: 'Annat' };
const RI = { tavling: '🏆', prov: '📋', titel: '🎖️', utstallning: '🎀', ovrigt: '⭐' };
const RD = { tavling: 'Lydnad, rallylydnad, agility, nose work, bruks och annan sport', prov: 'Viltspår, jaktprov, anlagsprov, MH och BPH',
  utstallning: 'Exteriör på utställning eller exteriörbedömning', titel: 'Championat och titlar, t.ex. SE UCH eller LP1', ovrigt: 'Diplom, kurser och annat ni är stolta över' };
// SKK:s klasser och priser på utställning
const UT_KLASS = ['Valpklass 4 till 6 mån', 'Valpklass 6 till 9 mån', 'Juniorklass 9 till 18 mån', 'Unghundsklass 15 till 24 mån', 'Öppen klass', 'Bruksklass', 'Jaktklass', 'Championklass', 'Veteranklass'];
const UT_KVAL = ['Excellent', 'Very good', 'Good', 'Sufficient', 'Disqualified', 'Cannot be judged', 'Hp (valp)'];
const UT_UTM = ['Ck', 'Cert', 'Reservcert', 'CACIB', 'Reserv CACIB', 'Bästa hane eller tik', 'BIR', 'BIM', 'BIG', 'BIS', 'Bästa valp', 'Bästa veteran'];
const meritLine = x => x.kind === 'utstallning'
  ? [x.outcome, x.placement ? `${x.placement}:a i klassen` : '', ...(x.awards || [])].filter(Boolean).join(' · ')
  : [x.points != null ? x.points + (x.max_points ? ' av ' + x.max_points : '') + ' p' : '', x.placement ? `${x.placement}:a` : '', x.outcome].filter(Boolean).join(' · ');

async function results(app, body, d) {
  const [{ data, error }, prog] = await Promise.all([sb.from('dog_results').select('*').eq('dog_id', d.id).order('date', { ascending: false }),
    sb.from('dog_progress').select('behavior_id, level').eq('dog_id', d.id)]);
  const levels = Object.fromEntries((prog.data || []).map(p => [p.behavior_id, p.level]));
  if (error) { body.innerHTML = `<div class="empty">${esc(friendlyError(error))}</div>`; return; }
  const titles = data.filter(x => x.kind === 'titel');
  const starts = data.filter(x => x.kind === 'tavling' || x.kind === 'prov');
  const shows = data.filter(x => x.kind === 'utstallning');
  const ok = starts.filter(x => /godk|uppfl|1:a|cert|pris/i.test(x.outcome || '') || x.placement === 1).length;
  const goals = (d.comp_goals || []).map(gl => readiness(gl, levels)).filter(Boolean);
  const row = x => `<div class="item link" data-r="${x.id}"><span class="ico">${RI[x.kind]}</span><div class="grow">
      <b>${esc(x.event_name || RK[x.kind])}</b>
      <div class="sub">${fmtDate(x.date)}${x.discipline_id && x.kind !== 'utstallning' ? ' · ' + discIcon(x.discipline_id) + ' ' + esc(shortDisc(x.discipline_id)) : ''}${x.klass ? ' · ' + esc(x.klass) : ''}</div>
      ${meritLine(x) ? `<div class="sub"><b>${esc(meritLine(x))}</b></div>` : ''}</div><span class="chev">›</span></div>`;
  const section = (title, list, open) => list.length ? `<details class="box fold" ${open ? 'open' : ''}><summary><span>${title} <small class="muted">${list.length} st</small></span></summary>
    <div class="list" style="margin-top:6px">${list.map(row).join('')}</div></details>` : '';
  const goalHtml = `<details class="box fold" ${goals.length ? 'open' : ''}><summary><span>🎯 Tävlingsmål <small class="muted">${goals.length ? goals.map(r => `${esc(r.c.namn)} ${r.pct} %`).join(', ') : 'Välj en klass ni siktar på'}</small></span></summary>
    ${goals.map(r => `<div class="card" style="margin-top:8px"><div class="row between"><b>${discIcon(r.c.disc)} ${esc(shortDisc(r.c.disc))}: ${esc(r.c.namn)}</b><span class="pill ${r.pct >= 100 ? 'green' : 'orange'}">${r.pct} % redo</span></div>
      <div class="bar" style="margin:6px 0"><i style="width:${r.pct}%"></i></div>
      <ul class="small" style="margin:6px 0 0;padding-left:18px">${r.c.krav.map(k => `<li>${esc(k)}</li>`).join('')}</ul>
      <div class="small muted" style="margin:6px 0 2px">Källa: <a href="${r.c.gren.url}" target="_blank" rel="noopener">${esc(r.c.gren.kalla)}</a>. Regler ändras, kontrollera alltid aktuell regelbok.</div>
      <div class="list" style="margin-top:8px">${r.rows.map(x => `<div class="item link" data-ovg="${x.b.id}"><span class="ico">${x.ok ? '✅' : '⬜'}</span><div class="grow"><b class="small">${esc(x.name)}</b>
        <div class="sub">Nu steg ${x.have || 0}, klassen kräver ungefär steg ${x.need}</div></div></div>`).join('')}</div>
      <div class="btns">${r.rows.some(x => !x.ok) ? `<a class="btn small" href="#/pass/ny?hund=${d.id}&ovning=${r.rows.filter(x => !x.ok).slice(0, 3).map(x => `${x.b.id}:${Math.max(1, x.have)}`).join(',')}">Träna det som saknas</a>` : ''}
        <button class="btn secondary small" data-rmgoal="${r.c.disc}:${r.c.id}">Ta bort målet</button></div></div>`).join('')}
    <div class="btns"><button class="btn secondary" id="addGoal">＋ Lägg till tävlingsmål</button></div></details>`;
  body.innerHTML = `
    <div class="btns" style="margin-top:4px"><button class="btn" id="addR">＋ Lägg till merit</button></div>
    ${data.length ? `<div class="stats" style="margin:0 0 10px"><div class="stat card" style="margin:0"><b>${starts.length}</b><span>starter</span></div>
      <div class="stat card" style="margin:0"><b>${ok}</b><span>godkända eller vinster</span></div><div class="stat card" style="margin:0"><b>${shows.length + titles.length}</b><span>utställningar och titlar</span></div></div>` : ''}
    ${section('🏆 Tävlingar och prov', starts, true)}
    ${section('🎀 Utställningar', shows, !starts.length)}
    ${section('🎖️ Titlar och championat', titles, !starts.length && !shows.length)}
    ${section('⭐ Annat', data.filter(x => x.kind === 'ovrigt'), false)}
    ${data.length ? '' : `<div class="card small muted center">Inga meriter ännu. Tryck ＋ Lägg till merit för att lägga in tävlingar, prov, utställningar och titlar för ${esc(d.name)}.</div>`}
    ${goalHtml}`;
  $('#addR', body).onclick = () => resultForm(app, d);
  const saveGoals = async list => { const r = await sb.from('dogs').update({ comp_goals: list }).eq('id', d.id); if (r.error) return toast(friendlyError(r.error)); await reloadDogs(); viewDog(app, d.id, 'meriter'); };
  $$('[data-rmgoal]', body).forEach(b => b.onclick = () => saveGoals((d.comp_goals || []).filter(x => x !== b.dataset.rmgoal)));
  $$('[data-ovg]', body).forEach(r => r.onclick = () => openGuide(r.dataset.ovg, () => viewDog(app, d.id, 'meriter')));
  $('#addGoal', body).onclick = () => {
    const discs = Object.keys(KLASSER).filter(k => (d.disciplines || []).includes(k));
    if (!discs.length) return toast('Välj grenar för hunden först. Tävlingsmål finns för viltspår, lydnad, rallylydnad, nose work och bruksspår.', 5000);
    openModal(`<h2>Välj tävlingsmål</h2>${discs.map(k => `<h2>${discIcon(k)} ${esc(shortDisc(k))}</h2><div class="list">${KLASSER[k].klasser.map(c => `<div class="item link" data-pick="${k}:${c.id}"><div class="grow"><b class="small">${esc(c.namn)}</b><div class="sub">${esc(c.krav[0])}</div></div>
      ${(d.comp_goals || []).includes(k + ':' + c.id) ? '<span class="pill green">Valt</span>' : '<span class="chev">›</span>'}</div>`).join('')}</div>`).join('')}
      <div class="btns"><button class="btn secondary" id="cl">Stäng</button></div>`, s => {
      $('#cl', s).onclick = closeModal;
      $$('[data-pick]', s).forEach(r => r.onclick = () => { closeModal(); const g = r.dataset.pick; const others = (d.comp_goals || []).filter(x => x.split(':')[0] !== g.split(':')[0]); saveGoals([...others, g]); });
    });
  };
  $$('[data-r]', body).forEach(r => r.onclick = () => resultForm(app, d, data.find(x => x.id === r.dataset.r)));
}

// Steg 1: välj vad som ska läggas in. Steg 2: bara de fält som hör till just det.
function resultForm(app, d, x = null) {
  if (!x) return openModal(`<h2>Vad vill du lägga in?</h2><div class="list">${Object.keys(RK).map(k => `<div class="item link" data-kind="${k}" style="min-height:64px"><span class="ico" style="font-size:26px">${RI[k]}</span>
      <div class="grow"><b>${RK[k]}</b><div class="sub">${RD[k]}</div></div><span class="chev">›</span></div>`).join('')}</div>
    <div class="btns"><button class="btn secondary" id="cl">Avbryt</button></div>`, s => {
    $('#cl', s).onclick = closeModal;
    $$('[data-kind]', s).forEach(r => r.onclick = () => meritForm(app, d, null, r.dataset.kind));
  });
  meritForm(app, d, x, x.kind);
}

function meritForm(app, d, x, kind) {
  const v = JSON.parse(JSON.stringify(x || { kind, date: todayISO(), discipline_id: kind === 'utstallning' || kind === 'ovrigt' ? '' : (d.disciplines?.[0] || ''), moments: [], awards: [] }));
  v.kind = kind; v.moments ||= []; v.awards ||= [];
  const pending = [];
  const sport = kind === 'tavling' || kind === 'prov', show = kind === 'utstallning';
  const discs = [...new Set([...(d.disciplines || []), ...(v.discipline_id ? [v.discipline_id] : [])])];
  const bOpts = state.behaviors.filter(b => (d.disciplines || []).includes(b.discipline_id));
  const read = s => {
    const f = Object.fromEntries(new FormData($('#rf', s)));
    for (const k of ['event_name', 'date', 'discipline_id', 'klass', 'place', 'points', 'max_points', 'placement', 'outcome', 'judge', 'feedback', 'notes']) if (k in f) v[k] = f[k];
    if (show) { v.outcome = $('[data-kv].on', s)?.dataset.kv || ''; v.awards = $$('[data-aw].on', s).map(b => b.dataset.aw); }
    v.moments = $$('.mrow', s).map(r => ({ name: $('.mn', r).value.trim(), score: $('.ms', r).value === '' ? null : +$('.ms', r).value,
      max: $('.mx', r).value === '' ? null : +$('.mx', r).value, coef: $('.mc', r).value === '' ? null : +$('.mc', r).value,
      behavior_id: $('.mb', r).value || null, comment: $('.mk2', r).value.trim() || null })).filter(m => m.name);
  };
  const momentRow = m => `<div class="mrow">
    <div class="mgrid"><input class="mn" value="${esc(m.name || '')}" placeholder="Moment"><input class="ms" type="number" step="0.5" inputmode="decimal" value="${m.score ?? ''}" placeholder="Betyg">
      <input class="mx" type="number" step="0.5" inputmode="decimal" value="${m.max ?? ''}" placeholder="Max"><input class="mc" type="number" step="0.5" inputmode="decimal" value="${m.coef ?? ''}" placeholder="Koef"></div>
    <div class="mgrid2"><select class="mb"><option value="">Koppla till övning</option>${bOpts.map(b => `<option value="${b.id}" ${m.behavior_id === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>
      <input class="mk2" value="${esc(m.comment || '')}" placeholder="Domarens kommentar"><button type="button" class="btn ghost small mdel">✕</button></div></div>`;
  const klassOpts = () => { const k = KLASSER[v.discipline_id]; return k ? k.klasser.map(c => c.namn) : []; };
  const names = { tavling: ['Tävlingens namn eller arrangör', 't.ex. Eskilstuna BK lydnadstävling'], prov: ['Provets namn eller arrangör', 't.ex. SBK Sörmland viltspårprov'],
    utstallning: ['Utställning', 't.ex. SKK nationell utställning Eskilstuna'], titel: ['Titel', 't.ex. SE UCH, SE VCH eller LP1'], ovrigt: ['Vad', 't.ex. Valpkurs klar'] };
  const outc = kind === 'prov' ? ['1:a pris', '2:a pris', '3:e pris', 'Godkänd', 'Ej godkänd', 'Bryter'] : ['Godkänd', 'Ej godkänd', 'Uppflyttad', 'Certifikat', 'Diskvalificerad', 'Bryter'];
  const render = () => openModal(`<div class="row between"><h2 style="margin:0">${RI[kind]} ${x ? 'Ändra' : 'Ny'} ${RK[kind].toLowerCase()}</h2>${x ? '' : '<button class="btn ghost small" id="back">‹ Byt typ</button>'}</div>
    ${sport ? `<div class="scanbox" style="margin-top:10px"><b>Har du protokollet? Läs in det</b>
      <div class="grid2" style="margin-top:8px"><label class="btn secondary" style="margin:0">📷 Fota<input type="file" id="scan" accept="image/*" capture="environment" hidden></label>
        <label class="btn secondary" style="margin:0">🖼️ Från bilder<input type="file" id="scan2" accept="image/*" hidden></label></div>
      <div class="small muted" id="scanInfo">Appen fyller i moment, poäng och kommentarer. Kontrollera innan du sparar.</div></div>` : ''}
    <form id="rf">
    <label>${names[kind][0]}</label><input name="event_name" value="${esc(v.event_name || '')}" placeholder="${names[kind][1]}">
    <div class="grid2"><div><label>Datum</label><input type="date" name="date" value="${v.date}"></div>
      ${sport || kind === 'titel' ? `<div><label>Gren</label><select name="discipline_id" id="disc">${kind === 'titel' ? '<option value="">Ingen</option>' : ''}${(discs.length ? discs : state.disciplines.map(z => z.id)).map(id => `<option value="${id}" ${v.discipline_id === id ? 'selected' : ''}>${esc(shortDisc(id))}</option>`).join('')}</select></div>` : `<div><label>Ort</label><input name="place" value="${esc(v.place || '')}"></div>`}
    </div>
    ${sport ? `<div class="grid2"><div><label>Klass</label><input name="klass" list="kls" value="${esc(v.klass || '')}" placeholder="Välj eller skriv"><datalist id="kls">${klassOpts().map(n => `<option>${esc(n)}</option>`).join('')}</datalist></div>
      <div><label>Ort</label><input name="place" value="${esc(v.place || '')}"></div></div>
      <h3 style="margin-top:14px">Resultat</h3>
      <div class="grid2"><div><label>Poäng</label><input type="number" step="0.5" inputmode="decimal" name="points" value="${v.points ?? ''}"></div>
        <div><label>Av max</label><input type="number" step="0.5" inputmode="decimal" name="max_points" value="${v.max_points ?? ''}"></div>
        <div><label>Placering</label><input type="number" inputmode="numeric" name="placement" value="${v.placement ?? ''}" placeholder="t.ex. 1"></div>
        <div><label>Pris eller resultat</label><input name="outcome" list="outc" value="${esc(v.outcome || '')}" placeholder="Välj eller skriv"></div></div>
      <datalist id="outc">${outc.map(o => `<option>${o}</option>`).join('')}</datalist>
      <label>Domare</label><input name="judge" value="${esc(v.judge || '')}">
      <details class="box fold" style="margin-top:12px" ${v.moments.length ? 'open' : ''}><summary><span>Moment och poäng <small class="muted">${v.moments.length ? v.moments.length + ' moment' : 'Valfritt. Låga poäng blir träningsförslag'}</small></span></summary>
        <div id="moms">${v.moments.map(momentRow).join('')}</div>
        <button type="button" class="btn secondary small" id="addM">＋ Moment</button></details>
      <label>Domarens sammanfattning</label><textarea name="feedback" placeholder="Vad sa domaren?">${esc(v.feedback || '')}</textarea>` : ''}
    ${show ? `<div class="grid2"><div><label>Klass</label><select name="klass"><option value="">Välj klass</option>${UT_KLASS.map(k => `<option ${v.klass === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        <div><label>Placering i klassen</label><input type="number" inputmode="numeric" name="placement" value="${v.placement ?? ''}" placeholder="t.ex. 1"></div></div>
      <label>Domare</label><input name="judge" value="${esc(v.judge || '')}">
      <label>Kvalitetspris</label><div class="chips wrap">${UT_KVAL.map(k => `<button type="button" class="chip ${v.outcome === k ? 'on' : ''}" data-kv="${k}">${k}</button>`).join('')}</div>
      <label>Utmärkelser <small class="muted">(tryck på alla som stämmer)</small></label><div class="chips wrap">${UT_UTM.map(k => `<button type="button" class="chip ${v.awards.includes(k) ? 'on' : ''}" data-aw="${k}">${k}</button>`).join('')}</div>
      <label>Domarens kritik</label><textarea name="feedback" placeholder="Skriv av kritiken eller prata in den">${esc(v.feedback || '')}</textarea>` : ''}
    <label>Egen anteckning</label><textarea name="notes" placeholder="${sport ? 'Vad gick bra, vad tränar vi på nu?' : 'Valfritt'}">${esc(v.notes || '')}</textarea>
    <details class="box fold" style="margin-top:12px"><summary><span>📎 Bilagor <small class="muted">Protokoll, kritik, diplom eller bild</small></span></summary>
      <div id="rfiles">${x ? '' : `${pending.map(p => `<div class="item"><span class="ico">${(FK[p.meta.kind] || FK.ovrigt)[0]}</span><div class="grow small">${esc(p.meta.title)}</div></div>`).join('')}
        <div class="btns"><button type="button" class="btn secondary small" id="addPf">📎 Bifoga</button></div>`}</div></details>
    <div class="btns"><button class="btn">Spara</button><button type="button" class="btn secondary" id="cl">Avbryt</button></div>
    ${x ? '<div class="dangerzone"><button type="button" class="btn danger small" id="del">Ta bort</button></div>' : ''}</form>`, s => {
    addMics(s);
    const back = $('#back', s); if (back) back.onclick = () => resultForm(app, d);
    $('#cl', s).onclick = closeModal;
    const dsel = $('#disc', s); if (dsel && sport) dsel.onchange = () => { read(s); render(); };
    $$('[data-kv]', s).forEach(b => b.onclick = () => { const on = !b.classList.contains('on'); $$('[data-kv]', s).forEach(z => z.classList.remove('on')); b.classList.toggle('on', on); });
    $$('[data-aw]', s).forEach(b => b.onclick = () => b.classList.toggle('on'));
    const am = $('#addM', s); if (am) am.onclick = () => { read(s); v.moments.push({}); render(); };
    if (x) filesBlock($('#rfiles', s), { result_id: x.id }, { dog_id: d.id, result_id: x.id, kind: 'protokoll' });
    else $('#addPf', s).onclick = () => { read(s); addFileDialog({ dog_id: d.id, lockDog: true, kind: 'protokoll', deferred: true }, p => { if (p) pending.push(p); render(); }); };
    $$('.mdel', s).forEach((b, i) => b.onclick = () => { read(s); v.moments.splice(i, 1); render(); });
    const sc = $('#scan', s);
    if (sc) { $('#scan2', s).onchange = e => sc.onchange(e);
    sc.onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      read(s); const info = $('#scanInfo', s); const t0 = Date.now();
      const tick = setInterval(() => { info.textContent = `Läser protokollet… ${Math.round((Date.now() - t0) / 1000)} s`; }, 1000);
      try {
        const blob = await compressImage(file, 1600);
        const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
        const call = sb.functions.invoke('las-protokoll', { body: { image: b64, discipline: v.discipline_id ? shortDisc(v.discipline_id) : '',
          exercises: bOpts.map(b => ({ id: b.id, name: b.name })) } });
        const { data, error } = await Promise.race([call, new Promise((_, rej) => setTimeout(() => rej(new Error('Det tog för lång tid. Försök igen med en skarpare bild tagen rakt ovanifrån.')), 75000))]);
        if (error || data?.error) throw new Error(data?.error || error.message);
        if (!x) pending.push({ file, meta: { dog_id: d.id, kind: 'protokoll', title: 'Protokoll ' + (data.event_name || v.event_name || '') } });
        for (const k of ['event_name', 'date', 'klass', 'place', 'points', 'max_points', 'placement', 'outcome', 'judge', 'feedback']) if (data[k] != null && data[k] !== '') v[k] = data[k];
        if (Array.isArray(data.moments) && data.moments.length) v.moments = data.moments;
        clearInterval(tick); render(); toast(`Protokollet inläst på ${Math.round((Date.now() - t0) / 1000)} s. Kontrollera uppgifterna.${data.uncertain?.length ? ' Osäkert: ' + data.uncertain.join(', ') : ''}`, 5000);
      } catch (err) { clearInterval(tick); info.textContent = /inte aktiverad|not configured|API/i.test(err.message) ? 'Skanning är inte aktiverad ännu.' : 'Kunde inte läsa protokollet: ' + err.message; }
    }; }
    if (x) $('#del', s).onclick = async () => { closeModal(); if (!await confirmBox('Ta bort meriten?', 'Ta bort')) return;
      await sb.from('dog_results').delete().eq('id', x.id); viewDog(app, d.id, 'meriter'); };
    $('#rf', s).onsubmit = async e => {
      e.preventDefault(); read(s);
      const num = k => v[k] === '' || v[k] == null ? null : +v[k];
      const t = k => (v[k] || '').toString().trim() || null;
      const row = { dog_id: d.id, kind, date: v.date, discipline_id: v.discipline_id || null, event_name: t('event_name'), klass: t('klass'), place: t('place'),
        points: num('points'), max_points: num('max_points'), placement: num('placement'), outcome: t('outcome'), judge: t('judge'), feedback: t('feedback'), notes: t('notes'),
        moments: sport ? v.moments : [], awards: show ? v.awards : [] };
      if (row.points == null && v.moments.length && v.moments.every(m => m.score != null)) {
        row.points = v.moments.reduce((a, m) => a + m.score * (m.coef || 1), 0);
        if (v.moments.every(m => m.max != null)) row.max_points = v.moments.reduce((a, m) => a + m.max * (m.coef || 1), 0);
      }
      const r = x ? await sb.from('dog_results').update(row).eq('id', x.id) : await sb.from('dog_results').insert(row).select().single();
      if (r.error) return toast(friendlyError(r.error));
      for (const p of pending) { try { await uploadFile(p.file, { ...p.meta, result_id: r.data.id }); } catch (err) { toast('Bilagan kunde inte sparas: ' + friendlyError(err), 4000); } }
      closeModal(); toast('Sparat'); viewDog(app, d.id, 'meriter');
    };
  });
  render();
}

const row = (k, v) => v ? `<div class="item"><div class="grow"><div class="sub">${k}</div><div>${nl2br(v)}</div></div></div>` : '';
const HK = { vikt: 'Vikt', skada: 'Skada eller hälta', lop: 'Löp', vaccination: 'Vaccination', veterinar: 'Veterinärbesök', avmaskning: 'Avmaskning', ovrigt: 'Övrigt' };
const HI = { vikt: '⚖️', skada: '🩹', lop: '🔴', vaccination: '💉', veterinar: '🩺', avmaskning: '💊', ovrigt: '📝' };

// ============ bibliotek ============
export function viewLibrary(app, params) {
  const disc = params.get('gren');
  if (!disc) {
    setTitle('Bibliotek', true);
    app.innerHTML = `${Object.entries(CATS).map(([c, n]) => `<div class="cat">${n}</div><div class="tiles">${state.disciplines.filter(d => d.category === c).map(d => {
        const cnt = state.behaviors.filter(b => b.discipline_id === d.id).length;
        return `<button class="tile" data-d="${d.id}"><span class="ic">${discIcon(d.id)}</span><span class="nm">${esc(shortDisc(d.id))}</span><span class="ct">${cnt} övningar</span></button>`;
      }).join('')}</div>`).join('')}
      <div class="btns" style="margin-top:14px"><a class="btn secondary" href="#/bibliotek/ny">＋ Egen övning</a></div>`;
    $$('.tile[data-d]', app).forEach(c => c.onclick = () => { location.hash = `#/bibliotek?gren=${c.dataset.d}`; });
    return;
  }
  const dd = state.disciplines.find(x => x.id === disc);
  setTitle(`${discIcon(disc)} ${shortDisc(disc)}`, true);
  const list = state.behaviors.filter(b => b.discipline_id === disc);
  app.innerHTML = `${dd?.classes?.length ? `<div class="chips">${dd.classes.map(c => `<span class="chip">${esc(c)}</span>`).join('')}</div>` : ''}
    ${list.length ? `<div class="list">${list.map(b => `<div class="item link" data-ov="${b.id}"><div class="grow"><b>${esc(b.name)}</b>
      <div class="sub">${b.levels.length} nivåer${b.description ? ' · ' + esc(b.description) : ''}</div></div><span class="chev">›</span></div>`).join('')}</div>` : '<div class="empty">Inga övningar ännu.</div>'}
    <div class="btns"><a class="btn secondary" href="#/bibliotek/ny?gren=${disc}">＋ Egen övning i grenen</a></div>`;
  $$('[data-ov]', app).forEach(r => r.onclick = () => { location.hash = `#/ovning/${r.dataset.ov}`; });
}

export function viewBehaviorForm(app, id, params) {
  const b = id ? behavior(id) : { discipline_id: params.get('gren') || 'vardag', levels: [] };
  if (id && (!b || b.owner_id !== state.user.id)) { app.innerHTML = '<div class="empty">Övningen kan inte ändras.</div>'; return; }
  setTitle(id ? 'Ändra övning' : 'Egen övning', true);
  app.innerHTML = `<form id="f"><div class="card">
    <label style="margin-top:0">Gren</label><select name="d">${state.disciplines.map(d => `<option value="${d.id}" ${d.id === b.discipline_id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
    <label>Namn</label><input name="name" required value="${esc(b.name || '')}">
    <label>Beskrivning</label><textarea name="desc">${esc(b.description || '')}</textarea>
    <label>Teknik</label><input name="tech" value="${esc(b.technique || '')}" placeholder="formning, target, kedja baklänges">
    <label>Nivåer, en per rad, lättast först</label><textarea name="levels" style="min-height:130px" placeholder="Inomhus utan störning&#10;Gården&#10;Ny plats med störning">${esc(b.levels.map(l => l.text).join('\n'))}</textarea>
    </div><h2>📷 Bilder och film</h2><div class="small muted" style="margin:-4px 2px 6px">T.ex. en film som visar hur övningen ska se ut.</div><div id="bmed"></div>
    <div class="savebar"><button class="btn">Spara</button>${id ? '<button type="button" class="btn danger" id="del">Ta bort</button>' : ''}</div></form>`;
  const pend = [];
  const drawPend = () => { const el = $('#bmed', app); el.innerHTML = `${pendingThumbs(pend)}<button type="button" class="btn secondary block" id="addm">📷 Lägg till bild, film eller fil</button>`;
    $$('[data-prm]', el).forEach(x => x.onclick = () => { pend.splice(+x.dataset.prm, 1); drawPend(); });
    $('#addm', el).onclick = async () => { if (await addPending(pend)) drawPend(); }; };
  if (id) mediaBlock($('#bmed', app), { behavior_id: id }, { mineOnly: true }); else drawPend();
  $('#f', app).onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target);
    const levels = f.get('levels').split('\n').map(s => s.trim()).filter(Boolean).map((t, i) => ({ nr: i + 1, text: t }));
    if (!levels.length) return toast('Ange minst en nivå');
    const rw = { discipline_id: f.get('d'), name: f.get('name').trim(), description: f.get('desc') || null, technique: f.get('tech') || null, levels };
    const r = id ? await sb.from('behaviors').update(rw).eq('id', id) : await sb.from('behaviors').insert({ ...rw, owner_id: state.user.id }).select('id').single();
    if (r.error) return toast(friendlyError(r.error));
    if (!id && pend.length) { const btn = $('.savebar .btn', app); btn.disabled = true; await flushPending(pend, { behavior_id: r.data.id }, t => { btn.textContent = t; }); }
    await reloadBehaviors(); toast('Sparat'); location.hash = `#/bibliotek?gren=${rw.discipline_id}`;
  };
  if (id) $('#del', app).onclick = async () => {
    if (!await confirmBox('Ta bort övningen? Loggade pass behåller namnet.', 'Ta bort')) return;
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
  if (error) { app.innerHTML = `<div class="empty">${esc(friendlyError(error))}</div>`; return; }
  app.innerHTML = `<div class="btns"><a class="btn" href="#/planer/ny${dogF ? '?hund=' + dogF : ''}">＋ Ny plan</a></div>
    ${data.length ? `<div class="list">${data.map(p => { const dg = state.dogs.find(d => d.id === p.dog_id);
      return `<div class="item link" data-id="${p.id}">${dogAvatar(dg, 40)}<div class="grow"><b>${esc(p.title)}</b>
      <div class="sub">${esc(PHASE[p.phase] || '')} · ${p.sessions_per_week || '?'} pass/vecka${p.start_date ? ' · från ' + fmtDate(p.start_date) : ''}</div></div><span class="chev">›</span></div>`; }).join('')}</div>`
      : '<div class="empty">En plan samlar fokusövningar och antal pass per vecka. Appen kan sedan lägga ut planerade pass åt dig.</div>'}`;
  $$('[data-id]', app).forEach(c => c.onclick = () => { location.hash = `#/planer/${c.dataset.id}`; });
}

export async function viewPlanForm(app, id, params) {
  let p = { dog_id: params.get('hund') || activeDogs()[0]?.id, phase: 'grund', start_date: todayISO(), sessions_per_week: 3, focus: [] };
  if (id) { const r = await sb.from('plans').select('*').eq('id', id).maybeSingle(); if (!r.data) { app.innerHTML = '<div class="empty">Planen hittades inte.</div>'; return; } p = r.data; }
  if (!activeDogs().length) { app.innerHTML = '<div class="empty">Lägg till en hund först.</div>'; return; }
  setTitle(id ? 'Plan' : 'Ny plan', true);
  let focus = [...p.focus];
  const keep = () => { const f = $('#f', app); if (!f) return; const d = new FormData(f);
    Object.assign(p, { title: (d.get('title') || '').trim(), phase: d.get('phase'), sessions_per_week: +d.get('spw') || 3, start_date: d.get('start') || null, end_date: d.get('end') || null, notes: d.get('notes') || null }); };
  const draw = () => {
    const dog = state.dogs.find(d => d.id === p.dog_id);
    const discs = dog?.disciplines?.length ? dog.disciplines : state.disciplines.map(d => d.id);
    app.innerHTML = `<form id="f"><div class="card">
      <label style="margin-top:0">Hund</label><div class="chips">${activeDogs().map(d => `<button type="button" class="chip ${d.id === p.dog_id ? 'on' : ''}" data-dog="${d.id}">${dogAvatar(d, 26)}${esc(d.name)}</button>`).join('')}</div>
      <label>Namn på planen</label><input name="title" required value="${esc(p.title || '')}" placeholder="t.ex. Inför viltspår anlagsklass">
      <div class="grid2">
        <div><label>Fas</label><select name="phase">${Object.entries(PHASE).map(([k, v]) => `<option value="${k}" ${p.phase === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div><label>Pass per vecka</label><input type="number" name="spw" min="1" max="14" value="${p.sessions_per_week || 3}"></div>
        <div><label>Start</label><input type="date" name="start" value="${p.start_date || ''}"></div>
        <div><label>Slut</label><input type="date" name="end" value="${p.end_date || ''}"></div>
      </div></div>
      <h2>Fokusövningar</h2>
      ${discs.map(dc => { const bs = state.behaviors.filter(b => b.discipline_id === dc); if (!bs.length) return '';
        return `<div class="cat">${discIcon(dc)} ${esc(shortDisc(dc))}</div><div class="list">${bs.map(b => `<label class="item" style="margin:0;font-weight:400;font-size:15px;color:var(--ink)">
          <input type="checkbox" value="${b.id}" class="foc" ${focus.includes(b.id) ? 'checked' : ''}><span class="grow">${esc(b.name)}</span></label>`).join('')}</div>`; }).join('')}
      <h2>Anteckningar</h2><textarea name="notes">${esc(p.notes || '')}</textarea>
      <div class="savebar"><button class="btn">Spara plan</button>${id ? '<button type="button" class="btn secondary" id="week">Lägg ut vecka</button>' : ''}</div>
      ${id ? '<div class="dangerzone"><button type="button" class="btn danger small" id="del">Ta bort planen</button></div>' : ''}</form>`;
    $$('[data-dog]', app).forEach(b => b.onclick = () => { keep(); p.dog_id = b.dataset.dog; draw(); });
    $$('.foc', app).forEach(c => c.onchange = () => { focus = $$('.foc:checked', app).map(x => x.value); });
    $('#f', app).onsubmit = async e => {
      e.preventDefault(); keep();
      const rw = { dog_id: p.dog_id, title: p.title, phase: p.phase, sessions_per_week: p.sessions_per_week, start_date: p.start_date, end_date: p.end_date, notes: p.notes, focus };
      const r = id ? await sb.from('plans').update(rw).eq('id', id).select().single() : await sb.from('plans').insert({ ...rw, owner_id: state.user.id }).select().single();
      if (r.error) return toast(friendlyError(r.error));
      toast('Sparat'); location.hash = `#/planer/${r.data.id}`;
    };
    if (id) {
      $('#del', app).onclick = async () => { if (await confirmBox('Ta bort planen? Passen finns kvar.', 'Ta bort')) { await sb.from('plans').delete().eq('id', id); location.hash = '#/planer'; } };
      $('#week', app).onclick = () => { keep(); layOutWeek(p, focus); };
    }
  };
  draw();
}

// Lägger ut planerade pass jämnt över kommande 7 dagar, max 3 fokusövningar per pass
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
    const pick = [0, 1, 2].map(k => focus[(i * 2 + k) % focus.length]).filter((v, k, a) => a.indexOf(v) === k);
    pick.forEach((bid, pos) => exercises.push({ session_id: sid, behavior_id: bid, title: behavior(bid)?.name || '', level: lv[bid] || 1, trials: [], position: pos }));
  }
  if (!await confirmBox(`Lägga ut ${n} planerade pass de kommande 7 dagarna?`, 'Lägg ut')) return;
  let r = await sb.from('sessions').insert(sessions); if (r.error) return toast(friendlyError(r.error));
  r = await sb.from('session_exercises').insert(exercises); if (r.error) return toast(friendlyError(r.error));
  toast(`${n} pass planerade`); location.hash = '#/pass?vy=planerade';
}
