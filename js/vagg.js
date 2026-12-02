import { sb, state, $, $$, esc, nl2br, toast, setTitle, friendlyError, confirmBox, openModal, closeModal, discIcon, personAvatar, addMics, activeDogs, CATS } from './core.js';
import { pickImage, uploadChatImage, fillImages, imgHtml } from './chattbild.js';

// Klotterväggar: en öppen vägg per gren där alla användare kan skriva.
const discName = id => (state.disciplines.find(d => d.id === id)?.name || id).replace(/^Bruks: /, 'Bruks ');
const ago = t => { const m = Math.round((Date.now() - new Date(t)) / 60000);
  return m < 1 ? 'nyss' : m < 60 ? `${m} min sedan` : m < 1440 ? `${Math.round(m / 60)} tim sedan` : new Date(t).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }); };
const RULES = 'Alla i Nosboken kan läsa väggen. Var schysst, skriv inte om andra personer och lägg inte upp bilder på andra utan lov. Anmäl med ⚑ om något är fel.';

export async function viewWalls(app) {
  setTitle('Klotterväggar', true);
  const mine = [...new Set(activeDogs().flatMap(d => d.disciplines || []))];
  const { data } = await sb.from('wall_posts').select('discipline_id, created_at').is('parent_id', null).gte('created_at', new Date(Date.now() - 7 * 864e5).toISOString()).limit(1000);
  const cnt = {}; for (const p of data || []) cnt[p.discipline_id] = (cnt[p.discipline_id] || 0) + 1;
  const row = d => `<a class="item link" href="#/vagg/${d.id}"><span class="ico">${discIcon(d.id)}</span><div class="grow"><b>${esc(discName(d.id))}</b>
    <div class="sub">${cnt[d.id] ? `${cnt[d.id]} nya inlägg i veckan` : 'Inga nya inlägg i veckan'}</div></div><span class="chev">›</span></a>`;
  const catBox = ([c, n]) => { const ds = state.disciplines.filter(d => d.category === c); if (!ds.length) return '';
    const nya = ds.reduce((a, d) => a + (cnt[d.id] || 0), 0);
    return `<details class="box fold"><summary><span>${esc(n)} <small class="muted">${ds.length} grenar${nya ? ` · ${nya} nya inlägg i veckan` : ''}</small></span></summary>
      <div class="list" style="margin-top:6px">${ds.map(row).join('')}</div></details>`; };
  app.innerHTML = `<div class="card small muted">Här kan alla som använder Nosboken prata om sin gren. Fråga, tipsa och pepp varandra. Tryck på en kategori för att se grenarna.</div>
    ${mine.length ? `<h2>Dina grenar</h2><div class="list">${state.disciplines.filter(d => mine.includes(d.id)).map(row).join('')}</div><h2>Alla kategorier</h2>` : ''}
    ${Object.entries(CATS).map(catBox).join('')}`;
}

export async function viewWall(app, disc) {
  setTitle(`${discIcon(disc)} ${discName(disc)}`, true);
  app.innerHTML = `<div class="notice tip small">${RULES}</div>
    <form id="wf" class="card"><textarea id="wt" data-mic maxlength="2000" placeholder="Skriv något till alla som tränar ${esc(discName(disc).toLowerCase())}"></textarea>
      <div class="btns" style="margin-bottom:0"><button type="button" class="btn secondary" id="wimg" style="flex:0 0 72px">📷</button><button class="btn" id="wsend">Skicka</button></div></form>
    <div id="wl"><p class="muted small">Hämtar…</p></div>`;
  addMics(app);
  const load = () => drawPosts($('#wl', app), disc);
  await load();
  const post = async (body, image_path, parent_id = null) => {
    const { error } = await sb.from('wall_posts').insert({ discipline_id: disc, body, image_path, parent_id });
    if (error) { toast(friendlyError(error), 4000); return false; } return true;
  };
  $('#wf', app).onsubmit = async e => { e.preventDefault(); const t = $('#wt', app).value.trim(); if (!t) return;
    $('#wsend', app).disabled = true; if (await post(t, null)) { $('#wt', app).value = ''; await load(); } $('#wsend', app).disabled = false; };
  $('#wimg', app).onclick = async () => { const f = await pickImage(); if (!f) return;
    toast('Skickar bild…', 1500);
    try { const path = await uploadChatImage(`w/${disc}`, f); const t = $('#wt', app).value.trim();
      if (await post(t, path)) { $('#wt', app).value = ''; await load(); } } catch (e) { toast(friendlyError(e), 4000); } };
  const ch = sb.channel('vagg-' + disc).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'wall_posts', filter: `discipline_id=eq.${disc}` },
    p => { if (p.new.user_id !== state.user.id && location.hash.startsWith('#/vagg/' + disc)) load(); }).subscribe();
  state.cleanup.push(() => sb.removeChannel(ch));
}

