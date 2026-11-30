// A/B test evaluation (SPEC 6.6): two-proportion z-test with a plain-language verdict.

/** Standard normal CDF (Abramowitz–Stegun 7.1.26 erf approximation, error < 1.5e-7). */
export function normalCdf(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/**
 * a, b: { name, successes, trials } (e.g. conversions out of clicks, or clicks out of impressions).
 * Returns { rateA, rateB, lift, z, confidence, verdict, winner, text }.
 */
export function compare(a, b) {
  const rateA = a.trials ? a.successes / a.trials : 0;
  const rateB = b.trials ? b.successes / b.trials : 0;
  const pooled = (a.successes + b.successes) / Math.max(1, a.trials + b.trials);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / Math.max(1, a.trials) + 1 / Math.max(1, b.trials)));
  const z = se > 0 ? (rateA - rateB) / se : 0;
  const confidence = 2 * normalCdf(Math.abs(z)) - 1; // two-sided
  const verdict = confidence >= 0.95 ? 'reliable' : confidence >= 0.8 ? 'likely' : 'undecided';
  const winner = verdict === 'undecided' ? null : (rateA >= rateB ? a.name : b.name);
  const better = rateA >= rateB ? a : b;
  const worse = better === a ? b : a;
  const lift = (better === a ? rateB : rateA) > 0 ? ((better === a ? rateA : rateB) / (better === a ? rateB : rateA)) - 1 : null;
  const pct = (x) => `${Math.round(x * 100)}%`;
  const text = verdict === 'undecided'
    ? `A két változat között nincs biztos különbség (megbízhatóság: ${pct(confidence)}). Több adat kell, vagy nagyobb különbség.`
    : `A(z) „${better.name}” jobb, mint a(z) „${worse.name}”${lift != null ? `: ${pct(lift)}-kal magasabb arány` : ''}. Megbízhatóság: ${pct(confidence)}${verdict === 'likely' ? ', ez még csak valószínű, nem biztos' : ''}.`;
  return { rateA, rateB, lift, z, confidence, verdict, winner, text };
}
