// AI functions (SPEC 7.): creative review and score on publish, post score, campaign debrief, simulated comments
// and messages, reply scoring, task generation. Every call: daily limit first, structured output, checked
// before storing; on failure a neutral fallback (Q = 0.5) that the UI shows as "not evaluated".
import { createHash } from 'node:crypto';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onDocumentWritten, onDocumentCreated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import { callJson, AiError } from './ai/client.js';
import { CREATIVE_SCHEMA, POST_SCHEMA, DEBRIEF_SCHEMA, COMMENTS_SCHEMA, REPLY_SCHEMA, checkScores, checkDebrief, checkComments, checkReply, commentSlots, SCORE_LABELS } from './ai/schemas.js';
import { PROMPT_VERSION, creativeRequest, postRequest, debriefRequest, commentsRequest, replyRequest, assignmentRequest } from './ai/prompts.js';
import { ASSIGNMENT_SCHEMA, toAssignment } from './ai/assignment.js';
import { reserveAi } from './ai/usage.js';
import { explainAdset, fmt, PLACEMENTS } from './engines/sim/index.js';

const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');
const db = () => getFirestore();
const key = () => { try { return ANTHROPIC_API_KEY.value(); } catch { return ''; } };
const sha = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex');
const refuse = (reason) => { throw new HttpsError('failed-precondition', reason, { reason }); };
const opts = { region: 'europe-west1', secrets: [ANTHROPIC_API_KEY], memory: '512MiB', timeoutSeconds: 120 };

