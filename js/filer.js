import { sb, state, $, $$, esc, fmtDate, toast, setTitle, friendlyError, openModal, closeModal, confirmBox, compressImage, activeDogs, dogAvatar } from './core.js';

// Papper och filer: intyg, medlemskort, protokoll. Privat lagring, bara ägaren når filerna.
export const FK = {
  vaccination: ['💉', 'Vaccinationsintyg'], registrering: ['📄', 'Registreringsbevis eller stamtavla'], forsakring: ['🛡️', 'Försäkring'],
  medlemskort: ['🪪', 'Medlemskort'], licens: ['🎫', 'Licens eller tävlingsbok'], protokoll: ['📋', 'Protokoll'],
  veterinar: ['🩺', 'Veterinär'], ovrigt: ['📎', 'Övrigt'],
};
const MAXB = 10 * 1024 * 1024, MAXV = 50 * 1024 * 1024;

export async function uploadFile(file, meta) {
  let blob = file, mime = file.type || 'application/octet-stream', ext = (file.name.split('.').pop() || 'bin').toLowerCase();
  if (mime.startsWith('image/') && mime !== 'image/heic') { blob = await compressImage(file, 2000); mime = 'image/jpeg'; ext = 'jpg'; }
  if (mime.startsWith('video/')) { if (blob.size > MAXV) throw new Error('Filmen är större än 50 MB. Korta den i telefonen och försök igen.'); }
  else if (blob.size > MAXB) throw new Error('Filen är större än 10 MB');
  const path = `${state.user.id}/${crypto.randomUUID()}.${ext}`;
  const up = await sb.storage.from('filer').upload(path, blob, { contentType: mime });
  if (up.error) throw up.error;
  const row = { title: meta.title || file.name, kind: meta.kind || 'ovrigt', dog_id: meta.dog_id || null, result_id: meta.result_id || null,
    health_id: meta.health_id || null, expires_on: meta.expires_on || null, path, mime, size_bytes: blob.size,
    session_id: meta.session_id || null, behavior_id: meta.behavior_id || null, taken_at: meta.taken_at || null };
  const r = await sb.from('dog_files').insert(row).select().single();
  if (r.error) { await sb.storage.from('filer').remove([path]); throw r.error; }
  return r.data;
}

export async function openFile(f) {
  const w = window.open('', '_blank');
  const { data, error } = await sb.storage.from('filer').createSignedUrl(f.path, 300);
  if (error) { w?.close(); return toast(friendlyError(error)); }
  if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
}

export async function deleteFile(f) {
  await sb.storage.from('filer').remove([f.path]);
  await sb.from('dog_files').delete().eq('id', f.id);
}

const soon = d => d && (new Date(d) - Date.now()) < 30 * 864e5;
export function fileRow(f, showDog) {
  const [ic, kn] = FK[f.kind] || FK.ovrigt;
  const dog = showDog && f.dog_id ? state.dogs.find(d => d.id === f.dog_id) : null;
  const exp = f.expires_on ? `${new Date(f.expires_on) < new Date() ? 'Gick ut' : 'Gäller till'} ${fmtDate(f.expires_on)}` : '';
  return `<div class="item link" data-file="${f.id}"><span class="ico">${ic}</span><div class="grow"><b class="small">${esc(f.title)}</b>
    <div class="sub">${esc([dog?.name || (showDog && !f.dog_id ? 'Jag' : ''), kn, exp].filter(Boolean).join(' · '))}</div></div>
    ${soon(f.expires_on) ? `<span class="pill orange">${new Date(f.expires_on) < new Date() ? 'Utgått' : 'Snart'}</span>` : ''}
    <button class="btn ghost small" data-delfile="${f.id}" aria-label="Ta bort">✕</button></div>`;
}
export function bindFiles(root, files, after) {
  $$('[data-file]', root).forEach(r => r.onclick = () => openFile(files.find(f => f.id === r.dataset.file)));
  $$('[data-delfile]', root).forEach(b => b.onclick = async ev => { ev.stopPropagation();
    const f = files.find(x => x.id === b.dataset.delfile);
    if (await confirmBox(`Ta bort ${f.title}?`, 'Ta bort')) { await deleteFile(f); toast('Borttagen'); after && after(); } });
}

