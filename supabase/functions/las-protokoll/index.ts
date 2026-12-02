// Läser ett fotograferat domar eller tävlingsprotokoll och returnerar strukturerade uppgifter.
// Kräver hemligheten ANTHROPIC_API_KEY i Supabase (Edge Functions, Secrets).
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json({ error: 'Skanning är inte aktiverad' });
  let body: { image?: string; discipline?: string; exercises?: { id: string; name: string }[] };
  try { body = await req.json(); } catch { return json({ error: 'Fel indata' }, 400); }
  if (!body.image || body.image.length > 8_000_000) return json({ error: 'Bild saknas eller är för stor' }, 400);

  const ex = (body.exercises || []).slice(0, 80).map(e => `${e.id}: ${e.name}`).join('\n');
  const prompt = `Bilden är ett svenskt protokoll från ett hundprov eller en hundtävling (till exempel bruksprov, lydnad, rallylydnad, viltspårprov, nosework, IGP, jaktprov eller utställning). Gren enligt användaren: ${body.discipline || 'okänd'}.
Läs av både tryckt text och handskrift. Svara ENDAST med ett JSON objekt med fälten:
{"kind": "tavling|prov|titel|utstallning|ovrigt", "event_name": string|null, "date": "YYYY-MM-DD"|null, "klass": string|null, "place": string|null, "judge": string|null,
 "points": number|null, "max_points": number|null, "placement": number|null, "outcome": string|null (t.ex. "Godkänd", "1:a pris", "Uppflyttad"),
 "moments": [{"name": string, "score": number|null (betyg eller poäng för momentet), "max": number|null (maxbetyg eller maxpoäng), "coef": number|null (koefficient om sådan finns), "comment": string|null (domarens kommentar på momentet, ordagrant men kort), "behavior_id": string|null}],
 "feedback": string|null (domarens sammanfattande kommentar), "uncertain": [string] (fält du inte kunde läsa säkert)}
Om protokollet har betyg 0 till 10 per moment: score = betyget, max = 10, coef = koefficienten. Gissa inte siffror du inte kan läsa, sätt null och nämn fältet i uncertain.
Koppla varje moment till en av hundens övningar om det tydligt passar, annars null. Övningar (id: namn):
${ex || 'inga'}`;

  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 60000);
  let r: Response;
  try { r = await fetch('https://api.anthropic.com/v1/messages', {
    signal: ctrl.signal, method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: Deno.env.get('PROTOKOLL_MODEL') || 'claude-sonnet-5-5',
      max_tokens: 1500,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: body.image } },
        { type: 'text', text: prompt },
      ] }],
    }),
  }); } catch (e) { console.log('fel', String(e)); return json({ error: 'AI tjänsten svarade inte i tid. Försök igen.' }); } finally { clearTimeout(timer); }
  if (!r.ok) { const t = await r.text(); console.log('anthropic', r.status, t.slice(0, 300));
    return json({ error: r.status === 401 ? 'API nyckeln fungerar inte' : r.status === 404 ? 'Fel modellnamn i inställningen' : 'AI tjänsten svarade ' + r.status }); }
  const out = await r.json();
  const text = (out.content || []).map((c: { text?: string }) => c.text || '').join('');
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return json({ error: 'Kunde inte tolka protokollet' });
  try {
    const data = JSON.parse(m[0]);
    const ids = new Set((body.exercises || []).map(e => e.id));
    for (const mo of data.moments || []) if (mo.behavior_id && !ids.has(mo.behavior_id)) mo.behavior_id = null;
    return json(data);
  } catch { return json({ error: 'Kunde inte tolka protokollet' }); }
});
