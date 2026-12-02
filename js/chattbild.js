import { sb, state, $$, toast, friendlyError, compressImage, openModal, closeModal } from './core.js';

// Bilder i chatten. Privat lagring, bara de som är med i chatten kan se bilderna.
export const dmFolder = other => 'd/' + [state.user.id, other].sort().join('_');
export const groupFolder = gid => 'g/' + gid;

export function pickImage() {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = () => res(i.files[0] || null); i.click();
  });
}
export async function uploadChatImage(folder, file) {
  const blob = await compressImage(file, 1600);
  const path = `${folder}/${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from('chatt').upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}
const cache = {};
export async function fillImages(root) {
  const imgs = $$('img[data-path]', root).filter(i => !i.src);
  const need = [...new Set(imgs.map(i => i.dataset.path).filter(p => !cache[p]))];
  if (need.length) {
    const { data } = await sb.storage.from('chatt').createSignedUrls(need, 3600);
    for (const d of data || []) if (d.signedUrl) cache[d.path] = d.signedUrl;
  }
  for (const i of imgs) if (cache[i.dataset.path]) { i.src = cache[i.dataset.path];
    i.onclick = () => openModal(`<img src="${i.src}" style="width:100%;border-radius:12px"><div class="btns"><button class="btn secondary" id="cl">Stäng</button></div>`, s => { s.querySelector('#cl').onclick = closeModal; }); }
}
export const imgHtml = m => m.image_path ? `<img class="chatimg" data-path="${m.image_path}" alt="Bild">` : '';

// Knapp i chattfältet: välj bild och skicka
export async function sendImage(folder, insert) {
  const f = await pickImage(); if (!f) return;
  toast('Skickar bild…', 1500);
  try { const path = await uploadChatImage(folder, f); await insert(path); }
  catch (e) { toast(friendlyError(e), 4000); }
}
