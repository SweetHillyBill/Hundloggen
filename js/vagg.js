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
    <div class="sub">${sub ? esc(sub) + ' · ' : ''}${cnt[k] ? `${cnt[k]} nya inlägg i veckan` : 'Inga nya inlägg i veckan'}</div></div><span class="chev">›</span></a>`;
  const catBox = ([c, n]) => { const ds = state.disciplines.filter(d => d.category === c); if (!ds.length) return '';
    const nya = ds.reduce((a, d) => a + (cnt[d.id] || 0), 0);
    return `<details class="box fold"><summary><span>${esc(n)} <small class="muted">${ds.length} grenar${nya ? ` · ${nya} nya inlägg i veckan` : ''}</small></span></summary>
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
  const where = isCh ? { channel: key } : { discipline_id: key };
  const ph = isCh ? CH[key].ph : `Skriv något till alla som tränar ${wallName(key).toLowerCase()}`;
  app.innerHTML = `<div class="notice tip small">${RULES}</div>
    <form id="wf" class="card"><textarea id="wt" data-mic maxlength="2000" placeholder="${esc(ph)}"></textarea>
      <button type="button" class="linkbtn" id="who" style="margin:6px 0 0">👤 Du syns som: <b id="whoT">${SHOW[show]}</b> · ändra</button>
      <div class="btns" style="margin-bottom:0"><button type="button" class="btn secondary" id="wimg" style="flex:0 0 72px" aria-label="Lägg till bild">📷</button><button class="btn" id="wsend">Skicka</button></div></form>
    <div id="wl"><p class="muted small">Hämtar…</p></div>`;
  addMics(app);
  const load = () => drawPosts($('#wl', app), key);
  await load();
  $('#who', app).onclick = () => openModal(`<h2>Hur vill du synas?</h2><p class="small muted" style="margin-top:0">Gäller det du skriver på planket från och med nu.</p>
    <div class="list">${Object.entries(SHOW).map(([k, n]) => `<label class="item check"><div class="grow"><b>${n}</b><div class="sub">${SHOWD[k]}</div></div>
      <input type="radio" name="sw" value="${k}" ${k === show ? 'checked' : ''}></label>`).join('')}</div>
    <div class="btns"><button class="btn" id="ok">Spara</button><button class="btn secondary" id="cl">Avbryt</button></div>`, s => {
    $('#cl', s).onclick = closeModal;
    $('#ok', s).onclick = async () => { show = $('[name=sw]:checked', s).value; closeModal(); $('#whoT', app).textContent = SHOW[show];
      const { error } = await sb.from('profiles').update({ wall_show: show }).eq('id', state.user.id);
      if (error) toast(friendlyError(error)); else if (state.profile) state.profile.wall_show = show; };
  });
  const post = async (body, image_path) => {
    if (key === 'lanktips' && !/https?:\/\//.test(body) && !image_path) { toast('Klistra in en länk i Länktips, till exempel https://...', 3500); return false; }
    const { error } = await sb.from('wall_posts').insert({ ...where, body, image_path, show });
    if (error) { toast(friendlyError(error), 4000); return false; } return true;
  };
  $('#wf', app).onsubmit = async e => { e.preventDefault(); const t = $('#wt', app).value.trim(); if (!t) return;
    $('#wsend', app).disabled = true; if (await post(t, null)) { $('#wt', app).value = ''; await load(); } $('#wsend', app).disabled = false; };
  $('#wimg', app).onclick = async () => { const f = await pickImage(); if (!f) return;
    toast('Skickar bild…', 1500);
    try { const path = await uploadChatImage(`w/${key}`, f); const t = $('#wt', app).value.trim();
      if (await post(t, path)) { $('#wt', app).value = ''; await load(); } } catch (e) { toast(friendlyError(e), 4000); } };
  const ch = sb.channel('vagg-' + key).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'wall_posts', filter: isCh ? `channel=eq.${key}` : `discipline_id=eq.${key}` },
    () => { if (location.hash.startsWith('#/vagg/' + key)) load(); }).subscribe();
  state.cleanup.push(() => sb.removeChannel(ch));
}

