// ⓘ tooltips and links to glossary terms (SPEC 4.6). One popover for the whole page.
import { term } from './glossary.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';

/** The ⓘ button for a term. */
export function info(id) {
  const t = term(id);
  if (!t) return '';
  return `<button type="button" class="info" data-term="${id}" aria-label="Mi az a(z) ${esc(t.term)}?">${ICON}</button>`;
}

/** A term name that opens its explanation (for „Miért?” sentences). */
export function termLink(id, text) {
  const t = term(id);
  return t ? `<button type="button" class="term-link" data-term="${id}">${esc(text ?? t.term)}</button>` : esc(text);
}

/** The explanation card's HTML; `totals` gives the „Nálad:” line. */
export function termCard(id, totals) {
  const t = term(id);
  if (!t) return '';
  let mine = null;
  try { mine = totals && t.mine ? t.mine(totals) : null; } catch { mine = null; }
  const better = t.better === 'lower' ? 'Kisebb érték a jobb.' : t.better === 'higher' ? 'Nagyobb érték a jobb.' : '';
  return `
    <p class="tip-title">${esc(t.term)}${t.short ? ` <span>– ${esc(t.short)}</span>` : ''}</p>
    <p>${esc(t.def)}</p>
    ${t.formula ? `<p class="tip-formula">Számítás: ${esc(t.formula)}</p>` : ''}
    ${mine ? `<p class="tip-mine">Nálad: <strong class="num">${esc(mine)}</strong></p>` : ''}
    ${better || t.range ? `<p class="tip-note">${esc([better, t.range].filter(Boolean).join(' '))}</p>` : ''}`;
}

let pop;
let current = null;

/**
 * Wires every [data-term] in the document to the shared popover. getTotals() returns the numbers for the
 * „Nálad:” line (or null). Hover opens on mouse; click or Enter toggles (touch and keyboard).
 */
export function wireGlossary(getTotals = () => null) {
  if (!pop) {
    pop = document.createElement('div');
    pop.className = 'tip';
    pop.setAttribute('role', 'tooltip');
    pop.id = 'glossary-tip';
    pop.hidden = true;
    document.body.appendChild(pop);
  }
  const show = (btn) => {
    current = btn;
    document.dispatchEvent(new CustomEvent('sms:seen', { detail: 'glossary' }));
    pop.innerHTML = termCard(btn.dataset.term, getTotals());
    pop.hidden = false;
    btn.setAttribute('aria-describedby', 'glossary-tip');
    const r = btn.getBoundingClientRect();
    const w = Math.min(340, window.innerWidth - 32);
    pop.style.width = `${w}px`;
    const left = Math.max(16, Math.min(window.innerWidth - w - 16, r.left + r.width / 2 - w / 2));
    const below = r.bottom + 8 + pop.offsetHeight < window.innerHeight;
    pop.style.left = `${left + window.scrollX}px`;
    pop.style.top = `${(below ? r.bottom + 8 : r.top - 8 - pop.offsetHeight) + window.scrollY}px`;
  };
  const hide = () => { if (current) current.removeAttribute('aria-describedby'); current = null; pop.hidden = true; };

  document.addEventListener('mouseover', (e) => {
    const b = e.target.closest?.('[data-term]');
    if (b && b.classList.contains('info') && matchMedia('(hover: hover)').matches) show(b);
  });
  document.addEventListener('mouseout', (e) => {
    const b = e.target.closest?.('.info[data-term]');
    if (b && b === current && !b.contains(e.relatedTarget) && matchMedia('(hover: hover)').matches) hide();
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-term]');
    if (b) { e.preventDefault(); e.stopPropagation(); if (current === b && !pop.hidden) hide(); else show(b); return; }
    if (!e.target.closest?.('.tip')) hide();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', hide, { passive: true });
}
