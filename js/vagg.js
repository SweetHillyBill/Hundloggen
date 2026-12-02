import { sb, state, $, $$, esc, toast, setTitle, friendlyError, confirmBox, openModal, closeModal, discIcon, personAvatar, addMics, activeDogs, CATS } from './core.js';
import { pickImage, uploadChatImage, fillImages, imgHtml } from './chattbild.js';

// Klotterplanket: öppna kanaler (Allmänt, Länktips) och en vägg per gren där alla användare kan skriva.
export const CH = {
  allmant: { i: '💬', n: 'Allmänt', d: 'Prata om allt som rör hundar', ph: 'Skriv något till alla i Nosboken' },
  lanktips: { i: '🔗', n: 'Länktips', d: 'Tipsa om bra artiklar, filmer och sidor', ph: 'Klistra in en länk och skriv varför den är bra' },
};
const SHOW = { namn_bild: 'Namn och bild', namn: 'Bara namn', anonym: 'Anonym' };
const SHOWD = { namn_bild: 'Andra ser ditt namn och din profilbild och kan skicka vänförfrågan.', namn: 'Andra ser ditt namn men inte din bild.', anonym: 'Det står Anonym hundägare. Ingen kan se vem du är eller skicka vänförfrågan.' };
const discName = id => (state.disciplines.find(d => d.id === id)?.name || id).replace(/^Bruks: /, 'Bruks ');
const wallName = k => CH[k] ? CH[k].n : discName(k);
const wallIcon = k => CH[k] ? CH[k].i : discIcon(k);
const ago = t => { const m = Math.round((Date.now() - new Date(t)) / 60000);
  return m < 1 ? 'nyss' : m < 60 ? `${m} min sedan` : m < 1440 ? `${Math.round(m / 60)} tim sedan` : new Date(t).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }); };
const RULES = 'Alla i Nosboken kan läsa planket. Var schysst, skriv inte om andra personer och lägg inte upp bilder på andra utan lov. Anmäl med ⚑ om något är fel.';
// Text med klickbara länkar
const linkify = t => esc(t).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, u => `<a href="${u}" target="_blank" rel="noopener nofollow ugc">${u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}</a>`).replace(/\n/g, '<br>');
let show = null;

export async function viewWalls(app) {
  setTitle('Klotterplanket', true);
  const mine = [...new Set(activeDogs().flatMap(d => d.disciplines || []))];
  const { data } = await sb.from('wall_posts').select('discipline_id, channel').is('parent_id', null).gte('created_at', new Date(Date.now() - 7 * 864e5).toISOString()).limit(2000);
  const cnt = {}; for (const p of data || []) { const k = p.channel || p.discipline_id; cnt[k] = (cnt[k] || 0) + 1; }
  const row = (k, sub) => `<a class="item link" href="#/vagg/${k}"><span class="ico">${wallIcon(k)}</span><div class="grow"><b>${esc(wallName(k))}</b>
    <div class="sub">${sub ? esc(sub) + ' · ' : ''}${cnt[k] ? `${cnt[k]} nya trådar i veckan` : 'Inga nya trådar i veckan'}</div></div><span class="chev">›</span></a>`;
  const catBox = ([c, n]) => { const ds = state.disciplines.filter(d => d.category === c); if (!ds.length) return '';
    const nya = ds.reduce((a, d) => a + (cnt[d.id] || 0), 0);
    return `<details class="box fold"><summary><span>${esc(n)} <small class="muted">${ds.length} grenar${nya ? ` · ${nya} nya trådar i veckan` : ''}</small></span></summary>
      <div class="list" style="margin-top:6px">${ds.map(d => row(d.id)).join('')}</div></details>`; };
  app.innerHTML = `<div class="card small muted">Här kan alla som använder Nosboken prata med varandra. Fråga, tipsa och pepp varandra.</div>
    <h2>För alla</h2><div class="list">${Object.entries(CH).map(([k, c]) => row(k, c.d)).join('')}</div>
    ${mine.length ? `<h2>Dina grenar</h2><div class="list">${state.disciplines.filter(d => mine.includes(d.id)).map(d => row(d.id)).join('')}</div>` : ''}
    <h2>Alla grenar</h2>${Object.entries(CATS).map(catBox).join('')}`;
}