// Lägg till fil: välj typ, hund, namn och giltighet
export function addFileDialog(defaults, done) {
  let kind = defaults.kind || 'vaccination', dogId = defaults.dog_id ?? (activeDogs()[0]?.id || null);
  const render = () => openModal(`<h2>📎 Lägg till papper eller fil</h2><form id="ff">
    <div class="chips" style="flex-wrap:wrap">${Object.entries(FK).map(([k, [i, n]]) => `<button type="button" class="chip ${k === kind ? 'on' : ''}" data-k="${k}">${i} ${n.split(' ')[0]}</button>`).join('')}</div>
    ${defaults.lockDog ? '' : `<label>Gäller</label><div class="chips">${activeDogs().map(d => `<button type="button" class="chip ${d.id === dogId ? 'on' : ''}" data-d="${d.id}">${dogAvatar(d, 22)}${esc(d.name)}</button>`).join('')}
      <button type="button" class="chip ${!dogId ? 'on' : ''}" data-d="">🙋 Mig</button></div>`}
    <label>Namn</label><input name="title" value="${esc(defaults.title || FK[kind][1])}">
    <label>Gäller till (valfritt)</label><input type="date" name="exp">
    <label class="btn secondary block" style="margin-top:12px">📷 Fota eller välj fil<input type="file" id="fi" accept="image/*,application/pdf" hidden></label>
    <div class="small muted" id="fn">Bild eller PDF, högst 10 MB. Filerna är privata.</div>
    <div class="btns"><button class="btn" id="ok" disabled>Spara</button><button type="button" class="btn secondary" id="cl">Avbryt</button></div></form>`, s => {
    let file = null;
    $$('[data-k]', s).forEach(b => b.onclick = () => { const t = $('[name=title]', s); if (!t.value || Object.values(FK).some(v => v[1] === t.value)) t.value = FK[b.dataset.k][1];
      kind = b.dataset.k; $$('[data-k]', s).forEach(x => x.classList.toggle('on', x === b)); });
    $$('[data-d]', s).forEach(b => b.onclick = () => { dogId = b.dataset.d || null; $$('[data-d]', s).forEach(x => x.classList.toggle('on', x === b)); });
    $('#fi', s).onchange = e => { file = e.target.files[0]; $('#fn', s).textContent = file ? `${file.name} (${Math.round(file.size / 1024)} kB)` : ''; $('#ok', s).disabled = !file; };
    $('#cl', s).onclick = closeModal;
    $('#ff', s).onsubmit = async e => {
      e.preventDefault(); if (!file) return; const f = new FormData(e.target); const b = $('#ok', s); b.disabled = true; b.textContent = 'Laddar upp…';
      try {
        const meta = { ...defaults, kind, dog_id: defaults.lockDog ? defaults.dog_id : dogId, title: f.get('title').trim(), expires_on: f.get('exp') || null };
        if (defaults.deferred) { closeModal(); done && done({ file, meta }); return; }
        await uploadFile(file, meta); closeModal(); toast('Sparat'); done && done();
      } catch (err) { b.disabled = false; b.textContent = 'Spara'; toast(friendlyError(err), 4000); }
    };
  });
  render();
}

// Sida med alla papper och filer
export async function viewFiles(app) {
  setTitle('Papper och filer', true);
  const { data, error } = await sb.from('dog_files').select('*').eq('owner_id', state.user.id).not('kind', 'in', '(bild,film)').is('session_id', null).order('created_at', { ascending: false });
  if (error) { app.innerHTML = `<div class="empty">${esc(friendlyError(error))}</div>`; return; }
  const groups = [[null, 'Mig'], ...activeDogs().map(d => [d.id, d.name])];
  app.innerHTML = `<div class="btns"><button class="btn" id="add">📎 Lägg till</button></div>
    ${data.length ? groups.map(([id, n]) => { const fs = data.filter(f => (f.dog_id || null) === id); return fs.length ? `<h2>${esc(n)}</h2><div class="list">${fs.map(f => fileRow(f)).join('')}</div>` : ''; }).join('')
      : '<div class="card center small muted">Spara vaccinationsintyg, registreringsbevis, försäkring, medlemskort och protokoll här, så har du dem alltid med dig.</div>'}`;
  bindFiles(app, data, () => viewFiles(app));
  $('#add', app).onclick = () => addFileDialog({}, () => viewFiles(app));
}

export async function filesBlock(el, filter, defaults) {
  let q = sb.from('dog_files').select('*').not('kind', 'in', '(bild,film)').is('session_id', null).order('created_at', { ascending: false });
  for (const [k, v] of Object.entries(filter)) q = q.eq(k, v);
  const { data } = await q;
  el.innerHTML = `${data?.length ? `<div class="list">${data.map(f => fileRow(f)).join('')}</div>` : ''}
    <div class="btns"><button type="button" class="btn secondary small" data-addf>📎 Bifoga fil</button></div>`;
  bindFiles(el, data || [], () => filesBlock(el, filter, defaults));
  $('[data-addf]', el).onclick = () => addFileDialog({ ...defaults, lockDog: true }, () => filesBlock(el, filter, defaults));
  return data || [];
}

export async function expiringFiles() {
  const lim = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const { data } = await sb.from('dog_files').select('*').not('expires_on', 'is', null).lte('expires_on', lim).order('expires_on');
  return data || [];
}
