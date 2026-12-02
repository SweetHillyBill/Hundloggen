import { sb, state, $, $$, esc, fmtDate, toast, setTitle, friendlyError, openModal, closeModal, loadBase, cacheGet, dogName, activeDogs } from './core.js';
import { viewPassList, viewPassDetail, viewPassEdit, flushQueue, stopRecording, sessionCard } from './pass.js';
import { viewDogs, viewDogForm, viewDog, viewLibrary, viewBehaviorForm, viewPlans, viewPlanForm } from './dogs.js';
import { viewGroups, viewGroup, unreadCounts } from './groups.js';

const app = $('#app');

// ============ router ============
const routes = [
  [/^#\/?$/, () => viewHome(app), 'home'],
  [/^#\/pass\/ny$/, p => viewPassEdit(app, null, p), 'pass'],
  [/^#\/pass\/([\w-]+)\/redigera$/, (p, m) => viewPassEdit(app, m[1], p), 'pass'],
  [/^#\/pass\/([\w-]+)$/, (p, m) => viewPassDetail(app, m[1]), 'pass'],
  [/^#\/pass$/, p => viewPassList(app, p), 'pass'],
  [/^#\/hundar\/ny$/, () => viewDogForm(app, null), 'hundar'],
  [/^#\/hundar\/([\w-]+)\/andra$/, (p, m) => viewDogForm(app, m[1]), 'hundar'],
  [/^#\/hundar\/([\w-]+)$/, (p, m) => viewDog(app, m[1]), 'hundar'],
  [/^#\/hundar$/, () => viewDogs(app), 'hundar'],
  [/^#\/grupper\/([\w-]+)$/, (p, m) => viewGroup(app, m[1], p), 'grupper'],
  [/^#\/grupper$/, p => viewGroups(app, p), 'grupper'],
  [/^#\/bibliotek\/ny$/, p => viewBehaviorForm(app, null, p), 'mer'],
  [/^#\/bibliotek\/([\w-]+)$/, (p, m) => viewBehaviorForm(app, m[1], p), 'mer'],
  [/^#\/bibliotek$/, p => viewLibrary(app, p), 'mer'],
  [/^#\/planer\/ny$/, p => viewPlanForm(app, null, p), 'mer'],
  [/^#\/planer\/([\w-]+)$/, (p, m) => viewPlanForm(app, m[1], p), 'mer'],
  [/^#\/planer$/, p => viewPlans(app, p), 'mer'],
  [/^#\/mer$/, () => viewMore(app), 'mer'],
];

async function route() {
  if (!state.user) return;
  state.cleanup.splice(0).forEach(f => { try { f(); } catch {} });
  const [path, qs] = (location.hash || '#/').split('?');
  const params = new URLSearchParams(qs || '');
  if (!path.startsWith('#/pass')) stopRecording();
  closeModal();
  for (const [re, fn, tab] of routes) {
    const m = path.match(re);
    if (m) {
      $$('#tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
      window.scrollTo(0, 0);
      try { await fn(params, m); } catch (e) { console.error(e); app.innerHTML = `<div class="empty">Något gick fel: ${esc(friendlyError(e))}</div>`; }
      return;
    }
  }
  location.hash = '#/';
}
window.addEventListener('hashchange', route);
$('#backBtn').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/');

// ============ översikt ============
async function viewHome(app) {
  setTitle('Hundloggen');
  const name = state.profile?.display_name || '';
  const now = new Date().toISOString();
  const groupIds = state.groups.map(g => g.id);
  const [planned, recent, evs] = await Promise.all([
    sb.from('sessions').select('*, session_exercises(title, trials), tracks(kind, length_m)').eq('owner_id', state.user.id).eq('status', 'planerad')
      .gte('date', new Date(Date.now() - 864e5).toISOString()).order('date').limit(5),
    sb.from('sessions').select('*, session_exercises(title, trials), tracks(kind, length_m)').eq('owner_id', state.user.id).neq('status', 'planerad')
      .order('date', { ascending: false }).limit(5),
    groupIds.length ? sb.from('group_events').select('*, event_signups(user_id, status)').in('group_id', groupIds).gte('starts_at', now).order('starts_at').limit(5) : { data: [] },
  ]);
  const unread = await unreadCounts();
  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);
  $('#groupDot').hidden = !totalUnread;
  const pend = (cacheGet('queue') || []).length;
  app.innerHTML = `
    <h2 style="margin-top:.3rem">Hej${name ? ' ' + esc(name) : ''}!</h2>
    ${pend ? `<div class="notice">${pend} pass väntar på att sparas. De skickas när du har nät.</div>` : ''}
    ${!state.dogs.length ? `<div class="card"><strong>Kom igång</strong><p class="small">Lägg till din hund, logga ett pass och gå med i eller skapa en träningsgrupp.</p>
      <a class="btn" href="#/hundar/ny">Lägg till hund</a></div>` : `
    <div class="btns"><a class="btn" href="#/pass/ny">＋ Logga pass</a><a class="btn secondary" href="#/pass/ny?status=planerad">Planera</a></div>`}
    ${totalUnread ? `<div class="card link" onclick="location.hash='#/grupper'"><strong>${totalUnread} nya meddelanden</strong>
      <div class="small muted">${state.groups.filter(g => unread[g.id]).map(g => esc(g.name)).join(', ')}</div></div>` : ''}
    ${evs.data?.length ? `<h2>Kommande träffar</h2>${evs.data.map(e => {
      const g = state.groups.find(x => x.id === e.group_id); const me = e.event_signups.find(s => s.user_id === state.user.id);
      return `<div class="card link" onclick="location.hash='#/grupper/${e.group_id}?flik=traffar'"><div class="row between"><strong>${esc(e.title)}</strong>
        <span class="pill ${me?.status === 'kommer' ? 'green' : 'orange'}">${me ? { kommer: 'Kommer', kanske: 'Kanske', kommer_inte: 'Kommer inte' }[me.status] : 'Ej svarat'}</span></div>
        <div class="small muted">${esc(fmtDate(e.starts_at, true))} · ${esc(g?.name || '')}${e.place ? ' · ' + esc(e.place) : ''}</div></div>`;
    }).join('')}` : ''}
    ${planned.data?.length ? `<h2>Planerade pass</h2>${planned.data.map(s => sessionCard(s)).join('')}` : ''}
    ${recent.data?.length ? `<h2>Senaste passen</h2>${recent.data.map(s => sessionCard(s)).join('')}` : ''}`;
  $$('.card[data-id]', app).forEach(c => c.onclick = () => {
    location.hash = c.dataset.status === 'planerad' ? `#/pass/${c.dataset.id}/redigera` : `#/pass/${c.dataset.id}`; });
}

// ============ mer ============
async function viewMore(app) {
  setTitle('Mer');
  app.innerHTML = `
    <div class="card link" onclick="location.hash='#/bibliotek'"><strong>Bibliotek</strong><div class="small muted">Grenar, övningar och nivåer. Skapa egna övningar.</div></div>
    <div class="card link" onclick="location.hash='#/planer'"><strong>Planer</strong><div class="small muted">Perioder med fokusövningar som läggs ut som planerade pass.</div></div>
    <h2>Profil</h2>
    <form class="card" id="pf"><label>Namn som visas i grupper</label><input name="n" value="${esc(state.profile?.display_name || '')}" required>
      <div class="small muted" style="margin-top:.4rem">Inloggad som ${esc(state.user.email)}</div>
      <div class="btns"><button class="btn small">Spara namn</button><button type="button" class="btn small secondary" id="pw">Byt lösenord</button><button type="button" class="btn small secondary" id="out">Logga ut</button></div></form>
    ${state.isAdmin ? `<h2>Inbjudningar till appen</h2><div class="card" id="inv"><p class="muted small">Hämtar…</p></div>` : ''}
    <h2>Om Hundloggen</h2>
    <div class="card small">
      <p>Appen bygger på belöningsbaserad träning. Appen föreslår nästa nivå efter de 5 senaste försöken: 5 av 5 höj, 4 stanna, 3 eller färre sänk.</p>
      <p class="notice">Elhalsband och stackelhalsband är förbjudna i Sverige. Mellan 1 mars och 20 augusti ska hunden hindras från att springa lös där det finns vilt (med vissa undantag för jakt och träning av jakt, polis och vallhundar).</p>
      <p class="muted">Dina hundar och pass syns bara för dig, och för grupper du själv delar ett pass med. Gruppmedlemmar ser ditt namn och dina hundars namn.</p>
    </div>`;
  $('#pf', app).onsubmit = async e => {
    e.preventDefault(); const n = new FormData(e.target).get('n').trim();
    const r = await sb.from('profiles').update({ display_name: n }).eq('id', state.user.id);
    if (r.error) return toast(friendlyError(r.error)); state.profile.display_name = n; toast('Sparat');
  };
  $('#out', app).onclick = async () => { await sb.auth.signOut(); localStorage.clear(); location.hash = ''; location.reload(); };
  $('#pw', app).onclick = () => newPasswordDialog();
  if (state.isAdmin) loadInvites($('#inv', app));
}

async function loadInvites(el) {
  const { data } = await sb.from('invites').select('*').order('created_at', { ascending: false }).limit(30);
  const base = location.origin + location.pathname;
  el.innerHTML = `<p class="small">En kod räcker till ett konto. Den som får en gruppkod behöver ingen egen inbjudan.</p>
    ${(data || []).map(i => `<div class="list-item"><div class="grow"><strong style="letter-spacing:.1em">${i.code}</strong>
      <div class="small muted">${i.note ? esc(i.note) + ' · ' : ''}${i.used_by ? 'Använd ' + fmtDate(i.used_at) : 'Ej använd'}</div></div>
      ${i.used_by ? '' : `<button class="btn small secondary" data-copy="${base}?inbjudan=${i.code}">Dela</button>`}</div>`).join('')}
    <form id="nf" class="row" style="margin-top:.6rem"><input name="note" placeholder="Till vem? (valfritt)" class="grow"><button class="btn small">＋ Ny kod</button></form>`;
  $('#nf', el).onsubmit = async e => { e.preventDefault();
    const { error } = await sb.rpc('create_app_invite', { p_note: new FormData(e.target).get('note') || null });
    if (error) return toast(friendlyError(error)); loadInvites(el); };
  $$('[data-copy]', el).forEach(b => b.onclick = async () => {
    const text = `Du är inbjuden till Hundloggen: ${b.dataset.copy}`;
    try { if (navigator.share) await navigator.share({ title: 'Hundloggen', text }); else { await navigator.clipboard.writeText(text); toast('Länken kopierad'); } } catch {}
  });
}

function newPasswordDialog() {
  openModal(`<h2>Nytt lösenord</h2><input type="password" id="np" minlength="8" placeholder="Minst 8 tecken" autocomplete="new-password">
    <div class="btns"><button class="btn" id="ok">Spara</button><button class="btn secondary" id="no">Avbryt</button></div>`, s => {
    $('#no', s).onclick = closeModal;
    $('#ok', s).onclick = async () => {
      const { error } = await sb.auth.updateUser({ password: $('#np', s).value });
      if (error) return toast(friendlyError(error)); closeModal(); toast('Lösenordet är bytt');
    };
  });
}

// ============ inloggning ============
function viewAuth(mode = 'in') {
  $('#tabbar').hidden = true; setTitle('Hundloggen');
  const q = new URLSearchParams(location.search);
  const code = q.get('inbjudan') || q.get('kod') || '';
  if (code && mode === 'in' && !viewAuth._shown) { viewAuth._shown = true; mode = 'ny'; }
  app.innerHTML = `<div class="auth">
    <div class="logo">🐾</div><h2 class="center" style="margin-top:.2rem">Hundloggen</h2>
    <p class="center muted small">Planera, logga och träna tillsammans. Alla hundar, alla grenar.</p>
    <div class="tabs" style="justify-content:center"><button data-m="in" class="${mode === 'in' ? 'on' : ''}">Logga in</button><button data-m="ny" class="${mode === 'ny' ? 'on' : ''}">Skapa konto</button></div>
    <form id="af" class="card">
      ${mode === 'ny' ? `<label>Ditt namn</label><input name="name" required autocomplete="name">` : ''}
      <label>Mejl</label><input type="email" name="email" required autocomplete="email">
      <label>Lösenord</label><input type="password" name="pw" required minlength="8" autocomplete="${mode === 'ny' ? 'new-password' : 'current-password'}">
      ${mode === 'ny' ? `<label>Inbjudningskod eller gruppkod</label><input name="code" required value="${esc(code)}" style="text-transform:uppercase" autocapitalize="characters">
        <p class="small muted">Hundloggen är just nu bara för inbjudna.</p>` : ''}
      <div class="btns"><button class="btn block">${mode === 'ny' ? 'Skapa konto' : 'Logga in'}</button></div>
      ${mode === 'in' ? '<button type="button" class="btn ghost small" id="forgot">Glömt lösenordet?</button>' : ''}
    </form></div>`;
  $$('.tabs button', app).forEach(b => b.onclick = () => viewAuth(b.dataset.m));
  const fg = $('#forgot', app);
  if (fg) fg.onclick = async () => {
    const email = $('[name=email]', app).value.trim();
    if (!email) return toast('Skriv din mejladress först');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    toast(error ? friendlyError(error) : 'Kolla mejlen för en länk att byta lösenord', 4000);
  };
  $('#af', app).onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target); const btn = $('button.block', app); btn.disabled = true;
    try {
      if (mode === 'ny') {
        const { data, error } = await sb.auth.signUp({ email: f.get('email').trim(), password: f.get('pw'),
          options: { data: { display_name: f.get('name').trim(), invite_code: f.get('code').trim().toUpperCase() },
            emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        if (!data.session) {
          app.innerHTML = `<div class="auth card"><h2>Bekräfta din mejl</h2><p>Vi har skickat en länk till ${esc(f.get('email'))}. Klicka på den, så är kontot klart.</p></div>`;
          return;
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: f.get('email').trim(), password: f.get('pw') });
        if (error) throw error;
      }
    } catch (err) { toast(friendlyError(err), 4500); btn.disabled = false; }
  };
}

// ============ start ============
async function start(session) {
  state.user = session.user;
  $('#tabbar').hidden = false;
  try { await loadBase(); }
  catch (e) {
    const c = cacheGet('base');
    if (c) Object.assign(state, c); else { app.innerHTML = `<div class="empty">${esc(friendlyError(e))}</div>`; return; }
    toast('Offline: visar sparade uppgifter');
  }
  // gruppkod i länken: gå med direkt
  const q = new URLSearchParams(location.search);
  if (q.get('kod')) {
    const code = q.get('kod'); history.replaceState(null, '', location.pathname + location.hash);
    location.hash = `#/grupper?kod=${code}`;
  } else if (q.get('inbjudan')) history.replaceState(null, '', location.pathname + location.hash);
  flushQueue();
  route();
}

let started = false;
sb.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') { setTimeout(newPasswordDialog, 300); }
  if (session && !started) { started = true; start(session); }
  if (!session && event === 'SIGNED_OUT') { started = false; state.user = null; viewAuth(); }
});
const { data: { session } } = await sb.auth.getSession();
if (!session) viewAuth();

// nätstatus
const net = () => { $('#netStatus').hidden = navigator.onLine; if (navigator.onLine && state.user) flushQueue(); };
window.addEventListener('online', net); window.addEventListener('offline', net); net();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
