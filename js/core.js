import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

export const state = {
  user: null, profile: null, isAdmin: false,
  dogs: [], disciplines: [], behaviors: [], groups: [],
  cleanup: [],   // funktioner som körs när vyn byts (t.ex. realtidskanaler)
};

// ---------- små hjälpare ----------
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
export function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }

const MON = ['jan','feb','mar','apr','maj','jun','jul','aug','sep','okt','nov','dec'];
const DAY = ['sön','mån','tis','ons','tor','fre','lör'];
export function fmtDate(d, withTime = false) {
  if (!d) return '';
  const x = new Date(d);
  let s = `${DAY[x.getDay()]} ${x.getDate()} ${MON[x.getMonth()]}`;
  if (x.getFullYear() !== new Date().getFullYear()) s += ` ${x.getFullYear()}`;
  if (withTime) s += ` ${String(x.getHours()).padStart(2,'0')}:${String(x.getMinutes()).padStart(2,'0')}`;
  return s;
}
export function fmtTime(d) { const x = new Date(d); return `${String(x.getHours()).padStart(2,'0')}:${String(x.getMinutes()).padStart(2,'0')}`; }
export function toLocalInput(d) {
  const x = d ? new Date(d) : new Date();
  const off = x.getTimezoneOffset();
  return new Date(x.getTime() - off * 60000).toISOString().slice(0, 16);
}
export function todayISO() { return toLocalInput().slice(0, 10); }
export function age(birth) {
  if (!birth) return '';
  const b = new Date(birth), n = new Date();
  let m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth();
  if (n.getDate() < b.getDate()) m--;
  if (m < 24) return `${m} mån`;
  return `${Math.floor(m / 12)} år`;
}

export function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, ms);
}

export function setTitle(t, back = false) {
  $('#title').textContent = t;
  $('#backBtn').hidden = !back;
}

export function friendlyError(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Ogiltig inbjudningskod|Database error saving new user/i.test(m)) return 'Inbjudningskoden gäller inte. Kontrollera koden eller be om en ny.';
  if (/Invalid login credentials/i.test(m)) return 'Fel mejl eller lösenord.';
  if (/Email not confirmed/i.test(m)) return 'Bekräfta din mejladress via länken i mejlet först.';
  if (/Password should be/i.test(m)) return 'Lösenordet måste ha minst 8 tecken.';
  if (/already registered/i.test(m)) return 'Det finns redan ett konto med den mejladressen.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Ingen kontakt med servern. Kontrollera nätet.';
  if (/row-level security/i.test(m)) return 'Det får du inte göra här.';
  return m;
}

// ---------- modal ----------
export function openModal(html, onMount) {
  const m = $('#modal'), s = $('#sheet');
  s.innerHTML = html; s.scrollTop = 0;
  if (m.hidden) { lockY = window.scrollY; const b = document.body.style; b.position = 'fixed'; b.top = `-${lockY}px`; b.left = '0'; b.right = '0'; b.width = '100%'; }
  m.hidden = false; document.documentElement.classList.add('modal-open');
  m.onclick = e => { if (e.target === m) closeModal(); };
  onMount && onMount(s);
  return s;
}
let lockY = 0;
export function closeModal() {
  const m = $('#modal'); const was = !m.hidden; m.hidden = true; $('#sheet').innerHTML = ''; document.documentElement.classList.remove('modal-open');
  if (was) { const b = document.body.style; b.position = b.top = b.left = b.right = b.width = ''; window.scrollTo(0, lockY); }
}

export function confirmBox(text, okText = 'Ja') {
  return new Promise(res => {
    openModal(`<p>${esc(text)}</p><div class="btns"><button class="btn" id="cOk">${esc(okText)}</button>
      <button class="btn secondary" id="cNo">Avbryt</button></div>`, s => {
      $('#cOk', s).onclick = () => { closeModal(); res(true); };
      $('#cNo', s).onclick = () => { closeModal(); res(false); };
    });
  });
}

