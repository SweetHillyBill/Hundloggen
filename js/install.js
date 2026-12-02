// Installera Nosboken som app på telefonen
import { $, setTitle, toast } from './core.js';

let deferred = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
window.addEventListener('appinstalled', () => { deferred = null; try { localStorage.setItem('nb_inst', '1'); } catch { } toast('Nosboken är installerad'); });

export const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ua = navigator.userAgent;
export const isIos = () => /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
const isSamsung = () => /SamsungBrowser/.test(ua);

// Försöker installera direkt (Android/Chrome). Annars visas instruktionen.
export async function tryInstall() {
  if (deferred) {
    deferred.prompt();
    const r = await deferred.userChoice.catch(() => null);
    deferred = null;
    if (r?.outcome === 'accepted') return true;
    return false;
  }
  location.hash = '#/installera';
  return false;
}

// Ruta på startsidan, visas tills appen är installerad eller rutan stängs
export function installCard() {
  let hidden = false; try { hidden = !!localStorage.getItem('nb_inst'); } catch { }
  if (isApp() || hidden) return '';
  return `<div class="card installcard"><div class="row between"><b>📲 Lägg Nosboken på hemskärmen</b><button type="button" class="linkbtn" id="instX" aria-label="Stäng">✕</button></div>
    <p class="small muted" style="margin:4px 0 10px">Då öppnas Nosboken som en vanlig app, utan adressfält, och fungerar även utan nät.</p>
    <button type="button" class="btn block" id="instGo">Installera</button></div>`;
}
export function bindInstallCard(root) {
  const go = $('#instGo', root), x = $('#instX', root);
  if (go) go.onclick = () => tryInstall();
  if (x) x.onclick = () => { try { localStorage.setItem('nb_inst', '1'); } catch { } x.closest('.installcard').remove(); };
}

const steps = {
  android: ['Öppna <b>nosboken.se</b> i <b>Chrome</b>.', 'Tryck på de <b>tre prickarna</b> uppe till höger.', 'Välj <b>Lägg till på startskärmen</b> eller <b>Installera app</b>.', 'Tryck <b>Installera</b>. Nu finns Nosboken bland dina appar.'],
  samsung: ['Öppna <b>nosboken.se</b> i <b>Samsung Internet</b>.', 'Tryck på de <b>tre strecken</b> längst ner till höger.', 'Välj <b>Lägg till sida i</b> och sedan <b>Startskärm</b>.', 'Tryck <b>Lägg till</b>.'],
  ios: ['Öppna <b>nosboken.se</b> i <b>Safari</b>. Det måste vara Safari.', 'Tryck på <b>dela knappen</b>, fyrkanten med en pil uppåt, längst ner.', 'Scrolla ner och välj <b>Lägg till på hemskärmen</b>.', 'Tryck <b>Lägg till</b> uppe till höger. Nu finns Nosboken på hemskärmen.'],
};
const list = arr => `<ol class="steps">${arr.map(s => `<li>${s}</li>`).join('')}</ol>`;

export function viewInstall(app) {
  setTitle('Installera appen', true);
  const mine = isIos() ? 'ios' : isSamsung() ? 'samsung' : 'android';
  const name = { ios: 'iPhone och iPad (Safari)', android: 'Android (Chrome)', samsung: 'Samsung Internet' };
  app.innerHTML = `
    ${isApp() ? '<div class="notice">✔️ Du använder redan Nosboken som app.</div>' : ''}
    <div class="card"><p style="margin-top:0">Nosboken behöver inte laddas ner från någon appbutik. Du lägger den på hemskärmen direkt från webbläsaren. Det tar en halv minut, och sedan öppnas den som en vanlig app.</p>
      ${deferred ? '<button type="button" class="btn block" id="instNow">📲 Installera nu</button>' : ''}</div>
    <h2>${name[mine]}</h2>${list(steps[mine])}
    ${Object.keys(steps).filter(k => k !== mine).map(k => `<details class="box"><summary>${name[k]}</summary>${list(steps[k])}</details>`).join('')}
    <h2>Bra att veta</h2>
    <div class="list"><div class="item"><div class="grow small">Du loggar in en gång, sedan är du inloggad i appen.</div></div>
      <div class="item"><div class="grow small">Appen uppdateras av sig själv. Du behöver aldrig installera om den.</div></div>
      <div class="item"><div class="grow small">Vill du ha notiser på iPhone måste Nosboken vara installerad på hemskärmen först.</div></div>
      <div class="item"><div class="grow small">Ta bort appen som vilken app som helst. Ditt konto och allt du sparat finns kvar.</div></div></div>`;
  const b = $('#instNow', app); if (b) b.onclick = async () => { if (await tryInstall()) viewInstall(app); };
}
