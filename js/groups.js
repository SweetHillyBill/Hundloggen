import { requestFriendUser } from './friends.js';
import { pickPlace, drawPlace, directions } from './karta.js';
import { imgHtml, fillImages, sendImage, groupFolder } from './chattbild.js';
import { sb, state, $, $$, esc, nl2br, fmtDate, fmtTime, toLocalInput, toast, setTitle, friendlyError, openModal, closeModal,
  confirmBox, discName, activeDogs, reloadGroups, cacheGet, cacheSet, discIcon, dogAvatar, personAvatar } from './core.js';
import { sessionCard } from './pass.js';

const STATUS = { kommer: 'Kommer', kanske: 'Kanske', kommer_inte: 'Kan inte' };

// ============ lista ============
export async function viewGroups(app, params) {
  setTitle('Grupper');
  await reloadGroups();
  const unread = await unreadCounts();
  const { data: inv } = await sb.from('group_friend_invites').select('id, group_id, invited_by, groups(name), profiles!group_friend_invites_invited_by_fkey(display_name)').eq('user_id', state.user.id);
  app.innerHTML = `
    ${inv?.length ? `<h2 style="margin-top:4px">Inbjudningar</h2><div class="list">${inv.map(i => `<div class="item"><span class="ico">✉️</span><div class="grow"><b>${esc(i.groups?.name || 'Grupp')}</b>
      <div class="sub">Från ${esc(i.profiles?.display_name || '')}</div></div><button class="btn small" data-acc="${i.id}">Gå med</button><button class="btn ghost small" data-dec="${i.id}">Nej</button></div>`).join('')}</div>` : ''}
    <a class="item link card" href="#/vagg" style="margin-bottom:10px"><span class="ico">📌</span><div class="grow"><b>Klotterplanket</b><div class="sub">Allmänt, länktips och en vägg per gren</div></div><span class="chev">›</span></a>
    <div class="btns"><button class="btn" id="create">＋ Ny grupp</button><button class="btn secondary" id="join">Gå med med kod</button></div>
    ${state.groups.length ? `<div class="list">${state.groups.map(g => `<div class="item link" data-id="${g.id}"><span class="ico">👥</span><div class="grow"><b>${esc(g.name)}</b>
      <div class="sub">${esc(g.description || (g.role === 'admin' ? 'Du är administratör' : 'Medlem'))}</div></div>
      ${unread[g.id] ? `<span class="pill orange">${unread[g.id]} nya</span>` : '<span class="chev">›</span>'}</div>`).join('')}</div>`
      : '<div class="card center small muted">Du är inte med i någon grupp ännu. Skapa en egen eller be om en gruppkod.</div>'}`;
  $$('[data-id]', app).forEach(c => c.onclick = () => { location.hash = `#/grupper/${c.dataset.id}`; });
  $('#create', app).onclick = () => groupForm();
  $$('[data-acc]', app).forEach(b => b.onclick = async () => { const { data, error } = await sb.rpc('accept_group_invite', { p_id: b.dataset.acc });
    if (error) return toast(friendlyError(error)); await reloadGroups(); toast('Du är med i gruppen'); location.hash = `#/grupper/${data}`; });
  $$('[data-dec]', app).forEach(b => b.onclick = async () => { await sb.from('group_friend_invites').delete().eq('id', b.dataset.dec); viewGroups(app, params); });
  $('#join', app).onclick = () => joinDialog(params.get('kod') || '');
  if (params.get('kod')) joinDialog(params.get('kod'));
}

export async function unreadCounts() {
  const seen = cacheGet('seen') || {};
  const out = {};
  await Promise.all(state.groups.map(async g => {
    const since = seen[g.id] || '1970-01-01';
    const { count } = await sb.from('group_messages').select('id', { count: 'exact', head: true })
      .eq('group_id', g.id).gt('created_at', since).neq('user_id', state.user.id);
    if (count) out[g.id] = count;
  }));
  return out;
}
function markSeen(gid) { const s = cacheGet('seen') || {}; s[gid] = new Date().toISOString(); cacheSet('seen', s); }

