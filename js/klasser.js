import { state } from './core.js';

// Tävlingsklasser per gren. "krav" är hämtat ur regelverken (källa anges). "ovningar" är appens bedömning av
// vilken nivå i appens övningar som motsvarar klassen, inte ett officiellt krav.
export const KLASSER = {
  viltspar: { kalla: 'SKK Regler för viltspårprov 2022 till 2026', url: 'https://skkstart.se/files/5mtn/418', klasser: [
    { id: 'anlag', namn: 'Anlagsklass', krav: ['Hunden ska vara minst 9 månader', 'Spår 600 till 700 meter med fyra vinklar', 'Blodat 2 till 5 timmar före start, 2 dl blod', 'Högst 30 minuter', 'Godkänd: utmärkt förmåga att följa spåret i lämpligt tempo utan hjälp efter tappt'],
      ovningar: [['Blodspår', 4], ['Spårslut och markering', 3]] },
    { id: 'oppen', namn: 'Öppen klass', krav: ['Kräver godkänd i anlagsklass', 'Spår 600 till 700 meter, nattgammalt (lagt 12 till 24 timmar före start)', 'Fyra vinklar, två med bloduppehåll på cirka 20 meter, sårbädd 25 x 25 meter', 'Högst 45 minuter', 'Skottprövning, och 1:a, 2:a eller 3:e pris beroende på hur mycket hjälp som behövs'],
      ovningar: [['Blodspår', 6], ['Spårslut och markering', 4], ['Spårupptag i sökruta', 4], ['Bloduppehåll och tappt', 4]] },
  ] },
  lydnad: { kalla: 'SKK och SBK, lydnad', url: 'https://www.skk.se/contentassets/91ba0d9307c64dceb199912e794aa7ea/lydnad/', klasser: [
    { id: 'start', namn: 'Startklass', krav: ['Alla börjar i startklass', 'Godkänd 120 till 159,5 poäng, uppflyttad 160 till 200 poäng', '1:a pris 160 till 200, 2:a pris 140 till under 160, 3:e pris 100 till under 140'],
      ovningar: [['Linförighet', 5], ['Fritt följ', 3], ['Platsliggning i grupp', 3], ['Apportering', 4], ['Hopp över hinder', 2]] },
    { id: 'k1', namn: 'Klass 1', krav: ['Kräver uppflyttning från startklass', '1:a pris 256 till 320 poäng, 2:a pris 224 till under 256, 3:e pris 192 till under 224'],
      ovningar: [['Linförighet', 6], ['Fritt följ', 5], ['Inkallning med ställande', 3], ['Apportering', 5], ['Platsliggning i grupp', 4], ['Hopp över hinder', 3]] },
    { id: 'k2', namn: 'Klass 2', krav: ['Kräver uppflyttning från klass 1', '1:a pris 256 till 320 poäng, 2:a pris 224 till under 256, 3:e pris 192 till under 224'],
      ovningar: [['Fritt följ', 6], ['Inkallning med ställande', 5], ['Apportering', 6], ['Fjärrdirigering', 4], ['Hopp över hinder', 4], ['Platsliggning i grupp', 5], ['Rutan', 3]] },
    { id: 'k3', namn: 'Klass 3', krav: ['Kräver uppflyttning från klass 2', 'Följer FCI:s internationella regelverk'],
      ovningar: [['Fritt följ', 6], ['Inkallning med ställande', 5], ['Apportering', 6], ['Fjärrdirigering', 5], ['Hopp över hinder', 4], ['Platsliggning i grupp', 5], ['Rutan', 5]] },
  ] },
  rallylydnad: { kalla: 'SKK, rallylydnad', url: 'https://www.skk.se/contentassets/91ba0d9307c64dceb199912e794aa7ea/rallylydnad/', klasser: [
    { id: 'nyb', namn: 'Nybörjarklass', krav: ['Hunden går i koppel', 'Alla startar med 100 poäng, domaren drar av för fel', 'Minst 70 poäng är godkänt', 'Uppflyttning: minst 70 poäng tre gånger, eller 100 poäng en gång'], ovningar: [['Skyltar nybörjarklass', 5]] },
    { id: 'forts', namn: 'Fortsättningsklass', krav: ['Utan koppel, kan innehålla ett hinder', 'Minst 70 poäng är godkänt'], ovningar: [['Skyltar nybörjarklass', 5], ['Skyltar fortsättning och avancerad', 4]] },
    { id: 'avanc', namn: 'Avancerad klass', krav: ['Svårare skyltar, kan innehålla två hinder', 'Minst 70 poäng är godkänt'], ovningar: [['Skyltar fortsättning och avancerad', 5]] },
    { id: 'mast', namn: 'Mästarklass', krav: ['Svåraste klassen med 18 till 20 moment, kan innehålla tre hinder', 'Championatcertifikat delas ut i mästarklass'], ovningar: [['Skyltar fortsättning och avancerad', 5]] },
  ] },
  nosework: { kalla: 'Svenska Nose Work Klubben (SNWK)', url: 'https://www.snwk.se', klasser: [
    { id: 'nw1', namn: 'NW1', krav: ['Godkänt doftprov krävs före tävling', 'Fyra sökmoment: behållare, inomhus, utomhus och fordon', 'Kontrollera aktuella dofter och antal gömmor i SNWK:s regler'],
      ovningar: [['Doftinlärning', 5], ['Behållare', 2], ['Inomhus', 2], ['Utomhus', 2], ['Fordon', 2]] },
    { id: 'nw2', namn: 'NW2', krav: ['Fler gömmor och störningar än NW1', 'Kontrollera aktuella krav i SNWK:s regler'],
      ovningar: [['Behållare', 4], ['Inomhus', 4], ['Utomhus', 4], ['Fordon', 3], ['Lagerblad och lavendel', 2]] },
    { id: 'nw3', namn: 'NW3', krav: ['Flera dofter och gömmor, sök kan vara tomma', 'Kontrollera aktuella krav i SNWK:s regler'],
      ovningar: [['Behållare', 6], ['Inomhus', 6], ['Utomhus', 5], ['Fordon', 4], ['Lagerblad och lavendel', 5]] },
  ] },
  bruks_spar: { kalla: 'SBK Regler för bruksprov 2023 till 2026', url: 'https://brukshundklubben.se/media/23ilmojr/regler-bruksprov-2023.pdf', klasser: [
    { id: 'appell', namn: 'Appellklass', krav: ['Från 12 månader', 'Budföring cirka 50 m och spår cirka 300 m, 40 till 50 min gammalt, tre föremål', 'Uppflyttning: 175 poäng'], ovningar: [['Spårupptag och spårning', 2], ['Markera apporter', 2], ['Budföring', 2, 'bruks_lydnad'], ['Linförighet och fritt följ', 2, 'bruks_lydnad'], ['Platsliggande med skott', 2, 'bruks_lydnad'], ['Apportering', 2, 'bruks_lydnad'], ['Hopp över hinder', 2, 'bruks_lydnad']] },
    { id: 'lagre', namn: 'Lägre klass', krav: ['Från 18 månader och uppflyttad från appellklass', 'MH krävs efter 18 månader', 'Spår cirka 1 000 m, 60 till 80 min, 8 föremål', 'Uppflyttning: 420 poäng'], ovningar: [['Påsläpp', 3], ['Spårupptag och spårning', 3], ['Markera apporter', 3], ['Vinklar', 3], ['Linförighet och fritt följ', 3, 'bruks_lydnad'], ['Platsliggande med skott', 3, 'bruks_lydnad'], ['Apportering', 3, 'bruks_lydnad'], ['Hopp över hinder', 3, 'bruks_lydnad']] },
    { id: 'hogre', namn: 'Högre klass', krav: ['Uppflyttad från lägre klass', 'Spår cirka 1 200 m, 80 till 100 min', 'Uppflyttning: 480 poäng'], ovningar: [['Påsläpp', 4], ['Spårupptag och spårning', 4], ['Markera apporter', 4], ['Vinklar', 4], ['Tappt och återtag', 4], ['Linförighet och fritt följ', 4, 'bruks_lydnad'], ['Platsliggande med skott', 4, 'bruks_lydnad'], ['Apportering', 4, 'bruks_lydnad'], ['Hopp över hinder', 4, 'bruks_lydnad']] },
    { id: 'elit', namn: 'Elitklass', krav: ['Uppflyttad från högre klass', 'Spår cirka 1 500 m, 100 till 120 min, minst en spetsig vinkel', 'Certifikatpoäng: 520'], ovningar: [['Påsläpp', 5], ['Spårupptag och spårning', 5], ['Markera apporter', 5], ['Vinklar', 5], ['Tappt och återtag', 5], ['Linförighet och fritt följ', 5, 'bruks_lydnad'], ['Platsliggande med skott', 5, 'bruks_lydnad'], ['Apportering', 5, 'bruks_lydnad'], ['Hopp över hinder', 5, 'bruks_lydnad']] },
  ] },
  bruks_sok: { kalla: 'SBK Regler för bruksprov 2023 till 2026', url: 'https://brukshundklubben.se/media/23ilmojr/regler-bruksprov-2023.pdf', klasser: [
    { id: 'appell', namn: 'Appellklass', krav: ['Från 12 månader', 'Område 100 x 50 m med två figuranter, högst 5 min', 'Uppflyttning: 175 poäng'], ovningar: [['Figurantsök', 2], ['Markering (skall eller bringsel)', 2], ['Budföring', 2, 'bruks_lydnad'], ['Linförighet och fritt följ', 2, 'bruks_lydnad'], ['Platsliggande med skott', 2, 'bruks_lydnad'], ['Apportering', 2, 'bruks_lydnad'], ['Hopp över hinder', 2, 'bruks_lydnad']] },
    { id: 'lagre', namn: 'Lägre klass', krav: ['Från 18 månader och uppflyttad från appellklass', 'Område 100 x 100 m, tre figuranter, 8 min', 'Uppletande av föremål ingår', 'Uppflyttning: 420 poäng'], ovningar: [['Figurantsök', 3], ['Markering (skall eller bringsel)', 3], ['Återgång och framtagande', 3], ['Sökslag och systematik', 3], ['Uthållighet i söket', 3], ['Uppletande av föremål', 3, 'bruks_lydnad'], ['Linförighet och fritt följ', 3, 'bruks_lydnad'], ['Platsliggande med skott', 3, 'bruks_lydnad'], ['Apportering', 3, 'bruks_lydnad'], ['Hopp över hinder', 3, 'bruks_lydnad']] },
    { id: 'hogre', namn: 'Högre klass', krav: ['Område 100 x 200 m, 13 min', 'Uppflyttning: 480 poäng'], ovningar: [['Figurantsök', 4], ['Markering (skall eller bringsel)', 4], ['Återgång och framtagande', 4], ['Sökslag och systematik', 4], ['Uthållighet i söket', 4], ['Uppletande av föremål', 4, 'bruks_lydnad'], ['Linförighet och fritt följ', 4, 'bruks_lydnad'], ['Platsliggande med skott', 4, 'bruks_lydnad'], ['Apportering', 4, 'bruks_lydnad'], ['Hopp över hinder', 4, 'bruks_lydnad']] },
    { id: 'elit', namn: 'Elitklass', krav: ['Område 100 x 300 m, två helt dolda figuranter, 17 min', 'Certifikatpoäng: 520'], ovningar: [['Figurantsök', 5], ['Markering (skall eller bringsel)', 5], ['Återgång och framtagande', 5], ['Sökslag och systematik', 5], ['Uthållighet i söket', 5], ['Uppletande av föremål', 5, 'bruks_lydnad'], ['Linförighet och fritt följ', 5, 'bruks_lydnad'], ['Platsliggande med skott', 5, 'bruks_lydnad'], ['Apportering', 5, 'bruks_lydnad'], ['Hopp över hinder', 5, 'bruks_lydnad']] },
  ] },
  bruks_rapport: { kalla: 'SBK Regler för bruksprov 2023 till 2026', url: 'https://brukshundklubben.se/media/23ilmojr/regler-bruksprov-2023.pdf', klasser: [
    { id: 'appell', namn: 'Appellklass', krav: ['Från 12 månader', 'Rapportföring cirka 500 m, högst 7 min', 'Uppflyttning: 175 poäng'], ovningar: [['Rapportföring', 2], ['Budföring', 2, 'bruks_lydnad'], ['Linförighet och fritt följ', 2, 'bruks_lydnad'], ['Platsliggande med skott', 2, 'bruks_lydnad'], ['Apportering', 2, 'bruks_lydnad'], ['Hopp över hinder', 2, 'bruks_lydnad']] },
    { id: 'lagre', namn: 'Lägre klass', krav: ['Från 18 månader och uppflyttad från appellklass', 'Två rapporter, 18 min, två skyttar', 'Uppflyttning: 420 poäng'], ovningar: [['Rapportföring', 3], ['Stationsarbete', 3], ['Störningar och skott', 3], ['Kondition och förlängning', 3], ['Linförighet och fritt följ', 3, 'bruks_lydnad'], ['Platsliggande med skott', 3, 'bruks_lydnad'], ['Apportering', 3, 'bruks_lydnad'], ['Hopp över hinder', 3, 'bruks_lydnad']] },
    { id: 'hogre', namn: 'Högre klass', krav: ['Tre rapporter, 24 min', 'Uppflyttning: 480 poäng'], ovningar: [['Rapportföring', 4], ['Stationsarbete', 4], ['Störningar och skott', 4], ['Kondition och förlängning', 4], ['Linförighet och fritt följ', 4, 'bruks_lydnad'], ['Platsliggande med skott', 4, 'bruks_lydnad'], ['Apportering', 4, 'bruks_lydnad'], ['Hopp över hinder', 4, 'bruks_lydnad']] },
    { id: 'elit', namn: 'Elitklass', krav: ['Fyra rapporter, 36 min', 'Certifikatpoäng: 520'], ovningar: [['Rapportföring', 5], ['Stationsarbete', 5], ['Störningar och skott', 5], ['Kondition och förlängning', 5], ['Linförighet och fritt följ', 5, 'bruks_lydnad'], ['Platsliggande med skott', 5, 'bruks_lydnad'], ['Apportering', 5, 'bruks_lydnad'], ['Hopp över hinder', 5, 'bruks_lydnad']] },
  ] },
  bruks_patrull: { kalla: 'SBK Regler för bruksprov 2023 till 2026', url: 'https://brukshundklubben.se/media/23ilmojr/regler-bruksprov-2023.pdf', klasser: [
    { id: 'lagre', namn: 'Lägre klass', krav: ['Från 18 månader', 'Patrullering 600 m, 2 figuranter på vind och 1 på ljud, 18 min', 'Spår cirka 400 m', 'Uppflyttning: 420 poäng'], ovningar: [['Patrullering på stig', 3], ['Ljudmarkering', 3], ['Vindmarkering', 3], ['Patrullering med spårupptag', 3], ['Halten och skottkontroll', 3], ['Linförighet och fritt följ', 3, 'bruks_lydnad'], ['Platsliggande med skott', 3, 'bruks_lydnad'], ['Apportering', 3, 'bruks_lydnad'], ['Hopp över hinder', 3, 'bruks_lydnad']] },
    { id: 'hogre', namn: 'Högre klass', krav: ['Patrullering 700 m, 21 min', 'Spår cirka 600 m', 'Uppflyttning: 512 poäng'], ovningar: [['Patrullering på stig', 4], ['Ljudmarkering', 4], ['Vindmarkering', 4], ['Patrullering med spårupptag', 4], ['Halten och skottkontroll', 4], ['Linförighet och fritt följ', 4, 'bruks_lydnad'], ['Platsliggande med skott', 4, 'bruks_lydnad'], ['Apportering', 4, 'bruks_lydnad'], ['Hopp över hinder', 4, 'bruks_lydnad']] },
    { id: 'elit', namn: 'Elitklass', krav: ['Patrullering 800 m, 24 min', 'Spår cirka 800 m', 'Certifikatpoäng: 576'], ovningar: [['Patrullering på stig', 5], ['Ljudmarkering', 5], ['Vindmarkering', 5], ['Patrullering med spårupptag', 5], ['Halten och skottkontroll', 5], ['Linförighet och fritt följ', 5, 'bruks_lydnad'], ['Platsliggande med skott', 5, 'bruks_lydnad'], ['Apportering', 5, 'bruks_lydnad'], ['Hopp över hinder', 5, 'bruks_lydnad']] },
  ] },

  grythund: { kalla: 'SKK, Jakthund: vilken ras ska jag välja?', url: 'https://www.skk.se/globalassets/media---skk.se/kopa-hund/jakthund---vilken-ras-ska-jag-valja-t108.pdf', klasser: [
    { id: 'anlag', namn: 'Grytanlagsprov', krav: ['Hålls i provgryt', 'Kontrollera aktuella regler hos Svenska Taxklubben eller terrierklubbarna'], ovningar: [['Grytanlag', 4], ['Lydnad och utkallning', 2]] },
    { id: 'jakt', namn: 'Grytjaktprov', krav: ['Kräver godkänt grytanlagsprov', 'Hålls i naturgryt'], ovningar: [['Grytanlag', 4], ['Lydnad och utkallning', 4]] },
  ] },
  apportering: { kalla: 'SKK, Jakthund: vilken ras ska jag välja?', url: 'https://www.skk.se/globalassets/media---skk.se/kopa-hund/jakthund---vilken-ras-ska-jag-valja-t108.pdf', klasser: [
    { id: 'wt', namn: 'Working test', krav: ['Inofficiellt prov med dummies', 'Kontrollera aktuella regler hos SSRK'], ovningar: [['Lugn på passet', 3], ['Markering', 3], ['Dirigering', 2], ['Avlämning i hand', 2]] },
    { id: 'b', namn: 'B-prov', krav: ['Prov på kallt vilt', 'Kontrollera aktuella regler hos SSRK'], ovningar: [['Lugn på passet', 4], ['Markering', 4], ['Dirigering', 4], ['Avlämning i hand', 4], ['Fritt apportsök', 3], ['Vattenarbete', 4]] },
    { id: 'a', namn: 'A-prov', krav: ['Prov under praktisk jakt där fågel fälls', 'Kontrollera aktuella regler hos SSRK'], ovningar: [['Lugn på passet', 5], ['Markering', 5], ['Dirigering', 5], ['Avlämning i hand', 4], ['Fritt apportsök', 4], ['Vattenarbete', 5]] },
  ] },
  stotande: { kalla: 'SKK, Jakthund: vilken ras ska jag välja?', url: 'https://www.skk.se/globalassets/media---skk.se/kopa-hund/jakthund---vilken-ras-ska-jag-valja-t108.pdf', klasser: [
    { id: 'insteg', namn: 'Instegsprov', krav: ['Första provet för spaniels', 'Kontrollera aktuella regler hos SSRK'], ovningar: [['Sök nära föraren', 2], ['Stadga vid uppflog', 2], ['Apport från sök', 2]] },
    { id: 'falt', namn: 'Fältprov med vattenprov', krav: ['Liknar praktisk jakt', 'Fältdel och vattenprov', 'Kontrollera aktuella regler hos SSRK'], ovningar: [['Sök nära föraren', 4], ['Stadga vid uppflog', 4], ['Apport från sök', 3]] },
  ] }
};

export function klass(goal) {
  const [d, k] = (goal || '').split(':'); const g = KLASSER[d];
  const c = g?.klasser.find(x => x.id === k); return c ? { disc: d, gren: g, ...c } : null;
}
// Hur redo hunden är: jämför nivåer med appens rekommendation
export function readiness(goal, levels) {
  const c = klass(goal); if (!c) return null;
  const rows = c.ovningar.map(([name, need, disc]) => {
    const b = state.behaviors.find(x => x.discipline_id === (disc || c.disc) && x.name === name && !x.owner_id);
    const have = b ? levels[b.id] || 0 : 0;
    return { b, name, need, have, ok: have >= need };
  }).filter(r => r.b);
  const pct = rows.length ? Math.round(rows.reduce((a, r) => a + Math.min(1, r.have / r.need), 0) / rows.length * 100) : 0;
  return { c, rows, pct };
}