export async function viewWall(app, key) {
  const isCh = !!CH[key];
  if (!isCh && !state.disciplines.some(d => d.id === key)) { app.innerHTML = '<div class="empty">Kanalen finns inte.</div>'; return; }
  setTitle(`${wallIcon(key)} ${wallName(key)}`, true);
  show = state.profile?.wall_show || 'namn_bild';
  app.innerHTML = `<button class="btn block" id="newT">＋ Starta en ny tråd</button>
    <p class="small muted" style="margin:8px 2px 12px">Tryck på en tråd för att läsa och svara. ${RULES}</p>
    <div id="wl"><p class="muted small">Hämtar…</p></div>`;
  const load = () => drawThreads($('#wl', app), key);
  await load();
  $('#newT', app).onclick = () => composer(key, async id => { location.hash = `#/vagg/${key}/${id}`; });
  const ch = sb.channel('vagg-' + key).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'wall_posts', filter: isCh ? `channel=eq.${key}` : `discipline_id=eq.${key}` },
    () => { if (location.hash === '#/vagg/' + key) load(); }).subscribe();
  state.cleanup.push(() => sb.removeChannel(ch));
}

// Rubrik på en tråd: egen rubrik, annars första raden i texten
const titleOf = p => p.title || (p.body || '').split('\n')[0].slice(0, 80) || '📷 Bild';

async function drawThreads(el, key) {
  const { data, error } = await sb.rpc('wall_feed', CH[key] ? { p_channel: key } : { p_disc: key });
  if (error) { el.innerHTML = `<div class="empty">${esc(friendlyError(error))}</div>`; return; }
  const all = data || [], top = all.filter(p => !p.parent_id).sort((a, b) => new Date(b.last_at) - new Date(a.last_at));
  el.innerHTML = top.length ? `<div class="list threads">${top.map(p => { const n = all.filter(r => r.parent_id === p.id).length;
    return `<a class="item link thread" href="#/vagg/${key}/${p.id}">${personAvatar({ display_name: p.name, photo_url: p.photo_url }, 42)}
      <div class="grow"><b>${esc(titleOf(p))}</b><div class="sub">${esc(p.own ? 'Du' : p.name)} · ${ago(p.created_at)}</div>
      <div class="tmeta">💬 ${n ? `${n} svar · senast ${ago(p.last_at)}` : 'Inga svar än'}${p.hidden ? ' · dold' : ''}</div></div><span class="chev">›</span></a>`; }).join('')}</div>`
    : '<div class="card center"><div style="font-size:34px">🌱</div><b>Här har ingen skrivit än</b><div class="small muted">Starta den första tråden!</div></div>';
}