// ---------- data som laddas en gång ----------
export async function loadBase() {
  const [d, disc, beh, grp, prof, adm] = await Promise.all([
    sb.from('dogs').select('*').eq('owner_id', state.user.id).order('name'),
    sb.from('disciplines').select('*').order('sort'),
    sb.from('behaviors').select('*').order('sort'),
    sb.from('group_members').select('role, groups(*)').eq('user_id', state.user.id),
    sb.from('profiles').select('*').eq('id', state.user.id).maybeSingle(),
    sb.from('app_admins').select('user_id').eq('user_id', state.user.id).maybeSingle(),
  ]);
  for (const r of [d, disc, beh, grp, prof]) if (r.error) throw r.error;
  state.dogs = d.data;
  state.disciplines = disc.data;
  state.behaviors = beh.data;
  state.groups = grp.data.map(r => ({ ...r.groups, role: r.role })).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  state.profile = prof.data;
  state.isAdmin = !!adm.data;
  await loadFriends().catch(() => { state.friends = []; });
  cacheSet('base', { dogs: state.dogs, disciplines: state.disciplines, behaviors: state.behaviors, groups: state.groups, profile: state.profile });
}
export async function loadFriends() {
  const { data } = await sb.from('friendships').select('requester, addressee, req:profiles!friendships_requester_fkey(id, display_name, photo_url), adr:profiles!friendships_addressee_fkey(id, display_name, photo_url)').eq('status', 'van');
  state.friends = (data || []).map(f => f.requester === state.user.id ? f.adr : f.req).filter(Boolean).sort((a, b) => a.display_name.localeCompare(b.display_name, 'sv'));
  return state.friends;
}
export async function reloadDogs() {
  const { data, error } = await sb.from('dogs').select('*').eq('owner_id', state.user.id).order('name');
  if (!error) state.dogs = data;
}
export async function reloadGroups() {
  const { data, error } = await sb.from('group_members').select('role, groups(*)').eq('user_id', state.user.id);
  if (!error) state.groups = data.map(r => ({ ...r.groups, role: r.role })).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
}
export async function reloadBehaviors() {
  const { data, error } = await sb.from('behaviors').select('*').order('sort');
  if (!error) state.behaviors = data;
}

export const discName = id => state.disciplines.find(d => d.id === id)?.name || id || '';
export const dogName = id => state.dogs.find(d => d.id === id)?.name || '';
export const behavior = id => state.behaviors.find(b => b.id === id);
export const activeDogs = () => state.dogs.filter(d => !d.archived);

// ---------- lokal cache och kö för offline ----------
const KEY = 'hundloggen:';
export function cacheSet(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} }
export function cacheGet(k) { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } }
export function cacheDel(k) { try { localStorage.removeItem(KEY + k); } catch {} }

export function queueSave(item) {
  const q = cacheGet('queue') || [];
  q.push(item); cacheSet('queue', q);
}
export function queueSize() { return (cacheGet('queue') || []).length; }

// ---------- grenikoner ----------
export const DISC_ICON = {
  vardag: '🏡', beteende: '🧠', lydnad: '🎯', rallylydnad: '🪧', agility: '🏃', hoopers: '⭕', nosework: '👃',
  bruks_spar: '👣', bruks_sok: '🌲', bruks_rapport: '📨', bruks_patrull: '🛡️', bruks_skydd: '🦺', bruks_lydnad: '🔎',
  igp: '🏅', specialsok: '🔬', viltspar: '🦌', apportering: '🦆', fagelhund: '🐦', drivande: '📯', stallande: '🫎',
  jakt_grund: '🧭', stotande: '🌾', tradskallare: '🪶', grythund: '🕳️',
  vallning: '🐑', drag: '🛷', trick: '🎪', fysisk: '💪',
};
export const CATS = { vardag: 'Vardag', sport: 'Sport', bruks: 'Bruks och IGP', jakt: 'Jakt', ovrigt: 'Övrigt' };
export const discIcon = id => DISC_ICON[id] || '🐾';

// ---------- hundbild ----------
export function dogAvatar(d, size = 56) {
  const s = `width:${size}px;height:${size}px`;
  if (d?.photo_url) return `<img class="avatar" style="${s}" src="${esc(d.photo_url)}" alt="${esc(d.name)}" loading="lazy">`;
  return `<span class="avatar ph" style="${s};font-size:${Math.round(size * 0.45)}px">${esc((d?.name || '?').slice(0, 1).toUpperCase())}</span>`;
}

export async function compressImage(file, max = 1000) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { bmp = await createImageBitmap(file); }
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
}

