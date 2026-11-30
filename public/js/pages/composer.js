// Post composer (SPEC 5.1): surface, format, text, media, link / hashtags, place, topic, day and time;
// schedule or save as draft; live preview per surface. Also shared post helpers for the organic views.
import { dateOf, fmt } from '/engines/sim/index.js';
import { icon } from '../icons.js';
import { info } from '../glossary-ui.js';
import { esc, toast } from '../ui.js';
import { huDate } from '../report.js';
import { uploadImage } from '../media.js';

export const SURFACES = {
  fb_post: { label: 'Facebook-bejegyzés', surface: 'fb', kind: 'post' },
  ig_post: { label: 'Instagram-bejegyzés', surface: 'ig', kind: 'post' },
  fb_story: { label: 'Facebook-történet', surface: 'fb', kind: 'story' },
  ig_story: { label: 'Instagram-történet', surface: 'ig', kind: 'story' },
  reels: { label: 'Reels', surface: 'ig', kind: 'reels' },
};
const TYPES = { image: 'Kép', carousel: 'Körhinta (2–5 kép)', text: 'Csak szöveg' };

export const surfaceKey = (p) => (p.kind === 'reels' ? 'reels' : `${p.surface}_${p.kind}`);
export const surfaceLabel = (p) => SURFACES[surfaceKey(p)]?.label ?? '';
export const typeLabel = (p) => (p.kind === 'story' ? 'Történet' : p.kind === 'reels' ? 'Reels' : TYPES[p.type] ?? 'Kép');
export const POST_STATUS = { draft: ['chip-muted', 'Piszkozat'], scheduled: ['chip-warn', 'Ütemezve'], published: ['chip-ok', 'Közzétéve'] };

/** "7, 8, 12, 17–20" from [7,8,12,17,18,19,20]. */
export function hoursText(hours = []) {
  const h = [...hours].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < h.length; i++) {
    let j = i;
    while (j + 1 < h.length && h[j + 1] === h[j] + 1) j++;
    out.push(j > i + 1 ? `${h[i]}–${h[j]}` : j === i + 1 ? `${h[i]}, ${h[j]}` : `${h[i]}`);
    i = j;
  }
  return out.join(', ');
}

/**
 * Opens the composer. opts: { id? (edit), day? (preset day for a new post) }.
 */