// Fönster för att skriva en ny tråd: rubrik, text, bild och hur man syns
function composer(key, done) {
  let img = null;
  const ph = CH[key] ? CH[key].ph : `Skriv till alla som tränar ${wallName(key).toLowerCase()}`;
  openModal(`<h2>Ny tråd i ${esc(wallName(key))}</h2>
    <label>Rubrik</label><input id="tt" maxlength="120" placeholder="Vad handlar det om?">
    <label>Text</label><textarea id="wt" data-mic maxlength="2000" placeholder="${esc(ph)}"></textarea>
    <button type="button" class="btn secondary block" id="wimg" style="margin-top:8px">📷 Lägg till bild</button><div class="small muted" id="imgn"></div>
    <button type="button" class="linkbtn" id="who" style="margin:8px 0 0">👤 Du syns som: <b id="whoT">${SHOW[show]}</b> · ändra</button>
    <div class="btns"><button class="btn" id="wsend">Publicera</button><button type="button" class="btn secondary" id="cl">Avbryt</button></div>`, s => {
    addMics(s);
    $('#cl', s).onclick = closeModal;
    $('#wimg', s).onclick = async () => { const f = await pickImage(); if (!f) return; img = f; $('#imgn', s).textContent = '📷 ' + f.name; };
    $('#who', s).onclick = () => { const v = Object.keys(SHOW); show = v[(v.indexOf(show) + 1) % v.length]; $('#whoT', s).textContent = SHOW[show];
      sb.from('profiles').update({ wall_show: show }).eq('id', state.user.id).then(() => { if (state.profile) state.profile.wall_show = show; }); toast(SHOWD[show], 3500); };
    $('#wsend', s).onclick = async () => {
      const title = $('#tt', s).value.trim(), body = $('#wt', s).value.trim();
      if (!title) return toast('Skriv en rubrik');
      if (!body && !img) return toast('Skriv något eller lägg till en bild');
      if (key === 'lanktips' && !/https?:\/\//.test(body)) return toast('Klistra in en länk i Länktips, till exempel https://...', 3500);
      const b = $('#wsend', s); b.disabled = true; b.textContent = 'Publicerar…';
      try {
        const image_path = img ? await uploadChatImage(`w/${key}`, img) : null;
        const { data, error } = await sb.from('wall_posts').insert({ ...(CH[key] ? { channel: key } : { discipline_id: key }), title, body: body || null, image_path, show }).select('id').single();
        if (error) throw error;
        closeModal(); toast('Tråden är publicerad'); done(data.id);
      } catch (e) { b.disabled = false; b.textContent = 'Publicera'; toast(friendlyError(e), 4000); }
    };
  });
}

// En tråd: första inlägget, alla svar och en svarsruta längst ner
export async function viewThread(app, key, id) {
  show = state.profile?.wall_show || 'namn_bild';
  setTitle(`${wallIcon(key)} ${wallName(key)}`, true);
  app.innerHTML = `<div id="tl"><p class="muted small">Hämtar…</p></div>
    <form id="rf" class="card replybox"><label style="margin-top:0">Ditt svar</label><textarea id="rt" data-mic maxlength="2000" placeholder="Skriv ett svar"></textarea>
      <button type="button" class="linkbtn" id="who" style="margin:6px 0 0">👤 Du syns som: <b id="whoT">${SHOW[show]}</b> · ändra</button>
      <div class="btns" style="margin-bottom:0"><button type="button" class="btn secondary" id="rimg" style="flex:0 0 72px" aria-label="Lägg till bild">📷</button><button class="btn" id="rsend">Svara</button></div></form>`;
  addMics(app);
  const el = $('#tl', app);
  const load = async () => {
    const { data, error } = await sb.rpc('wall_feed', { p_thread: id });
    if (error) { el.innerHTML = `<div class="empty">${esc(friendlyError(error))}</div>`; return; }
    const all = data || [], p = all.find(x => !x.parent_id);
    if (!p) { el.innerHTML = '<div class="empty">Tråden finns inte längre.</div>'; $('#rf', app).hidden = true; return; }
    const rs = all.filter(r => r.parent_id === p.id);
    el.innerHTML = `<div class="card wcard"><h2 class="ttitle">${esc(titleOf(p))}</h2>${one(p)}</div>
      <h2>${rs.length ? `${rs.length} svar` : 'Inga svar än'}</h2>
      ${rs.length ? `<div class="card wcard">${rs.map(r => one(r, true)).join('')}</div>` : '<p class="small muted" style="margin:0 2px 10px">Bli först att svara!</p>'}`;
    fillImages(el); bindPost(el, all, load);
  };
  await load();
  $('#who', app).onclick = () => { const v = Object.keys(SHOW); show = v[(v.indexOf(show) + 1) % v.length]; $('#whoT', app).textContent = SHOW[show];
    sb.from('profiles').update({ wall_show: show }).eq('id', state.user.id).then(() => { if (state.profile) state.profile.wall_show = show; }); toast(SHOWD[show], 3500); };
  const reply = async (body, image_path) => {
    const { error } = await sb.from('wall_posts').insert({ ...(CH[key] ? { channel: key } : { discipline_id: key }), body: body || null, image_path, parent_id: id, show });
    if (error) { toast(friendlyError(error), 4000); return false; } return true; };
  $('#rf', app).onsubmit = async e => { e.preventDefault(); const t = $('#rt', app).value.trim(); if (!t) return;
    $('#rsend', app).disabled = true; if (await reply(t, null)) { $('#rt', app).value = ''; await load(); } $('#rsend', app).disabled = false; };
  $('#rimg', app).onclick = async () => { const f = await pickImage(); if (!f) return; toast('Skickar bild…', 1500);
    try { const path = await uploadChatImage(`w/${key}`, f); if (await reply($('#rt', app).value.trim(), path)) { $('#rt', app).value = ''; await load(); } } catch (e) { toast(friendlyError(e), 4000); } };
  const ch = sb.channel('trad-' + id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'wall_posts', filter: `parent_id=eq.${id}` },
    () => { if (location.hash.endsWith(id)) load(); }).subscribe();
  state.cleanup.push(() => sb.removeChannel(ch));
}

