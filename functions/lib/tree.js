// Builds the engine's campaign tree from the workspace's flat Firestore documents (SPEC 10.).
// Only published items take part in the simulation; drafts stay in the list but never deliver.

/**
 * campaigns, adsets, ads: arrays of { id, ...data } as read from Firestore.
 * Returns the engine shape: [{ id, name, objective, on, budget, abTest, adsets: [{ …, ads: [...] }] }].
 */
export function buildTree(campaigns, adsets, ads) {
  const pub = (x) => x.status === 'published';
  const adsBySet = new Map();
  for (const a of ads.filter(pub)) {
    if (!adsBySet.has(a.adsetId)) adsBySet.set(a.adsetId, []);
    adsBySet.get(a.adsetId).push({
      id: a.id, name: a.name, on: a.on !== false, format: a.format ?? 'image_square',
      q: typeof a.q === 'number' ? a.q : 0.5,
      creativeKey: a.creativeKey ?? `${a.id}|${a.format}|${a.primaryText ?? ''}|${a.headline ?? ''}|${a.media?.path ?? ''}`,
    });
  }
  const setsByCampaign = new Map();
  for (const s of adsets.filter(pub)) {
    if (!setsByCampaign.has(s.campaignId)) setsByCampaign.set(s.campaignId, []);
    setsByCampaign.get(s.campaignId).push({
      id: s.id, name: s.name, on: s.on !== false,
      budget: s.budget ?? null, start: s.start ?? null, end: s.end ?? null,
      optimization: s.optimization ?? null, location: s.location ?? 'website',
      targeting: s.targeting ?? {}, placements: s.placements ?? { advantage: true },
      ads: adsBySet.get(s.id) ?? [],
    });
  }
  return campaigns.filter(pub).map((c) => ({
    id: c.id, name: c.name, objective: c.objective, on: c.on !== false,
    budget: c.budget?.amount ? c.budget : null, abTest: Boolean(c.abTest),
    adsets: setsByCampaign.get(c.id) ?? [],
  }));
}

/** How many days to run: 1, 7, or to the end; never past the task's last day. */
export function stepsToRun(steps, simDay, days) {
  const left = Math.max(0, days - simDay);
  if (steps === 'end') return left;
  const n = Number(steps);
  return Math.min(left, Number.isInteger(n) && n > 0 ? n : 1);
}

/** Engine post type of a stored post (SPEC 5.1): stories and reels by their kind, feed posts by their format. */
export function postType(p) {
  if (p.kind === 'story') return 'story';
  if (p.kind === 'reels') return 'reels';
  return ['carousel', 'text'].includes(p.type) ? p.type : 'image';
}

/** The scheduled posts of one simulated day, in the engine's shape. */
export function postsForDay(posts, day) {
  return posts
    .filter((p) => p.status === 'scheduled' && p.day === day)
    .map((p) => ({ id: p.id, surface: p.surface === 'ig' ? 'ig' : 'fb', type: postType(p), hour: Number.isInteger(p.hour) ? p.hour : 12, q: typeof p.q === 'number' ? p.q : 0.5 }));
}
