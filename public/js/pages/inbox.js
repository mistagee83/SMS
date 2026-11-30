// Beérkezett üzenetek (SPEC 7.4): AI-written comments and messages under posts and ads; the student replies,
// the reply is scored (tone, helpfulness, speed) and good, quick answers lift organic reach a little.
import { dateOf } from '/engines/sim/index.js';
import { icon } from '../icons.js';
import { esc, toast } from '../ui.js';
import { huDate } from '../report.js';

const view = { filter: 'open' };

export function renderInbox(el, ctx) {
  const { state, store } = ctx;
  ctx.setTotals(null);
  if (!state.ws) {
    el.innerHTML = `<div class="page-head"><h1>Beérkezett üzenetek</h1></div><section class="card empty"><div class="empty-icon">${icon('inbox')}</div><h2>Nincs megnyitott feladat</h2><p>A posztjaid és hirdetéseid alá érkező hozzászólások itt jelennek meg.</p></section>`;
    return;
  }
  const market = state.assignment?.market ?? {};
  const simDay = state.ws.simDay ?? 0;
  const can = store.canEdit();
  const all = [...state.inbox].sort((a, b) => (b.simDay - a.simDay) || String(a.author).localeCompare(String(b.author)));
  const open = all.filter((m) => !m.reply);
  const list = view.filter === 'open' ? open : all;
  const scored = all.filter((m) => m.reply?.score != null);
  const avg = scored.length ? scored.reduce((s, m) => s + m.reply.score, 0) / scored.length : null;

  el.innerHTML = `
    <div class="page-head"><h1>Beérkezett üzenetek</h1>
      <div class="seg" role="group" aria-label="Szűrés"><button type="button" data-f="open" aria-pressed="${view.filter === 'open'}">Megválaszolatlan (${open.length})</button><button type="button" data-f="all" aria-pressed="${view.filter === 'all'}">Összes (${all.length})</button></div></div>
    <p class="page-lead">A posztjaid és hirdetéseid alá kitalált vásárlók írnak. Válaszolj nekik úgy, ahogy egy vállalkozás tenné: kedvesen, érdemben, gyorsan. A jó és gyors válasz kicsit növeli a posztjaid elérését, a figyelmen kívül hagyott hozzászólás csökkenti.${avg != null ? ` Eddigi átlagod: <b>${avg.toFixed(1).replace('.', ',')}/10</b>.` : ''}</p>
    ${list.length ? `<div style="display:flex;flex-direction:column;gap:12px">${list.map((m) => card(m, market, simDay, can)).join('')}</div>`
      : `<section class="card empty"><div class="empty-icon">${icon('inbox')}</div><h2>${all.length ? 'Mindenre válaszoltál' : 'Még nincs üzenet'}</h2><p>${all.length ? 'Szép munka. Az új hozzászólások a következő napok után érkeznek.' : 'Hozzászólások akkor érkeznek, amikor a posztjaid vagy hirdetéseid interakciókat kapnak. Léptesd a szimulációt.'}</p></section>`}`;

  el.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { view.filter = b.dataset.f; ctx.refresh(); }));
  el.querySelectorAll('form[data-reply]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = f.querySelector('textarea').value.trim();
    if (!text) { toast('Írd meg a választ.'); return; }
    f.querySelector('button').disabled = true;
    try {
      await store.reply(f.dataset.reply, { text, simDay, by: ctx.uid, at: Date.now() });
      toast('Válasz elküldve. Az értékelés pár másodperc múlva megjelenik.');
    } catch { f.querySelector('button').disabled = false; toast('A válasz nem ment el. Próbáld újra.'); }
  }));
}

function card(m, market, simDay, can) {
  const late = simDay - m.simDay - 1;
  const where = m.refType === 'ad' ? 'hirdetésedre' : 'posztodra';
  return `<article class="card brief">
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <span class="pv-avatar">${esc(String(m.author).slice(0, 1))}</span>
      <div style="flex:1;min-width:0"><b>${esc(m.author)}</b><small class="sub">${m.kind === 'message' ? 'Privát üzenet' : 'Hozzászólás'} a(z) ${where} · ${huDate(dateOf(market, m.simDay))}</small></div>
      ${!m.reply && late >= 1 ? `<span class="chip chip-warn">${late} napja vár</span>` : ''}
    </div>
    ${m.refText ? `<p class="help">„${esc(m.refText)}”</p>` : ''}
    <p>${esc(m.text)}</p>
    ${m.reply ? `<div class="alert ${m.reply.score == null ? 'alert-warn' : m.reply.score >= 7 ? 'alert-ok' : m.reply.score >= 4 ? 'alert-warn' : 'alert-bad'}">
        <p><b>A válaszod:</b> ${esc(m.reply.text)}</p>
        ${m.reply.score != null ? `<p style="margin-top:6px"><b>${String(m.reply.score).replace('.', ',')}/10</b> · hangnem ${m.reply.tone}/10 · segítőkészség ${m.reply.helpfulness}/10 · gyorsaság ${m.reply.speed}/10. ${esc(m.reply.feedback ?? '')}</p>`
          : m.reply.scoring === false ? `<p style="margin-top:6px">${esc(m.reply.feedback ?? '')}</p>` : '<p style="margin-top:6px">Értékelés folyamatban…</p>'}
      </div>`
      : can ? `<form data-reply="${m.id}" style="display:flex;flex-direction:column;gap:8px">
        <label class="sr-only" for="r-${m.id}">Válasz ${esc(m.author)} részére</label>
        <textarea class="input" id="r-${m.id}" maxlength="1000" placeholder="Válasz a vállalkozás nevében…"></textarea>
        <div><button class="btn btn-primary btn-sm" type="submit">Válasz küldése</button></div></form>` : ''}
  </article>`;
}
