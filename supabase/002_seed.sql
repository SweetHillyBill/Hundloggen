-- Hundloggen: grenar och gemensamt beteendebibliotek

insert into public.disciplines (id, name, category, organisation, classes, has_track, sort) values
 ('vardag','Vardagslydnad och valp','vardag',null,'[]',false,10),
 ('lydnad','Lydnad','sport','SBK/SKK','["Startklass","Klass 1","Klass 2","Klass 3"]',false,20),
 ('rallylydnad','Rallylydnad','sport','SBK/SKK','["Nybörjarklass","Fortsättningsklass","Avancerad klass","Mästarklass"]',false,30),
 ('agility','Agility','sport','SAgiK','["Klass 1","Klass 2","Klass 3"]',false,40),
 ('hoopers','Hoopers','sport','Hoopersklubb','["Klass 1","Klass 2","Klass 3"]',false,50),
 ('nosework','Nose work','sport','SNWK','["Doftprov","NW1","NW2","NW3","NW Elit"]',false,60),
 ('bruks_spar','Bruks: spår','bruks','SBK','["Appellklass","Lägre klass","Högre klass","Elitklass"]',true,70),
 ('bruks_sok','Bruks: sök','bruks','SBK','["Appellklass","Lägre klass","Högre klass","Elitklass"]',false,71),
 ('bruks_rapport','Bruks: rapport','bruks','SBK','["Appellklass","Lägre klass","Högre klass","Elitklass"]',false,72),
 ('bruks_patrull','Bruks: patrull','bruks','SBK','["Lägre klass","Högre klass","Elitklass"]',true,73),
 ('bruks_skydd','Bruks: skydd','bruks','SBK','["Lägre klass","Högre klass","Elitklass"]',true,74),
 ('bruks_lydnad','Bruks: lydnadsmoment och uppletande','bruks','SBK','["Appellklass","Lägre klass","Högre klass","Elitklass"]',false,75),
 ('igp','IGP','bruks','SBK/FCI','["BH/VT","IGP1","IGP2","IGP3"]',true,80),
 ('specialsok','Specialsök','bruks','SBK','[]',false,85),
 ('viltspar','Viltspår','jakt','SKK','["Anlagsklass","Öppen klass"]',true,90),
 ('apportering','Apportering (retriever och spaniel)','jakt','SSRK','["Nybörjarklass","Öppen klass","Elitklass"]',false,91),
 ('fagelhund','Stående fågelhund','jakt','FA/rasklubb','["Unghundsklass","Öppen klass","Segrarklass"]',false,92),
 ('drivande','Drivande hund','jakt','Rasklubb','[]',false,93),
 ('stallande','Ställande och skällande hund','jakt','Rasklubb','[]',false,94),
 ('vallning','Vallning','ovrigt','SVaK m.fl.','["Anlagstest","Klass 1","Klass 2","Klass 3"]',false,100),
 ('drag','Drag','ovrigt','SBK/draghundsport','[]',false,110),
 ('trick','Trick','ovrigt',null,'[]',false,120),
 ('fysisk','Fysisk träning','ovrigt',null,'[]',false,130),
 ('beteende','Beteendeträning','vardag',null,'[]',false,15)
on conflict (id) do nothing;

-- Hjälp: levels som jsonb
create or replace function public._lv(variadic t text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('nr', i, 'text', t[i]) order by i) from generate_subscripts(t,1) i;
$$;

insert into public.behaviors (discipline_id, name, description, technique, levels, sort) values
-- Vardag
('vardag','Kontakt och namn','Hunden tittar på föraren när namnet sägs.','Fånga, markör',
  public._lv('Inomhus utan störning','Inomhus med lätt störning','Trädgård eller gård','Promenad, lugn miljö','Promenad med andra hundar på avstånd','Ny plats med mycket störning'),10),
('vardag','Inkallning','Hunden kommer direkt till föraren på signal.','Lek, hög belöning, visselpipa',
  public._lv('Inomhus 2 meter','Inomhus mellan rum','Ute i lång lina 5 meter','Lång lina 15 meter med lätt störning','Lös i känd hage','Lös med vilt eller hundar i närheten'),20),
