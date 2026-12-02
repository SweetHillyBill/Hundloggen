import { sb, state, $, $$, toast, friendlyError } from './core.js';
import { VAPID_PUBLIC } from './config.js';

// Pushnotiser: slå på per telefon, välj vad du vill få
export const NK = { meddelanden: 'Meddelanden från vänner', grupper: 'Gruppchatt och nya träffar', vanner: 'Vänförfrågningar', pass: 'Pass och spår som delas med dig', papper: 'Papper som snart går ut' };
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };

export async function pushState() {
  if (!pushSupported()) return isIos() && !standalone() ? 'ios' : 'nej';
  if (Notification.permission === 'denied') return 'blockerad';
  const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
  return sub ? 'pa' : 'av';
}
export async function enablePush() {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Notiser är inte tillåtna. Ändra i telefonens inställningar för webbläsaren.', 5000); return false; }
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) });
  const j = sub.toJSON();
  await sb.from('push_subscriptions').delete().eq('endpoint', j.endpoint);
  const { error } = await sb.from('push_subscriptions').insert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
  if (error) { toast(friendlyError(error)); return false; }
  toast('Notiser påslagna'); return true;
}
export async function disablePush() {
  const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
  if (sub) { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
  toast('Notiser avstängda');
}

export async function notifySection(el, rerender) {
  const st = await pushState();
  const prefs = state.profile?.notify || {};
  el.innerHTML = `
    ${st === 'pa' ? `<div class="card"><b>🔔 Notiser är på i den här telefonen</b><div class="small muted" style="margin-top:4px">Välj vad du vill få notis om:</div>
        ${Object.entries(NK).map(([k, n]) => `<label class="check"><input type="checkbox" data-nk="${k}" ${prefs[k] !== false ? 'checked' : ''}> ${n}</label>`).join('')}
        <div class="btns" style="margin-top:8px"><button class="btn secondary small" id="pOff">Stäng av notiser</button></div></div>`
    : st === 'av' ? `<div class="card"><div>Få en notis när någon skriver till dig, när det finns en ny träff i gruppen eller när ett intyg snart går ut.</div>
        <div class="btns" style="margin-top:10px"><button class="btn" id="pOn">🔔 Slå på notiser</button></div></div>`
    : st === 'ios' ? `<div class="card">På iPhone fungerar notiser när appen ligger på hemskärmen. Tryck på dela knappen ⬆️ i Safari, välj <b>Lägg till på hemskärmen</b> och öppna Hundloggen därifrån. Slå sedan på notiser här.</div>`
    : st === 'blockerad' ? `<div class="card">Notiser är blockerade för Hundloggen i webbläsaren. Öppna webbläsarens inställningar, välj webbplatsinställningar och tillåt notiser för sidan.</div>`
    : `<div class="card">Den här webbläsaren kan inte ta emot notiser. Använd Chrome på Android eller Safari på iPhone.</div>`}`;
  const on = $('#pOn', el); if (on) on.onclick = async () => { on.disabled = true; await enablePush(); rerender(); };
  const off = $('#pOff', el); if (off) off.onclick = async () => { await disablePush(); rerender(); };
  $$('[data-nk]', el).forEach(c => c.onchange = async () => {
    const n = { ...(state.profile.notify || {}), [c.dataset.nk]: c.checked };
    const { error } = await sb.from('profiles').update({ notify: n }).eq('id', state.user.id);
    if (error) return toast(friendlyError(error)); state.profile.notify = n;
  });
}