export async function uploadDogPhoto(dogId, file) {
  const blob = await compressImage(file);
  const path = `${state.user.id}/${dogId}.jpg`;
  const { error } = await sb.storage.from('hundbilder').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' });
  if (error) throw error;
  const url = sb.storage.from('hundbilder').getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
  const r = await sb.from('dogs').update({ photo_url: url }).eq('id', dogId);
  if (r.error) throw r.error;
  return url;
}

// ---------- vald hund (appen utgår alltid från en hund) ----------
export function activeDog() {
  const list = activeDogs(); const id = cacheGet('activeDog');
  return list.find(d => d.id === id) || list[0] || null;
}
export const setActiveDog = id => cacheSet('activeDog', id);

// ---------- profilbild ----------
export async function uploadMyPhoto(file) {
  const blob = await compressImage(file, 600);
  const path = `${state.user.id}/jag.jpg`;
  const { error } = await sb.storage.from('hundbilder').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' });
  if (error) throw error;
  const url = sb.storage.from('hundbilder').getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
  const r = await sb.from('profiles').update({ photo_url: url }).eq('id', state.user.id);
  if (r.error) throw r.error;
  state.profile.photo_url = url; return url;
}
export function personAvatar(p, size = 40) {
  return dogAvatar({ name: p?.display_name || '?', photo_url: p?.photo_url }, size);
}

// ---------- prata in text ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canDictate = !!SR;
let rec = null, recBtn = null;
function stopDictation() { if (rec) { try { rec.stop(); } catch {} } }
async function micConsent() {
  if (cacheGet('micOK')) return true;
  const ok = await confirmBox('Röstinmatning använder webbläsarens taligenkänning. I Chrome skickas ljudet till Google för att göras om till text, om inte telefonen kan göra det själv. Ljudet sparas inte i Nosboken. Vill du slå på röstinmatning?', 'Slå på');
  if (ok) cacheSet('micOK', true); return ok;
}
async function startDictation(btn, field) {
  if (rec) { const same = recBtn === btn; stopDictation(); if (same) return; }
  if (!await micConsent()) return;
  rec = new SR(); recBtn = btn;
  try { if (SR.available && await SR.available({ langs: ['sv-SE'], processLocally: true }) === 'available') rec.processLocally = true; } catch {}
  rec.lang = 'sv-SE'; rec.continuous = true; rec.interimResults = true;
  const base = field.value ? field.value.replace(/\s*$/, ' ') : '';
  let finalText = '';
  rec.onresult = ev => {
    let interim = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const t = ev.results[i][0].transcript;
      if (ev.results[i].isFinal) finalText += t; else interim += t;
    }
    let txt = (finalText + interim).trim();
    if (!base) txt = txt.charAt(0).toUpperCase() + txt.slice(1);
    field.value = base + txt;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };
  rec.onerror = ev => { if (ev.error === 'not-allowed') toast('Tillåt mikrofonen för appen i webbläsaren', 3500); else if (ev.error !== 'aborted' && ev.error !== 'no-speech') toast('Taligenkänningen avbröts'); };
  rec.onend = () => { btn.classList.remove('on'); if (recBtn === btn) { rec = null; recBtn = null; } };
  btn.classList.add('on');
  try { rec.start(); } catch { btn.classList.remove('on'); rec = null; }
}
// Lägger en mikrofonknapp på alla textfält med flera rader och på fält märkta data-mic
export function addMics(root) {
  if (!canDictate || !root) return;
  root.querySelectorAll('textarea, input[data-mic]').forEach(f => {
    if (f.dataset.micDone) return; f.dataset.micDone = '1';
    const wrap = document.createElement('span'); wrap.className = 'micwrap' + (f.tagName === 'INPUT' ? ' inl' : '');
    f.parentNode.insertBefore(wrap, f); wrap.appendChild(f);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mic'; b.setAttribute('aria-label', 'Prata in'); b.textContent = '🎤';
    b.addEventListener('click', ev => { ev.preventDefault(); startDictation(b, f); });
    wrap.appendChild(b);
  });
}
export function watchMics() {
  if (!canDictate) return;
  const run = () => { addMics(document.getElementById('app')); addMics(document.getElementById('sheet')); };
  new MutationObserver(run).observe(document.getElementById('app'), { childList: true, subtree: true });
  new MutationObserver(run).observe(document.getElementById('sheet'), { childList: true, subtree: true });
  window.addEventListener('hashchange', stopDictation);
}