('vardag','Koppelgång','Slakt koppel vid sidan.','Förstärk rätt position, stanna vid drag',
  public._lv('Inomhus några steg','Gården 20 meter','Lugn väg 100 meter','Vanlig promenad','Möte med människor','Möte med hundar och vilt'),30),
('vardag','Sitt och ligg kvar','Hunden stannar i position tills släppsignal.','Tre D: ett i taget',
  public._lv('5 sekunder, föraren nära','15 sekunder, 1 steg bort','30 sekunder, 3 meter','1 minut, 5 meter','Föraren går runt hunden','Föraren ur sikte 30 sekunder'),40),
('vardag','Lämna och byt','Hunden släpper föremål eller låter bli mat på signal.','Byten, alltid något bättre tillbaka',
  public._lv('Byt låg värde mot godis','Byt leksak mot godis','Lämna godis på golvet','Lämna mat på promenad','Lämna vilt eller kadaver'),50),
('vardag','Lugn på filt','Hunden lägger sig och slappnar av på en filt.','Fånga, låg belöningstakt',
  public._lv('1 minut hemma','5 minuter hemma','10 minuter hemma med rörelse','På café eller klubben 10 minuter','30 minuter i ny miljö'),60),
('vardag','Ensamträning','Hunden är lugn ensam hemma.','Mycket gradvis, filma',
  public._lv('Föraren i annat rum 1 minut','Ytterdörr stängd 1 minut','5 minuter','15 minuter','1 timme','3 timmar'),70),
('vardag','Hanteringsträning','Klor, öron, tänder och kropp med frivillighet.','Kooperativ hantering, startsignal',
  public._lv('Beröring tass 1 sekund','Hålla tass, titta i öra','Klippa en klo','Titta i munnen','Främmande person hanterar','Veterinärbesök utan behandling'),80),
('vardag','Socialisering','Positiva möten med nya saker.','Låt hunden välja, avbryt i tid',
  public._lv('Nya ljud på låg nivå','Nya underlag','Nya människor på avstånd','Andra hundar lugnt','Trafik och stad','Bil och transport'),90),

-- Beteendeträning
('beteende','Titta på det (reaktivitet)','Hunden ser triggern och vänder tillbaka till föraren.','Motbetingning, avstånd under tröskeln',
  public._lv('Trigger på 50 meter','30 meter','20 meter','10 meter','Möte på 5 meter','Möte på smal väg'),10),
('beteende','Ljudträning','Hunden förblir lugn vid skott, fyrverkerier eller smällar.','Desensibilisering, låg volym',
  public._lv('Inspelat ljud mycket lågt','Låg volym under mat','Normal volym inomhus','Startpistol på 100 meter','Skott på 50 meter','Skott nära'),20),

-- Lydnad
('lydnad','Linförighet','Följ i rätt position med koppel.','Formning, belöningsplacering',
  public._lv('Position stillastående','3 steg','Rakt 20 meter','Vändningar','Tempoväxlingar','Komplett mönster med störning'),10),
('lydnad','Fritt följ','Följ utan koppel med kontakt.','Formning, target, belöningsplacering',
  public._lv('Position och kontakt 2 sekunder','10 steg rakt','Höger och vänstervändningar','Helomvändningar','Tempo och halt','Hela momentet med störning'),20),
('lydnad','Inkallning med ställande','Hunden kallas in och stoppas på signal.','Kedja baklänges',
  public._lv('Inkallning till fot','Stopp i stå nära','Stopp på 5 meter','Stopp i full fart','Hela momentet'),30),
('lydnad','Apportering','Hämta och avlämna apportbock.','Formning, kedja baklänges',
  public._lv('Gripa bock i handen','Hålla 3 sekunder','Bära 2 steg','Hämta från marken','Hämta kastad bock','Metall och trä, fritt följ hem'),40),
