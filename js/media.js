import { sb, state, $, $$, esc, fmtDate, toast, friendlyError, openModal, closeModal, confirmBox, behavior } from './core.js';
import { uploadFile, deleteFile } from './filer.js';

// Bilder, film och filer till hund, pass och övning. Sparas privat i 'filer', syns för de passet är delat med.
export const isImg = f => (f.mime || f.type || '').startsWith('image/');
export const isVid = f => (f.mime || f.type || '').startsWith('video/');
export const MEDIA_ACCEPT = 'image/*,video/*,application/pdf';

export function pickMedia(multiple = true, accept = MEDIA_ACCEPT) {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple;
    i.onchange = () => res([...i.files]); i.click();
  });
}

// Ladda upp flera filer i tur och ordning, med text om hur långt det kommit
export async function uploadMany(files, meta, onStep) {
  let ok = 0;
  for (const [n, file] of files.entries()) {
    onStep && onStep(`Laddar upp ${n + 1} av ${files.length}…`);
    try {
      await uploadFile(file, { ...meta, kind: isImg(file) ? 'bild' : isVid(file) ? 'film' : 'ovrigt', title: file.name.replace(/\.[^.]+$/, ''),
        taken_at: file.lastModified ? new Date(file.lastModified).toISOString() : null });
      ok++;
    } catch (e) { toast(`${file.name}: ${friendlyError(e)}`, 4000); }
  }
  return ok;
}

const tile = f => isImg(f) ? `<button type="button" class="mtile" data-mid="${f.id}"><img data-mp="${esc(f.path)}" alt="${esc(f.title)}"></button>`
  : isVid(f) ? `<button type="button" class="mtile" data-mid="${f.id}"><video data-mp="${esc(f.path)}" preload="metadata" muted playsinline></video><span class="play">▶</span></button>`
  : `<button type="button" class="mtile doc" data-mid="${f.id}"><span>📄</span><small>${esc(f.title)}</small></button>`;

export const mediaGrid = files => `<div class="mgrid">${files.map(tile).join('')}</div>`;

const urls = {};
async function signAll(files) {
  const need = files.map(f => f.path).filter(p => !urls[p]);
  if (need.length) {
    const { data } = await sb.storage.from('filer').createSignedUrls(need, 3600);
    for (const d of data || []) if (d.signedUrl) urls[d.path] = d.signedUrl;
  }
}

// Signerade adresser till bilder, för bildspel och liknande
export async function signedUrls(files) { await signAll(files); return files.map(f => urls[f.path]).filter(Boolean); }

export async function bindMedia(root, files, after) {
  await signAll(files);
  $$('[data-mp]', root).forEach(el => { const u = urls[el.dataset.mp]; if (u) el.src = el.tagName === 'VIDEO' ? u + '#t=0.1' : u; });
  $$('[data-mid]', root).forEach(b => b.onclick = () => viewer(files.find(f => f.id === b.dataset.mid), after));
}

function viewer(f, after) {
  const u = urls[f.path]; const mine = f.owner_id === state.user.id; const ex = f.behavior_id ? behavior(f.behavior_id) : null;
  if (!isImg(f) && !isVid(f)) { if (u) window.open(u, '_blank'); return; }
  openModal(`${isImg(f) ? `<img src="${u}" class="mview" alt="">` : `<video src="${u}" class="mview" controls autoplay playsinline></video>`}
    <div class="small" style="margin-top:8px"><b>${esc(f.title)}</b><div class="muted">${esc(fmtDate(f.taken_at || f.created_at, true))}${ex ? ' · ' + esc(ex.name) : ''}</div></div>
    <div class="btns">${f.session_id && !location.hash.startsWith(`#/pass/${f.session_id}`) ? `<a class="btn secondary" href="#/pass/${f.session_id}" id="gp">Öppna passet</a>` : ''}
      ${mine ? '<button class="btn danger" id="del">Ta bort</button>' : ''}<button class="btn secondary" id="cl">Stäng</button></div>`, s => {
    $('#cl', s).onclick = closeModal;
    const gp = $('#gp', s); if (gp) gp.onclick = closeModal;
    const del = $('#del', s); if (del) del.onclick = async () => {
      if (!await confirmBox('Ta bort bilden eller filmen?', 'Ta bort')) return;
      await deleteFile(f); closeModal(); toast('Borttagen'); after && after();
    };
  });
}

// Färdigt block: rubrik, rutnät och knapp för att lägga till
// filter: { dog_id, session_id, behavior_id }, opts: { kinds, mineOnly, canAdd, meta, empty }
export async function mediaBlock(el, filter, opts = {}) {
  let q = sb.from('dog_files').select('*').order('created_at', { ascending: false }).limit(300);
  for (const [k, v] of Object.entries(filter)) q = q.eq(k, v);
  if (opts.kinds) q = q.in('kind', opts.kinds);
  if (opts.mineOnly) q = q.eq('owner_id', state.user.id);
  const { data, error } = await q;
  if (error) { el.innerHTML = `<p class="small muted">${esc(friendlyError(error))}</p>`; return []; }
  const files = data || [];
  const reload = () => mediaBlock(el, filter, opts);
  el.innerHTML = `${files.length ? mediaGrid(files) : (opts.empty ? `<p class="small muted">${opts.empty}</p>` : '')}
    ${opts.canAdd !== false ? `<button type="button" class="btn secondary block" data-addm>📷 Lägg till bild, film eller fil</button>
    <div class="small muted center" style="margin-top:4px">Film högst 50 MB, ungefär en halv minut. Bilder och PDF högst 10 MB.</div>` : ''}`;
  bindMedia(el, files, reload);
  const add = $('[data-addm]', el);
  if (add) add.onclick = async () => {
    const picked = await pickMedia(true); if (!picked.length) return;
    add.disabled = true;
    const ok = await uploadMany(picked, opts.meta || filter, t => { add.textContent = t; });
    if (ok) toast(ok > 1 ? `${ok} sparade` : 'Sparad');
    reload();
  };
  return files;
}

// Väntande filer i ett formulär som inte är sparat än (nytt pass, ny övning)
export const pendingThumbs = (list, tag = '') => list.length ? `<div class="mgrid">${list.map((p, i) => `<div class="mtile pend">
  ${isImg(p.file) ? `<img src="${p.url}" alt="">` : isVid(p.file) ? `<video src="${p.url}#t=0.1" preload="metadata" muted playsinline></video><span class="play">▶</span>` : `<span>📄</span><small>${esc(p.file.name)}</small>`}
  <button type="button" class="mrm" data-prm${tag}="${p.i ?? i}" aria-label="Ta bort">✕</button></div>`).join('')}</div>` : '';

export async function addPending(list) {
  const picked = await pickMedia(true);
  for (const file of picked) list.push({ file, url: URL.createObjectURL(file) });
  return picked.length;
}

export async function flushPending(list, meta, onStep) {
  if (!list.length) return 0;
  const groups = {};
  for (const p of list) (groups[p.behavior_id || ''] ||= []).push(p.file);
  let ok = 0;
  for (const [bid, files] of Object.entries(groups)) ok += await uploadMany(files, { ...meta, behavior_id: bid || meta.behavior_id || null }, onStep);
  for (const p of list) URL.revokeObjectURL(p.url);
  list.length = 0;
  return ok;
}