export function openComposer(ctx, opts = {}) {
  const { state, store } = ctx;
  const market = state.assignment?.market ?? {};
  const days = state.assignment?.days ?? 14;
  const simDay = Math.min(state.ws.simDay ?? 0, days - 1);
  const active = market.organic?.activeHours ?? [];
  const existing = opts.id ? state.posts.find((p) => p.id === opts.id) : null;
  const p = existing ? JSON.parse(JSON.stringify(existing)) : {
    surface: 'fb', kind: 'post', type: 'image', text: '', media: [], link: '', hashtags: '', location: '', topic: '',
    day: Math.max(simDay, opts.day ?? simDay), time: '18:00', video: { length: 20, note: '' },
  };
  let errors = {};
  let saving = false;

  const root = document.createElement('div');
  root.className = 'wizard';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Poszt létrehozása');
  document.body.appendChild(root);
  document.body.style.overflow = 'hidden';
  const close = () => { root.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', key); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);

  const sk = () => surfaceKey(p);
  const needsMedia = () => p.kind !== 'post' || p.type !== 'text';
  const maxMedia = () => (p.kind === 'post' && p.type === 'carousel' ? 5 : 1);
  const hour = () => Number(String(p.time).split(':')[0]);
  const validate = () => {
    const e = {};
    if (p.kind !== 'story' && !p.text.trim()) e.text = 'Írd meg a poszt szövegét.';
    if (needsMedia() && !p.media.length) e.media = p.kind === 'reels' ? 'Tölts fel borítóképet a Reelshez.' : 'Tölts fel képet.';
    if (p.kind === 'post' && p.type === 'carousel' && p.media.length < 2) e.media = 'A körhintához legalább 2 kép kell.';
    if (p.day < simDay) e.day = 'Múltbeli napra nem ütemezhetsz.';
    if (!/^\d{1,2}:\d{2}$/.test(p.time) || hour() > 23) e.time = 'Adj meg időpontot, például 18:00.';
    return e;
  };
  const errLine = (k) => (errors[k] ? `<p class="err">${esc(errors[k])}</p>` : '');

  const draw = () => {
    const keep = root.querySelector('.wiz-main')?.scrollTop ?? 0;
    const inActive = active.includes(hour());
    root.innerHTML = `
      <div class="wiz-top"><h2>${existing ? 'Poszt szerkesztése' : 'Új poszt'}</h2>
        <button class="btn btn-text" type="button" data-close>Mégse</button>
        <button class="btn btn-secondary" type="button" data-save="draft"${saving ? ' disabled' : ''}>Mentés piszkozatként</button>
        <button class="btn btn-primary" type="button" data-save="scheduled"${saving ? ' disabled' : ''}>${p.day === simDay ? 'Közzététel ma' : 'Ütemezés'}</button></div>
      <div class="wiz-body" style="grid-template-columns:minmax(0,1fr) 340px">
        <div class="wiz-main">
          <section class="form-card"><h3>Hová posztolsz?</h3>
            <div class="pills" role="radiogroup" aria-label="Felület">${Object.entries(SURFACES).map(([k, s]) => `<label class="pill"><input type="radio" name="surface" value="${k}"${sk() === k ? ' checked' : ''}><span>${s.label}</span></label>`).join('')}</div>
            ${p.kind === 'post' ? `<div class="pills" role="radiogroup" aria-label="Formátum">${Object.entries(TYPES).map(([k, l]) => `<label class="pill"><input type="radio" name="ptype" value="${k}"${p.type === k ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>` : ''}
            <p class="help">${p.kind === 'reels' ? `Rövid, álló videó: organikusan ez éri el a legtöbb embert${info('reels')}.` : p.kind === 'story' ? `24 óráig látható, álló tartalom${info('story')}.` : 'Megjelenik a követőid hírfolyamában.'}</p>
          </section>
          ${p.kind !== 'story' ? `<section class="form-card"><h3>Szöveg</h3>
            <label class="field" for="p-text"><span>Poszt szövege</span><textarea class="input" id="p-text" maxlength="2000" placeholder="Az első sor a legfontosabb: ennyi látszik a „Továbbiak” előtt.">${esc(p.text)}</textarea>${errLine('text')}</label>
            ${p.surface === 'ig' ? `<label class="field" for="p-tags"><span>Hashtagek</span><input class="input" id="p-tags" value="${esc(p.hashtags)}" placeholder="#kalászd #friss #pékség"></label>`
              : `<label class="field" for="p-link"><span>Link (nem kötelező)</span><input class="input" id="p-link" value="${esc(p.link)}" placeholder="https://morzsapekseg.hu/rendeles" inputmode="url"></label>`}
          </section>` : ''}
          ${needsMedia() ? `<section class="form-card"><h3>${p.kind === 'reels' ? 'Borítókép és videó' : 'Kép'}</h3>
            <div class="upload">${p.media.map((m, i) => `<span style="position:relative"><img src="${esc(m.url)}" alt=""><button type="button" class="btn btn-text btn-sm" data-rm="${i}" aria-label="Kép eltávolítása">${icon('close')}</button></span>`).join('')}
              ${p.media.length < maxMedia() ? `<label class="btn btn-secondary" for="p-file">${icon('photo')}<span>Kép feltöltése</span></label><input id="p-file" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only">` : ''}
              <span class="help" id="p-upmsg">${maxMedia() > 1 ? `${p.media.length}/${maxMedia()} kép` : 'JPG, PNG vagy WebP.'}</span></div>${errLine('media')}
            ${p.kind === 'reels' ? `<div class="field-row">
              <label class="field" for="p-vlen"><span>Videó hossza (mp)</span><input class="input num" id="p-vlen" type="number" min="3" max="90" value="${p.video?.length ?? 20}"></label>
              <label class="field" for="p-vnote"><span>Mi történik a videóban?</span><input class="input" id="p-vnote" value="${esc(p.video?.note ?? '')}" placeholder="pl. 15 mp alatt a dagasztástól a kész kifliig"></label></div>` : ''}
          </section>` : ''}
          <section class="form-card"><h3>Mikor?</h3>
            <div class="field-row">
              <label class="field" for="p-day"><span>Nap</span><select class="select" id="p-day">${Array.from({ length: days }, (_, i) => i).filter((i) => i >= simDay).map((i) => `<option value="${i}"${p.day === i ? ' selected' : ''}>${huDate(dateOf(market, i))}${i === simDay ? ' (ma)' : ''}</option>`).join('')}</select>${errLine('day')}</label>
              <label class="field" for="p-time"><span>Időpont</span><input class="input num" id="p-time" type="time" step="900" value="${esc(p.time)}">${errLine('time')}</label>
            </div>
            <p class="help">${active.length ? `Legjobb időpontok a közönségednek: <b>${hoursText(active)} óra</b>. ${inActive ? 'A választott időpont ezek közé esik.' : 'A választott időpont nem ezek közé esik, kevesebben látják.'}` : ''}</p>
          </section>
          <section class="form-card"><h3>Tartalomterv</h3>
            <div class="field-row">
              <label class="field" for="p-topic"><span>Téma (a tervező listájához)</span><input class="input" id="p-topic" value="${esc(p.topic)}" maxlength="60" placeholder="pl. Új termék: kakaós csiga"></label>
              <label class="field" for="p-loc"><span>Helyszín (nem kötelező)</span><input class="input" id="p-loc" value="${esc(p.location)}" maxlength="60" placeholder="pl. Morzsa Pékség, Kalászd"></label>
            </div></section>
        </div>
        <aside class="wiz-side"><div class="side-block"><h4>Előnézet: ${esc(SURFACES[sk()].label)}</h4>${preview()}</div></aside>
      </div>`;
    root.querySelector('.wiz-main').scrollTop = keep;
  };

  const preview = () => {
    const page = state.ws.page ?? {};
    const initials = (page.name ?? 'SMS').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    const vertical = p.kind !== 'post';
    const media = p.media[0]?.url ? `<img src="${esc(p.media[0].url)}" alt="">` : (p.kind === 'post' && p.type === 'text' ? '' : 'Kép helye');
    const text = p.kind === 'story' ? '' : `${esc(p.text || 'A poszt szövege itt jelenik meg.')}${p.surface === 'ig' && p.hashtags ? `\n${esc(p.hashtags)}` : ''}`;
    return `<div class="preview">
      <div class="pv-head"><span class="pv-avatar">${page.profile?.url ? `<img src="${esc(page.profile.url)}" alt="">` : esc(initials)}</span><div><b>${esc(page.name || 'Az oldalad')}</b><small>${esc(p.location || huDate(dateOf(market, p.day)) + ' ' + p.time)}</small></div></div>
      ${p.surface === 'fb' && p.kind === 'post' ? `<div class="pv-text">${text}</div>` : ''}
      ${media ? `<div class="pv-media${vertical ? ' vertical' : ''}">${media}</div>` : ''}
      ${p.kind === 'post' && p.type === 'carousel' && p.media.length > 1 ? `<p class="help" style="padding:6px 12px">1/${p.media.length} kép – lapozható</p>` : ''}
      ${p.surface === 'ig' && p.kind === 'post' ? `<div class="pv-text" style="padding-top:10px"><b>${esc(page.name || 'oldalad')}</b> ${text}</div>` : ''}
      ${p.kind === 'reels' && p.text ? `<div class="pv-text" style="padding-top:10px">${text}</div>` : ''}
      ${p.link && p.surface === 'fb' && p.kind === 'post' ? `<div class="pv-foot"><div><small>${esc(p.link.replace(/^https?:\/\//, '').split('/')[0])}</small></div></div>` : ''}
    </div>`;
  };

  root.addEventListener('input', (e) => {
    const v = e.target.value;
    switch (e.target.id) {
      case 'p-text': p.text = v; break;
      case 'p-tags': p.hashtags = v; break;
      case 'p-link': p.link = v; break;
      case 'p-topic': p.topic = v; break;
      case 'p-loc': p.location = v; break;
      case 'p-vlen': p.video = { ...(p.video ?? {}), length: Number(v) || null }; break;
      case 'p-vnote': p.video = { ...(p.video ?? {}), note: v }; break;
      default: return;
    }
    const side = root.querySelector('.wiz-side');
    if (side) side.innerHTML = `<div class="side-block"><h4>Előnézet: ${esc(SURFACES[sk()].label)}</h4>${preview()}</div>`;
  });
  root.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.name === 'surface') { const s = SURFACES[el.value]; p.surface = s.surface; p.kind = s.kind; if (p.media.length > maxMedia()) p.media = p.media.slice(0, maxMedia()); }
    else if (el.name === 'ptype') { p.type = el.value; if (p.media.length > maxMedia()) p.media = p.media.slice(0, maxMedia()); }
    else if (el.id === 'p-day') p.day = Number(el.value);
    else if (el.id === 'p-time') p.time = el.value;
    else if (el.id === 'p-file' && el.files?.[0]) {
      root.querySelector('#p-upmsg').textContent = 'Feltöltés…';
      try { p.media.push(await uploadImage(state.ws.id, el.files[0])); }
      catch (err) { root.querySelector('#p-upmsg').textContent = err.reason === 'type' ? 'Csak JPG, PNG vagy WebP képet tölthetsz fel.' : 'A feltöltés nem sikerült. Próbáld újra.'; return; }
    } else return;
    if (Object.keys(errors).length) errors = validate();
    draw();
  });
  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close]')) return close();
    const rm = e.target.closest('[data-rm]');
    if (rm) { p.media.splice(Number(rm.dataset.rm), 1); draw(); return; }
    const sv = e.target.closest('[data-save]');
    if (!sv) return;
    errors = sv.dataset.save === 'scheduled' ? validate() : {};
    if (Object.keys(errors).length) { draw(); root.querySelector('.err')?.scrollIntoView({ block: 'center' }); toast('Néhány mező hiányzik. Pirossal jelöltük.'); return; }
    saving = true; draw();
    const data = {
      surface: p.surface, kind: p.kind, type: p.kind === 'post' ? p.type : p.kind, text: p.kind === 'story' ? '' : p.text,
      media: needsMedia() ? p.media : [], link: p.surface === 'fb' ? p.link : '', hashtags: p.surface === 'ig' ? p.hashtags : '',
      location: p.location, topic: p.topic, day: p.day, time: p.time, hour: hour(),
      video: p.kind === 'reels' ? p.video : null, status: sv.dataset.save, by: ctx.uid,
    };
    try {
      if (existing) await store.update('posts', existing.id, data); else await store.add('posts', data);
      close();
      toast(data.status === 'draft' ? 'Piszkozat mentve.' : data.day === simDay ? 'A poszt ma megjelenik: a nap lefuttatásakor látod az eredményét.' : `Ütemezve: ${huDate(dateOf(market, data.day))} ${data.time}.`);
    } catch { saving = false; draw(); toast('A mentés nem sikerült. Próbáld újra.'); }
  });

  draw();
}

export { fmt };