('lydnad','Fjärrdirigering','Positionsbyten på avstånd.','Target, platta',
  public._lv('Sitt ligg nära','Alla positioner nära','2 meter','5 meter','10 meter med störning'),50),
('lydnad','Hopp över hinder','Hopp på signal och tillbaka.','Lockning, sedan signal',
  public._lv('Låg ribba nära','Full höjd nära','Sänd 3 meter','Hopp med apport'),60),
('lydnad','Rutan','Gå fram till och lägga sig i en markerad ruta.','Target, platta i rutan',
  public._lv('Gå till platta 3 meter','Platta i ruta 10 meter','Utan platta','Full distans','Med dirigering från kon'),70),
('lydnad','Platsliggning i grupp','Ligga kvar med andra hundar.','Duration, distraktion',
  public._lv('1 minut ensam','1 minut med en hund','2 minuter, föraren 10 meter','Föraren ur sikte','Med störningar'),80),

-- Rallylydnad
('rallylydnad','Skyltar nybörjarklass','Grundskyltar: sitt, ligg, vändningar, cirklar.','Kort sekvens, belöna mellan',
  public._lv('Enskild skylt','3 skyltar','Halv bana','Hel bana med belöning','Hel bana utan belöning'),10),
('rallylydnad','Skyltar fortsättning och avancerad','Hopp, backa, sidförflyttning, frestelser.','Dela upp, kedja',
  public._lv('Enskild skylt','Frestelse med hög belöning','5 skyltar','Hel bana','Hel bana ny plats'),20),

-- Agility
('agility','Slalom','12 pinnar, ingång från vänster.','Kanaler eller 2x2',
  public._lv('2 pinnar','4 pinnar','6 pinnar raka','12 pinnar','Svåra ingångar','Med förare på avstånd'),10),
('agility','Kontaktfält','Stopp eller springande kontakt.','Target, formning',
  public._lv('Target på planka','Låg planka','Balansbom','A hinder','Gungbräda','I bana i fart'),20),
('agility','Hopp och handling','Hopp, framförbyten, bakombyten.','Grid, sekvenser',
  public._lv('Ett hinder','Två hinder i linje','Vinklar','Förarbyten','Sekvens 6 hinder','Hel bana'),30),

-- Hoopers
('hoopers','Bågar och dirigering','Hunden tar bågar och tunnlar från dirigeringsområdet.','Target, avstånd gradvis',
  public._lv('Båge nära','Tre bågar i linje','Svängar','Tunnel och tunna','Dirigering 5 meter','Hel bana från området'),10),

-- Nose work
('nosework','Doftinlärning','Hunden kopplar doften (eukalyptus) till belöning.','Parning i låda',
  public._lv('Doft i öppen låda','Doft bland 3 lådor','Bland 6 lådor','Bland lådor med störning','Markering stabil 3 sekunder'),10),
('nosework','Behållare','Sök bland lådor och väskor.','Gradvis svårare placering',
  public._lv('6 lådor','12 lådor','Väskor och blandat','Med matstörning','Två gömmor','Blankt sök'),20),
('nosework','Inomhus','Sök i rum.','Lågt och synligt först',
  public._lv('Ett rum lågt','Ett rum högt','Flera rum','Två gömmor','Med störning','Tomt rum'),30),
('nosework','Utomhus','Sök på yta utomhus.','Vind och tid',
  public._lv('Liten yta, medvind','Liten yta, motvind','Stor yta','Höga gömmor','Två gömmor'),40),
('nosework','Fordon','Sök runt bilar.','Lågt på hjul först',
  public._lv('Ett fordon, hjul','Ett fordon, valfri plats','Två fordon','Tre fordon','Gömma högt'),50),
('nosework','Lagerblad och lavendel','Nya dofter för NW2 och NW3.','Parning som med eukalyptus',
  public._lv('Lagerblad i låda','Lagerblad i sök','Lavendel i låda','Lavendel i sök','Blandade dofter'),60),

