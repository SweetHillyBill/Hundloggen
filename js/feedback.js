import { sb, state, $, $$, esc, fmtDate, toast, setTitle, friendlyError } from './core.js';
import { pickImage, uploadChatImage, fillImages } from './chattbild.js';

// Rapportera fel, förslag och förbättringar. Administratören ser allt och kan sätta status.
const FK = { fel: ['🐞', 'Något är fel'], forslag: ['💡', 'Förslag på ny funktion'], forbattring: ['✨', 'Något kan bli bättre'], fraga: ['❓', 'Fråga'] };
const ST = { ny: ['Ny', ''], pagar: ['Vi tittar på det', 'orange'], klar: ['Fixat', 'green'], avvisad: ['Inte nu', ''] };
export const APP_VERSION = 'v44';

const row = (f, admin) => `<div class="item" style="display:block"><div class="row between"><b class="small">${FK[f.kind][0]} ${esc(FK[f.kind][1])}</b><span class="pill ${ST[f.status][1]}">${ST[f.status][0]}</span></div>
  <div class="small" style="margin:4px 0">${esc(f.body)}</div>
  ${f.image_path ? `<img class="chatimg" data-path="${esc(f.image_path)}" alt="Bild">` : ''}
  <div class="sub">${fmtDate(f.created_at)}${admin ? ` · ${esc(f.profiles?.display_name || 'Okänd')} · ${esc(f.page || '')} · ${esc(f.app_version || '')} · ${esc((f.device || '').slice(0, 60))}` : ''}</div>
  ${f.admin_note && !admin ? `<div class="small" style="margin-top:4px"><b>Svar:</b> ${esc(f.admin_note)}</div>` : ''}
  ${admin ? `<div class="chips" style="margin-top:6px">${Object.entries(ST).map(([k, [n]]) => `<button type="button" class="chip ${f.status === k ? 'on' : ''}" data-st="${k}" data-id="${f.id}">${n}</button>`).join('')}</div>
    <input data-note="${f.id}" value="${esc(f.admin_note || '')}" placeholder="Svar till användaren (valfritt)" style="margin-top:6px">` : ''}</div>`;

export async function viewFeedback(app) {
  setTitle('Fel och förslag', true);
  let kind = 'fel', img = null;
  const from = state.prevHash && !state.prevHash.startsWith('#/aterkoppling') ? state.prevHash : '';
  const { data: mine } = await sb.from('app_feedback').select('*').eq('user_id', state.user.id).order('created_at', { ascending: false }).limit(30);
  app.innerHTML = `<div class="card small">Hittar du ett fel eller har en idé? Skriv här så läser vi allt. Du får se svaret och om det blivit fixat längre ner.</div>
    <form id="fb" class="card">
      <label style="margin-top:0">Vad gäller det?</label>
      <div class="list" id="fk">${Object.entries(FK).map(([k, [i, n]]) => `<label class="item check"><span class="ico">${i}</span><span class="grow">${n}</span><input type="radio" name="k" value="${k}" ${k === kind ? 'checked' : ''}></label>`).join('')}</div>
      <label>Berätta</label><textarea id="fbt" data-mic maxlength="4000" placeholder="Vad hände, var i appen var du och vad hade du väntat dig?"></textarea>
      <button type="button" class="btn secondary block" id="fbi" style="margin-top:8px">📷 Bifoga skärmbild (valfritt)</button><div class="small muted" id="fbin"></div>
      <div class="btns"><button class="btn" id="fbs">Skicka</button></div></form>
    ${mine?.length ? `<h2>Det du har skickat</h2><div class="list">${mine.map(f => row(f)).join('')}</div>` : ''}
    ${state.isAdmin ? '<h2>Alla rapporter (admin)</h2><div id="adm"><p class="muted small">Hämtar…</p></div>' : ''}`;
  fillImages(app);
  $$('[name=k]', app).forEach(r => r.onchange = () => { kind = r.value; });
  $('#fbi', app).onclick = async () => { img = await pickImage(); $('#fbin', app).textContent = img ? `Bifogad: ${img.name}` : ''; };
  $('#fb', app).onsubmit = async e => {
    e.preventDefault(); const body = $('#fbt', app).value.trim();
    if (body.length < 3) return toast('Skriv lite mer så vi förstår');
    const b = $('#fbs', app); b.disabled = true; b.textContent = 'Skickar…';
    try {
      const image_path = img ? await uploadChatImage(`f/${state.user.id}`, img) : null;
      const { error } = await sb.from('app_feedback').insert({ kind, body, page: from, app_version: APP_VERSION, device: navigator.userAgent.slice(0, 300), image_path });
      if (error) throw error;
      toast('Tack! Vi har fått det.', 3000); viewFeedback(app);
    } catch (err) { b.disabled = false; b.textContent = 'Skicka'; toast(friendlyError(err), 4000); }
  };
  if (state.isAdmin) adminList($('#adm', app));
}

async function adminList(el) {
  const { data } = await sb.from('app_feedback').select('*, profiles(display_name)').order('created_at', { ascending: false }).limit(200);
  const open = (data || []).filter(f => f.status === 'ny' || f.status === 'pagar'), done = (data || []).filter(f => !open.includes(f));
  el.innerHTML = `${open.length ? `<div class="list">${open.map(f => row(f, true)).join('')}</div>` : '<div class="card small muted center">Inget öppet just nu.</div>'}
    ${done.length ? `<details class="box fold"><summary><span>Avslutade <small class="muted">${done.length} st</small></span></summary><div class="list">${done.map(f => row(f, true)).join('')}</div></details>` : ''}`;
  fillImages(el);
  $$('[data-st]', el).forEach(b => b.onclick = async () => {
    const note = $(`[data-note="${b.dataset.id}"]`, el)?.value.trim() || null;
    const { error } = await sb.from('app_feedback').update({ status: b.dataset.st, admin_note: note }).eq('id', b.dataset.id);
    if (error) return toast(friendlyError(error)); toast('Uppdaterat'); adminList(el); });
}
