import { sb, state, $, $$, esc, nl2br, fmtDate, fmtTime, toLocalInput, toast, setTitle, friendlyError, openModal, closeModal,
  confirmBox, discName, activeDogs, reloadGroups, cacheGet, cacheSet } from './core.js';
import { sessionCard } from './pass.js';

const STATUS = { kommer: 'Kommer', kanske: 'Kanske', kommer_inte: 'Kommer inte' };

// ============ lista ============
export async function viewGroups(app, params) {
  setTitle('Grupper');
  await reloadGroups();
  const unread = await unreadCounts();
  app.innerHTML = `
    <div class="btns"><button class="btn" id="create">＋ Skapa grupp</button><button class="btn secondary" id="join">Gå med med kod</button></div>
    ${state.groups.map(g => `<div class="card link" data-id="${g.id}"><div class="row between"><strong>${esc(g.name)}</strong>
      ${unread[g.id] ? `<span class="pill orange">${unread[g.id]} nya</span>` : ''}</div>
      <div class="small muted">${esc(g.description || '')}${g.role === 'admin' ? ' · Du är administratör' : ''}</div></div>`).join('')
      || '<div class="empty">Du är inte med i någon grupp ännu. Skapa en egen eller be om en gruppkod.</div>'}`;
  $$('.card[data-id]', app).forEach(c => c.onclick = () => { location.hash = `#/grupper/${c.dataset.id}`; });
  $('#create', app).onclick = () => groupForm();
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
    ${[['chatt', 'Chatt'], ['traffar', 'Träffar'], ['delat', 'Delade pass'], ['medlemmar', 'Medlemmar']]
      .map(([k, v]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${v}</button>`).join('')}</div><div id="gbody"></div>`;
  $$('#gt button', app).forEach(b => b.onclick = () => { location.hash = `#/grupper/${id}?flik=${b.dataset.t}`; });
  const body = $('#gbody', app);
  if (tab === 'chatt') return chat(body, grp);
  if (tab === 'traffar') return events(body, grp);
  if (tab === 'delat') return shared(body, grp);
  return members(body, grp);
}

// ---------- chatt ----------
async function chat(el, g) {
  el.innerHTML = `<div class="chat" id="msgs"><p class="muted small center">Hämtar…</p></div>
    <div class="chatbar"><form id="cf"><input id="ci" placeholder="Skriv till gruppen" autocomplete="off"><button class="btn">Skicka</button></form></div>`;
  const names = await memberNames(g.id);
  const { data, error } = await sb.from('group_messages').select('*').eq('group_id', g.id).order('created_at', { ascending: false }).limit(150);
  if (error) { $('#msgs', el).innerHTML = esc(friendlyError(error)); return; }
  const msgs = data.reverse();
  const box = $('#msgs', el);
  const draw = () => {
    let lastDay = '';
    box.innerHTML = msgs.map(m => {
      const day = fmtDate(m.created_at); const sep = day !== lastDay ? `<div class="small muted center">${esc(day)}</div>` : ''; lastDay = day;
      const me = m.user_id === state.user.id;
      return `${sep}<div class="msg ${me ? 'me' : ''}" data-id="${m.id}">${me ? '' : `<div class="who">${esc(names[m.user_id] || 'Tidigare medlem')}</div>`}
        ${nl2br(m.body)}<div class="who" style="text-align:right">${fmtTime(m.created_at)}</div></div>`;
    }).join('') || '<p class="muted small center">Inga meddelanden ännu. Säg hej!</p>';
    window.scrollTo(0, document.body.scrollHeight);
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
    const mine = e.event_signups.find(s => s.user_id === state.user.id);
    const coming = e.event_signups.filter(s => s.status === 'kommer');
    return `<div class="card" data-e="${e.id}">
      <div class="row between"><strong>${esc(e.title)}</strong>${e.discipline_id ? `<span class="pill">${esc(discName(e.discipline_id))}</span>` : ''}</div>
      <div class="small">${esc(fmtDate(e.starts_at, true))}${e.ends_at ? ' till ' + fmtTime(e.ends_at) : ''}${e.place ? ' · ' + esc(e.place) : ''}</div>
      ${e.description ? `<div class="small" style="margin-top:.3rem">${nl2br(e.description)}</div>` : ''}
      <div class="small muted" style="margin-top:.4rem">${coming.length} kommer${e.max_participants ? ` av max ${e.max_participants}` : ''}:
        ${coming.map(s => esc(names[s.user_id] || '') + (s.dog_id ? ` med ${esc(dogs[s.dog_id] || '')}` : '')).join(', ')}</div>
      ${e.event_signups.filter(s => s.status === 'kanske').length ? `<div class="small muted">Kanske: ${e.event_signups.filter(s => s.status === 'kanske').map(s => esc(names[s.user_id] || '')).join(', ')}</div>` : ''}
      <div class="btns">
        ${Object.entries(STATUS).map(([k, v]) => `<button class="btn small ${mine?.status === k ? '' : 'secondary'}" data-s="${k}">${v}</button>`).join('')}
        <a class="btn small secondary" href="#/pass/ny?traff=${e.id}">Logga mitt pass</a>
        ${e.created_by === state.user.id || g.role === 'admin' ? '<button class="btn ghost small" data-edit>Ändra</button>' : ''}
      </div></div>`;
  };
  el.innerHTML = `<div class="btns"><button class="btn" id="newE">＋ Planera träff</button></div>
    ${up.map(card).join('') || '<div class="empty">Inga kommande träffar.</div>'}
    ${past.length ? `<details><summary class="muted">Tidigare (${past.length})</summary>${past.map(card).join('')}</details>` : ''}`;
  $('#newE', el).onclick = () => eventForm(g, null, () => events(el, g, false));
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
  const start = e ? toLocalInput(e.starts_at) : toLocalInput(new Date(Date.now() + 864e5).setHours(18, 0, 0, 0));
  openModal(`<h2>${e ? 'Ändra träff' : 'Ny träff'}</h2><form id="ef">
    <label>Rubrik</label><input name="title" required value="${esc(e?.title || '')}" placeholder="t.ex. Spårträning, vi lägger åt varandra">
    <label>Gren</label><select name="disc"><option value="">Blandat</option>${state.disciplines.map(d => `<option value="${d.id}" ${e?.discipline_id === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
    <div class="grid2"><div><label>Start</label><input type="datetime-local" name="start" required value="${start}"></div>
    <div><label>Slut</label><input type="datetime-local" name="end" value="${e?.ends_at ? toLocalInput(e.ends_at) : ''}"></div></div>
    <label>Plats</label><input name="place" value="${esc(e?.place || '')}">
    <label>Max antal deltagare</label><input type="number" name="max" value="${e?.max_participants ?? ''}">
    <label>Upplägg och info</label><textarea name="desc" placeholder="Vad ska vi träna, vad ska man ta med, vem lägger spår?">${esc(e?.description || '')}</textarea>
    <div class="btns"><button class="btn">Spara</button><button type="button" class="btn secondary" id="ec">Avbryt</button>
    ${e ? '<button type="button" class="btn danger" id="ed">Ställ in</button>' : ''}</div></form>`, s => {
    $('#ec', s).onclick = closeModal;
    $('#ef', s).onsubmit = async ev => {
      ev.preventDefault(); const f = new FormData(ev.target);
      const row = { group_id: g.id, title: f.get('title').trim(), discipline_id: f.get('disc') || null,
        starts_at: new Date(f.get('start')).toISOString(), ends_at: f.get('end') ? new Date(f.get('end')).toISOString() : null,
        place: f.get('place') || null, max_participants: f.get('max') ? +f.get('max') : null, description: f.get('desc') || null };
      const r = e ? await sb.from('group_events').update(row).eq('id', e.id) : await sb.from('group_events').insert({ ...row, created_by: state.user.id });
      if (r.error) return toast(friendlyError(r.error));
      if (!e) await sb.from('group_messages').insert({ group_id: g.id, user_id: state.user.id, body: `Ny träff: ${row.title}, ${fmtDate(row.starts_at, true)}${row.place ? ', ' + row.place : ''}. Anmäl dig under Träffar.` });
      closeModal(); toast('Sparat'); done();
    };
    if (e) $('#ed', s).onclick = async () => {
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
  if (!rows.length) { el.innerHTML = '<div class="empty">Inga delade pass ännu. Dela ett pass från passets sida eller när du sparar det.</div>'; return; }
  const names = await memberNames(g.id);
  const dogIds = [...new Set(rows.map(r => r.sessions.dog_id))];
  const dogs = Object.fromEntries(((await sb.from('dogs').select('id, name').in('id', dogIds)).data || []).map(d => [d.id, d.name]));
  el.innerHTML = rows.map(r => sessionCard(r.sessions, `${names[r.sessions.owner_id] || ''} med ${dogs[r.sessions.dog_id] || ''}`)).join('');
  $$('.card[data-id]', el).forEach(c => c.onclick = () => { location.hash = `#/pass/${c.dataset.id}`; });
}

// ---------- medlemmar ----------
async function members(el, g) {
  const isAdmin = g.role === 'admin';
  const [m, inv] = await Promise.all([
    sb.from('group_members').select('user_id, role, joined_at, profiles(display_name)').eq('group_id', g.id).order('joined_at'),
    isAdmin ? sb.from('group_invites').select('*').eq('group_id', g.id).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }) : { data: [] }]);
  const base = location.origin + location.pathname;
  el.innerHTML = `<div class="card">${(m.data || []).map(x => `<div class="list-item"><div class="grow"><strong>${esc(x.profiles?.display_name || '')}</strong>
      ${x.user_id === state.user.id ? ' <span class="small muted">(du)</span>' : ''}<div class="small muted">${x.role === 'admin' ? 'Administratör' : 'Medlem'} sedan ${fmtDate(x.joined_at)}</div></div>
      ${isAdmin && x.user_id !== state.user.id ? `<button class="btn ghost small" data-role="${x.user_id}" data-r="${x.role === 'admin' ? 'medlem' : 'admin'}">${x.role === 'admin' ? 'Gör till medlem' : 'Gör till admin'}</button>
        <button class="btn ghost small" data-kick="${x.user_id}">✕</button>` : ''}</div>`).join('')}</div>
    ${isAdmin ? `<h2>Bjud in</h2><div class="card">
      <p class="small">En gruppkod gäller i 30 dagar. Den som inte har konto kan använda koden när kontot skapas och hamnar då direkt i gruppen.</p>
      ${(inv.data || []).map(i => `<div class="list-item"><div class="grow"><strong style="letter-spacing:.1em">${i.code}</strong><div class="small muted">Gäller till ${fmtDate(i.expires_at)}</div></div>
        <button class="btn small secondary" data-copy="${base}?kod=${i.code}">Kopiera länk</button><button class="btn ghost small" data-delinv="${i.code}">✕</button></div>`).join('')}
      <button class="btn secondary small" id="newInv" style="margin-top:.5rem">＋ Ny gruppkod</button></div>
      <div class="btns"><button class="btn secondary" id="editG">Ändra namn och beskrivning</button></div>` : ''}
    <div class="btns"><button class="btn danger" id="leave">Lämna gruppen</button></div>`;
  $$('[data-role]', el).forEach(b => b.onclick = async () => {
    const r = await sb.from('group_members').update({ role: b.dataset.r }).eq('group_id', g.id).eq('user_id', b.dataset.role);
    if (r.error) return toast(friendlyError(r.error)); members(el, g); });
  $$('[data-kick]', el).forEach(b => b.onclick = async () => {
    if (!await confirmBox('Ta bort personen ur gruppen?', 'Ta bort')) return;
    const r = await sb.from('group_members').delete().eq('group_id', g.id).eq('user_id', b.dataset.kick);
    if (r.error) return toast(friendlyError(r.error)); members(el, g); });
  $$('[data-copy]', el).forEach(b => b.onclick = async () => {
    const text = `Gå med i ${g.name} i Hundloggen: ${b.dataset.copy}`;
    try { if (navigator.share) await navigator.share({ title: 'Hundloggen', text }); else { await navigator.clipboard.writeText(text); toast('Länken kopierad'); } } catch {}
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
