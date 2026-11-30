// Creation wizard (SPEC 4.2): campaign -> ad set -> ad, with a live audience-size gauge, a one-day
// estimate from the engine, and an ad preview. Also edits a single item.
import {
  OBJECTIVES, PLACEMENTS, FORMATS, AGE_BANDS, audience, simulateDay, dateOf, fmt,
} from '/engines/sim/index.js';
import { icon } from '../icons.js';
import { info } from '../glossary-ui.js';
import { esc, toast } from '../ui.js';
import { huDate, RESULT_LABEL } from '../report.js';
import { uploadImage } from '../media.js';

const OBJ_HELP = {
  awareness: 'Minél több emberhez jusson el az üzenet. Akkor válaszd, ha a cél az, hogy megismerjenek, nem az, hogy most vásároljanak.',
  traffic: 'Minél többen kattintsanak át a weboldaladra. Akkor válaszd, ha a látogató a cél (például egy cikk vagy étlap).',
  engagement: 'Reakciók, hozzászólások, megosztások, üzenetek. Akkor válaszd, ha közösséget építesz.',
  leads: 'Elérhetőségek gyűjtése: jelentkezés, ajánlatkérés, feliratkozás. Szolgáltatásnál, képzésnél jó választás.',
  app: 'Alkalmazás letöltése. Csak akkor, ha van alkalmazásod.',
  sales: 'Vásárlás a weboldalon. Akkor válaszd, ha online lehet nálad rendelni.',
};
const LOCATIONS = {
  website: 'Weboldal', instant_form: 'Azonnali űrlap', messenger: 'Üzenetküldő', call: 'Telefonhívás', app: 'Alkalmazás', onad: 'A hirdetésen',
};
const OBJ_LOCATIONS = {
  awareness: [], traffic: ['website', 'messenger', 'call'], engagement: ['onad', 'messenger'],
  leads: ['website', 'instant_form', 'messenger', 'call'], app: ['app'], sales: ['website', 'messenger', 'call'],
};
const OPTIM = {
  reach: 'Elérés', impressions: 'Megjelenítések', link_clicks: 'Linkkattintások', landing_page_views: 'Céloldal-megtekintések',
  engagements: 'Interakciók', conversations: 'Beszélgetések', leads: 'Potenciális ügyfelek', purchases: 'Vásárlások', installs: 'Alkalmazástelepítések',
};
const OBJ_OPTIM = {
  awareness: ['reach', 'impressions'], traffic: ['link_clicks', 'landing_page_views'], engagement: ['engagements', 'conversations'],
  leads: ['leads', 'conversations'], app: ['installs'], sales: ['purchases', 'landing_page_views', 'link_clicks'],
};
const SPECIAL = { none: 'Nincs', credit: 'Hitel', employment: 'Foglalkoztatás', housing: 'Lakhatás', politics: 'Társadalmi ügyek, választások, politika' };
const CTAS = ['Vásárlás', 'További információ', 'Regisztráció', 'Üzenet küldése', 'Foglalás', 'Ajánlatkérés', 'Letöltés', 'Hívás most', 'Feliratkozás'];
const AGE_LABEL = (a) => a.replace('-', '–');
const VIDEO = (f) => f?.startsWith('video');

const blankCampaign = () => ({ name: '', objective: '', specialCategory: 'none', budget: null, abTest: false, on: true });
const blankAdset = (simDay, days) => ({
  name: '', location: 'website', optimization: '', budget: { type: 'daily', amount: 3000 }, start: simDay, end: days - 1,
  targeting: { regions: [], ages: [], genders: [], interests: [], narrow: [], advantageAudience: false, lookalike: null },
  placements: { advantage: true, list: [] }, on: true,
});
const blankAd = () => ({ name: '', format: 'image_square', media: null, video: { length: 15, note: '' }, primaryText: '', headline: '', description: '', cta: 'Vásárlás', url: '', utm: { source: 'facebook', medium: 'paid_social', campaign: '' }, on: true });
const clone = (x) => JSON.parse(JSON.stringify(x ?? null));

/**
 * opts: { mode: 'new' | 'new-adset' | 'new-ad' | 'edit', level?, id?, campaignId?, adsetId? }
 */
