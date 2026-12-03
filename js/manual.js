import { $$, esc, setTitle } from './core.js';

// Manualen. Uppdateras varje gång appen får en ny funktion. Ändra MANUAL_DATUM samtidigt.
export const MANUAL_DATUM = '2 december 2026';

const KAP = [
  ['🚀', 'Kom igång', [
    ['Lägg till din hund', 'Tryck på <b>Uppgifter</b> längst ner och sedan rutan <b>＋ Ny hund</b>. Skriv namnet och tryck på de grenar ni tränar så de blir gröna med en bock. Tryck <b>Spara</b>.'],
    ['Startguiden', 'På startsidan finns <b>Kom igång, tre steg</b>: lägg till hunden, välj grenar och logga första passet. Stegen bockas av av sig själva och guiden försvinner när allt är klart.'],
    ['Hundens sida', 'Hundens sida har fyra flikar. <b>Utveckling</b> rymmer Nivåer, Meriter och Mål. <b>Arkiv</b> rymmer Bilder och film samt Papper. Sedan <b>Hälsa</b> och <b>Info</b>.'],
    ['Sätt hundens nivå', 'Varje övning tränas i steg, från lätt (steg 1) till svårt. Under <b>Var är hunden i dag?</b> trycker du på en gren och sedan <b>Ändra</b> vid övningen. Då ser du alla steg i klartext. Tryck på det steg hunden klarar säkert i dag.'],
    ['Installera som app', 'Nosboken laddas inte ner från en appbutik. Du lägger den på hemskärmen från webbläsaren. <b>Android:</b> öppna nosboken.se i Chrome, tryck på de tre prickarna och välj <b>Installera app</b> eller <b>Lägg till på startskärmen</b>. <b>iPhone:</b> öppna nosboken.se i Safari, tryck på dela knappen och välj <b>Lägg till på hemskärmen</b>. Steg för steg finns under kugghjulet, <a href="#/installera">📲 Installera som app</a>.'],
    ['Större text', 'Tryck på kugghjulet uppe till höger, sedan <b>Textstorlek</b>.'],
  ]],
  ['✅', 'Träna och logga pass', [
    ['Starta ett pass', 'Tryck på den stora knappen <b>＋ Träna (hundens namn) nu</b> på startsidan. Överst ser du tre steg: <b>1 Välj övning</b>, <b>2 Träna</b>, <b>3 Spara</b>. Steget du är på lyser grönt.'],
    ['1 Välj övning', 'Välj gren och tryck <b>Välj</b> vid övningen. Tryck <b>?</b> för att läsa om övningen först. Du kan välja flera.'],
    ['2 Träna', 'I den gröna rutan <b>Gör så här nu</b> står vad hunden ska klara. Gör övningen en gång och tryck <b>Lyckades</b> eller <b>Missade</b>. <b>Ångra</b> tar bort det senaste. Efter fem försök föreslår appen om nivån ska höjas, stå kvar eller sänkas.'],
    ['Repetera en äldre nivå', 'Tryck på <b>Nivå</b> på övningen i passet och välj en lägre nivå. Då står det <b>Repetition</b> på övningen. Du loggar försöken som vanligt, men hundens nivå påverkas inte och appen föreslår ingen ändring.'],
    ['Läs om en övning', 'Tryck på övningens namn (med <b>ⓘ</b>) så kommer en förklaring och alla nivåer.'],
    ['3 Spara', 'Tryck <b>Spara passet</b> längst ner. Datum, plats, bilder och anteckningar är valfria. Saknas nät sparas passet automatiskt när nätet kommer tillbaka.'],
    ['Utkast', 'Lämnar du ett pass innan du sparat finns det kvar som utkast på startsidan. Tryck på det för att fortsätta.'],
  ]],
  ['📷', 'Bilder, film och filer', [
    ['På ett pass', 'Öppna <b>📷 Bilder, film och filer</b> i passet och tryck <b>Lägg till</b>. Du kommer direkt till telefonens bilder. Du kan välja flera på en gång.'],
    ['På en övning', 'Tryck <b>📷 Bild eller film på övningen</b> under övningen i passet. Då hamnar filmen även på övningens sida, så du ser hur hunden utvecklas.'],
    ['Hundens bildarkiv', 'Under hunden finns fliken <b>Arkiv</b> och <b>Bilder och film</b>. Där samlas alla bilder och filmer på hunden, även de från passen. Tryck på en bild för att se den stor eller ta bort den.'],
    ['Storlek', 'En film får vara högst 50 MB, ungefär en halv minut. Bilder och PDF högst 10 MB. Bilderna görs mindre automatiskt.'],
    ['Vem ser bilderna?', 'Bara du. Delar du ett pass ser de du delar med även passets bilder.'],
  ]],
  ['📅', 'Planera', [
    ['Planera ett pass', 'Tryck <b>Planera ett pass</b> på startsidan. Välj datum och övningar och spara. Passet syns under Pass, Planerade.'],
    ['Plats på kartan', 'Öppna datum och plats i passet och tryck <b>📍 Sätt plats på kartan</b>. De du delar med ser var ni ska ses och kan få vägbeskrivning.'],
    ['Pass åt någon annan', 'När du planerar, tryck <b>🎁 Åt någon annan</b> och välj vän eller grupp. De får passet och lägger in det för sin egen hund på rätt nivå.'],
  ]],
  ['👣', 'Spår', [
    ['Lägg ett spår', 'Tryck <b>Lägg ett spår</b> på startsidan och sedan <b>▶ Starta spårläggning</b>. Gå spåret med telefonen. Tryck på knapparna när du lägger ut apporter, vinklar eller blod. Tryck <b>■ Avsluta spåret</b> vid slutet.'],
    ['Gå spåret med hunden', 'Öppna spåret och tryck <b>🐕 Gå spåret med hund</b>. Hundens väg ritas ut bredvid din.'],
    ['Dela bara startpunkten', 'Tryck <b>Dela</b> på spåret och bocka i <b>🙈 Visa bara startpunkten</b>. Den du delar med ser bara var spåret börjar och kan få vägbeskrivning dit. Hela spåret och föremålen visas först när de har gått spåret med sin hund.'],
    ['Koppla till passet', 'I passet trycker du <b>👣 Hämta lagt spår</b>, så hamnar längd, ålder och karta i passet.'],
    ['Satellitkarta', 'Tryck på lagerknappen uppe till höger i kartan och välj <b>Flygfoto</b>.'],
  ]],
  ['🐕‍🦺', 'Bruks', [
    ['Så är bruksgrenarna uppbyggda', 'Under kategorin <b>Bruks</b> finns en gemensam <b>grundlydnad</b> och grenarna <b>spår</b>, <b>sök</b>, <b>rapport</b>, <b>patrull</b> och <b>skydd</b>. Grundlydnaden innehåller det som ingår i alla bruksprov: linförighet och fritt följ, platsliggande med skott, inkallning, framåtsändande, krypande, skall, apportering, hopp, budföring och uppletande av föremål.'],
    ['Nivåerna följer klasserna', 'Varje övning har fem nivåer. Nivå 1 är inlärning, nivå 2 motsvarar appellklass, nivå 3 lägre klass, nivå 4 högre klass och nivå 5 elitklass.'],
    ['Prov', 'Under <b>Tävlingsmål</b> kan du välja appellklass, lägre, högre eller elitklass i spår, sök och rapport, och lägre till elit i patrull. Appen räknar in grundlydnaden när den visar hur redo ni är. Kontrollera alltid aktuella regler hos Svenska Brukshundklubben. Nya regler väntas gälla från 2027.'],
    ['Skydd', 'Skyddsträning sker bara i klubb med licensierad instruktör och figurant. I appen loggar du passen och sätter nivå efter instruktörens bedömning.'],
  ]],
  ['🦌', 'Jakthund', [
    ['Så är jaktgrenarna uppbyggda', 'Under kategorin <b>Jakt</b> finns tre lager. <b>1 Grundträning</b> passar alla jakthundar: inkallning från vilt, stopp på visselpipa, skottvänjning, viltrenhet och skogsvana. <b>2 Viltspår</b> passar alla raser och leder fram till SKK:s viltspårprov. <b>3 Grenen för din hundtyp</b>: apporterande hund, stötande fågelhund (spaniel), stående fågelhund, drivande hund, ställande hund, trädskällare eller grythund.'],
    ['Kom igång', 'Gå till hunden, <b>Ändra</b>, och tryck på <b>Jakthund: grundträning</b>, <b>Viltspår</b> och grenen för din hundtyp så att de blir gröna. Sätt sedan hundens nivå i varje övning.'],
    ['Prov', 'Under <b>Meriter</b> och <b>Tävlingsmål</b> kan du sikta på viltspårprovets anlagsklass eller öppen klass, working test, B-prov och A-prov för retriever, instegsprov och fältprov för spaniel och grytanlagsprov. Appen visar vilka nivåer som behövs. Kontrollera alltid aktuella regler hos rasklubben.'],
    ['Hundförbudstiden', 'Mellan 1 mars och 20 augusti visar appen en påminnelse på övningar där hunden går lös. Träna då i lina, eller lös bara där SKK:s tillstånd eller jakttiden tillåter och markägaren har sagt ja. Spår i lina går bra hela året.'],
  ]],
  ['🏆', 'Meriter och mål', [
    ['Lägg in en merit', 'Gå till hunden, fliken <b>Utveckling</b> och <b>Meriter</b>, och tryck <b>＋ Lägg till merit</b>. Välj först vad det är: <b>Tävling</b>, <b>Prov</b>, <b>Utställning</b>, <b>Titel</b> eller <b>Annat</b>. Sedan visas bara de rutor som hör till just det.'],
    ['Utställning', 'Välj klass, tryck på kvalitetspriset (t.ex. Excellent) och på alla utmärkelser hunden fick (t.ex. Ck, Cert, BIR). Skriv av eller prata in domarens kritik.'],
    ['Moment och poäng', 'På tävlingar och prov kan du fylla i varje moment under <b>Moment och poäng</b>. Moment med låga poäng blir förslag på träning.'],
    ['Läs in protokollet', 'Tryck <b>📷 Fota</b> för att fota domarprotokollet, eller <b>🖼️ Från bilder</b> om du redan har en bild på det. Appen fyller i momenten åt dig. Kontrollera och tryck <b>Spara</b>.'],
    ['🏵️ Rosetter', 'Varje gång hunden går upp en nivå i en övning får ni en rosett, och appen firar med konfetti. Nivå 1 och 2 ger grön och blå, nivå 3 röd, nivå 4 silver, nivå 5 guld och högre nivåer lila. Alla rosetter finns under hunden, <b>Utveckling</b> och <b>Rosetter</b>.'],
    ['🏆 Hall of Fame', 'När en hund går i pension eller har gått bort kan du ge den en egen minnessida. Gå till hunden, <b>Ändra</b>, <b>Mer om hunden</b> och tryck <b>🏆 Flytta till Hall of Fame</b>. Välj pension eller till minne, skriv några ord och gärna ett favoritminne. Sidan visar allt ni gjort tillsammans, rosetter, meriter och bilder. Du hittar den under <b>Uppgifter</b>, <b>Hall of Fame</b>.'],
    ['Mål med färdplan', 'Gå till hunden, <b>Utveckling</b> och <b>Mål</b>, och tryck <b>＋ Nytt mål</b>. Välj <b>En nivå i en övning</b> (till exempel nivå 3 i Rutan), <b>En nivå i en hel gren</b> eller <b>Eget mål</b>. Välj nivå och gärna ett datum.'],
    ['Följ färdplanen', 'Varje mål visar hur långt ni har kommit och en <b>🗺️ Färdplan</b> med stegen som är kvar. Har du satt ett datum står det vilken vecka varje steg passar. Tryck <b>Träna</b> för att starta ett pass med rätt övning och nivå. Under <b>💡 Upplägg</b> får du tips, till exempel om ni ligger efter planen. När målet är nått bockas det av av sig självt.'],
    ['Tävlingsmål', 'Under <b>Meriter</b> finns <b>Tävlingsmål</b>, där du väljer en klass ni siktar på. Appen visar vad som krävs och hur nära ni är.'],
    ['Förslag på träning', 'På startsidan visas förslag utifrån resultat, svaga moment och tidigare pass.'],
  ]],
  ['📄', 'Papper', [
    ['Spara intyg', 'Gå till hunden, <b>Arkiv</b>, <b>Papper</b>. Alla papper finns också under <b>Uppgifter</b>, <b>Papper och filer</b>. Fota vaccinationsintyg, registreringsbevis, försäkring och medlemskort.'],
    ['Påminnelse', 'Fyll i <b>Gäller till</b>, så får du en påminnelse innan pappret går ut.'],
  ]],
  ['🤝', 'Vänner', [
    ['Vänners hundar', 'Öppna en väns profil och tryck på en hund. Där ser du grenar, rosetter, nivåer och meriter, om vännen delar det.'],
    ['Dölj för vänner', 'Under kugghjulet och <b>Min profil</b> väljer du vad vänner får se: hundar, meriter, nivåer och rosetter. Vill du dölja detaljer för en enda hund: gå till hunden, <b>Ändra</b>, <b>Mer om hunden</b> och ta bort bocken <b>Vänner får se nivåer, rosetter och meriter</b>.'],
    ['Lägg till en vän', 'Tryck <b>Vänner</b>, sedan <b>＋ Lägg till vän</b> och skriv din väns vänkod. Din egen kod finns under <b>Min vänkod</b>.'],
    ['Skriv till en vän', 'Tryck <b>✉️ Skriv</b>. Med <b>📷</b> skickar du en bild direkt från telefonens bilder.'],
    ['Se en väns hundar', 'Tryck på vännen så ser du profilen, hundarna och meriterna.'],
    ['Dölj det du vill', 'Under <b>Uppgifter</b>, tryck på ditt namn. Där väljer du om vänner får se dina hundar, meriter och träning.'],
  ]],
  ['👥', 'Grupper', [
    ['Skapa en grupp', 'Tryck <b>Grupper</b> och <b>＋ Ny grupp</b>. Dela gruppkoden med de som ska vara med.'],
    ['Bjud in vänner', 'Öppna gruppen, fliken <b>Medlemmar</b>, och tryck <b>＋ Bjud in vänner till gruppen</b>.'],
    ['Träffar', 'Under <b>Träffar</b> lägger du in tid och plats. Medlemmarna svarar om de kommer.'],
    ['Bli vän med en medlem', 'Tryck <b>＋ Vän</b> bredvid medlemmen.'],
  ]],
  ['📌', 'Klotterplanket', [
    ['Vad är det?', 'En öppen anslagstavla för alla som använder Nosboken, även om ni inte är vänner. Överst finns <b>💬 Allmänt</b> för allt som rör hundar och <b>🔗 Länktips</b> för bra artiklar, filmer och sidor. Sedan finns en vägg för varje gren.'],
    ['Hur du syns', 'När du skriver står <b>Du syns som</b>. Tryck där för att byta mellan <b>Namn och bild</b>, <b>Bara namn</b> och <b>Anonym</b>. Är du anonym står det Anonym hundägare och ingen kan se vem du är.'],
    ['Skriv', 'Tryck <b>Klotterplanket</b> på startsidan eller under Grupper. Dina egna grenar ligger överst. Övriga grenar hittar du under sin kategori, till exempel Sport, Bruks och IGP eller Jakt. Välj gren, skriv och tryck <b>Skicka</b>. <b>📷</b> lägger till en bild.'],
    ['Trådar', 'Varje inlägg är en egen tråd med en rubrik. I listan ser du hur många svar tråden har och när någon senast skrev. Trådar med nya svar hamnar överst.'],
    ['Starta en tråd', 'Tryck <b>＋ Starta en ny tråd</b>, skriv en rubrik och en text och tryck <b>Publicera</b>. Du kan lägga till en bild.'],
    ['Svara', 'Tryck på en tråd för att öppna den. Längst ner finns rutan <b>Ditt svar</b>. Den som startade tråden får en notis.'],
    ['Anmäl', 'Tryck <b>⚑</b> om något är otrevligt eller fel. Inlägg som flera anmäler döljs.'],
    ['Bli vänner', 'Tryck på någons namn för att se profilen och skicka en vänförfrågan.'],
  ]],
  ['💬', 'Fel och förslag', [
    ['Rapportera ett fel', 'Tryck <b>💬 Fel och förslag</b> längst ner på startsidan eller under kugghjulet. Välj vad det gäller, skriv vad som hände och skicka. Du kan bifoga en skärmbild.'],
    ['Följ ditt ärende', 'På samma sida ser du det du skickat, om vi tittar på det eller om det är fixat, och eventuellt svar.'],
  ]],
  ['🎤', 'Prata in text', [
    ['Så gör du', 'Tryck på mikrofonen i en textruta och prata. Texten skrivs in åt dig. Första gången frågar appen om lov.'],
  ]],
  ['🔔', 'Notiser', [
    ['Slå på notiser', 'Tryck på kugghjulet och sedan <b>🔔 Slå på notiser</b>. Välj vilka notiser du vill ha.'],
    ['iPhone', 'På iPhone fungerar notiser bara när appen ligger på hemskärmen.'],
  ]],
  ['🔒', 'Konto och integritet', [
    ['Bjuda in någon', 'Appen är bara för inbjudna. Be den som administrerar appen om en inbjudningskod.'],
    ['Hämta dina uppgifter', 'Kugghjulet och sedan <b>Ladda ner mina uppgifter</b>.'],
    ['Radera kontot', 'Kugghjulet och sedan <b>Radera mitt konto</b>. Allt tas bort: hundar, pass, bilder, filmer och meddelanden.'],
    ['Integritetspolicy', 'Finns under kugghjulet. Frågor skickas till calle@landsbergs.se.'],
  ]],
];

