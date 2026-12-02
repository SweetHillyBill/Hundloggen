import { imgHtml, fillImages, sendImage, dmFolder } from './chattbild.js';
import { sb, state, $, $$, esc, nl2br, fmtDate, fmtTime, toast, setTitle, friendlyError, openModal, closeModal, confirmBox, personAvatar, dogAvatar, discIcon, age, discName } from './core.js';

// Vänner: förfrågningar, lista och direktmeddelanden
async function loadFriends() {
  const { data, error } = await sb.from('friendships')
    .select('id, status, requester, addressee, created_at, req:profiles!friendships_requester_fkey(id, display_name, photo_url), adr:profiles!friendships_addressee_fkey(id, display_name, photo_url)')
    .or(`requester.eq.${state.user.id},addressee.eq.${state.user.id}`);
  if (error) throw error;
  return data.map(f => {
    const meReq = f.requester === state.user.id;
    return { ...f, other: meReq ? f.adr : f.req, incoming: !meReq && f.status === 'vantar', outgoing: meReq && f.status === 'vantar' };
  });
}

export async function friendUnread() {
  const [m, r] = await Promise.all([
    sb.from('direct_messages').select('sender').eq('recipient', state.user.id).is('read_at', null),
    sb.from('friendships').select('id', { count: 'exact', head: true }).eq('addressee', state.user.id).eq('status', 'vantar'),
  ]);
  const per = {};
  for (const x of m.data || []) per[x.sender] = (per[x.sender] || 0) + 1;
  return { per, total: (m.data || []).length + (r.count || 0), requests: r.count || 0 };
}

export async function viewFriends(app) {
  setTitle('Vänner');
  app.innerHTML = '<p class="muted center">Hämtar…</p>';
  let list;
  try { list = await loadFriends(); } catch (e) { app.innerHTML = `<div class="empty">${esc(friendlyError(e))}</div>`; return; }
  const un = await friendUnread();
  const here = () => location.hash.split('?')[0] === '#/vanner';
  const friends = list.filter(f => f.status === 'van').sort((a, b) => (un.per[b.other.id] || 0) - (un.per[a.other.id] || 0) || a.other.display_name.localeCompare(b.other.display_name, 'sv'));
  const incoming = list.filter(f => f.incoming), outgoing = list.filter(f => f.outgoing);
  // senaste meddelande per vän
  const last = {};
  if (friends.length) {
    const { data } = await sb.from('direct_messages').select('sender, recipient, body, image_path, created_at').order('created_at', { ascending: false }).limit(200);
    for (const m of data || []) { const o = m.sender === state.user.id ? m.recipient : m.sender; if (!last[o]) last[o] = m; }
  }
  if (!here()) return;
  app.innerHTML = `
    <div class="btns"><button class="btn" id="add">＋ Lägg till vän</button><button class="btn secondary" id="mine">Min vänkod</button></div>
    ${incoming.length ? `<h2>Vill bli din vän</h2><div class="list">${incoming.map(f => `<div class="item">${personAvatar(f.other, 40)}<div class="grow"><b>${esc(f.other.display_name)}</b><div class="sub">${fmtDate(f.created_at)}</div></div>
      <button class="btn small" data-yes="${f.id}">Godkänn</button><button class="btn ghost small" data-no="${f.id}">✕</button></div>`).join('')}</div>` : ''}
    <h2>Vänner</h2>
    ${friends.length ? `<div class="list">${friends.map(f => { const l = last[f.other.id];
      return `<div class="item link" data-u="${f.other.id}">${personAvatar(f.other, 44)}<div class="grow"><b>${esc(f.other.display_name)}</b>
        <div class="sub">${l ? (l.sender === state.user.id ? 'Du: ' : '') + (l.body ? esc(l.body.slice(0, 60)) : '📷 Bild') : 'Skriv ett meddelande'}</div></div>
        ${un.per[f.other.id] ? `<span class="badge-n">${un.per[f.other.id]}</span>` : ''}<button class="btn secondary small" data-dm="${f.other.id}">✉️ Skriv</button></div>`; }).join('')}</div>`
      : '<div class="card center small muted">Inga vänner ännu. Dela din vänkod, skriv in någon annans eller lägg till från en grupp.</div>'}
    ${outgoing.length ? `<h2>Väntar på svar</h2><div class="list">${outgoing.map(f => `<div class="item">${personAvatar(f.other, 36)}<div class="grow"><b>${esc(f.other.display_name)}</b></div>
      <button class="btn ghost small" data-no="${f.id}">Ångra</button></div>`).join('')}</div>` : ''}`;
  $$('[data-u]', app).forEach(r => r.onclick = () => { location.hash = `#/profil/${r.dataset.u}`; });
  $$('[data-dm]', app).forEach(b => b.onclick = ev => { ev.stopPropagation(); location.hash = `#/vanner/${b.dataset.dm}`; });
  $$('[data-yes]', app).forEach(b => b.onclick = async () => {
    const { error } = await sb.from('friendships').update({ status: 'van' }).eq('id', b.dataset.yes);
    if (error) return toast(friendlyError(error)); toast('Ni är nu vänner'); viewFriends(app);
  });
  $$('[data-no]', app).forEach(b => b.onclick = async () => {
    const { error } = await sb.from('friendships').delete().eq('id', b.dataset.no);
    if (error) return toast(friendlyError(error)); viewFriends(app);
  });
  $('#add', app).onclick = () => addFriendDialog(() => viewFriends(app));
  $('#mine', app).onclick = () => myCodeDialog();
  const ch = sb.channel('vanner-' + Date.now())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, () => here() && viewFriends(app))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `recipient=eq.${state.user.id}` }, () => here() && viewFriends(app))
    .subscribe();
  state.cleanup.push(() => sb.removeChannel(ch));
}