-- Bruks spår
('bruks_spar','Spårupptag och spårning','Följa en människas spår i sele och lina.','Godis i fotsteg, minska gradvis',
  public._lv('Rakt 50 meter, 10 minuter gammalt','100 meter, en vinkel, 30 minuter','300 meter, 1 timme','600 meter, 2 timmar','1 000 meter, 2 timmar','1 200 meter med korsande spår'),10),
('bruks_spar','Markera apporter','Hunden markerar föremål på spåret.','Separat inlärning, sedan på spår',
  public._lv('Markera på öppen yta','Markera i gräs','Pinne på kort spår','Flera pinnar','Små föremål i skog'),20),

-- Bruks sök
('bruks_sok','Figurantsök','Hitta figuranter i skog och markera.','Korta slag, hög belöning',
  public._lv('Synlig figurant 10 meter','Gömd figurant 20 meter','Slag 50 meter','Flera figuranter','Hel ruta'),10),
('bruks_sok','Markering (rulle eller skall)','Rullapport eller skall hos figuranten.','Kedja baklänges',
  public._lv('Ta rulle','Bära rulle till förare','Ta rulle vid figurant','Hel markering','Påvisning'),20),

-- Rapport
('bruks_rapport','Rapportföring','Springa mellan två förare.','Kort sträcka, välkända personer',
  public._lv('50 meter synligt','200 meter','500 meter','800 meter','1 100 meter med skott'),10),

-- Patrull
('bruks_patrull','Patrullering och markering','Markera figurant på avstånd under patrull.','Vind, belöning från förare',
  public._lv('Figurant 20 meter i vind','50 meter','Flera figuranter','Med spårupptag','Hel stig'),10),

-- Skydd
('bruks_skydd','Skyddsarbete','Grundgrepp, ståndskall, släpp. Licens krävs.','Under ledning av utbildad figurant',
  public._lv('Grepp på bitkudde','Ståndskall','Släpp på signal','Transport','Modprov','Hela programmet'),10),

-- Bruks lydnadsdel och uppletande
('bruks_lydnad','Uppletande av föremål','Söka och apportera föremål i ruta.','Kort sök, hög belöning',
  public._lv('Ett föremål synligt','Ett föremål gömt','Tre föremål','Ruta 30 meter','Små föremål och tid'),10),
('bruks_lydnad','Platsliggande med skott','Ligga kvar med skott.','Ljudträning först',
  public._lv('Ligga 2 minuter','Föraren 20 meter','Ett skott','Två skott, föraren ur sikte'),20),
('bruks_lydnad','Krypande','Krypa vid föraren.','Lockning, formning',
  public._lv('Kryp 1 meter','Kryp 5 meter','Kryp 10 meter','Med avbrott'),30),

-- IGP
('igp','IGP spår','Noggrant spår med nosen i spårkärnan.','Godis i varje steg, minska',
  public._lv('Rakt 50 steg','Vinklar','Föremål','IGP1 längd','IGP2','IGP3 med korsande spår'),10),
('igp','IGP lydnad','Fritt följ, positioner under gång, apporter, sänd framåt.','Formning och kedjor',
  public._lv('Grundpositioner','Fritt följ','Positioner under gång','Apporter','Sänd framåt','Hela programmet'),20),
('igp','IGP skydd','Revir, ståndskall, bevakning. Licens krävs.','Under ledning av figurant',
  public._lv('Grepp','Ståndskall','Släpp','Revir','Hela programmet'),30),

-- Specialsök
('specialsok','Doftmarkering','Finna och markera en bestämd doft.','Parning, passiv markering',
  public._lv('Doft i låda','Bland lådor','I rum','I fordon','Flera dofter'),10),

-- Viltspår
('viltspar','Blodspår','Följa blodspår till klöv eller skinn vid spårslut.','Gradvis längre, äldre, svagare blod',
  public._lv('100 meter, 1 timme, mycket blod','300 meter, 2 timmar','600 meter, 2 timmar, 2 dl (anlagsklass)','4 vinklar','Natt gammalt, 12 timmar','Öppen klass med bloduppehåll'),10),
