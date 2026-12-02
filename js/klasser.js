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
  bruks_spar: { kalla: 'SBK Regler för bruksprov', url: 'https://brukshundklubben.se/media/23ilmojr/regler-bruksprov-2023.pdf', klasser: [
    { id: 'appell', namn: 'Appellklass', krav: ['Spår på cirka 300 meter med föremål', 'Lydnadsmoment ingår också'], ovningar: [['Spårupptag och spårning', 3], ['Markera apporter', 3]] },
    { id: 'lagre', namn: 'Lägre klass', krav: ['Kräver uppflyttning från appellklass', 'Läs spårets längd och ålder i SBK:s regelbok'], ovningar: [['Spårupptag och spårning', 4], ['Markera apporter', 4]] },
    { id: 'hogre', namn: 'Högre klass', krav: ['Kräver uppflyttning från lägre klass', 'Läs spårets längd och ålder i SBK:s regelbok'], ovningar: [['Spårupptag och spårning', 5], ['Markera apporter', 5]] },
    { id: 'elit', namn: 'Elitklass', krav: ['Kräver uppflyttning från högre klass', 'Spårupptag i ruta'], ovningar: [['Spårupptag och spårning', 6], ['Markera apporter', 5]] },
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
  const rows = c.ovningar.map(([name, need]) => {
    const b = state.behaviors.find(x => x.discipline_id === c.disc && x.name === name && !x.owner_id);
    const have = b ? levels[b.id] || 0 : 0;
    return { b, name, need, have, ok: have >= need };
  }).filter(r => r.b);
  const pct = rows.length ? Math.round(rows.reduce((a, r) => a + Math.min(1, r.have / r.need), 0) / rows.length * 100) : 0;
  return { c, rows, pct };
}