function groupForm(g) {
  openModal(`<h2>${g ? 'Ändra grupp' : 'Ny grupp'}</h2><form id="gf">
    <label>Namn</label><input name="name" required value="${esc(g?.name || '')}" placeholder="t.ex. Spårgänget Flen">
    <label>Beskrivning</label><textarea name="desc">${esc(g?.description || '')}</textarea>
    <div class="btns"><button class="btn">Spara</button><button type="button" class="btn secondary" id="gc">Avbryt</button></div></form>`, s => {
    $('#gc', s).onclick = closeModal;
    $('#gf', s).onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target);
      const row = { name: f.get('name').trim(), description: f.get('desc') || null };
      const r = g ? await sb.from('groups').update(row).eq('id', g.id).select().single()
                  : await sb.from('groups').insert({ ...row, created_by: state.user.id }).select().single();
      if (r.error) return toast(friendlyError(r.error));
      closeModal(); await reloadGroups(); location.hash = `#/grupper/${r.data.id}`;
      if (g) location.reload();
    };
  });
}

function joinDialog(code) {
  openModal(`<h2>Gå med i grupp</h2><p class="small muted">Gruppens administratör kan skapa en kod under Medlemmar.</p>
    <input id="code" value="${esc(code)}" placeholder="Kod, 8 tecken" autocapitalize="characters" style="text-transform:uppercase">
    <div class="btns"><button class="btn" id="ok">Gå med</button><button class="btn secondary" id="no">Avbryt</button></div>`, s => {
    $('#no', s).onclick = closeModal;
    $('#ok', s).onclick = async () => {
      const { data, error } = await sb.rpc('join_group', { p_code: $('#code', s).value });
      if (error) return toast(/Ogiltig/.test(error.message) ? 'Koden gäller inte eller har gått ut.' : friendlyError(error));
      closeModal(); await reloadGroups(); toast('Välkommen in!'); location.hash = `#/grupper/${data}`;
    };
  });
}

// ============ gruppsida ============
export async function viewGroup(app, id, params) {
  const g = state.groups.find(x => x.id === id);
  if (!g) { await reloadGroups(); if (!state.groups.find(x => x.id === id)) { app.innerHTML = '<div class="empty">Gruppen hittades inte eller så är du inte medlem.</div>'; return; } }
  const grp = state.groups.find(x => x.id === id);
  setTitle(grp.name, true);
  const tab = params.get('flik') || 'chatt';
  app.innerHTML = `<div class="tabs" id="gt">
    ${[['chatt', 'Chatt'], ['traffar', 'Träffar'], ['delat', 'Delat'], ['medlemmar', 'Medlemmar']]
      .map(([k, v]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${v}</button>`).join('')}</div><div id="gbody"></div>`;
  $$('#gt button', app).forEach(b => b.onclick = () => { history.replaceState(null, '', `#/grupper/${id}?flik=${b.dataset.t}`); window.dispatchEvent(new HashChangeEvent('hashchange')); });
  const body = $('#gbody', app);
  if (tab === 'chatt') return chat(body, grp);
  if (tab === 'traffar') return events(body, grp);
  if (tab === 'delat') return shared(body, grp);
  return members(body, grp);
}

