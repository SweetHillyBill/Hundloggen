# Hundloggen

Träningsapp för alla hundar och alla grenar: vardagslydnad, lydnad, rallylydnad, agility, hoopers, nose work, bruks (spår, sök, rapport, patrull, skydd), IGP, viltspår, jakt, vallning, drag med mera.

## Funktioner

- **Hundar** med belöningar, mentalitet (MH/BPH), mål och hälsologg.
- **Bibliotek** med grenar och övningar. Varje övning har en nivåstege. Egna övningar kan läggas till.
- **Pass**: logga varje försök som lyckat eller missat. Efter 5 försök föreslår appen nästa steg (5 av 5 höj, 4 stanna, 3 eller färre sänk) och sparar hundens nivå.
- **Spår** med längd, ålder, vinklar, apporter, blod, vind och GPS inspelning av både spårläggning och hund.
- **Planer**: period med fokusövningar och pass per vecka; appen kan lägga ut planerade pass.
- **Grupper**: chatt i realtid, gemensamma träffar med anmälan och hund, delade pass, inbjudningskoder.
- **Offline**: appen startar utan nät och pass som sparas utan täckning skickas när nätet är tillbaka.

## Teknik

- Statisk webbapp (HTML, CSS, JavaScript utan byggsteg) på GitHub Pages, installerbar som app i mobilen.
- Supabase (Postgres, inloggning, realtid) i Stockholm. All behörighet styrs av row level security i databasen.
- Registrering kräver inbjudningskod eller gruppkod.

## Databas

`supabase/001_schema.sql` (tabeller, funktioner, behörigheter) och `supabase/002_seed.sql` (grenar och övningar). Nycklar i `js/config.js` är publika nycklar; säkerheten ligger i databasens regler.
