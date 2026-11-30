// Small UI helpers shared by the views: escaping, toast, confirm dialog, drawer, CSV download, charts.
import { icon } from './icons.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let toastTimer;
export function toast(text) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

/** In-page confirmation (the browser's confirm() is not used). Resolves true/false. */
export function confirmDialog({ title, text, ok = 'Törlés', danger = true }) {
  return new Promise((resolve) => {
    const ov = document.createElement('div');
    ov.className = 'overlay dialog-overlay';
    const dlg = document.createElement('div');
    dlg.className = 'dialog';
    dlg.setAttribute('role', 'alertdialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p>
      <div class="actions"><button class="btn btn-secondary" type="button" data-r="0">Mégse</button>
      <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-r="1">${esc(ok)}</button></div>`;
    const done = (v) => { ov.remove(); dlg.remove(); document.removeEventListener('keydown', key); resolve(v); };
    const key = (e) => { if (e.key === 'Escape') done(false); };
    dlg.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); });
    ov.addEventListener('click', () => done(false));
    document.addEventListener('keydown', key);
    document.body.append(ov, dlg);
    dlg.querySelector('[data-r="1"]').focus();
  });
}

/** Opens a right-hand drawer; returns { body, close }. */
export function openDrawer(title, onClose) {
  const ov = document.createElement('div');
  ov.className = 'overlay';
  const dr = document.createElement('aside');
  dr.className = 'drawer';
  dr.setAttribute('role', 'dialog');
  dr.setAttribute('aria-modal', 'true');
  dr.setAttribute('aria-label', title);
  dr.innerHTML = `<div class="drawer-head"><h2>${esc(title)}</h2><button class="btn btn-secondary btn-sm" type="button" data-close>${icon('close')}<span>Bezárás</span></button></div><div class="drawer-body"></div>`;
  const close = () => { ov.remove(); dr.remove(); document.removeEventListener('keydown', key); onClose?.(); };
  const key = (e) => { if (e.key === 'Escape' && !document.querySelector('.dialog')) close(); };
  ov.addEventListener('click', close);
  dr.querySelector('[data-close]').addEventListener('click', close);
  document.addEventListener('keydown', key);
  document.body.append(ov, dr);
  dr.querySelector('[data-close]').focus();
  return { body: dr.querySelector('.drawer-body'), close, el: dr };
}

/** Saves text as a file (the app runs on its own site, so a download link works). */
export function download(name, text, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Daily chart: bars for one series (left axis), a line for another (right axis), all from the same scale
 * functions so marks, ticks and labels line up. series: { labels[], bars[], line[], barLabel, lineLabel, barFmt, lineFmt }
 */
export function dailyChart({ labels, bars, line, barLabel, lineLabel, barFmt, lineFmt, title }) {
  const W = 680, H = 230, pl = 64, pr = 64, pt = 12, pb = 30;
  const iw = W - pl - pr, ih = H - pt - pb;
  const n = Math.max(1, labels.length);
  const bw = iw / n;
  const nice = (v) => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return Math.ceil(v / p) * p; };
  const bMax = nice(Math.max(0, ...bars) * 1.1);
  const lVals = line.filter((x) => x != null);
  const lMax = nice(Math.max(0, ...lVals) * 1.15);
  const yb = (v) => pt + ih - (v / bMax) * ih;
  const yl = (v) => pt + ih - (v / lMax) * ih;
  const ticks = [0, 0.5, 1];
  let g = '';
  for (const t of ticks) {
    const y = pt + ih - t * ih;
    g += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="var(--sms-line)" />`;
    g += `<text x="${pl - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--sms-muted)">${esc(barFmt(bMax * t))}</text>`;
    if (lVals.length) g += `<text x="${W - pr + 8}" y="${y + 4}" font-size="11" fill="var(--sms-muted)">${esc(lineFmt(lMax * t))}</text>`;
  }
  const every = Math.ceil(n / 10);
  bars.forEach((v, i) => {
    const x = pl + i * bw + bw * 0.18;
    g += `<rect x="${x}" y="${yb(v)}" width="${bw * 0.64}" height="${Math.max(0, yb(0) - yb(v))}" rx="3" fill="var(--sms-primary)" opacity="${i === n - 1 ? 1 : 0.55}"><title>${esc(labels[i])}: ${esc(barFmt(v))}</title></rect>`;
    if (i % every === 0 || i === n - 1) g += `<text x="${pl + i * bw + bw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--sms-muted)">${esc(labels[i])}</text>`;
  });
  const pts = line.map((v, i) => (v == null ? null : [pl + i * bw + bw / 2, yl(v)])).filter(Boolean);
  if (pts.length > 1) g += `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="var(--sms-accent)" stroke-width="2.5" stroke-linejoin="round" />`;
  pts.forEach((p, i) => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 4.5 : 3}" fill="var(--sms-surface)" stroke="var(--sms-accent)" stroke-width="2" />`; });
  return `<div class="chart-card"><div class="chart-head"><b>${esc(title)}</b>
      <span class="legend"><i style="background:var(--sms-primary)"></i>${esc(barLabel)}</span>
      ${lVals.length ? `<span class="legend"><i style="background:var(--sms-accent)"></i>${esc(lineLabel)}</span>` : ''}</div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${g}</svg></div>`;
}
