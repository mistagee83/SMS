// Runs the simulation engine from the command line, for tuning the parameters (SPEC 14. F2).
//   node scripts/sim-run.mjs <task.json> <campaigns.json> [days] [--explain]
// Prints one line per ad set and day, then totals and (with --explain) the „Miért?” sentences of the last day.
import { readFileSync } from 'node:fs';
import { simulateDays, explainAdset, fmt } from '../engines/sim/index.js';

const args = process.argv.slice(2);
const [taskPath, campaignsPath] = args.filter((a) => !a.startsWith('--'));
if (!taskPath || !campaignsPath) {
  console.error('Usage: node scripts/sim-run.mjs <task.json> <campaigns.json> [days] [--explain]');
  process.exit(1);
}
const market = JSON.parse(readFileSync(taskPath, 'utf8'));
const campaigns = JSON.parse(readFileSync(campaignsPath, 'utf8'));
const days = Number(args.filter((a) => !a.startsWith('--'))[2] ?? market.days ?? 14);

const run = simulateDays({ market, workspaceId: 'cli', campaigns, days, budget: market.budget ?? null });

const pad = (s, n) => String(s).padStart(n);
const head = `${'nap'.padEnd(11)} ${'hirdetéssorozat'.padEnd(26)} ${pad('állapot', 9)} ${pad('költés', 9)} ${pad('megj.', 7)} ${pad('elérés', 7)} ${pad('CPM', 7)} ${pad('katt.', 6)} ${pad('CTR', 6)} ${pad('vás.', 5)} ${pad('lead', 5)} ${pad('int.', 5)} ${pad('gyak.', 5)}`;
console.log(head);
console.log('-'.repeat(head.length));
for (const d of run) {
  for (const r of d.rows.adsets) {
    const ctr = r.impressions ? r.clicks / r.impressions : 0;
    console.log(`${d.date.padEnd(11)} ${r.name.slice(0, 26).padEnd(26)} ${pad(r.status, 9)} ${pad(fmt.int(r.spend), 9)} ${pad(fmt.int(r.impressions), 7)} ${pad(fmt.int(r.reach), 7)} ${pad(fmt.int(r.factors.cpm), 7)} ${pad(r.clicks, 6)} ${pad(fmt.pct(ctr), 6)} ${pad(r.purchases, 5)} ${pad(r.leads, 5)} ${pad(r.engagements, 5)} ${pad(fmt.dec(r.frequency), 5)}`);
  }
}

console.log('\nÖsszesen kampányonként:');
for (const c of campaigns) {
  const rows = run.flatMap((d) => d.rows.campaigns.filter((r) => r.id === c.id));
  const t = (k) => rows.reduce((s, r) => s + r[k], 0);
  const spend = t('spend'), clicks = t('clicks'), purchases = t('purchases'), revenue = t('revenue');
  console.log(`  ${c.name}: költés ${fmt.ft(spend)}, kattintás ${clicks} (CPC ${clicks ? fmt.ft(spend / clicks) : '–'}), vásárlás ${purchases} (CPA ${purchases ? fmt.ft(spend / purchases) : '–'}), bevétel ${fmt.ft(revenue)}, ROAS ${spend ? fmt.dec(revenue / spend, 2) : '–'}, interakció ${t('engagements')}`);
}

if (args.includes('--explain')) {
  const last = run[run.length - 1];
  for (const r of last.rows.adsets) {
    const campaign = campaigns.find((c) => c.id === r.campaignId);
    console.log(`\nMiért? – ${r.name} (${last.date})`);
    for (const e of explainAdset(r, { market, campaign })) console.log(`  [${e.tone}] ${e.text}`);
  }
}