// ---------- chatt ----------
async function chat(el, g) {
  el.innerHTML = `<div class="chat" id="msgs"><p class="muted small center">Hämtar…</p></div>
    <div class="chatbar"><form id="cf"><button type="button" class="camb" id="cimg" aria-label="Skicka bild">📷</button><input id="ci" data-mic placeholder="Skriv till gruppen" autocomplete="off"><button class="btn">Skicka</button></form></div>`;
  const names = await memberNames(g.id);
  const { data, error } = await sb.from('group_messages').select('*').eq('group_id', g.id).order('created_at', { ascending: false }).limit(150);
  if (error) { $('#msgs', el).innerHTML = esc(friendlyError(error)); return; }
  const msgs = data.reverse();
  const box = $('#msgs', el);
  const draw = () => {
    let lastDay = '';
    box.innerHTML = msgs.map(m => {
      const day = fmtDate(m.created_at); const sep = day !== lastDay ? `<div class="daysep">${esc(day)}</div>` : ''; lastDay = day;
      const me = m.user_id === state.user.id;
      return `${sep}<div class="msg ${me ? 'me' : ''}" data-id="${m.id}">${me ? '' : `<div class="who">${esc(names[m.user_id] || 'Tidigare medlem')}</div>`}
        ${imgHtml(m)}${nl2br(m.body)}<div class="who" style="text-align:right">${fmtTime(m.created_at)}</div></div>`;
    }).join('') || '<div class="empty">Inga meddelanden ännu. Säg hej!</div>';
    window.scrollTo(0, document.body.scrollHeight);
    fillImages(box).then(() => window.scrollTo(0, document.body.scrollHeight));
    markSeen(g.id);
    $$('.msg.me', box).forEach(m => m.oncontextmenu = async e => { e.preventDefault();
      if (await confirmBox('Ta bort meddelandet?', 'Ta bort')) await sb.from('group_messages').delete().eq('id', m.dataset.id); });
  };
  draw();
  const ch = sb.channel('chatt-' + g.id + '-' + Date.now())
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'group_messages', filter: `group_id=eq.${g.id}` }, async p => {
      if (msgs.find(m => m.id === p.new.id)) return;
      if (!names[p.new.user_id]) Object.assign(names, await memberNames(g.id));
      msgs.push(p.new); draw();
    })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'group_messages' }, p => {
      const i = msgs.findIndex(m => m.id === p.old.id); if (i >= 0) { msgs.splice(i, 1); draw(); }
    }).subscribe();
  state.cleanup.push(() => sb.removeChannel(ch));
  $('#cimg', el).onclick = () => sendImage(groupFolder(g.id), async path => {
    const { data, error } = await sb.from('group_messages').insert({ group_id: g.id, user_id: state.user.id, body: '', image_path: path }).select().single();
    if (error) throw error; if (!msgs.find(m => m.id === data.id)) { msgs.push(data); draw(); } });
  $('#cf', el).onsubmit = async e => {
    e.preventDefault(); const inp = $('#ci', el); const body = inp.value.trim(); if (!body) return;
    inp.value = '';
    const { data, error } = await sb.from('group_messages').insert({ group_id: g.id, user_id: state.user.id, body }).select().single();
    if (error) { inp.value = body; return toast(friendlyError(error)); }
    if (!msgs.find(m => m.id === data.id)) { msgs.push(data); draw(); }
  };
}

async function memberNames(gid) {
  const { data } = await sb.from('group_members').select('user_id, profiles(display_name)').eq('group_id', gid);
  return Object.fromEntries((data || []).map(r => [r.user_id, r.profiles?.display_name || '']));
}

