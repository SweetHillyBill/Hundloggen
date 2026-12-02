import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const URL = process.env.APP || 'https://sweethillybill.github.io/Hundloggen/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const log = (...a) => console.log('•', ...a);
const errs = [];
async function ctx(name) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 59.1, longitude: 16.7 }, permissions: ['geolocation'] });
  const p = await c.newPage();
  p.on('pageerror', e => errs.push(`${name} pageerror: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error') errs.push(`${name} console: ${m.text()}`); });
  return p;
}
const shot = (p, n) => p.screenshot({ path: `/tmp/e2e/${n}.png`, fullPage: true });
const toastText = async p => (await p.locator('#toast').textContent().catch(() => '')) || '';
const stamp = Date.now().toString().slice(-6);

async function signup(p, name, email, code) {
  await p.goto(URL + (code.length === 8 && !code.startsWith('TEST') ? '?kod=' + code : ''), { waitUntil: 'networkidle' });
  await p.waitForSelector('#af');
  if (!(await p.locator('[name=name]').count())) await p.click('.tabs button[data-m=ny]');
  await p.fill('[name=name]', name);
  await p.fill('[name=email]', email);
  await p.fill('[name=pw]', 'Testlosen123!');
  await p.fill('[name=code]', code);
  await p.click('#af button.block');
  await p.waitForSelector('#tabbar:not([hidden])', { timeout: 15000 });
  await p.waitForTimeout(1500);
}

try {
  // ---------- A ----------
  const A = await ctx('A');
  // fel kod först
  await A.goto(URL, { waitUntil: 'networkidle' });
  await A.click('.tabs button[data-m=ny]');
  await A.fill('[name=name]', 'X'); await A.fill('[name=email]', `fel${stamp}@example.org`); await A.fill('[name=pw]', 'Testlosen123!'); await A.fill('[name=code]', 'FELKOD99');
  await A.click('#af button.block'); await A.waitForTimeout(2500);
  log('Fel kod ger:', await toastText(A));

  await signup(A, 'Anna Test', `hltest.a${stamp}@example.org`, process.env.KOD || 'TEST0001');
  log('A inloggad:', (await A.textContent('#app')).slice(0, 60).replace(/\s+/g, ' '));

  // hund
  await A.goto(URL + '#/hundar/ny'); await A.waitForSelector('#f');
  await A.fill('[name=name]', 'Rex'); await A.fill('[name=breed]', 'Schäfer'); await A.fill('[name=birth_date]', '2024-05-01');
  await A.click('#f button.btn'); await A.waitForURL(/#\/hundar\/[\w-]+$/); await A.waitForTimeout(1200);
  log('Hundsida:', (await A.textContent('#app')).slice(0, 80).replace(/\s+/g, ' '));

  // nytt pass
  await A.goto(URL + '#/pass/ny'); await A.waitForSelector('#addLib');
  await A.click('#addLib'); await A.waitForSelector('#disc');
  await A.selectOption('#disc', 'vardag'); await A.waitForTimeout(300);
  await A.locator('.list-item', { hasText: 'Inkallning' }).first().click();
  await A.waitForSelector('.ex .y');
  for (let i = 0; i < 5; i++) { await A.click('.ex .y'); await A.waitForTimeout(150); }
  log('Förslag:', (await A.textContent('.suggest')).replace(/\s+/g, ' '));
  await A.click('#addTrack'); await A.waitForSelector('#tLen');
  await A.fill('#tLen', '300'); await A.fill('#tAng', '2');
  await A.click('#recLaid'); await A.waitForTimeout(1500); await A.click('#recStop'); await A.waitForTimeout(300);
  await A.fill('#place', 'Hytternäs');
  await shot(A, 'a_pass_edit');
  await A.click('#save'); await A.waitForURL(u => /#\/pass\/[0-9a-f-]{36}$/.test(u.toString()), { timeout: 15000 }); await A.waitForTimeout(1500);
  log('Sparat pass, toast:', await toastText(A));
  const passUrl = A.url();
  await shot(A, 'a_pass_detail');
  log('Passdetalj:', (await A.textContent('#app')).slice(0, 160).replace(/\s+/g, ' '));

  // nivå på hundsidan
  await A.goto(URL + '#/hundar'); await A.waitForSelector('.card[data-id]'); await A.click('.card[data-id]'); await A.waitForTimeout(2000);
  log('Nivåer:', ((await A.locator('h2:has-text("Nivåer") + .card').textContent().catch(() => 'saknas')) || '').slice(0, 120).replace(/\s+/g, ' '));
  await shot(A, 'a_dog');

  // grupp
  await A.goto(URL + '#/grupper'); await A.waitForSelector('#create');
  await A.click('#create'); await A.fill('#gf [name=name]', 'Testgruppen'); await A.click('#gf button.btn');
  await A.waitForURL(/#\/grupper\/[\w-]+/); await A.waitForTimeout(1500);
  const groupUrl = A.url().split('?')[0];
  await A.fill('#ci', 'Hej från Anna'); await A.click('#cf button'); await A.waitForTimeout(1200);
  log('Chatt A:', (await A.textContent('#msgs')).replace(/\s+/g, ' ').slice(0, 80));
  // träff
  await A.goto(groupUrl + '?flik=traffar'); await A.waitForSelector('#newE'); await A.click('#newE');
  await A.fill('#ef [name=title]', 'Spårträning lördag'); await A.fill('#ef [name=place]', 'Skogen'); await A.click('#ef button.btn'); await A.waitForTimeout(2000);
  log('Träffar A:', (await A.textContent('#gbody')).replace(/\s+/g, ' ').slice(0, 120));
  // kod
  await A.goto(groupUrl + '?flik=medlemmar'); await A.waitForSelector('#newInv'); await A.click('#newInv'); await A.waitForTimeout(1500);
  const code = (await A.locator('[data-delinv]').first().getAttribute('data-delinv'));
  log('Gruppkod:', code);

  // ---------- B ----------
  const B = await ctx('B');
  await signup(B, 'Bertil Test', `hltest.b${stamp}@example.org`, code);
  await B.goto(URL + '#/grupper'); await B.waitForTimeout(2000);
  log('B grupper:', (await B.textContent('#app')).replace(/\s+/g, ' ').slice(0, 100));
  await B.goto(groupUrl); await B.waitForSelector('#msgs .msg', { timeout: 10000 });
  log('B ser chatt:', (await B.textContent('#msgs')).replace(/\s+/g, ' ').slice(0, 80));
  // A lyssnar, B skriver
  await A.goto(groupUrl); await A.waitForSelector('#msgs .msg'); await A.waitForTimeout(2500);
  await B.fill('#ci', 'Hej Anna, jag kommer på lördag'); await B.click('#cf button');
  await A.waitForTimeout(4000);
  log('A ser realtid:', (await A.textContent('#msgs')).includes('jag kommer på lördag'));
  // B anmäler sig
  await B.goto(groupUrl + '?flik=traffar'); await B.waitForSelector('[data-s=kommer]'); await B.click('[data-s=kommer]'); await B.waitForTimeout(2000);
  log('Anmälan B:', (await B.textContent('#gbody')).replace(/\s+/g, ' ').slice(0, 160));
  // B kan inte se A:s pass innan delning
  await B.goto(passUrl); await B.waitForTimeout(2500);
  log('B ser odelat pass:', (await B.textContent('#app')).replace(/\s+/g, ' ').slice(0, 60));
  // A delar
  await A.goto(passUrl); await A.waitForSelector('#share'); await A.click('#share'); await A.waitForSelector('#sheet input[type=checkbox]');
  await A.check('#sheet input[type=checkbox]'); await A.click('#sheet #ok'); await A.waitForTimeout(2500);
  await B.goto(groupUrl + '?flik=delat'); await B.waitForTimeout(3000);
  log('B delade pass:', (await B.textContent('#gbody')).replace(/\s+/g, ' ').slice(0, 120));
  await B.goto(passUrl); await B.waitForTimeout(2500);
  log('B ser delat pass:', (await B.textContent('#app')).replace(/\s+/g, ' ').slice(0, 120));
  await shot(B, 'b_shared');
  // planer
  await A.goto(URL + '#/planer/ny'); await A.waitForSelector('#f'); await A.fill('#f [name=title]', 'Testplan');
  await A.click('#addF'); await A.waitForSelector('#sheet details'); await A.click('#sheet details summary');
  await A.locator('#sheet input[type=checkbox]').first().check(); await A.click('#sheet #ok');
  await A.click('#f button.btn'); await A.waitForURL(/#\/planer\/[\w-]+$/); await A.waitForTimeout(1200);
  log('Plan sparad:', A.url().includes('/planer/'));
  // översikt
  await A.goto(URL + '#/'); await A.waitForTimeout(2500); await shot(A, 'a_home');
  log('Översikt A:', (await A.textContent('#app')).replace(/\s+/g, ' ').slice(0, 200));
} catch (e) { console.error('FEL:', e.message); }
console.log('--- fel i konsolen ---\n' + (errs.join('\n') || 'inga'));
await b.close();