export function viewManual(app) {
  setTitle('Hjälp och manual', true);
  app.innerHTML = `<div class="card"><b>Nosboken är träning och gemenskap för hundar och hundägare.</b><div class="small" style="margin-top:4px">Här loggar och planerar du träningen och träffar andra som tränar: vänner, grupper och klotterväggar.</div></div>
    <div class="card small">Tryck på en rubrik för att läsa. <span class="muted">Uppdaterad ${MANUAL_DATUM}.</span></div>
    <input id="ms" type="search" placeholder="🔍 Sök i manualen" style="margin-bottom:10px">
    <div id="mk">${KAP.map(([ic, rub, delar]) => `<details class="box manual"><summary><span>${ic} ${esc(rub)}</span></summary>
      ${delar.map(([t, txt]) => `<div class="mstep" data-txt="${esc((rub + ' ' + t + ' ' + txt.replace(/<[^>]+>/g, '')).toLowerCase())}"><b>${esc(t)}</b><p>${txt}</p></div>`).join('')}</details>`).join('')}</div>
    <div class="card small center">Hittar du inte svaret? <a href="#/aterkoppling">Skicka en fråga</a> eller skriv till info@nosboken.se</div>`;
  $$('#ms', app)[0].oninput = e => { const q = e.target.value.trim().toLowerCase();
    $$('details.manual', app).forEach(d => { let any = false;
      $$('.mstep', d).forEach(s => { const hit = !q || s.dataset.txt.includes(q); s.hidden = !hit; any ||= hit; });
      d.hidden = !any; d.open = !!q && any; }); };
}