export function openWizard(ctx, opts) {
  const { state, store } = ctx;
  const market = state.assignment?.market ?? {};
  const days = state.assignment?.days ?? 14;
  const simDay = Math.min(state.ws.simDay ?? 0, days - 1);
  const find = (k, id) => state[k].find((x) => x.id === id);

  // Draft and which levels are being written.
  const d = { campaign: null, adset: null, ad: null };
  const ids = { campaign: null, adset: null, ad: null };
  const writes = new Set();
  if (opts.mode === 'new') { d.campaign = blankCampaign(); d.adset = blankAdset(simDay, days); d.ad = blankAd(); ['campaign', 'adset', 'ad'].forEach((k) => writes.add(k)); }
  if (opts.mode === 'new-adset') { ids.campaign = opts.campaignId; d.campaign = clone(find('campaigns', opts.campaignId)); d.adset = blankAdset(simDay, days); d.ad = blankAd(); writes.add('adset').add('ad'); }
  if (opts.mode === 'new-ad') {
    const s = find('adsets', opts.adsetId);
    ids.adset = s.id; ids.campaign = s.campaignId; d.adset = clone(s); d.campaign = clone(find('campaigns', s.campaignId)); d.ad = blankAd(); writes.add('ad');
  }
  if (opts.mode === 'edit') {
    const k = { campaigns: 'campaign', adsets: 'adset', ads: 'ad' }[opts.level];
    const item = find(opts.level, opts.id);
    if (k === 'ad') { ids.ad = item.id; ids.adset = item.adsetId; ids.campaign = item.campaignId; d.ad = { ...blankAd(), ...clone(item) }; d.adset = clone(find('adsets', item.adsetId)); d.campaign = clone(find('campaigns', item.campaignId)); }
    if (k === 'adset') { ids.adset = item.id; ids.campaign = item.campaignId; d.adset = { ...blankAdset(simDay, days), ...clone(item) }; d.campaign = clone(find('campaigns', item.campaignId)); }
    if (k === 'campaign') { ids.campaign = item.id; d.campaign = { ...blankCampaign(), ...clone(item) }; }
    writes.add(k);
  }
  const editing = opts.mode === 'edit';
  const wasPublished = editing && (d[[...writes][0]]?.status === 'published');
  let step = [...writes][0];
  let preview = 'feed';
  let saving = false;
  let errors = {};

  const root = document.createElement('div');
  root.className = 'wizard';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Kampányépítő');
  document.body.appendChild(root);
  document.body.style.overflow = 'hidden';
  const close = () => { root.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', key); };
  const key = (e) => { if (e.key === 'Escape' && !document.querySelector('.dialog')) close(); };
  document.addEventListener('keydown', key);

  /* ---------- validation ---------- */
  const validate = () => {
    const e = {};
    if (writes.has('campaign')) {
      if (!d.campaign.name.trim()) e.cName = 'Adj nevet a kampánynak.';
      if (!d.campaign.objective) e.objective = 'Válassz kampánycélt.';
      if (d.campaign.budget && !(d.campaign.budget.amount >= 300)) e.cBudget = 'A napi keret legalább 300 Ft legyen.';
    }
    if (writes.has('adset')) {
      const a = d.adset;
      if (!a.name.trim()) e.sName = 'Adj nevet a hirdetéssorozatnak.';
      if (!d.campaign?.budget && !(a.budget?.amount >= 300)) e.sBudget = 'A keret legalább 300 Ft legyen.';
      if (a.end < a.start) e.dates = 'A befejezés nem lehet a kezdés előtt.';
      if (!a.placements.advantage && !a.placements.list.length) e.placements = 'Válassz legalább egy elhelyezést, vagy kapcsold be az Advantage+ elhelyezéseket.';
      if ((OBJ_LOCATIONS[d.campaign?.objective] ?? []).length && !OBJ_LOCATIONS[d.campaign.objective].includes(a.location)) e.location = 'Válaszd ki, hol történjen a konverzió.';
    }
    if (writes.has('ad')) {
      const ad = d.ad;
      if (!ad.name.trim()) e.aName = 'Adj nevet a hirdetésnek.';
      if (!ad.primaryText.trim()) e.primaryText = 'Írd meg az elsődleges szöveget.';
      if (!ad.headline.trim()) e.headline = 'Írj címsort.';
      if (!ad.media) e.media = VIDEO(ad.format) ? 'Tölts fel borítóképet a videóhoz.' : 'Tölts fel képet.';
    }
    return e;
  };
  const stepOf = (k) => ({ cName: 'campaign', objective: 'campaign', cBudget: 'campaign', sName: 'adset', sBudget: 'adset', dates: 'adset', placements: 'adset', location: 'adset' }[k] ?? 'ad');

  /* ---------- rendering ---------- */
  const title = editing ? 'Szerkesztés' : opts.mode === 'new' ? 'Új kampány' : opts.mode === 'new-adset' ? 'Új hirdetéssorozat' : 'Új hirdetés';
  const draw = () => {
    const keep = root.querySelector('.wiz-main')?.scrollTop ?? 0;
    const focusId = document.activeElement?.id;
    root.innerHTML = `
      <div class="wiz-top">
        <h2>${esc(title)}</h2>
        <button class="btn btn-text" type="button" data-close>Mégse</button>
        ${!editing || !wasPublished ? `<button class="btn btn-secondary" type="button" data-save="draft"${saving ? ' disabled' : ''}>Mentés piszkozatként</button>` : ''}
        <button class="btn btn-primary" type="button" data-save="published"${saving ? ' disabled' : ''}>${editing && wasPublished ? 'Mentés' : 'Közzététel'}</button>
      </div>
      <div class="wiz-body">
        <nav class="wiz-steps" aria-label="Lépések">${stepButton('campaign', 'Kampány', 'megaphone')}${stepButton('adset', 'Hirdetéssorozat', 'users')}${stepButton('ad', 'Hirdetés', 'photo')}</nav>
        <div class="wiz-main">${step === 'campaign' ? campaignForm() : step === 'adset' ? adsetForm() : adForm()}</div>
        <aside class="wiz-side">${side()}</aside>
      </div>`;
    root.querySelector('.wiz-main').scrollTop = keep;
    if (focusId) document.getElementById(focusId)?.focus();
  };
  const stepButton = (k, label, ic) => {
    if (!d[k] && !writes.has(k)) return '';
    const name = d[k]?.name?.trim() || (writes.has(k) ? 'Új' : '');
    const err = Object.keys(errors).some((e) => stepOf(e) === k);
    const readOnly = !writes.has(k);
    return `<button type="button" class="wiz-step${err ? ' has-error' : ''}" data-step="${k}"${step === k ? ' aria-current="step"' : ''}${readOnly ? ' disabled title="Ezt a szintet most nem szerkeszted"' : ''}>${icon(ic)}<span>${label}<small>${esc(readOnly ? `${name} (nem szerkeszthető itt)` : name)}</small></span></button>`;
  };
  const errLine = (k) => (errors[k] ? `<p class="err" id="err-${k}">${esc(errors[k])}</p>` : '');
  const field = (id, label, inner, term, k) => `<label class="field" for="${id}"><span>${label}${term ? info(term) : ''}</span>${inner}${k ? errLine(k) : ''}</label>`;

  function campaignForm() {
    const c = d.campaign;
    return `
      <section class="form-card"><h3>Kampány neve</h3>
        ${field('c-name', 'Név', `<input class="input" id="c-name" value="${esc(c.name)}" placeholder="pl. Tavaszi előrendelés – Értékesítés" maxlength="80">`, null, 'cName')}
        <p class="help">Jó szokás: mit hirdetsz, és mi a cél. Később sok kampány között is megtalálod.</p></section>
      <section class="form-card"><h3>Kampánycél${info('objective')}</h3>
        <p class="lead">Mit szeretnél elérni? A rendszer annak mutatja a hirdetést, aki ezt valószínűleg meg is teszi.</p>
        <div class="options" role="radiogroup" aria-label="Kampánycél">${Object.entries(OBJECTIVES).map(([k, o]) => `
          <label class="option"><input type="radio" name="objective" value="${k}"${c.objective === k ? ' checked' : ''}><b>${o.label}</b><small>${OBJ_HELP[k]}</small></label>`).join('')}</div>
        ${errLine('objective')}</section>
      <section class="form-card"><h3>Speciális hirdetési kategória${info('special-category')}</h3>
        ${field('c-special', 'Kategória', `<select class="select" id="c-special">${Object.entries(SPECIAL).map(([k, l]) => `<option value="${k}"${c.specialCategory === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`)}
        ${c.specialCategory !== 'none' ? '<p class="alert alert-warn">Ebben a kategóriában kor és nem szerint nem lehet célozni.</p>' : ''}</section>
      <section class="form-card"><h3>Költségkeret</h3>
        <div class="toggle-line"><label class="switch"><input type="checkbox" id="c-cbo"${c.budget ? ' checked' : ''}><span></span></label>
          <div><b>Advantage+ kampány-költségkeret${info('cbo')}</b><small>A keretet itt adod meg, és a rendszer naponta oda teszi, ahol olcsóbb az eredmény.</small></div></div>
        ${c.budget ? field('c-budget', 'Napi keret (Ft)', `<input class="input num" id="c-budget" type="number" min="300" step="100" value="${c.budget.amount ?? ''}">`, 'daily-budget', 'cBudget') : ''}
        <div class="toggle-line"><label class="switch"><input type="checkbox" id="c-ab"${c.abTest ? ' checked' : ''}><span></span></label>
          <div><b>A/B teszt${info('ab-test')}</b><small>A kampány hirdetéssorozatai pontosan egyforma keretet kapnak. Két sorozatot hozz létre, egyetlen különbséggel.</small></div></div>
      </section>`;
  }

  function adsetForm() {
    const a = d.adset, t = a.targeting, c = d.campaign ?? {};
    const locs = OBJ_LOCATIONS[c.objective] ?? [];
    const optims = OBJ_OPTIM[c.objective] ?? [];
    const special = c.specialCategory && c.specialCategory !== 'none';
    const date = (i) => dateOf(market, i);
    const interestList = Object.keys(market.interests ?? {});
    const saved = state.audiences;
    return `
      <section class="form-card"><h3>Hirdetéssorozat neve</h3>
        ${field('s-name', 'Név', `<input class="input" id="s-name" value="${esc(a.name)}" placeholder="pl. Kalászd 25–54" maxlength="80">`, null, 'sName')}</section>
      ${locs.length ? `<section class="form-card"><h3>Konverzió helye${info('conversion-location')}</h3>
        <div class="pills" role="radiogroup" aria-label="Konverzió helye">${locs.map((l) => `<label class="pill"><input type="radio" name="location" value="${l}"${a.location === l ? ' checked' : ''}><span>${LOCATIONS[l]}</span></label>`).join('')}</div>${errLine('location')}</section>` : ''}
      ${optims.length ? `<section class="form-card"><h3>Teljesítménycél${info('optimization')}</h3>
        ${field('s-optim', 'Mire optimalizáljon?', `<select class="select" id="s-optim">${optims.map((o) => `<option value="${o}"${(a.optimization || optims[0]) === o ? ' selected' : ''}>${OPTIM[o]}</option>`).join('')}</select>`)}</section>` : ''}
      <section class="form-card"><h3>Költségkeret és ütemezés</h3>
        ${c.budget ? `<p class="help">A keretet a kampány adja (Advantage+ kampány-költségkeret: ${fmt.ft(c.budget.amount)}/nap).</p>` : `
        <div class="field-row">
          ${field('s-btype', 'Keret típusa', `<select class="select" id="s-btype"><option value="daily"${a.budget?.type !== 'lifetime' ? ' selected' : ''}>Napi költségkeret</option><option value="lifetime"${a.budget?.type === 'lifetime' ? ' selected' : ''}>Teljes költségkeret</option></select>`, a.budget?.type === 'lifetime' ? 'lifetime-budget' : 'daily-budget')}
          ${field('s-budget', a.budget?.type === 'lifetime' ? 'Összeg a teljes időszakra (Ft)' : 'Összeg naponta (Ft)', `<input class="input num" id="s-budget" type="number" min="300" step="100" value="${a.budget?.amount ?? ''}">`, null, 'sBudget')}
        </div>`}
        <div class="field-row">
          ${field('s-start', 'Kezdés', `<select class="select" id="s-start">${Array.from({ length: days }, (_, i) => i).filter((i) => i >= simDay || i === a.start).map((i) => `<option value="${i}"${a.start === i ? ' selected' : ''}>${huDate(date(i))}</option>`).join('')}</select>`)}
          ${field('s-end', 'Befejezés', `<select class="select" id="s-end">${Array.from({ length: days }, (_, i) => i).map((i) => `<option value="${i}"${a.end === i ? ' selected' : ''}>${huDate(date(i))}</option>`).join('')}</select>`, null, 'dates')}
        </div>
        <p class="help">A feladat ${huDate(date(0))} és ${huDate(date(days - 1))} között fut (${days} nap). A szimulált mai nap: ${huDate(date(simDay))}</p></section>
      <section class="form-card"><h3>Közönség${info('audience')}</h3>
        ${saved.length ? field('s-saved', 'Mentett közönség betöltése', `<select class="select" id="s-saved"><option value="">Válassz…</option>${saved.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>`, 'saved-audience') : ''}
        <div class="toggle-line"><label class="switch"><input type="checkbox" id="s-lal"${t.lookalike ? ' checked' : ''}><span></span></label>
          <div><b>Hasonmás közönség${info('lookalike')}</b><small>A meglévő vásárlóidhoz hasonló emberek. Ilyenkor az életkor és az érdeklődés nem számít.</small></div></div>
        ${t.lookalike ? field('s-lalp', `Hasonlóság: ${t.lookalike.percent}%`, `<input id="s-lalp" type="range" min="1" max="10" step="1" value="${t.lookalike.percent}">`, null) : ''}
        <div class="field"><span>Hely</span><div class="pills">${Object.keys(market.regions ?? {}).map((r, i) => `<label class="pill"><input type="checkbox" name="region" value="${esc(r)}" id="rg-${i}"${t.regions?.includes(r) ? ' checked' : ''}><span>${esc(r)}</span></label>`).join('')}</div>
          <p class="help">Ha egyiket sem jelölöd, az egész ország.</p></div>
        ${t.lookalike ? '' : `
        <div class="field"><span>Életkor</span><div class="pills">${AGE_BANDS.map((g) => `<label class="pill"><input type="checkbox" name="age" value="${g}"${t.ages?.includes(g) ? ' checked' : ''}${special ? ' disabled' : ''}><span>${AGE_LABEL(g)}</span></label>`).join('')}</div>
          <p class="help">${special ? 'Speciális kategóriában nem szűkíthető.' : 'Ha egyiket sem jelölöd, minden korosztály.'}</p></div>
        <div class="field"><span>Nem</span><div class="pills" role="radiogroup" aria-label="Nem">${[['', 'Mindenki'], ['f', 'Nők'], ['m', 'Férfiak']].map(([v, l]) => `<label class="pill"><input type="radio" name="gender" value="${v}"${(t.genders?.length === 1 ? t.genders[0] : '') === v ? ' checked' : ''}${special ? ' disabled' : ''}><span>${l}</span></label>`).join('')}</div></div>
        <div class="field"><span>Részletes célzás${info('detailed-targeting')}</span><div class="pills">${interestList.map((r, i) => `<label class="pill"><input type="checkbox" name="interest" value="${esc(r)}" id="in-${i}"${t.interests?.includes(r) ? ' checked' : ''}><span>${esc(r)}</span></label>`).join('')}</div>
          <p class="help">Akik ezek közül legalább egy iránt érdeklődnek (VAGY).</p></div>
        <div class="field"><span>Szűkítés${info('narrow')}</span><div class="pills">${interestList.map((r, i) => `<label class="pill"><input type="checkbox" name="narrow" value="${esc(r)}" id="nr-${i}"${t.narrow?.includes(r) ? ' checked' : ''}><span>${esc(r)}</span></label>`).join('')}</div>
          <p class="help">Csak azok maradnak, akik ennek is megfelelnek (ÉS). Gyorsan szűkít.</p></div>
        <div class="toggle-line"><label class="switch"><input type="checkbox" id="s-adv"${t.advantageAudience ? ' checked' : ''}><span></span></label>
          <div><b>Advantage+ közönség${info('advantage-audience')}</b><small>A rendszer a megadott közönségen túl is mutathatja a hirdetést, ha ott jobb eredményt vár.</small></div></div>`}
        <div class="field-row" style="align-items:end">
          ${field('s-audname', 'Közönség mentése', `<input class="input" id="s-audname" placeholder="Név, pl. Kalászdi anyukák">`)}
          <button class="btn btn-secondary" type="button" id="s-audsave">Mentés</button>
        </div></section>
      <section class="form-card"><h3>Elhelyezések${info('placements')}</h3>
        <div class="options" role="radiogroup" aria-label="Elhelyezések">
          <label class="option"><input type="radio" name="padv" value="1"${a.placements.advantage ? ' checked' : ''}><b>Advantage+ elhelyezések${info('advantage-placements')}</b><small>A rendszer oda viszi a hirdetést, ahová a formátuma illik.</small></label>
          <label class="option"><input type="radio" name="padv" value="0"${a.placements.advantage ? '' : ' checked'}><b>Kézi elhelyezések</b><small>Te választod ki, hol jelenjen meg.</small></label>
        </div>
        ${a.placements.advantage ? '' : `<div class="pills">${Object.entries(PLACEMENTS).map(([k, p]) => `<label class="pill"><input type="checkbox" name="placement" value="${k}"${a.placements.list.includes(k) ? ' checked' : ''}><span>${p.label}</span></label>`).join('')}</div>`}
        ${errLine('placements')}</section>`;
  }

  function adForm() {
    const ad = d.ad;
    return `
      <section class="form-card"><h3>Hirdetés neve</h3>
        ${field('a-name', 'Név', `<input class="input" id="a-name" value="${esc(ad.name)}" placeholder="pl. Friss kenyér – négyzetes kép" maxlength="80">`, null, 'aName')}</section>
      <section class="form-card"><h3>Formátum és média${info('creative')}</h3>
        ${field('a-format', 'Formátum', `<select class="select" id="a-format">${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}"${ad.format === k ? ' selected' : ''}>${f.label}</option>`).join('')}</select>`)}
        <div class="field"><span>${VIDEO(ad.format) ? 'Borítókép a videóhoz' : 'Kép'}</span>
          <div class="upload">${ad.media?.url ? `<img src="${esc(ad.media.url)}" alt="">` : ''}
            <label class="btn btn-secondary" for="a-file">${icon('photo')}<span>${ad.media ? 'Csere' : 'Kép feltöltése'}</span></label>
            <input id="a-file" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only">
            <span class="help" id="a-upmsg">JPG, PNG vagy WebP. Feltöltéskor kicsinyítjük.</span></div>${errLine('media')}</div>
        ${VIDEO(ad.format) ? `<div class="field-row">
          ${field('a-vlen', 'Videó hossza (mp)', `<input class="input num" id="a-vlen" type="number" min="3" max="180" value="${ad.video?.length ?? 15}">`)}
          ${field('a-vnote', 'Mi történik a videóban?', `<input class="input" id="a-vnote" value="${esc(ad.video?.note ?? '')}" placeholder="pl. Hajnalban kisül a kenyér, a pék megszegi">`)}
        </div><p class="help">Valódi videót nem töltünk fel: a borítókép, a hossz és a leírás alapján értékeljük.</p>` : ''}
      </section>
      <section class="form-card"><h3>Szöveg</h3>
        ${field('a-primary', 'Elsődleges szöveg', `<textarea class="input" id="a-primary" maxlength="500" placeholder="Az első mondat a legfontosabb: csak az látszik a „Továbbiak” előtt.">${esc(ad.primaryText)}</textarea>`, 'primary-text', 'primaryText')}
        <div class="field-row">
          ${field('a-headline', 'Címsor', `<input class="input" id="a-headline" value="${esc(ad.headline)}" maxlength="60" placeholder="pl. Rendeld meg ma, vidd el reggel">`, 'headline', 'headline')}
          ${field('a-desc', 'Leírás (nem kötelező)', `<input class="input" id="a-desc" value="${esc(ad.description)}" maxlength="60">`)}
        </div></section>
      <section class="form-card"><h3>Cél és gomb</h3>
        <div class="field-row">
          ${field('a-cta', 'Cselekvésre ösztönző gomb', `<select class="select" id="a-cta">${CTAS.map((c) => `<option${ad.cta === c ? ' selected' : ''}>${c}</option>`).join('')}</select>`, 'cta')}
          ${field('a-url', 'Cél-URL', `<input class="input" id="a-url" value="${esc(ad.url)}" placeholder="https://morzsapekseg.hu/rendeles" inputmode="url">`)}
        </div>
        <div class="field-row">
          ${field('a-utms', 'utm_source', `<input class="input" id="a-utms" value="${esc(ad.utm?.source ?? '')}">`, 'utm')}
          ${field('a-utmm', 'utm_medium', `<input class="input" id="a-utmm" value="${esc(ad.utm?.medium ?? '')}">`)}
          ${field('a-utmc', 'utm_campaign', `<input class="input" id="a-utmc" value="${esc(ad.utm?.campaign ?? '')}">`)}
        </div></section>`;
  }

  /* ---------- right-hand panel ---------- */
  function side() {
    let html = '';
    if (d.adset && (step !== 'campaign' || !writes.has('campaign'))) {
      const aud = audience(market, d.adset.targeting);
      const pos = Math.max(0, Math.min(100, ((Math.log10(Math.max(1000, aud.N)) - 3) / 4) * 100));
      const verdict = aud.N < 50000 ? 'Szűk' : aud.N > 1500000 ? 'Széles' : 'Megfelelő';
      html += `<div class="side-block"><h4>Közönségméret${info('audience-size')}</h4>
        <div class="big-num">${fmt.int(aud.N)} fő</div>
        <div class="gauge"><div class="gauge-bar"><span></span><span></span><span></span><i style="left:${pos}%"></i></div>
        <div class="gauge-labels"><span>Szűk</span><span>Megfelelő</span><span>Széles</span></div></div>
        <p class="help">A közönséged most: <b>${verdict}</b>.</p></div>`;
      const est = estimate();
      if (est) html += `<div class="side-block"><h4>Becsült napi eredmények</h4><dl class="est">
        <dt>${esc(RESULT_LABEL[est.event] ?? 'Eredmények')}</dt><dd>${est.result}</dd>
        <dt>Elérés</dt><dd>${est.reach}</dd>
        <dt>Eredményenkénti költség</dt><dd>${est.cpr}</dd></dl>
        <p class="help">Becslés egy napra, átlagos hirdetéssel, tanulási szakaszban. A valódi eredmény a hirdetéstől is függ.</p></div>`;
    }
    if (d.ad) html += `<div class="side-block"><h4>Előnézet</h4>
      <div class="seg" role="group" aria-label="Előnézet"><button type="button" data-pv="feed" aria-pressed="${preview === 'feed'}">Hírfolyam</button><button type="button" data-pv="story" aria-pressed="${preview === 'story'}">Történet</button></div>
      ${adPreview()}</div>`;
    return html || '<p class="help">Előbb válassz kampánycélt, utána a közönségnél itt látod a becslést.</p>';
  }

  function estimate() {
    try {
      const c = d.campaign ?? {};
      if (!c.objective) return null;
      const set = toEngineAdset(d.adset, c);
      const r = simulateDay({ market, workspaceId: 'estimate', day: simDay, campaigns: [{ id: 'est', objective: c.objective, on: true, budget: c.budget, adsets: [set] }] });
      const row = r.rows.adsets[0];
      if (!row) return null;
      const lo = (x) => fmt.int(Math.max(0, Math.floor(x * 0.8)));
      const hi = (x) => fmt.int(Math.ceil(x * 1.2));
      return {
        event: row.optimized,
        result: row.result ? `${lo(row.result)}–${hi(row.result)}` : '0–1',
        reach: `${lo(row.reach)}–${hi(row.reach)}`,
        cpr: row.result ? `${fmt.ft(row.spend / row.result * 0.8)}–${fmt.ft(row.spend / row.result * 1.25)}` : '–',
      };
    } catch { return null; }
  }

  function adPreview() {
    const ad = d.ad, page = state.ws.page ?? {};
    const shape = preview === 'story' ? 'vertical' : (ad.format === 'image_landscape' || ad.format === 'video_landscape') ? 'landscape' : (ad.format === 'image_vertical' || ad.format === 'video_vertical') ? 'vertical' : '';
    const initials = (page.name ?? 'SMS').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    return `<div class="preview">
      <div class="pv-head"><span class="pv-avatar">${page.profile?.url ? `<img src="${esc(page.profile.url)}" alt="">` : esc(initials)}</span><div><b>${esc(page.name || 'Az oldalad')}</b><small>Hirdetés</small></div></div>
      ${preview === 'feed' ? `<div class="pv-text">${esc(ad.primaryText || 'Az elsődleges szöveg itt jelenik meg.')}</div>` : ''}
      <div class="pv-media ${shape}">${ad.media?.url ? `<img src="${esc(ad.media.url)}" alt="">` : 'Kép helye'}</div>
      <div class="pv-foot"><div><small>${esc((ad.url || 'weboldal').replace(/^https?:\/\//, '').split('/')[0])}</small><b>${esc(ad.headline || 'Címsor')}</b>${ad.description ? `<small style="text-transform:none;letter-spacing:0">${esc(ad.description)}</small>` : ''}</div><span class="pv-cta">${esc(ad.cta)}</span></div>
    </div>`;
  }

  /* ---------- input handling ---------- */
  const t = () => d.adset.targeting;
  const setChecks = (name) => [...root.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
  root.addEventListener('input', (e) => {
    const el = e.target;
    const v = el.value;
    const num = () => (v === '' ? null : Number(v));
    switch (el.id) {
      case 'c-name': d.campaign.name = v; break;
      case 'c-budget': d.campaign.budget = { type: 'daily', amount: num() }; break;
      case 's-name': d.adset.name = v; break;
      case 's-budget': d.adset.budget = { ...(d.adset.budget ?? { type: 'daily' }), amount: num() }; break;
      case 'a-name': d.ad.name = v; break;
      case 'a-primary': d.ad.primaryText = v; break;
      case 'a-headline': d.ad.headline = v; break;
      case 'a-desc': d.ad.description = v; break;
      case 'a-url': d.ad.url = v; break;
      case 'a-utms': d.ad.utm.source = v; break;
      case 'a-utmm': d.ad.utm.medium = v; break;
      case 'a-utmc': d.ad.utm.campaign = v; break;
      case 'a-vlen': d.ad.video = { ...(d.ad.video ?? {}), length: num() }; break;
      case 'a-vnote': d.ad.video = { ...(d.ad.video ?? {}), note: v }; break;
      case 's-lalp': t().lookalike = { percent: Number(v) }; break;
      default: return;
    }
    if (['a-primary', 'a-headline', 'a-desc', 'a-url', 'a-name', 'c-name', 's-name'].includes(el.id)) refreshSide();
    else refreshSide();
  });
  root.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.name === 'objective') {
      d.campaign.objective = el.value;
      if (d.adset) {
        d.adset.optimization = OBJ_OPTIM[el.value][0];
        d.adset.location = OBJ_LOCATIONS[el.value][0] ?? 'website';
      }
      if (!d.ad?.cta || d.ad.cta === 'Vásárlás') if (d.ad) d.ad.cta = el.value === 'sales' ? 'Vásárlás' : el.value === 'leads' ? 'Regisztráció' : 'További információ';
    } else if (el.id === 'c-special') {
      d.campaign.specialCategory = el.value;
      if (el.value !== 'none' && d.adset) { t().ages = []; t().genders = []; }
    } else if (el.id === 'c-cbo') d.campaign.budget = el.checked ? { type: 'daily', amount: 4000 } : null;
    else if (el.id === 'c-ab') d.campaign.abTest = el.checked;
    else if (el.name === 'location') d.adset.location = el.value;
    else if (el.id === 's-optim') d.adset.optimization = el.value;
    else if (el.id === 's-btype') d.adset.budget = { ...(d.adset.budget ?? {}), type: el.value };
    else if (el.id === 's-start') d.adset.start = Number(el.value);
    else if (el.id === 's-end') d.adset.end = Number(el.value);
    else if (el.id === 's-saved') { const a = state.audiences.find((x) => x.id === el.value); if (a) d.adset.targeting = { ...blankAdset(0, 1).targeting, ...clone(a.targeting) }; }
    else if (el.id === 's-lal') t().lookalike = el.checked ? { percent: 1 } : null;
    else if (el.name === 'region') t().regions = setChecks('region');
    else if (el.name === 'age') t().ages = setChecks('age');
    else if (el.name === 'gender') t().genders = el.value ? [el.value] : [];
    else if (el.name === 'interest') t().interests = setChecks('interest');
    else if (el.name === 'narrow') t().narrow = setChecks('narrow');
    else if (el.id === 's-adv') t().advantageAudience = el.checked;
    else if (el.name === 'padv') d.adset.placements.advantage = el.value === '1';
    else if (el.name === 'placement') d.adset.placements.list = setChecks('placement');
    else if (el.id === 'a-format') d.ad.format = el.value;
    else if (el.id === 'a-cta') d.ad.cta = el.value;
    else if (el.id === 'a-file' && el.files?.[0]) {
      const msg = root.querySelector('#a-upmsg');
      msg.textContent = 'Feltöltés…';
      try { d.ad.media = await uploadImage(state.ws.id, el.files[0]); delete errors.media; }
      catch (err) { msg.textContent = err.reason === 'type' ? 'Csak JPG, PNG vagy WebP képet tölthetsz fel.' : 'A feltöltés nem sikerült. Próbáld újra, vagy válassz kisebb képet.'; return; }
    } else return;
    if (Object.keys(errors).length) errors = validate();
    draw();
  });
  const refreshSide = () => { const s = root.querySelector('.wiz-side'); if (s) s.innerHTML = side(); };

  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close]')) return close();
    const st = e.target.closest('[data-step]');
    if (st) { step = st.dataset.step; draw(); return; }
    const pv = e.target.closest('[data-pv]');
    if (pv) { preview = pv.dataset.pv; refreshSide(); return; }
    if (e.target.closest('#s-audsave')) {
      const name = root.querySelector('#s-audname').value.trim();
      if (!name) { toast('Adj nevet a közönségnek.'); return; }
      try { await store.add('audiences', { name, targeting: clone(t()) }); toast('Közönség elmentve.'); root.querySelector('#s-audname').value = ''; }
      catch { toast('Nem sikerült menteni.'); }
      return;
    }
    const sv = e.target.closest('[data-save]');
    if (sv) save(sv.dataset.save);
  });

  async function save(target) {
    errors = target === 'published' ? validate() : {};
    // A draft only needs names.
    if (target === 'draft') {
      if (writes.has('campaign') && !d.campaign.name.trim()) errors.cName = 'Adj nevet a kampánynak.';
      if (writes.has('campaign') && !d.campaign.objective) errors.objective = 'Válassz kampánycélt.';
    }
    if (Object.keys(errors).length) {
      step = stepOf(Object.keys(errors)[0]);
      draw();
      root.querySelector('.err')?.scrollIntoView({ block: 'center' });
      toast('Néhány mező hiányzik. Pirossal jelöltük.');
      return;
    }
    saving = true; draw();
    const status = editing && wasPublished ? 'published' : target;
    try {
      if (writes.has('campaign')) {
        const c = { name: d.campaign.name.trim(), objective: d.campaign.objective, specialCategory: d.campaign.specialCategory, budget: d.campaign.budget, abTest: d.campaign.abTest, on: d.campaign.on !== false, status };
        if (ids.campaign) await store.update('campaigns', ids.campaign, c); else ids.campaign = await store.add('campaigns', c);
      } else if (status === 'published' && d.campaign?.status !== 'published') {
        await store.update('campaigns', ids.campaign, { status: 'published' });
      }
      if (writes.has('adset')) {
        const s = { ...toStored(d.adset), campaignId: ids.campaign, status };
        if (ids.adset) await store.update('adsets', ids.adset, s); else ids.adset = await store.add('adsets', s);
      } else if (status === 'published' && d.adset && d.adset.status !== 'published') {
        await store.update('adsets', ids.adset, { status: 'published' });
      }
      if (writes.has('ad')) {
        const ad = d.ad;
        // Ads go to review (SPEC 4.4): the server publishes or rejects them.
        const adStatus = target === 'draft' && !wasPublished ? 'draft' : 'pending';
        const a = {
          name: ad.name.trim(), format: ad.format, media: ad.media, video: VIDEO(ad.format) ? ad.video : null,
          primaryText: ad.primaryText, headline: ad.headline, description: ad.description, cta: ad.cta, url: ad.url, utm: ad.utm,
          on: ad.on !== false, campaignId: ids.campaign, adsetId: ids.adset, status: adStatus, by: ctx.uid,
        };
        if (ids.ad) await store.update('ads', ids.ad, a); else ids.ad = await store.add('ads', a);
      }
      close();
      toast(status !== 'published' ? 'Piszkozat mentve.'
        : writes.has('ad') ? 'Beküldve felülvizsgálatra. Néhány másodperc, és látod az eredményét a Hirdetések fülön.'
        : (editing ? 'Mentve.' : 'Közzétéve.'));
    } catch (err) {
      saving = false; draw();
      toast('A mentés nem sikerült. Ellenőrizd az internetkapcsolatot, és próbáld újra.');
    }
  }

  draw();
}

/** The fields of an ad set as stored in Firestore. */
function toStored(a) {
  return {
    name: a.name.trim(), location: a.location, optimization: a.optimization || null, budget: a.budget,
    start: a.start, end: a.end, targeting: a.targeting, placements: a.placements, on: a.on !== false,
  };
}

/** The engine's ad set from a draft (estimate only: one average ad). */
function toEngineAdset(a, c) {
  return {
    id: 'est-set', name: a.name, on: true, budget: c.budget ? null : a.budget, start: null, end: null,
    optimization: a.optimization || null, location: a.location, targeting: a.targeting, placements: a.placements,
    ads: [{ id: 'est-ad', on: true, format: 'image_square', q: 0.5 }],
  };
}
