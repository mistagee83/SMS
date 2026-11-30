// The locked ads manager behind the sign-in card: a static picture of a running campaign (example figures),
// built from the same menu and components as the app, so the first screen already shows what SMS is.
import { icon } from './icons.js';
import { STUDENT_NAV } from './nav.js';

const ROWS = [
  ['on', 'Tavaszi akció – Forgalom', ['chip-ok', 'Aktív'], '412', '18 940', '54 Ft', '22 260 Ft'],
  ['on', 'Kifli-hét – Ismertség', ['chip-learn', 'Tanulási szakasz'], '25 240', '25 240', '0,65 Ft', '16 260 Ft'],
  ['', 'Tortarendelés – Potenciális ügyfelek', ['chip-bad', 'Elutasítva'], '–', '–', '–', '0 Ft'],
  ['on', 'Hétvégi reggeli – Interakció', ['chip-warn', 'Ütemezve'], '–', '–', '–', '0 Ft'],
  ['on', 'Anyák napja – Értékesítés', ['chip-ok', 'Aktív'], '38', '9 870', '410 Ft', '15 580 Ft'],
];

function chart() {
  const spend = [6200, 7400, 8100, 7900, 8920, 9300, 8800, 9600];
  const W = 900, H = 150, bw = W / spend.length;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${spend.map((v, i) => {
    const h = (v / 10000) * (H - 10);
    return `<rect x="${i * bw + bw * 0.2}" y="${H - h}" width="${bw * 0.6}" height="${h}" rx="4" fill="var(--sms-primary)" opacity="${i === spend.length - 1 ? 1 : 0.5}"/>`;
  }).join('')}<polyline points="${spend.map((v, i) => `${i * bw + bw / 2},${H - (v / 10000) * (H - 10) - 18}`).join(' ')}" fill="none" stroke="var(--sms-accent)" stroke-width="3"/></svg>`;
}

export function renderBackdrop(el) {
  el.innerHTML = `
    <div class="bd-app">
      <aside class="bd-side">
        <span class="logo"><img src="/img/logo.svg" alt=""><span><b>SMS</b><small>Social Marketing Simulator</small></span></span>
        ${STUDENT_NAV.map((n) => `<span class="nav-item"${n.id === 'hirdeteskezelo' ? ' aria-current="page"' : ''}>${icon(n.icon)}<span>${n.label}</span></span>`).join('')}
      </aside>
      <div class="bd-main">
        <div class="bd-top">
          <div class="ws"><b>Morzsa Pékség</b><small>3. feladat · Tavaszi kampány</small></div>
          <span class="simday">Szimulált nap: <strong class="num">márc. 12.</strong> · 5/14</span>
          <span class="btn btn-primary">Következő nap</span>
        </div>
        <div class="bd-content">
          <div class="bd-head"><h2>Hirdetéskezelő</h2><span class="btn btn-secondary">Jelentések</span><span class="btn btn-primary">+ Létrehozás</span></div>
          <div class="bd-kpis">
            <div class="card bd-kpi"><span>Elköltött összeg</span><b class="num">38 520 Ft</b></div>
            <div class="card bd-kpi"><span>Elérés</span><b class="num">44 180</b></div>
            <div class="card bd-kpi"><span>Linkkattintás</span><b class="num">612</b></div>
            <div class="card bd-kpi"><span>Átlagos CPM</span><b class="num">688 Ft</b></div>
          </div>
          <div class="card bd-table"><table>
            <tr><th>Be/Ki</th><th>Kampány</th><th>Teljesítés</th><th class="r">Eredmények</th><th class="r">Elérés</th><th class="r">Eredményenkénti költség</th><th class="r">Elköltött összeg</th></tr>
            ${ROWS.map((r) => `<tr><td><span class="tg ${r[0]}"></span></td><td class="nm">${r[1]}</td><td><span class="chip ${r[2][0]}">${r[2][1]}</span></td>${r.slice(3).map((v) => `<td class="r num">${v}</td>`).join('')}</tr>`).join('')}
          </table></div>
          <div class="card bd-chart">${chart()}</div>
        </div>
      </div>
    </div>`;
}