async function drawPosts(el, key) {
  const { data, error } = await sb.rpc('wall_feed', CH[key] ? { p_channel: key } : { p_disc: key });
  if (error) { el.innerHTML = `<div class="empty">${esc(friendlyError(error))}</div>`; return; }
  const all = data || [];
  const top = all.filter(p => !p.parent_id).reverse();
  const one = (p, small) => { const av = personAvatar({ display_name: p.name, photo_url: p.photo_url }, small ? 30 : 38);
    const link = !p.own && p.user_id && p.show !== 'anonym';
    return `<div class="wpost${small ? ' wrep' : ''}${p.hidden ? ' whid' : ''}"><div class="row">${link ? `<a href="#/profil/${p.user_id}">${av}</a>` : av}
      <div class="grow"><b class="small">${p.own ? `Du${p.show === 'anonym' ? ' (anonym)' : ''}` : link ? `<a href="#/profil/${p.user_id}">${esc(p.name)}</a>` : esc(p.name)}</b><div class="sub">${ago(p.created_at)}${p.hidden ? ' · dold efter anmälningar' : ''}</div></div>
      ${p.own || state.isAdmin ? `<button class="btn ghost small" data-wdel="${p.id}" aria-label="Ta bort">🗑</button>` : `<button class="btn ghost small" data-wrep="${p.id}" aria-label="Anmäl">⚑</button>`}</div>
      ${p.body ? `<div class="wbody">${linkify(p.body)}</div>` : ''}${imgHtml(p)}</div>`; };
  el.innerHTML = top.length ? top.map(p => { const rs = all.filter(r => r.parent_id === p.id);
    return `<div class="card wcard">${one(p)}${rs.map(r => one(r, true)).join('')}
      <form class="wreply" data-par="${p.id}"><input placeholder="Svara" maxlength="2000" autocomplete="off"><button class="btn small">Svara</button></form></div>`; }).join('')
    : '<div class="empty">Ingen har skrivit här än. Bli först!</div>';
  fillImages(el);
  $$('form.wreply', el).forEach(f => f.onsubmit = async e => { e.preventDefault(); const t = f.querySelector('input').value.trim(); if (!t) return;
    const { error } = await sb.from('wall_posts').insert({ ...(CH[key] ? { channel: key } : { discipline_id: key }), body: t, parent_id: f.dataset.par, show: show || 'namn_bild' });
    if (error) return toast(friendlyError(error), 4000); drawPosts(el, key); });
  $$('[data-wdel]', el).forEach(b => b.onclick = async () => {
    if (!await confirmBox('Ta bort inlägget?', 'Ta bort')) return;
    const p = all.find(x => x.id === b.dataset.wdel);
    const { error } = await sb.from('wall_posts').delete().eq('id', p.id); if (error) return toast(friendlyError(error));
    if (p.image_path && p.own) sb.storage.from('chatt').remove([p.image_path]);
    drawPosts(el, key); });
  $$('[data-wrep]', el).forEach(b => b.onclick = () => openModal(`<h2>Anmäl inlägget</h2><p class="small muted">Vad är fel? Inlägget döljs om flera anmäler det, och administratören tittar på det.</p>
    <input id="why" maxlength="300" placeholder="T.ex. otrevligt eller reklam"><div class="btns"><button class="btn" id="ok">Anmäl</button><button class="btn secondary" id="cl">Avbryt</button></div>`, s => {
      $('#cl', s).onclick = closeModal;
      $('#ok', s).onclick = async () => { const { error } = await sb.from('wall_reports').insert({ post_id: b.dataset.wrep, reason: $('#why', s).value.trim() || null });
        closeModal(); toast(error ? (error.code === '23505' ? 'Du har redan anmält inlägget' : friendlyError(error)) : 'Tack, inlägget är anmält'); };
    }));
}