async function context(wsId) {
  const ws = (await db().doc(`workspaces/${wsId}`).get()).data();
  if (!ws) return null;
  const assignment = (await db().doc(`assignments/${ws.assignmentId}`).get()).data() ?? {};
  return { ws, assignment, market: assignment.market ?? {}, company: assignment.company?.name ?? ws.page?.name ?? 'a vállalkozás', brief: assignment.brief ?? '' };
}
/** The workspace image as an inline image block (works in the emulator too; no public URL needed). */
async function imageBlock(path) {
  if (!path || !/^workspaces\/[^/]+\/media\//.test(path)) return null;
  try {
    const [buf] = await getStorage().bucket().file(path).download();
    if (buf.length > 4.5 * 1024 * 1024) return null;
    return { type: 'image', source: { type: 'base64', media_type: 'image/webp', data: buf.toString('base64') } };
  } catch (e) { logger.warn('image read failed', { path, message: e.message }); return null; }
}
const classOf = async (uid) => (uid ? (await db().doc(`students/${uid}`).get()).data()?.classId ?? null : null);

/* ---------- ads: review + score on publish (SPEC 4.4, 7.1, 7.3) ---------- */
export const onAdWritten = onDocumentWritten({ document: 'workspaces/{wsId}/ads/{adId}', ...opts }, async (event) => {
  const after = event.data?.after?.data();
  if (!after || after.status !== 'pending') return;
  const ref = event.data.after.ref;
  const ctx = await context(event.params.wsId);
  if (!ctx) return;
  const [campaign, adset] = await Promise.all([
    db().doc(`workspaces/${event.params.wsId}/campaigns/${after.campaignId}`).get().then((d) => d.data() ?? {}),
    db().doc(`workspaces/${event.params.wsId}/adsets/${after.adsetId}`).get().then((d) => d.data() ?? {}),
  ]);
  const withReview = ctx.assignment.options?.review !== false;
  const creative = {
    format: after.format, primaryText: after.primaryText ?? '', headline: after.headline ?? '', description: after.description ?? '',
    cta: after.cta ?? '', url: after.url ?? '', video: after.video ?? null, media: after.media?.path ?? null,
  };
  const placements = adset.placements?.advantage === false ? (adset.placements.list ?? []).map((p) => PLACEMENTS[p]?.label ?? p).join(', ') : 'Advantage+ (automatikus)';
  const hash = sha({ creative, objective: campaign.objective, placements, withReview, v: PROMPT_VERSION, task: ctx.assignment.title });

  let result = (await db().doc(`creativeScores/${hash}`).get()).data() ?? null;
  let note = null;
  if (!result) {
    if (!(await reserveAi(db(), after.by, await classOf(after.by)))) note = 'limit';
    else {
      try {
        const req = creativeRequest({ market: ctx.market, brief: ctx.brief, company: ctx.company, objective: campaign.objective, ad: creative, placements, withReview, image: await imageBlock(after.media?.path) });
        const out = await callJson({ task: 'creative', apiKey: key(), ...req, schema: CREATIVE_SCHEMA, effort: 'low', maxTokens: 3000, fakeInput: { text: creative.primaryText, headline: creative.headline } });
        result = checkScores(out, { withReview: true });
        await db().doc(`creativeScores/${hash}`).set({ ...result, promptVersion: PROMPT_VERSION, createdAt: FieldValue.serverTimestamp() });
      } catch (e) {
        logger.warn('creative AI failed', { reason: e.reason ?? e.message, detail: String(e.message).slice(0, 300) });
        note = e instanceof AiError ? e.reason : 'invalid';
      }
    }
  }
  const approved = !withReview || !result || result.review?.approved !== false;
  await ref.update({
    status: approved ? 'published' : 'rejected',
    q: result?.q ?? (typeof after.q === 'number' ? after.q : 0.5),
    qDetail: result?.detail ?? after.qDetail ?? null,
    review: {
      status: approved ? 'approved' : 'rejected', policyId: result?.review?.policyId ?? null,
      reason: !withReview ? 'A tanár ennél a feladatnál kikapcsolta a felülvizsgálatot.' : result?.review?.reason ?? '',
      note, at: FieldValue.serverTimestamp(),
    },
  });
});

/* ---------- posts: score when scheduled (SPEC 7.1) ---------- */
export const onPostWritten = onDocumentWritten({ document: 'workspaces/{wsId}/posts/{postId}', ...opts }, async (event) => {
  const after = event.data?.after?.data();
  if (!after || after.status !== 'scheduled') return;
  const content = { surface: after.surface, kind: after.kind, type: after.type, text: after.text ?? '', hashtags: after.hashtags ?? '', time: after.time, video: after.video ?? null, media: after.media?.[0]?.path ?? null };
  const ctx = await context(event.params.wsId);
  if (!ctx) return;
  const hash = sha({ content, v: PROMPT_VERSION, task: ctx.assignment.title });
  if (after.scoredHash === hash) return;
  let result = (await db().doc(`creativeScores/${hash}`).get()).data() ?? null;
  let note = null;
  if (!result) {
    if (!(await reserveAi(db(), after.by, await classOf(after.by)))) note = 'limit';
    else {
      try {
        const req = postRequest({ market: ctx.market, brief: ctx.brief, company: ctx.company, post: content, image: await imageBlock(after.media?.[0]?.path) });
        const out = await callJson({ task: 'post', apiKey: key(), ...req, schema: POST_SCHEMA, effort: 'low', maxTokens: 2500, fakeInput: { text: content.text } });
        result = checkScores(out, { withReview: false });
        await db().doc(`creativeScores/${hash}`).set({ ...result, promptVersion: PROMPT_VERSION, createdAt: FieldValue.serverTimestamp() });
      } catch (e) { logger.warn('post AI failed', { reason: e.reason ?? e.message }); note = e instanceof AiError ? e.reason : 'invalid'; }
    }
  }
  // The student may have published or deleted it meanwhile: only touch a still-scheduled post.
  await db().runTransaction(async (tx) => {
    const cur = await tx.get(event.data.after.ref);
    if (!cur.exists || cur.data().status !== 'scheduled') return;
    tx.update(event.data.after.ref, { q: result?.q ?? 0.5, qDetail: result?.detail ?? null, qNote: note, scoredHash: hash });
  });
});

/* ---------- debrief (SPEC 7.2) ---------- */
export const debrief = onCall(opts, async (req) => {
  const uid = req.auth?.uid;
  if (!uid || req.auth.token.role !== 'student') refuse('not-allowed');
  const wsId = String(req.data?.workspaceId ?? ''), campaignId = String(req.data?.campaignId ?? '');
  const ctx = await context(wsId);
  if (!ctx || !(ctx.ws.memberUids ?? []).includes(uid)) refuse('not-allowed');
  const base = db().doc(`workspaces/${wsId}`);
  const campaign = (await base.collection('campaigns').doc(campaignId).get()).data();
  if (!campaign) refuse('not-found');
  const days = (await base.collection('days').orderBy('day').get()).docs.map((d) => d.data());
  const rows = days.flatMap((d) => d.rows.campaigns.filter((r) => r.id === campaignId).map((r) => ({ ...r, date: d.date })));
  if (!rows.length) refuse('no-data');
  if (!(await reserveAi(db(), uid, req.auth.token.classId ?? null))) refuse('ai-limit');

  const t = rows.reduce((a, r) => { for (const k of ['spend', 'impressions', 'reach', 'clicks', 'purchases', 'leads', 'engagements', 'revenue', 'result']) a[k] = (a[k] ?? 0) + (r[k] ?? 0); return a; }, {});
  const last = days[days.length - 1];
  const sets = last.rows.adsets.filter((r) => r.campaignId === campaignId);
  const adsets = (await base.collection('adsets').where('campaignId', '==', campaignId).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const ads = (await base.collection('ads').where('campaignId', '==', campaignId).get()).docs.map((d) => d.data());
  const facts = [
    `Task: ${ctx.assignment.title ?? ''}. ${ctx.brief} Task goal: ${ctx.market.goal}. Budget of the task: ${fmt.int(ctx.assignment.budget ?? 0)} Ft over ${ctx.assignment.days} days.`,
    `Campaign "${campaign.name}", objective ${campaign.objective}${campaign.budget?.amount ? `, Advantage+ campaign budget ${fmt.int(campaign.budget.amount)} Ft/day` : ''}${campaign.abTest ? ', A/B test' : ''}.`,
    `Totals over ${rows.length} days: spend ${fmt.int(t.spend)} Ft, impressions ${fmt.int(t.impressions)}, reach ${fmt.int(t.reach)}, link clicks ${fmt.int(t.clicks)}, purchases ${fmt.int(t.purchases)}, leads ${fmt.int(t.leads)}, interactions ${fmt.int(t.engagements)}, revenue ${fmt.int(t.revenue)} Ft, results ${fmt.int(t.result)}.`,
    `Derived: CPM ${t.impressions ? fmt.int(t.spend / t.impressions * 1000) : '-'} Ft, CTR ${t.impressions ? fmt.pct(t.clicks / t.impressions) : '-'}, CPC ${t.clicks ? fmt.int(t.spend / t.clicks) : '-'} Ft, cost per result ${t.result ? fmt.int(t.spend / t.result) : '-'} Ft, ROAS ${t.spend ? fmt.dec(t.revenue / t.spend, 2) : '-'}.`,
    ...adsets.map((s) => `Ad set "${s.name}": budget ${s.budget?.amount ? `${fmt.int(s.budget.amount)} Ft (${s.budget.type})` : 'campaign'}, targeting ${JSON.stringify(s.targeting)}, placements ${s.placements?.advantage === false ? (s.placements.list ?? []).join(', ') : 'Advantage+'}, optimisation ${s.optimization ?? 'default'}.`),
    ...sets.map((r) => `Latest day (${last.date}) for "${r.name}": audience size ${fmt.int(r.factors.N)}, fit ${fmt.pct(r.factors.F, 0)}, average creative quality ${fmt.pct(r.factors.Qavg, 0)}, learning status ${r.status}, frequency ${fmt.dec(r.frequency)}, CPM ${fmt.int(r.factors.cpm)} Ft. Simulator explanations: ${explainAdset(r, { market: ctx.market, campaign }).map((e) => e.text).join(' ')}`),
    ...ads.map((a) => `Ad "${a.name}": quality ${a.q != null ? fmt.pct(a.q, 0) : 'not evaluated'}${a.qDetail ? ` (${Object.entries(a.qDetail).map(([k, v]) => `${SCORE_LABELS[k] ?? k} ${v.score}/10`).join(', ')})` : ''}, review ${a.review?.status ?? '-'}.`),
    `Daily cost per result: ${rows.map((r) => `${r.date} ${r.result ? fmt.int(r.spend / r.result) : '-'} Ft`).join('; ')}.`,
  ].join('\n');

  const req1 = debriefRequest({ facts });
  let result = null;
  for (let attempt = 0; attempt < 2 && !result; attempt++) {
    try {
      const out = await callJson({ task: 'debrief', apiKey: key(), ...req1, schema: DEBRIEF_SCHEMA, effort: 'medium', maxTokens: 6000 });
      result = checkDebrief(out, facts);
    } catch (e) {
      logger.warn('debrief failed', { reason: e.reason ?? e.message, bad: e.bad });
      if (e instanceof AiError && e.reason !== 'bad-json') refuse('ai-unavailable');
    }
  }
  if (!result) refuse('ai-unavailable');
  const doc = { ...result, campaignId, simDay: ctx.ws.simDay ?? 0, promptVersion: PROMPT_VERSION, createdAt: FieldValue.serverTimestamp() };
  await base.collection('debriefs').doc(campaignId).set(doc);
  return { ok: true };
});

/* ---------- comments and messages after each day (SPEC 7.4) ---------- */
export const onDayCreated = onDocumentCreated({ document: 'workspaces/{wsId}/days/{date}', ...opts }, async (event) => {
  const day = event.data?.data();
  if (!day) return;
  const wsId = event.params.wsId;
  const ctx = await context(wsId);
  if (!ctx) return;
  const base = db().doc(`workspaces/${wsId}`);
  const targets = [];
  for (const p of day.organic?.posts ?? []) {
    if (p.engagements < 3) continue;
    const post = (await base.collection('posts').doc(p.id).get()).data();
    if (post) targets.push({ kind: 'post', id: p.id, text: post.text || post.topic || 'Történet', weight: p.engagements });
  }
  for (const a of (day.rows?.ads ?? []).filter((x) => x.engagements >= 15).sort((x, y) => y.engagements - x.engagements).slice(0, 3)) {
    const ad = (await base.collection('ads').doc(a.id).get()).data();
    if (ad) targets.push({ kind: 'ad', id: a.id, text: `${ad.primaryText ?? ''} ${ad.headline ?? ''}`.trim(), weight: a.engagements / 5 });
  }
  if (!targets.length) return;
  const totalWeight = targets.reduce((s, t) => s + t.weight, 0);
  const count = Math.max(1, Math.min(5, Math.round(totalWeight / 12)));
  const by = (ctx.ws.memberUids ?? [])[0];
  if (!(await reserveAi(db(), by, await classOf(by)))) return;
  try {
    const earlierDocs = (await base.collection('inbox').orderBy('createdAt', 'desc').limit(15).get()).docs.map((d) => d.data());
    const slots = commentSlots(count, targets, `${wsId}|${day.date}`, new Set(earlierDocs.map((e) => e.author)));
    const req = commentsRequest({ company: ctx.company, brief: ctx.brief, market: ctx.market, targets, slots, earlier: earlierDocs.map((e) => e.text) });
    const out = await callJson({ task: 'comments', apiKey: key(), ...req, schema: COMMENTS_SCHEMA, effort: 'low', maxTokens: 2500, fakeInput: { slots } });
    const items = checkComments(out, slots);
    const batch = db().batch();
    for (const it of items) {
      const t = targets[it.target];
      batch.set(base.collection('inbox').doc(), {
        kind: it.kind, intent: it.intent, author: it.author, text: it.text,
        refType: t.kind, refId: t.id, refText: t.text.slice(0, 140), simDay: day.day, date: day.date, reply: null, createdAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (e) { logger.warn('comments failed', { reason: e.reason ?? e.message }); }
});

/* ---------- reply scoring (SPEC 7.4) ---------- */
export const onInboxWritten = onDocumentWritten({ document: 'workspaces/{wsId}/inbox/{msgId}', ...opts }, async (event) => {
  const after = event.data?.after?.data();
  if (!after?.reply?.text || after.reply.score != null || after.reply.scoring === false) return;
  const ctx = await context(event.params.wsId);
  if (!ctx) return;
  const daysLate = Math.max(0, (after.reply.simDay ?? after.simDay) - after.simDay - 1);
  let scored = null;
  if (await reserveAi(db(), after.reply.by, await classOf(after.reply.by))) {
    try {
      const req = replyRequest({ company: ctx.company, comment: after, reply: after.reply.text });
      const out = await callJson({ task: 'reply', apiKey: key(), ...req, schema: REPLY_SCHEMA, effort: 'low', maxTokens: 1500, fakeInput: { reply: after.reply.text } });
      scored = checkReply(out, daysLate);
    } catch (e) { logger.warn('reply failed', { reason: e.reason ?? e.message }); }
  }
  await event.data.after.ref.update({
    'reply.score': scored?.score ?? null, 'reply.tone': scored?.tone ?? null, 'reply.helpfulness': scored?.helpfulness ?? null,
    'reply.speed': scored?.speed ?? null, 'reply.feedback': scored?.feedback ?? 'Ezt a választ most nem tudtuk értékelni.', 'reply.scoring': false,
  });
});

/* ---------- task generation for the teacher (SPEC 7.5) ---------- */
export const generateAssignment = onCall(opts, async (req) => {
  const email = req.auth?.token?.email;
  const teacher = (await db().doc('settings/teacher').get()).data()?.email;
  if (!email || !req.auth.token.email_verified || email !== teacher) refuse('not-allowed');
  const input = {
    industry: String(req.data?.industry ?? '').slice(0, 120), town: String(req.data?.town ?? '').slice(0, 60),
    product: String(req.data?.product ?? '').slice(0, 200), goal: String(req.data?.goal ?? 'sales'),
    budget: Number(req.data?.budget ?? 60000), days: Number(req.data?.days ?? 14), difficulty: String(req.data?.difficulty ?? 'közepes'),
  };
  if (!input.industry) refuse('missing');
  const sample = JSON.parse(JSON.stringify((await import('./ai/sample-assignment.js')).SAMPLE_OUT));
  try {
    const out = await callJson({ task: 'assignment', apiKey: key(), ...assignmentRequest({ input }), schema: ASSIGNMENT_SCHEMA, effort: 'medium', maxTokens: 8000, fakeInput: { fallback: sample } });
    return toAssignment(out, input);
  } catch (e) {
    logger.warn('assignment failed', { reason: e.reason ?? e.message });
    refuse('ai-unavailable');
  }
});