// ---------- träffar (gemensamma pass) ----------
async function events(el, g, subscribe = true) {
  const from = new Date(Date.now() - 30 * 864e5).toISOString();
  const [ev, names] = await Promise.all([
    sb.from('group_events').select('*, event_signups(*)').eq('group_id', g.id).gte('starts_at', from).order('starts_at'),
    memberNames(g.id)]);
  if (ev.error) { el.innerHTML = esc(friendlyError(ev.error)); return; }
  const now = Date.now();
  const up = ev.data.filter(e => new Date(e.ends_at || e.starts_at).getTime() >= now - 3 * 3600e3);
  const past = ev.data.filter(e => !up.includes(e)).reverse();
  // hundnamn för anmälningar
  const dogIds = [...new Set(ev.data.flatMap(e => e.event_signups.map(s => s.dog_id)).filter(Boolean))];
  const dogs = dogIds.length ? Object.fromEntries(((await sb.from('dogs').select('id, name').in('id', dogIds)).data || []).map(d => [d.id, d.name])) : {};
  const card = e => {
    const mine = e.event_signups.find(x => x.user_id === state.user.id);
    const coming = e.event_signups.filter(x => x.status === 'kommer');
    const maybe = e.event_signups.filter(x => x.status === 'kanske');
    const t = new Date(e.starts_at);
    return `<div class="card" data-e="${e.id}">
      <div class="row"><div class="when"><b>${t.getDate()}</b><span>${['sön','mån','tis','ons','tor','fre','lör'][t.getDay()]}</span></div>
        <div class="grow"><b>${discIcon(e.discipline_id)} ${esc(e.title)}</b><div class="small muted">${fmtTime(e.starts_at)}${e.ends_at ? '–' + fmtTime(e.ends_at) : ''}${e.place ? ' · ' + esc(e.place) : ''}</div></div>
        ${e.created_by === state.user.id || g.role === 'admin' ? '<button class="btn ghost small" data-edit>Ändra</button>' : ''}</div>
      ${e.description ? `<div class="small" style="margin-top:8px">${nl2br(e.description)}</div>` : ''}
      ${e.lat != null ? `<details class="placebox"><summary class="small">📍 Visa plats på karta</summary><div class="map placemap" data-pm="${e.lat},${e.lng}"></div></details>
        <a class="btn secondary small block" style="margin-top:6px" target="_blank" rel="noopener" href="${directions(e.lat, e.lng)}">🧭 Vägbeskrivning</a>` : ''}
      <div class="small" style="margin:8px 0"><b>${coming.length} kommer</b>${e.max_participants ? ` av ${e.max_participants}` : ''}${coming.length ? ': ' + coming.map(x => esc(names[x.user_id] || '') + (x.dog_id ? ` med ${esc(dogs[x.dog_id] || '')}` : '')).join(', ') : ''}
        ${maybe.length ? `<div class="muted">Kanske: ${maybe.map(x => esc(names[x.user_id] || '')).join(', ')}</div>` : ''}</div>
      <div class="decision">${Object.entries(STATUS).map(([k, v]) => `<button data-s="${k}" class="${mine?.status === k ? 'on' : ''}">${v}</button>`).join('')}</div>
      <a class="btn secondary small block" style="margin-top:8px" href="#/pass/ny?traff=${e.id}">Logga mitt pass från träffen</a></div>`;
  };
  el.innerHTML = `<div class="btns"><button class="btn" id="newE">＋ Planera träff</button></div>
    ${up.map(card).join('') || '<div class="card center small muted">Inga kommande träffar.</div>'}
    ${past.length ? `<h2>Tidigare</h2>${past.map(card).join('')}` : ''}`;
  $('#newE', el).onclick = () => eventForm(g, null, () => events(el, g, false));
  $$('details.placebox', el).forEach(d => d.addEventListener('toggle', () => {
    if (!d.open || d._drawn) return; d._drawn = 1; const m = d.querySelector('[data-pm]'); const [a, b] = m.dataset.pm.split(',').map(Number); drawPlace(m, a, b); }));
  $$('[data-e]', el).forEach(c => {
    const e = ev.data.find(x => x.id === c.dataset.e);
    $$('[data-s]', c).forEach(b => b.onclick = () => signup(e, b.dataset.s, () => events(el, g, false)));
    const ed = $('[data-edit]', c); if (ed) ed.onclick = () => eventForm(g, e, () => events(el, g, false));
  });
  if (!subscribe) return;
  let t = null;
  const refresh = () => { clearTimeout(t); t = setTimeout(() => { if (document.body.contains(el)) events(el, g, false); }, 400); };
  const ch = sb.channel('traffar-' + g.id + '-' + Date.now())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'event_signups' }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'group_events', filter: `group_id=eq.${g.id}` }, refresh)
    .subscribe();
  state.cleanup.push(() => sb.removeChannel(ch));
}

function signup(e, status, done) {
  const dogs = activeDogs();
  const mine = e.event_signups.find(s => s.user_id === state.user.id);
  const send = async dog_id => {
    const { error } = await sb.from('event_signups').upsert({ event_id: e.id, user_id: state.user.id, status, dog_id: dog_id || null, updated_at: new Date().toISOString() });
    if (error) return toast(friendlyError(error));
    closeModal(); toast(STATUS[status]); done();
  };
  if (status === 'kommer_inte' || dogs.length === 0) return send(null);
  if (dogs.length === 1) return send(dogs[0].id);
  openModal(`<h2>Vilken hund?</h2>${dogs.map(d => `<button class="btn block secondary" style="margin:.3rem 0" data-d="${d.id}">${esc(d.name)}</button>`).join('')}
    <button class="btn block ghost" data-d="">Ingen hund</button>`, s => {
    $$('[data-d]', s).forEach(b => b.onclick = () => send(b.dataset.d));
  });
}