('viltspar','Spårslut och markering','Hunden stannar vid klöv eller skinn.','Hög belöning vid slutet',
  public._lv('Klöv synlig','Klöv i gräs','Skinn i skog','Visa föraren'),20),

-- Apportering
('apportering','Lugn på passet','Sitta still medan dummy kastas och skott.','Belöna lugn, ibland ingen apport',
  public._lv('Sitt med fallande dummy','Med skott på avstånd','Flera kast, hämta ett','Med annan hund som apporterar','Jaktlik situation'),10),
('apportering','Markering','Minnas och hämta markerad dummy.','Kort först, svårare terräng',
  public._lv('Kort i gräs','30 meter','60 meter','Dubbelmarkering','Över hinder eller vatten'),20),
('apportering','Dirigering','Stopp på visselpipa och dirigering till blind.','Baseball, linjer',
  public._lv('Linje 10 meter','Stopp på pipa','Höger och vänster','Blind 50 meter','Blind över vatten'),30),
('apportering','Avlämning i hand','Sitta och avlämna mjukt.','Kedja baklänges',
  public._lv('Hålla dummy','Avlämna sittande','Med vilt','Med kallt vilt'),40),
('apportering','Vattenarbete','Simma ut och hämta.','Grunt först',
  public._lv('Grunt vatten','Kort sim','Längre sim','Markering över vatten','Dirigering i vatten'),50),

-- Fågelhund
('fagelhund','Sök','Revir och fart i terrängen.','Uthållighet, vind',
  public._lv('Kort släpp','Revir i öppen terräng','Med vindarbete','Fjäll eller skog'),10),
('fagelhund','Stånd och resning','Stå för fågel och resa på order.','Stoppa på pipa, kontrollerad fågel',
  public._lv('Stopp på pipa','Stånd på duva i hägn','Resa på order','Lugn i flog och skott'),20),

-- Drivande och ställande
('drivande','Drev och lydnad efter drev','Upptag, drev, inkallning efter drev.','GPS, gradvis',
  public._lv('Viltintresse','Upptag','Drev 15 minuter','Inkallning efter drev'),10),
('stallande','Ställa vilt','Hålla stånd med skall.','Jaktträning med erfaren hund',
  public._lv('Viltintresse','Kort stånd','Stånd 10 minuter','Långt stånd'),10),

-- Vallning
('vallning','Utgång, lyft och hämtning','Runda djuren och ta dem till föraren.','Liten flock, lugna djur',
  public._lv('Lugn i närheten av djuren','Balans','Liten utgång','Lyft och hämtning','Lång utgång'),10),
('vallning','Drivning och fållning','Driva bort från föraren och in i fålla.','Steg för steg',
  public._lv('Gå bakom djuren','Driva kort','Driva i linje','Fållning','Delning'),20),

-- Drag
('drag','Draglust och riktningar','Dra i sele, höger, vänster, stopp.','Kort sträcka, gärna efter en annan hund',
  public._lv('Gå i sele','Dra kort','Höger och vänster','Stopp','Längre sträckor'),10),

-- Trick
('trick','Snurr, buga, tass','Grundtrick.','Lockning, formning',
  public._lv('Med lock','Med handtecken','Med ord','På avstånd'),10),

-- Fysisk
('fysisk','Uppvärmning','Lugn gång, trav, stretchande rörelser.','Före fartfyllda pass',
  public._lv('5 minuter','10 minuter med övningar'),10),
('fysisk','Balans och styrka','Balansdyna, cavaletti, bakdel.','Kort, korrekt utförande',
  public._lv('Stå på dyna','Positioner på dyna','Cavaletti låg','Bakdelsmedvetenhet','Kombinerat program'),20),
('fysisk','Kondition','Trav, sim, drag.','Bygg gradvis',
  public._lv('20 minuter trav','40 minuter','Simning','Längre pass'),30);

drop function public._lv(text[]);