async function drawPosts(el, disc) {
  const { data: top, error } = await sb.from('wall_posts').select('*').eq('discipline_id', disc).is('parent_id', null).order('created_at', { ascending: false }).limit(50);
  if (error) { el.innerHTML = `<div class="empty">${esc(friendlyError(error))}</div>`; return; }
  const ids = (top || []).map(p => p.id);
  const { data: rep } = ids.length ? await sb.from('wall_posts').select('*').in('parent_id', ids).order('created_at') : { data: [] };
  const users = [...new Set([...(top || []), ...(rep || [])].map(p => p.user_id))];
  const { data: profs } = users.length ? await sb.from('profiles').select('id, display_name, photo_url').in('id', users) : { data: [] };
  const P = Object.fromEntries((profs || []).map(p => [p.id, p]));
  const all = [...(top || []), ...(rep || [])];
  const one = (p, small) => { const u = P[p.user_id] || { display_name: 'Någon' }; const own = p.user_id === state.user.id;
    return `<div class="wpost${small ? ' wrep' : ''}${p.hidden ? ' whid' : ''}"><div class="row">${own ? personAvatar(u, small ? 30 : 38) : `<a href="#/profil/${p.user_id}">${personAvatar(u, small ? 30 : 38)}</a>`}
      <div class="grow"><b class="small">${own ? 'Du' : `<a href="#/profil/${p.user_id}">${esc(u.display_name)}</a>`}</b><div class="sub">${ago(p.created_at)}${p.hidden ? ' · dold efter anmälningar' : ''}</div></div>
      ${own || state.isAdmin ? `<button class="btn ghost small" data-wdel="${p.id}" aria-label="Ta bort">🗑</button>` : `<button class="btn ghost small" data-wrep="${p.id}" aria-label="Anmäl">⚑</button>`}</div>
      ${p.body ? `<div class="wbody">${nl2br(p.body)}</div>` : ''}${imgHtml(p)}</div>`; };
  el.innerHTML = (top || []).length ? top.map(p => { const rs = (rep || []).filter(r => r.parent_id === p.id);
    return `<div class="card wcard">${one(p)}${rs.map(r => one(r, true)).join('')}
      <form class="wreply" data-par="${p.id}"><input placeholder="Svara" maxlength="2000" autocomplete="off"><button class="btn small">Svara</button></form></div>`; }).join('')
    : '<div class="empty">Ingen har skrivit här än. Bli först!</div>';
  fillImages(el);
  $$('form.wreply', el).forEach(f => f.onsubmit = async e => { e.preventDefault(); const t = f.querySelector('input').value.trim(); if (!t) return;
    const { error } = await sb.from('wall_posts').insert({ discipline_id: disc, body: t, parent_id: f.dataset.par });
    if (error) return toast(friendlyError(error), 4000); drawPosts(el, disc); });
  $$('[data-wdel]', el).forEach(b => b.onclick = async () => {
    if (!await confirmBox('Ta bort inlägget?', 'Ta bort')) return;
    const p = all.find(x => x.id === b.dataset.wdel);
    const { error } = await sb.from('wall_posts').delete().eq('id', p.id); if (error) return toast(friendlyError(error));
    if (p.image_path && p.user_id === state.user.id) sb.storage.from('chatt').remove([p.image_path]);
    drawPosts(el, disc); });
  $$('[data-wrep]', el).forEach(b => b.onclick = () => openModal(`<h2>Anmäl inlägget</h2><p class="small muted">Vad är fel? Inlägget döljs om flera anmäler det, och administratören tittar på det.</p>
    <input id="why" maxlength="300" placeholder="T.ex. otrevligt eller reklam"><div class="btns"><button class="btn" id="ok">Anmäl</button><button class="btn secondary" id="cl">Avbryt</button></div>`, s => {
      $('#cl', s).onclick = closeModal;
      $('#ok', s).onclick = async () => { const { error } = await sb.from('wall_reports').insert({ post_id: b.dataset.wrep, reason: $('#why', s).value.trim() || null });
        closeModal(); toast(error ? (error.code === '23505' ? 'Du har redan anmält inlägget' : friendlyError(error)) : 'Tack, inlägget är anmält'); };
    }));
}