export function myCodeDialog() {
  const code = state.profile?.friend_code || '';
  openModal(`<h2>Min vänkod</h2><div class="center"><span class="code" style="font-size:24px">${esc(code)}</span></div>
    <p class="small muted center">Den som har din kod kan skicka en vänförfrågan till dig. Du godkänner själv.</p>
    <div class="btns"><button class="btn" id="sh">Dela koden</button><button class="btn secondary" id="cl">Stäng</button></div>`, s => {
    $('#cl', s).onclick = closeModal;
    $('#sh', s).onclick = async () => {
      const text = `Bli min vän i Hundloggen. Min vänkod är ${code}`;
      try { if (navigator.share) await navigator.share({ title: 'Hundloggen', text }); else { await navigator.clipboard.writeText(text); toast('Kopierat'); } } catch {}
    };
  });
}

export function addFriendDialog(done) {
  openModal(`<h2>Lägg till vän</h2><form id="ff"><label style="margin-top:0">Vänkod</label>
    <input name="c" required placeholder="8 tecken" style="text-transform:uppercase" autocapitalize="characters" maxlength="8">
    <p class="small muted">Be din vän om koden. Den finns under Vänner, Min vänkod.</p>
    <div class="btns"><button class="btn">Skicka förfrågan</button><button type="button" class="btn secondary" id="cl">Avbryt</button></div></form>`, s => {
    $('#cl', s).onclick = closeModal;
    $('#ff', s).onsubmit = async e => {
      e.preventDefault();
      const { data, error } = await sb.rpc('request_friend', { p_code: new FormData(e.target).get('c').trim() });
      if (error) return toast(friendlyError(error), 3500);
      closeModal(); toast(data === 'van' ? 'Ni är nu vänner' : data === 'skickad' ? 'Förfrågan skickad' : 'Förfrågan finns redan'); done && done();
    };
  });
}

