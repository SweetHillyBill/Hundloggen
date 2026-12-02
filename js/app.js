import { sb, state, $, $$, esc, fmtDate, fmtTime, toast, setTitle, friendlyError, openModal, closeModal, loadBase, cacheGet, dogName, activeDogs, dogAvatar, discIcon } from './core.js';
import { viewPassList, viewPassDetail, viewPassEdit, flushQueue, stopRecording, sessionCard, openSession, rate } from './pass.js';
import { viewDogs, viewDogForm, viewDog, viewLibrary, viewBehaviorForm, viewPlans, viewPlanForm, dogTile } from './dogs.js';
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
const DAYS = ['sön', 'mån', 'tis', 'ons', 'tor', 'fre', 'lör'];
async function viewHome(app) {
  setTitle('Hundloggen');
  const name = (state.profile?.display_name || '').split(' ')[0];
  const now = new Date();
  const weekStart = new Date(now); weekStart.setHours(0, 0, 0, 0); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const groupIds = state.groups.map(g => g.id);
  const [planned, recent, week, evs] = await Promise.all([
    sb.from('sessions').select('*, session_exercises(title, trials), tracks(kind, length_m)').eq('owner_id', state.user.id).eq('status', 'planerad')
      .gte('date', new Date(Date.now() - 864e5).toISOString()).order('date').limit(3),
    sb.from('sessions').select('*, session_exercises(title, trials), tracks(kind, length_m)').eq('owner_id', state.user.id).eq('status', 'genomford')
      .order('date', { ascending: false }).limit(4),
    sb.from('sessions').select('duration_min, session_exercises(trials)').eq('owner_id', state.user.id).eq('status', 'genomford').gte('date', weekStart.toISOString()),
    groupIds.length ? sb.from('group_events').select('*, event_signups(user_id, status)').in('group_id', groupIds).gte('starts_at', now.toISOString()).order('starts_at').limit(3) : { data: [] },
  ]);
  const unread = await unreadCounts();
  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);
  $('#groupDot').hidden = !totalUnread;
  const wk = week.data || [];
  const trials = wk.flatMap(s => s.session_exercises.flatMap(e => e.trials || []));
  const r = rate(trials);
  const pend = (cacheGet('queue') || []).length;
  const upcoming = [
    ...(planned.data || []).map(s => ({ t: new Date(s.date), kind: 'pass', s })),
    ...(evs.data || []).map(e => ({ t: new Date(e.starts_at), kind: 'traff', e })),
  ].sort((a, b) => a.t - b.t).slice(0, 3);

  app.innerHTML = `
    <div class="hero"><div class="hi">Hej${name ? ' ' + esc(name) : ''}!</div>
      <div class="sub">${DAYS[now.getDay()]} ${now.getDate()} ${now.toLocaleString('sv-SE', { month: 'long' })}</div>
      <div class="stats"><div class="stat"><b>${wk.length}</b><span>pass i veckan</span></div>
        <div class="stat"><b>${wk.reduce((a, s) => a + (s.duration_min || 0), 0)}</b><span>minuter</span></div>
        <div class="stat"><b>${r === null ? '–' : r + '%'}</b><span>lyckade</span></div></div></div>
    ${pend ? `<div class="notice">${pend} pass väntar på att sparas när du har nät.</div>` : ''}
    ${state.dogs.length ? `<div class="btns"><a class="btn" href="#/pass/ny">＋ Logga pass</a><a class="btn secondary" href="#/pass/ny?status=planerad">Planera</a></div>` : ''}
    <h2>Mina hundar</h2>
    <div class="dogs">${activeDogs().map(dogTile).join('')}<div class="dogtile add" data-new><span class="plus">＋</span><b>Ny hund</b></div></div>
    ${totalUnread ? `<div class="list"><div class="item link" data-go="#/grupper"><span class="ico">💬</span><div class="grow"><b>${totalUnread} nya meddelanden</b>
      <div class="sub">${state.groups.filter(g => unread[g.id]).map(g => esc(g.name)).join(', ')}</div></div><span class="chev">›</span></div></div>` : ''}
    ${upcoming.length ? `<h2>Kommande</h2><div class="list">${upcoming.map(u => {
      const when = `<div class="when"><b>${u.t.getDate()}</b><span>${DAYS[u.t.getDay()]}</span></div>`;
      if (u.kind === 'pass') {
        const ex = u.s.session_exercises.map(e => e.title).join(', ');
        return `<div class="item link" data-go="#/pass/${u.s.id}/redigera">${when}<div class="grow"><b>Planerat pass · ${esc(dogName(u.s.dog_id))}</b>
          <div class="sub">${fmtTime(u.s.date)}${ex ? ' · ' + esc(ex) : ''}</div></div><span class="chev">›</span></div>`;
      }
      const g = state.groups.find(x => x.id === u.e.group_id); const me = u.e.event_signups.find(x => x.user_id === state.user.id);
      return `<div class="item link" data-go="#/grupper/${u.e.group_id}?flik=traffar">${when}<div class="grow"><b>${discIcon(u.e.discipline_id)} ${esc(u.e.title)}</b>
        <div class="sub">${fmtTime(u.e.starts_at)} · ${esc(g?.name || '')}${u.e.place ? ' · ' + esc(u.e.place) : ''}</div></div>
        <span class="pill ${me?.status === 'kommer' ? 'green' : 'orange'}">${me ? { kommer: 'Kommer', kanske: 'Kanske', kommer_inte: 'Nej' }[me.status] : 'Svara'}</span></div>`;
    }).join('')}</div>` : ''}
    <h2>Senaste passen</h2>
    ${recent.data?.length ? `<div class="list">${recent.data.map(s => sessionCard(s)).join('')}</div>`
      : `<div class="card center small muted">${state.dogs.length ? 'Inga pass ännu. Tryck Logga pass när ni tränar.' : 'Börja med att lägga till din hund och välja vilka grenar ni tränar.'}</div>`}`;
  $$('[data-id]', app).forEach(c => c.onclick = () => c.classList.contains('dogtile') ? (location.hash = `#/hundar/${c.dataset.id}`) : openSession(c));
  $$('[data-go]', app).forEach(c => c.onclick = () => { location.hash = c.dataset.go; });
  $('[data-new]', app).onclick = () => { location.hash = '#/hundar/ny'; };
}

