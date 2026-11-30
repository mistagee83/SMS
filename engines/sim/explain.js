// „Miért?” (SPEC 6.7): plain Hungarian sentences built from a day's factors, by template, without AI.
// Each item: { tone: 'good' | 'bad' | 'info', key, text }. The AI debrief (SPEC 7.2) gets the same factors.
import { MODEL, OBJECTIVES } from './defaults.js';
import { int, pct, dec } from './format.js';

const percentMore = (f) => Math.round((f - 1) * 100);

/** Sentences for one ad set row (from simulateDay). market and campaign give the context. */
export function explainAdset(row, { market, campaign } = {}) {
  const f = row.factors;
  const out = [];
  const add = (tone, key, text) => out.push({ tone, key, text });

  if (!row.impressions) {
    if (f.accountScaled) add('bad', 'account-empty', 'A hirdetési fiók kerete elfogyott, ma nem futott hirdetés.');
    else add('info', 'no-delivery', 'Ma nem volt megjelenítés: a hirdetéssorozatnak nincs kerete, vagy nincs bekapcsolt hirdetése.');
    return out;
  }

  // Audience size
  if (f.N < MODEL.scarcityThreshold) {
    add('bad', 'narrow', `A közönséged ${int(f.N)} fő. Ez szűk, ezért a CPM ${percentMore(f.cpmParts?.scarcity ?? 1)}%-kal drágább.`);
  } else {
    add('info', 'size', `A közönséged ${int(f.N)} fő.`);
  }

  // Fit
  if (f.F < 0.35) add('bad', 'fit-low', `A közönség kevéssé illik a termékhez (illeszkedés: ${pct(f.F, 0)}). Kevesebben kattintanak és vásárolnak.`);
  else if (f.F >= 0.65) add('good', 'fit-high', `A közönség jól illik a termékhez (illeszkedés: ${pct(f.F, 0)}).`);
  if (f.audience?.regionFit != null && f.audience.regionFit < 0.5 && f.audience.kind !== 'lookalike') {
    add('bad', 'region', 'A célzott terület nagy része kívül esik azon, ahol a vásárlóid élnek.');
  }
  if (f.audience?.advantage) add('info', 'advantage-audience', 'Az Advantage+ közönség a megadottnál szélesebb körben is szállít, a termékhez illőbb emberek felé.');

  // Creative
  if (f.Qavg < 0.4) add('bad', 'creative-low', `A hirdetés gyenge (minőség: ${pct(f.Qavg, 0)}). Drágább a megjelenítés, és kevesebben kattintanak.`);
  else if (f.Qavg >= 0.7) add('good', 'creative-high', `A hirdetés erős (minőség: ${pct(f.Qavg, 0)}). Olcsóbb a megjelenítés, és többen kattintanak.`);
  if (f.misfitShare > 0.2) add('bad', 'misfit', `A megjelenítések ${pct(f.misfitShare, 0)}-a olyan elhelyezésre ment, amelyhez a hirdetés formátuma nem illik.`);

  // Learning
  if (f.restarted) add('bad', 'restart', f.budgetJump
    ? 'A költségkeret több mint 20%-kal változott, ezért a hirdetéssorozat újra tanulási szakaszba került.'
    : 'Lényeges módosítás miatt a hirdetéssorozat újra tanulási szakaszba került.');
  if (f.learningAfter === 'learning') add('info', 'learning', `Tanulási szakasz: a megjelenítés ${percentMore(MODEL.learning.factor)}%-kal drágább, amíg a rendszer meg nem tanulja, kinek érdemes mutatni.`);
  if (f.learningAfter === 'limited') add('bad', 'limited', `Korlátozott tanulás: 7 nap alatt sem jött össze ${MODEL.learning.events} eredmény. A megjelenítés ${percentMore(MODEL.learning.limitedFactor)}%-kal drágább marad. Nagyobb keret vagy szélesebb közönség segít.`);
  if (f.learning === 'learning' && f.learningAfter === 'active') add('good', 'learned', 'A tanulási szakasz ma lezárult.');

  // Fatigue
  if (f.fatigue < 0.95) add('bad', 'fatigue', `A gyakoriság ${dec(f.frequency)}: ugyanazok sokszor látják a hirdetést, a kattintási arány ${Math.round((1 - f.fatigue) * 100)}%-kal romlott. Új kreatív vagy új közönség segít.`);

  // Budget
  if (f.capped) add('bad', 'capped', `A közönség ennyi pénzhez túl kicsi: naponta legfeljebb ${int(f.cap)} megjelenítés fér bele, a keret egy része elköltetlen maradt.`);
  if (f.accountScaled) add('bad', 'account', 'A hirdetési fiók kerete fogy: a mai költést le kellett csökkenteni.');

  // Season, objective
  if (f.season > 1.05) add('info', 'season', `Erős szezon: a verseny miatt a CPM ${percentMore(f.season)}%-kal magasabb.`);
  if (f.season < 0.95) add('good', 'season-low', `Csendes időszak: a CPM ${Math.round((1 - f.season) * 100)}%-kal alacsonyabb.`);
  if (f.objectiveMatchesTask === false && campaign && market?.goal) {
    add('bad', 'objective', `A kampánycél (${OBJECTIVES[campaign.objective]?.label}) nem a feladat céljára (${OBJECTIVES[market.goal]?.label}) optimalizál, ezért abból kevesebb eredmény lesz.`);
  }
  return out;
}