export async function requestFriendUser(userId) {
  const { data, error } = await sb.rpc('request_friend', { p_user: userId });
  if (error) return toast(friendlyError(error), 3500);
  toast(data === 'van' ? 'Ni är nu vänner' : data === 'skickad' ? 'Vänförfrågan skickad' : 'Förfrågan finns redan');
}

export async function viewDirect(app, otherId) {
  const { data: p } = await sb.from('profiles').select('id, display_name, photo_url').eq('id', otherId).maybeSingle();
  if (!p) { app.innerHTML = '<div class="empty">Personen hittades inte.</div>'; return; }
  setTitle(p.display_name, true);
  app.innerHTML = `<div class="chat" id="msgs"><p class="muted small center">Hämtar…</p></div>
    <div class="chatbar"><form id="cf"><button type="button" class="camb" id="cimg" aria-label="Skicka bild">📷</button><input id="ci" data-mic placeholder="Skriv till ${esc(p.display_name)}" autocomplete="off"><button class="btn">Skicka</button></form></div>`;
  const { data, error } = await sb.from('direct_messages').select('*')
    .or(`and(sender.eq.${state.user.id},recipient.eq.${otherId}),and(sender.eq.${otherId},recipient.eq.${state.user.id})`)
    .order('created_at', { ascending: false }).limit(200);
  if (error) { $('#msgs', app).innerHTML = esc(friendlyError(error)); return; }
  const msgs = data.reverse(); const box = $('#msgs', app);
  const markRead = () => sb.from('direct_messages').update({ read_at: new Date().toISOString() }).eq('recipient', state.user.id).eq('sender', otherId).is('read_at', null).then(() => {});
  const draw = () => {
    let lastDay = '';
    box.innerHTML = msgs.map(m => {
      const day = fmtDate(m.created_at); const sep = day !== lastDay ? `<div class="daysep">${esc(day)}</div>` : ''; lastDay = day;
      return `${sep}<div class="msg ${m.sender === state.user.id ? 'me' : ''}">${imgHtml(m)}${nl2br(m.body)}<div class="who" style="text-align:right">${fmtTime(m.created_at)}</div></div>`;
    }).join('') || `<div class="empty">Inga meddelanden ännu. Säg hej till ${esc(p.display_name)}!</div>`;
    window.scrollTo(0, document.body.scrollHeight);
    fillImages(box).then(() => window.scrollTo(0, document.body.scrollHeight));
  };
  draw(); markRead();
  const ch = sb.channel('dm-' + otherId + '-' + Date.now())
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `recipient=eq.${state.user.id}` }, x => {
      if (!location.hash.startsWith('#/vanner/' + otherId) || x.new.sender !== otherId || msgs.find(m => m.id === x.new.id)) return; msgs.push(x.new); draw(); markRead();
    }).subscribe();
  state.cleanup.push(() => sb.removeChannel(ch));
  $('#cimg', app).onclick = () => sendImage(dmFolder(otherId), async path => {
    const { data, error } = await sb.from('direct_messages').insert({ sender: state.user.id, recipient: otherId, body: '', image_path: path }).select().single();
    if (error) throw error; msgs.push(data); draw(); });
  $('#cf', app).onsubmit = async e => {
    e.preventDefault(); const inp = $('#ci', app); const body = inp.value.trim(); if (!body) return; inp.value = '';
    const { data, error } = await sb.from('direct_messages').insert({ sender: state.user.id, recipient: otherId, body }).select().single();
    if (error) { inp.value = body; return toast(/row-level/i.test(error.message) ? 'Ni behöver vara vänner för att skriva' : friendlyError(error)); }
    msgs.push(data); draw();
  };
}

