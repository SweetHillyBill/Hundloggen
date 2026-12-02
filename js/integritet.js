import { $, esc, setTitle, state } from './core.js';
import { PRIVACY_EMAIL } from './config.js';

export const POLICY_DATE = '2026-12-02';
const contact = () => PRIVACY_EMAIL ? `<a href="mailto:${esc(PRIVACY_EMAIL)}">${esc(PRIVACY_EMAIL)}</a>` : 'Calle Landsberg (kontaktadress publiceras här)';

export function privacyHtml() {
  return `
  <div class="card policy">
    <p style="margin-top:0"><b>Kort sammanfattning.</b> Nosboken sparar det du själv lägger in för att appen ska fungera. Vi säljer inga uppgifter och visar ingen reklam.
    Dina pass och GPS spår syns bara för dig tills du själv delar dem. Några av våra leverantörer finns utanför EU (se punkt 6).
    Du kan när som helst ladda ner eller radera dina uppgifter under Inställningar, och du har rätt att klaga till Integritetsskyddsmyndigheten (IMY).</p>
    <div class="small muted">Senast uppdaterad ${POLICY_DATE}</div>
  </div>

  <h2>1. Vem ansvarar</h2>
  <div class="card policy">Personuppgiftsansvarig är Calle Landsberg (enskild firma), Mellösa, Flens kommun. Kontakt: ${contact()}. Inget dataskyddsombud är utsett.</div>

  <h2>2. Vad vi sparar, varför och med vilket stöd</h2>
  <div class="list policy">
    ${[
      ['Konto', 'Namn, mejladress, inloggning', 'För att du ska kunna logga in och använda appen.', 'Avtal'],
      ['Profil, hundar och bilder', 'Profilbild, hundens namn, ras, födelsedatum, grenar, bilder', 'För att visa och anpassa träningen. Bilder är frivilliga.', 'Avtal'],
      ['Klotterplanket', 'Inlägg, bilder och, om du vill, ditt namn och profilbild', 'Inlägg på Klotterplanket kan läsas av alla som använder appen. Du väljer om du syns med namn och bild, bara namn eller anonymt, och kan ta bort dina inlägg när du vill.', 'Avtal'],
      ['Fel och förslag', 'Det du skriver, valfri skärmbild, vilken sida i appen du var på, appversion och webbläsare', 'För att rätta fel och förbättra appen. Raderas när ärendet är avslutat och inte längre behövs.', 'Berättigat intresse'],
      ['Bilder, film och filer', 'Bilder, filmer och dokument du lägger på hund, pass och övningar. Kan visa andra personer och platser.', 'Ditt eget arkiv. Bilder på ett pass syns bara för dem du delar passet med.', 'Avtal'],
      ['Träningspass, nivåer, mål och meriter', 'Datum, övningar, försök, anteckningar, tävlingsresultat och moment', 'För att föra träningsdagbok och ge förslag på träning.', 'Avtal'],
      ['Hälsoanteckningar om hunden', 'Vikt, skada, löp, vaccination', 'Frivilligt, för hundens träning. Skriv inte in uppgifter om människors hälsa.', 'Avtal'],
      ['GPS spår och platser', 'Punkter med position och tid när du lägger eller går ett spår, platser för pass och träffar', 'För spårläggaren och för att visa var ni ska träna.', 'Avtal. Delning sker bara när du själv väljer det.'],
      ['Vänner, grupper och meddelanden', 'Vänkod, vänförfrågningar, gruppmedlemskap, chatt och direktmeddelanden', 'För att ni ska kunna träna och planera tillsammans.', 'Avtal'],
      ['Inbjudningar', 'Inbjudningskod och vem som använt den', 'Appen är bara för inbjudna.', 'Berättigat intresse'],
      ['Röstinmatning', 'Ljud när du trycker på 🎤', 'För att göra tal till text. Ljudet sparas inte av oss.', 'Samtycke, som du ger första gången och kan återkalla'],
      ['Skanning av protokoll', 'Fotot av ett protokoll, som kan innehålla namn på domare och andra förare', 'För att fylla i meriter. Bilden sparas inte av oss, bara resultatet du godkänner.', 'Avtal, och berättigat intresse för namn på andra personer'],
      ['Säkerhet och loggar', 'IP adress och tekniska loggar hos våra leverantörer', 'För att skydda tjänsten mot fel och missbruk.', 'Berättigat intresse'],
    ].map(([t, what, why, basis]) => `<div class="item"><div class="grow"><b class="small">${t}</b><div class="small">${what}</div>
      <div class="small muted">${why}</div><div class="small"><b>Stöd:</b> ${basis}</div></div></div>`).join('')}
  </div>

  <h2>3. Platsdata</h2>
  <div class="card policy">Position registreras bara när du själv startar spårläggning eller går ett spår, och bara medan sidan är öppen. Appen spårar dig aldrig i bakgrunden.
    Spår är privata tills du delar dem med en vän eller grupp. Tänk på att spår som börjar vid ditt hem visar var du bor. Du kan ta bort spår när du vill.</div>

  <h2>4. Vem som kan se dina uppgifter</h2>
  <div class="card policy"><ul>
    <li>Vänner och grupper som du själv delar pass, spår eller meddelanden med.</li>
    <li><b>Supabase</b> (lagring, inloggning och servrar, data lagras i Stockholm) som personuppgiftsbiträde.</li>
    <li><b>Anthropic</b> tolkar protokollbilder när du väljer att skanna, som personuppgiftsbiträde.</li>
    <li><b>Google</b> om du använder röstinmatning i Chrome och telefonen inte kan tolka talet själv.</li>
    <li><b>GitHub</b> levererar själva appen och kan logga IP adresser.</li>
    <li><b>OpenStreetMap Foundation</b> och <b>Esri</b> levererar kartbilder och ser din IP adress och vilket kartområde du tittar på.</li>
    <li>Myndigheter när lagen kräver det.</li>
  </ul></div>

  <h2>5. Hur länge vi sparar</h2>
  <div class="card policy">Så länge du har kvar ditt konto. När du raderar kontot tas konto, hundar, pass, spår, meriter och meddelanden bort direkt. Kopior kan finnas kvar en begränsad tid i säkerhetskopior.
    Konton som varit oanvända i 24 månader kan raderas efter påminnelse. Anthropic raderar protokollbilder inom 30 dagar.</div>

  <h2>6. Överföring utanför EU</h2>
  <div class="card policy">Supabase (support från USA och Singapore) och Anthropic (USA) använder EU kommissionens standardavtalsklausuler. Google och GitHub (USA) omfattas av EU och USA:s ramverk för dataskydd (Data Privacy Framework).
    OpenStreetMap Foundation finns i Storbritannien, som EU anser har adekvat skydd. Du kan få en kopia av skyddsåtgärderna genom att kontakta oss.</div>

  <h2>7. Lagring i din telefon</h2>
  <div class="card policy">Appen sparar inloggning, utkast, inställningar och appens filer i telefonens webbläsare för att fungera, även utan nät. Det är nödvändigt för tjänsten. Vi använder inga spårningskakor, ingen analys och ingen reklam.</div>

  <h2>8. Ålder</h2>
  <div class="card policy">Nosboken är till för personer som är minst 16 år. Yngre får använda appen tillsammans med och med godkännande av vårdnadshavare.</div>

  <h2>9. Dina rättigheter</h2>
  <div class="card policy">Du har rätt att få veta vilka uppgifter vi har om dig, att få fel rättade, att få uppgifter raderade, att begränsa behandlingen, att invända mot behandling som bygger på berättigat intresse och att få ut dina uppgifter i ett maskinläsbart format.
    Det mesta gör du själv under Inställningar: <b>Ladda ner mina uppgifter</b> och <b>Radera mitt konto</b>. Du kan återkalla samtycket till röstinmatning där också. Kontakta oss för annat, vi svarar inom en månad.</div>

  <h2>10. Klagomål</h2>
  <div class="card policy">Du kan klaga till Integritetsskyddsmyndigheten (IMY), Box 8114, 104 20 Stockholm, <a href="https://www.imy.se" target="_blank" rel="noopener">imy.se</a>.</div>

  <h2>11. Säkerhet</h2>
  <div class="card policy">All trafik är krypterad. Databasen har regler på radnivå så att varje användare bara når sina egna uppgifter och det som delats med hen. Incidenter som kräver det anmäls till IMY inom 72 timmar.</div>

  <h2>12. Automatiska beslut</h2>
  <div class="card policy">Appen fattar inga automatiska beslut som påverkar dig rättsligt. Träningsförslag och tolkning av protokoll är förslag som du själv granskar.</div>

  <h2>13. Ändringar</h2>
  <div class="card policy">Vid större ändringar meddelar vi det i appen.</div>`;
}

export function viewPrivacy(app) {
  setTitle('Integritetspolicy', true);
  app.innerHTML = privacyHtml();
}
