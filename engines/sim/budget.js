// Budgets (SPEC 4.2, 6.6): ad set daily or lifetime budgets, Advantage+ campaign budget split, A/B split.

/** Today's planned spend of an ad set. Lifetime budgets spread what is left evenly over the days left. */
export function adsetDailyBudget(adset, day, spentSoFar = 0) {
  const b = adset.budget ?? {};
  if (b.type === 'lifetime') {
    const end = adset.end ?? day;
    const daysLeft = Math.max(1, end - day + 1);
    return Math.max(0, (b.amount - spentSoFar) / daysLeft);
  }
  return Math.max(0, b.amount ?? 0);
}

/**
 * Advantage+ campaign budget (SPEC 6.6): split by the inverse of each ad set's previous-day cost per result;
 * equal on the first day. An ad set with spend but no result counts as twice its spend per result, so it
 * still gets a little budget to recover.
 * prev: { [adsetId]: { spend, results } } for yesterday.
 */
export function splitCampaignBudget(amount, adsetIds, prev = {}) {
  if (!adsetIds.length) return {};
  const known = adsetIds.every((id) => prev[id] && prev[id].spend > 0);
  if (!known) return Object.fromEntries(adsetIds.map((id) => [id, amount / adsetIds.length]));
  const w = adsetIds.map((id) => {
    const { spend, results } = prev[id];
    const cpr = results > 0 ? spend / results : spend * 2;
    return 1 / Math.max(cpr, 1e-9);
  });
  const total = w.reduce((s, x) => s + x, 0);
  return Object.fromEntries(adsetIds.map((id, i) => [id, (amount * w[i]) / total]));
}

/** A/B test (SPEC 6.6): the campaign budget halves exactly, whatever the results. */
export function splitAbBudget(amount, adsetIds) {
  return Object.fromEntries(adsetIds.map((id) => [id, amount / adsetIds.length]));
}

/** Scales planned spends down so their sum fits the account's remaining budget. */
export function fitToAccount(planned, budgetLeft) {
  const total = Object.values(planned).reduce((s, x) => s + x, 0);
  if (budgetLeft == null || total <= budgetLeft) return { planned, scaled: false };
  const k = total > 0 ? Math.max(0, budgetLeft) / total : 0;
  return { planned: Object.fromEntries(Object.entries(planned).map(([id, x]) => [id, x * k])), scaled: true };
}