function eventForm(g, e, done) {
  const isEdit = !!e?.id;
  const start = e?.starts_at ? toLocalInput(e.starts_at) : toLocalInput(new Date(Date.now() + 864e5).setHours(18, 0, 0, 0));
  openModal(`<h2>${isEdit ? 'Ändra träff' : 'Ny träff'}</h2><form id="ef">
    <label>Rubrik</label><input name="title" required value="${esc(e?.title || '')}" placeholder="t.ex. Spårträning, vi lägger åt varandra">
    <label>Gren</label><select name="disc"><option value="">Blandat</option>${state.disciplines.map(d => `<option value="${d.id}" ${e?.discipline_id === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
    <div class="grid2"><div><label>Start</label><input type="datetime-local" name="start" required value="${start}"></div>
    <div><label>Slut</label><input type="datetime-local" name="end" value="${e?.ends_at ? toLocalInput(e.ends_at) : ''}"></div></div>
    <label>Plats</label><input name="place" value="${esc(e?.place || '')}" placeholder="t.ex. Klubbstugan">
    <button type="button" class="btn secondary small block" style="margin-top:6px" id="pin">📍 ${e?.lat != null ? 'Plats på kartan vald · ändra' : 'Sätt plats på kartan'}</button>
    <label>Max antal deltagare</label><input type="number" name="max" value="${e?.max_participants ?? ''}">
    <label>Upplägg och info</label><textarea name="desc" placeholder="Vad ska vi träna, vad ska man ta med, vem lägger spår?">${esc(e?.description || '')}</textarea>
    <div class="btns"><button class="btn">Spara</button><button type="button" class="btn secondary" id="ec">Avbryt</button>
    ${isEdit ? '<button type="button" class="btn danger" id="ed">Ställ in</button>' : ''}</div></form>`, s => {
    $('#ec', s).onclick = closeModal;
    const vals = () => { const f = new FormData($('#ef', s)); return { ...e, title: f.get('title'), discipline_id: f.get('disc') || null,
      starts_at: f.get('start') ? new Date(f.get('start')).toISOString() : e?.starts_at, ends_at: f.get('end') ? new Date(f.get('end')).toISOString() : null,
      place: f.get('place'), max_participants: f.get('max') ? +f.get('max') : null, description: f.get('desc') }; };
    $('#pin', s).onclick = () => { const v = vals(); pickPlace(v.lat != null ? { lat: v.lat, lng: v.lng } : null, p => eventForm(g, { ...v, lat: p?.lat ?? null, lng: p?.lng ?? null }, done)); };
    $('#ef', s).onsubmit = async ev => {
      ev.preventDefault(); const f = new FormData(ev.target);
      const row = { group_id: g.id, title: f.get('title').trim(), discipline_id: f.get('disc') || null,
        starts_at: new Date(f.get('start')).toISOString(), ends_at: f.get('end') ? new Date(f.get('end')).toISOString() : null,
        place: f.get('place') || null, max_participants: f.get('max') ? +f.get('max') : null, description: f.get('desc') || null,
        lat: e?.lat ?? null, lng: e?.lng ?? null };
      const r = isEdit ? await sb.from('group_events').update(row).eq('id', e.id) : await sb.from('group_events').insert({ ...row, created_by: state.user.id });
      if (r.error) return toast(friendlyError(r.error));
      if (!isEdit) await sb.from('group_messages').insert({ group_id: g.id, user_id: state.user.id, body: `Ny träff: ${row.title}, ${fmtDate(row.starts_at, true)}${row.place ? ', ' + row.place : ''}. Anmäl dig under Träffar.` });
      closeModal(); toast('Sparat'); done();
    };
    if (isEdit) $('#ed', s).onclick = async () => {
      if (!await confirmBox('Ställa in och ta bort träffen?', 'Ställ in')) return;
      const r = await sb.from('group_events').delete().eq('id', e.id);
      if (r.error) return toast(friendlyError(r.error));
      await sb.from('group_messages').insert({ group_id: g.id, user_id: state.user.id, body: `Inställd: ${e.title}, ${fmtDate(e.starts_at, true)}.` });
      closeModal(); done();
    };
  });
}

// ---------- delade pass ----------
async function shared(el, g) {
  const { data, error } = await sb.from('session_shares')
    .select('shared_at, sessions(*, session_exercises(title, trials, decision, level), tracks(kind, length_m))')
    .eq('group_id', g.id).order('shared_at', { ascending: false }).limit(60);
  if (error) { el.innerHTML = esc(friendlyError(error)); return; }
  const rows = data.filter(r => r.sessions);
  if (!rows.length) { el.innerHTML = '<div class="card center small muted">Inga delade pass ännu. Dela ett pass när du sparar det eller från passets sida.</div>'; return; }
  const names = await memberNames(g.id);
  const dogIds = [...new Set(rows.map(r => r.sessions.dog_id))];
  const dogs = Object.fromEntries(((await sb.from('dogs').select('id, name').in('id', dogIds)).data || []).map(d => [d.id, d.name]));
  el.innerHTML = `<div class="list">${rows.map(r => sessionCard(r.sessions, `${names[r.sessions.owner_id] || ''} med ${dogs[r.sessions.dog_id] || ''}`)).join('')}</div>`;
  $$('[data-id]', el).forEach(c => c.onclick = () => { location.hash = `#/pass/${c.dataset.id}`; });
}

// ---------- medlemmar ----------
async function members(el, g) {
  const isAdmin = g.role === 'admin';
  const [m, inv, fr] = await Promise.all([
    sb.from('group_members').select('user_id, role, joined_at, profiles(display_name, photo_url)').eq('group_id', g.id).order('joined_at'),
    isAdmin ? sb.from('group_invites').select('*').eq('group_id', g.id).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }) : { data: [] },
    sb.from('friendships').select('requester, addressee, status')]);
  const rel = {};
  for (const f of fr.data || []) rel[f.requester === state.user.id ? f.addressee : f.requester] = f.status;
  const base = location.origin + location.pathname;
  el.innerHTML = `<div class="list">${(m.data || []).map(x => { const self = x.user_id === state.user.id;
    return `<div class="item">${personAvatar(x.profiles, 36)}
      <div class="grow"><b>${esc(x.profiles?.display_name || '')}</b>${self ? ' <span class="small muted">(du)</span>' : ''}
      <div class="sub">${x.role === 'admin' ? 'Administratör' : 'Medlem'} sedan ${fmtDate(x.joined_at)}</div></div>
      ${self ? '' : rel[x.user_id] === 'van' ? `<a class="btn ghost small" href="#/vanner/${x.user_id}">✉️</a>`
        : rel[x.user_id] ? '<span class="small muted">Förfrågan</span>' : `<button class="btn secondary small" data-friend="${x.user_id}">＋ Vän</button>`}
      ${isAdmin && !self ? `<button class="btn ghost small" data-adm="${x.user_id}" data-r="${x.role}" data-n="${esc(x.profiles?.display_name || '')}">⋯</button>` : ''}</div>`; }).join('')}</div>
    ${isAdmin ? `<h2>Bjud in</h2>
      ${(inv.data || []).length ? `<div class="list">${inv.data.map(i => `<div class="item"><div class="grow"><span class="code">${i.code}</span><div class="sub">Gäller till ${fmtDate(i.expires_at)}</div></div>
        <button class="btn small secondary" data-copy="${base}?kod=${i.code}">Dela</button><button class="btn ghost small" data-delinv="${i.code}">✕</button></div>`).join('')}</div>` : ''}
      <div class="small muted" style="margin:0 2px 8px">Koden gäller i 30 dagar. Den som saknar konto skapar ett med koden och hamnar direkt i gruppen.</div>
      <div class="btns"><button class="btn" id="newInv">＋ Ny gruppkod</button><button class="btn secondary" id="editG">Ändra grupp</button></div>` : ''}
    <div class="btns"><button class="btn secondary" id="invFr">＋ Bjud in vänner till gruppen</button></div>
    <div class="dangerzone"><button class="btn danger small" id="leave">Lämna gruppen</button></div>`;
  $('#invFr', el).onclick = async () => {
    const memberIds = new Set((m.data || []).map(x => x.user_id));
    const { data: pend } = await sb.from('group_friend_invites').select('user_id').eq('group_id', g.id);
    const pendIds = new Set((pend || []).map(x => x.user_id));
    const fr = (state.friends || []).filter(f => !memberIds.has(f.id));
    openModal(`<h2>Bjud in vänner till ${esc(g.name)}</h2>
      ${fr.length ? `<div class="list">${fr.map(f => `<label class="item check">${personAvatar(f, 36)}<span class="grow">${esc(f.display_name)}${pendIds.has(f.id) ? ' <span class="small muted">(inbjuden)</span>' : ''}</span>
        <input type="checkbox" data-fi="${f.id}" ${pendIds.has(f.id) ? 'disabled checked' : ''}></label>`).join('')}</div>`
        : '<div class="card small muted">Alla dina vänner är redan med, eller så har du inga vänner i appen än. Lägg till vänner under Vänner.</div>'}
      <div class="btns"><button class="btn" id="ok">Skicka inbjudan</button><button class="btn secondary" id="cl">Avbryt</button></div>`, s => {
      $('#cl', s).onclick = closeModal;
      $('#ok', s).onclick = async () => {
        const ids = $$('[data-fi]:checked:not(:disabled)', s).map(c => c.dataset.fi);
        if (!ids.length) return closeModal();
        const { error } = await sb.from('group_friend_invites').insert(ids.map(u => ({ group_id: g.id, user_id: u })));
        closeModal(); toast(error ? friendlyError(error) : `Inbjudan skickad till ${ids.length} ${ids.length > 1 ? 'vänner' : 'vän'}`);
      };
    });
  };
  $$('[data-friend]', el).forEach(b => b.onclick = async () => { await requestFriendUser(b.dataset.friend); members(el, g); });
  $$('[data-adm]', el).forEach(b => b.onclick = () => {
    const uid = b.dataset.adm, isA = b.dataset.r === 'admin';
    openModal(`<h2>${b.dataset.n}</h2><div class="btns" style="grid-template-columns:1fr"><button class="btn secondary" id="ro">${isA ? 'Ta bort som administratör' : 'Gör till administratör'}</button>
      <button class="btn danger" id="ki">Ta bort ur gruppen</button><button class="btn ghost" id="cl">Avbryt</button></div>`, s => {
      $('#cl', s).onclick = closeModal;
      $('#ro', s).onclick = async () => { const r = await sb.from('group_members').update({ role: isA ? 'medlem' : 'admin' }).eq('group_id', g.id).eq('user_id', uid);
        closeModal(); if (r.error) return toast(friendlyError(r.error)); members(el, g); };
      $('#ki', s).onclick = async () => { closeModal(); if (!await confirmBox('Ta bort personen ur gruppen?', 'Ta bort')) return;
        const r = await sb.from('group_members').delete().eq('group_id', g.id).eq('user_id', uid);
        if (r.error) return toast(friendlyError(r.error)); members(el, g); };
    });
  });
  $$('[data-copy]', el).forEach(b => b.onclick = async () => {
    const text = `Gå med i ${g.name} i Nosboken: ${b.dataset.copy}`;
    try { if (navigator.share) await navigator.share({ title: 'Nosboken', text }); else { await navigator.clipboard.writeText(text); toast('Länken kopierad'); } } catch {}
  });
  $$('[data-delinv]', el).forEach(b => b.onclick = async () => { await sb.from('group_invites').delete().eq('code', b.dataset.delinv); members(el, g); });
  const ni = $('#newInv', el); if (ni) ni.onclick = async () => {
    const { error } = await sb.rpc('create_group_invite', { p_group: g.id });
    if (error) return toast(friendlyError(error)); members(el, g); };
  const eg = $('#editG', el); if (eg) eg.onclick = () => groupForm(g);
  $('#leave', el).onclick = async () => {
    if (!await confirmBox(`Lämna ${g.name}? Om du är sista medlemmen tas gruppen bort.`, 'Lämna')) return;
    const { error } = await sb.rpc('leave_group', { p_group: g.id });
    if (error) return toast(/Utse/.test(error.message) ? 'Gör någon annan till administratör innan du lämnar.' : friendlyError(error));
    await reloadGroups(); location.hash = '#/grupper';
  };
}