// ============ mer ============
async function viewMore(app) {
  setTitle('Mer');
  app.innerHTML = `
    <div class="list">
      <div class="item link" data-go="#/bibliotek"><span class="ico">📚</span><div class="grow"><b>Bibliotek</b><div class="sub">Grenar, övningar och nivåer</div></div><span class="chev">›</span></div>
      <div class="item link" data-go="#/planer"><span class="ico">🗓️</span><div class="grow"><b>Planer</b><div class="sub">Fokusövningar och pass per vecka</div></div><span class="chev">›</span></div>
    </div>
    <h2>Profil</h2>
    <form class="card" id="pf"><label style="margin-top:0">Namn som visas i grupper</label><input name="n" value="${esc(state.profile?.display_name || '')}" required>
      <div class="small muted" style="margin:6px 0 10px">Inloggad som ${esc(state.user.email)}</div>
      <div class="btns" style="margin:0"><button class="btn small">Spara</button><button type="button" class="btn small secondary" id="pw">Lösenord</button><button type="button" class="btn small secondary" id="out">Logga ut</button></div></form>
    ${state.isAdmin ? `<h2>Inbjudningar till appen</h2><div id="inv"><p class="muted small">Hämtar…</p></div>` : ''}
    <h2>Om Hundloggen</h2>
    <div class="card small">
      <p style="margin-top:0">Belöningsbaserad träning. Efter 5 försök föreslår appen nästa steg: 5 av 5 höj, 4 stanna, 3 eller färre sänk.</p>
      <p>Elhalsband och stackelhalsband är förbjudna i Sverige. Mellan 1 mars och 20 augusti ska hunden hindras från att springa lös där det finns vilt, med vissa undantag för jakt och träning.</p>
      <p class="muted" style="margin-bottom:0">Dina hundar och pass syns bara för dig och för grupper du själv delar ett pass med.</p>
    </div>`;
  $$('[data-go]', app).forEach(c => c.onclick = () => { location.hash = c.dataset.go; });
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
  el.innerHTML = `${data?.length ? `<div class="list">${data.map(i => `<div class="item"><div class="grow"><span class="code">${i.code}</span>
      <div class="sub">${i.note ? esc(i.note.replace(/^admin:/, 'Admin: ')) + ' · ' : ''}${i.used_by ? 'Använd ' + fmtDate(i.used_at) : 'Ej använd'}</div></div>
      ${i.used_by ? '' : `<button class="btn small secondary" data-copy="${base}?inbjudan=${i.code}">Dela</button>`}</div>`).join('')}</div>` : ''}
    <form id="nf" class="card"><label style="margin-top:0">Ny inbjudan till</label>
      <div class="grid2"><input name="note" placeholder="Namn (valfritt)"><button class="btn">Skapa kod</button></div></form>`;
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