const one = (p, small) => { const av = personAvatar({ display_name: p.name, photo_url: p.photo_url }, small ? 32 : 40);
  const link = !p.own && p.user_id && p.show !== 'anonym';
  return `<div class="wpost${small ? ' wrep' : ''}${p.hidden ? ' whid' : ''}"><div class="row">${link ? `<a href="#/profil/${p.user_id}">${av}</a>` : av}
    <div class="grow"><b class="small">${p.own ? `Du${p.show === 'anonym' ? ' (anonym)' : ''}` : link ? `<a href="#/profil/${p.user_id}">${esc(p.name)}</a>` : esc(p.name)}</b><div class="sub">${ago(p.created_at)}${p.hidden ? ' · dold efter anmälningar' : ''}</div></div>
    ${p.own || state.isAdmin ? `<button class="btn ghost small" data-wdel="${p.id}" aria-label="Ta bort">🗑</button>` : `<button class="btn ghost small" data-wrep="${p.id}" aria-label="Anmäl">⚑</button>`}</div>
    ${p.body ? `<div class="wbody">${linkify(p.body)}</div>` : ''}${imgHtml(p)}</div>`; };

function bindPost(el, all, reload) {
  $$('[data-wdel]', el).forEach(b => b.onclick = async () => {
    const p = all.find(x => x.id === b.dataset.wdel);
    if (!await confirmBox(p.parent_id ? 'Ta bort svaret?' : 'Ta bort hela tråden med alla svar?', 'Ta bort')) return;
    const { error } = await sb.from('wall_posts').delete().eq('id', p.id); if (error) return toast(friendlyError(error));
    if (p.image_path && p.own) sb.storage.from('chatt').remove([p.image_path]);
    if (!p.parent_id) history.back(); else reload(); });
  $$('[data-wrep]', el).forEach(b => b.onclick = () => openModal(`<h2>Anmäl inlägget</h2><p class="small muted">Vad är fel? Inlägget döljs om flera anmäler det, och administratören tittar på det.</p>
    <input id="why" maxlength="300" placeholder="T.ex. otrevligt eller reklam"><div class="btns"><button class="btn" id="ok">Anmäl</button><button class="btn secondary" id="cl">Avbryt</button></div>`, s => {
      $('#cl', s).onclick = closeModal;
      $('#ok', s).onclick = async () => { const { error } = await sb.from('wall_reports').insert({ post_id: b.dataset.wrep, reason: $('#why', s).value.trim() || null });
        closeModal(); toast(error ? (error.code === '23505' ? 'Du har redan anmält inlägget' : friendlyError(error)) : 'Tack, inlägget är anmält'); };
    }));
}