// ============ en väns profil ============
export async function viewFriendProfile(app, id) {
  const [{ data: p }, fr] = await Promise.all([
    sb.from('profiles').select('id, display_name, photo_url, bio').eq('id', id).maybeSingle(),
    sb.from('friendships').select('id, status').or(`and(requester.eq.${state.user.id},addressee.eq.${id}),and(requester.eq.${id},addressee.eq.${state.user.id})`).maybeSingle()]);
  if (!p) { app.innerHTML = '<div class="empty">Profilen hittades inte.</div>'; return; }
  setTitle(p.display_name, true);
  const friend = fr.data?.status === 'van';
  const [dogs, res, act] = friend ? await Promise.all([
    sb.from('dogs').select('id, name, breed, birth_date, photo_url, disciplines').eq('owner_id', id).eq('archived', false).order('name'),
    sb.from('dog_results').select('event_name, date, outcome, points, max_points, placement, dog_id, kind').eq('owner_id', id).lte('date', new Date().toISOString().slice(0, 10)).order('date', { ascending: false }).limit(6),
    sb.rpc('friend_activity', { p_user: id })]) : [{ data: [] }, { data: [] }, { data: null }];
  const dn = Object.fromEntries((dogs.data || []).map(d => [d.id, d.name]));
  const a = act.data;
  app.innerHTML = `
    <div class="hero"><div class="row">${personAvatar(p, 64)}<div class="grow"><div class="hi">${esc(p.display_name)}</div>
      ${p.bio ? `<div class="sub">${esc(p.bio)}</div>` : ''}</div></div>
      ${a ? `<div class="stats"><div class="stat"><b>${(dogs.data || []).length}</b><span>hundar</span></div><div class="stat"><b>${a.pass30}</b><span>pass senaste 30 dagar</span></div>
        <div class="stat"><b>${a.senast ? fmtDate(a.senast) : '–'}</b><span>senaste pass</span></div></div>` : ''}</div>
    ${friend ? `<div class="btns"><a class="btn" href="#/vanner/${id}">✉️ Skriv</a></div>` : `<div class="card small muted center">${fr.data?.status === 'vantar' ? 'Vänförfrågan är skickad.' : 'Ni är inte vänner. Bara vänner kan se hundar och meriter.'}</div>
      ${fr.data ? '' : '<div class="btns"><button class="btn" id="req">＋ Skicka vänförfrågan</button></div>'}`}
    ${friend ? `<h2>Hundar</h2>${(dogs.data || []).length ? `<div class="list">${dogs.data.map(d => `<div class="item">${dogAvatar(d, 52)}<div class="grow"><b>${esc(d.name)}</b>
        <div class="sub">${esc([d.breed, age(d.birth_date)].filter(Boolean).join(' · '))}</div>
        ${d.disciplines?.length ? `<div class="small">${d.disciplines.map(x => `${discIcon(x)}`).join(' ')}</div>` : ''}</div></div>`).join('')}</div>`
      : '<div class="card small muted center">Hundarna visas inte.</div>'}
      ${(res.data || []).length ? `<h2>Meriter</h2><div class="list">${res.data.map(r => `<div class="item"><span class="ico">🏆</span><div class="grow"><b class="small">${esc(r.event_name || 'Merit')}</b>
        <div class="sub">${fmtDate(r.date)} · ${esc(dn[r.dog_id] || '')}${r.outcome ? ' · ' + esc(r.outcome) : ''}${r.points != null ? ` · ${r.points}${r.max_points ? '/' + r.max_points : ''} p` : ''}</div></div></div>`).join('')}</div>` : ''}
      <div class="dangerzone"><button class="btn danger small" id="unf">Ta bort vän</button></div>` : ''}`;
  const rq = $('#req', app); if (rq) rq.onclick = async () => { await requestFriendUser(id); viewFriendProfile(app, id); };
  const u = $('#unf', app); if (u) u.onclick = async () => {
    if (!await confirmBox(`Ta bort ${p.display_name} som vän?`, 'Ta bort')) return;
    await sb.from('friendships').delete().eq('id', fr.data.id); location.hash = '#/vanner';
  };
}
