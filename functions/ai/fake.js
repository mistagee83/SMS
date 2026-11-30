// Fake AI for the emulator without a key: deterministic, plausible answers from simple text features,
// so every flow can be clicked through locally for free. Never used in production.
import { createHash } from 'node:crypto';

const h = (s) => parseInt(createHash('sha1').update(String(s)).digest('hex').slice(0, 8), 16);

function scoresFor(text, headline) {
  const t = `${text ?? ''} ${headline ?? ''}`;
  const len = t.trim().length;
  const base = len < 20 ? 3 : len < 60 ? 5 : len < 220 ? 7 : 6;
  const hook = base + (/[?!]|\d/.test(t) ? 1 : 0);
  const offer = base + (/(akció|kedvezmény|ingyen|%|ft|rendel)/i.test(t) ? 2 : -1);
  const s = (v, r) => ({ score: Math.max(0, Math.min(10, v)), reason: r });
  return {
    hook: s(hook, 'Próba-értékelés: az első mondat ennyire ragadja meg a figyelmet.'),
    clarity: s(base, 'Próba-értékelés: ennyire könnyű megérteni, miről szól.'),
    offer: s(offer, 'Próba-értékelés: ennyire látszik, mit nyer a vásárló.'),
    cta_fit: s(base, 'Próba-értékelés: a gomb és a cél illeszkedése.'),
    audience_fit: s(base, 'Próba-értékelés: ennyire szól a célközönséghez.'),
    format_fit: s(base + 1, 'Próba-értékelés: a formátum és az elhelyezés illeszkedése.'),
  };
}


export function fake(task, input) {
  switch (task) {
    case 'creative': {
      const bad = /(túlsúly|garantált|100% biztos|cigi|fegyver)/i.test(`${input.text} ${input.headline}`);
      return {
        review: bad ? { approved: false, policy_id: /túlsúly/i.test(input.text) ? 'personal-attributes' : 'misleading-claims', reason: 'Próba-felülvizsgálat: a szöveg sérti a hirdetési szabályokat.' }
          : { approved: true, policy_id: null, reason: 'Próba-felülvizsgálat: rendben.' },
        scores: scoresFor(input.text, input.headline),
      };
    }
    case 'post': return { scores: scoresFor(input.text, '') };
    case 'debrief': return {
      summary: 'Próba-értékelés: a kampány lefutott, az eredményeket a számok alapján érdemes átnézni.',
      strengths: [{ text: 'Közzétetted a kampányt, és végigvitted a napokat.' }],
      improvements: [{ problem: 'A tanulási szakaszból nehezen jutott ki.', step: 'Ne módosítsd naponta a keretet.' }],
      restart: 'Próba-javaslat: kezdj szélesebb közönséggel.',
    };
    case 'comments': {
      const texts = { question: 'Meddig vagytok nyitva szombaton?', praise: 'Isteni volt a kakaós csiga!', complaint: 'Tegnap már nem volt kenyér délután.', purchase_intent: 'Lehet előre rendelni tortát?', troll: 'Bezzeg régen jobb volt.' };
      return { items: (input.slots ?? []).map((s, i) => ({ slot: i, text: `${texts[s.intent]} (próba)` })) };
    }
    case 'reply': {
      const t = String(input.reply ?? '');
      const polite = /(köszön|szia|kedves|sajnál|örül)/i.test(t);
      return { tone: polite ? 8 : 5, helpfulness: t.length > 40 ? 8 : 4, feedback: polite ? 'Próba-értékelés: udvarias válasz.' : 'Próba-értékelés: lehetne kedvesebb és konkrétabb.' };
    }
    case 'assignment': return input.fallback;
    default: throw new Error(`fake: unknown task ${task}`);
  }
}
