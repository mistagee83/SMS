// App shell: sidebar, top bar, user menu and the hash router. Used by the student app and the teacher page.
import { icon } from './icons.js';
import { routeFor } from './nav.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function initials(name) {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '?').slice(0, 2)).toUpperCase();
}

/**
 * Renders the shell into `root`.
 * opts: { nav, roleLabel, user: { name, sub }, workspace: { title, sub } | null, simDay: string | null,
 *         renderPage(entry, el), onSignOut() }
 */
export function mountShell(root, opts) {
  const { nav, user, workspace } = opts;
  root.className = 'shell';
  root.innerHTML = `
    <aside class="side" id="side" aria-label="Főmenü">
      <a class="logo" href="#${nav[0].id}"><img src="/img/logo.svg" alt=""><span><b>SMS</b><small>Social Marketing Simulator</small></span></a>
      <nav>${nav.map((n) => `<a class="nav-item" href="#${n.id}" data-id="${n.id}">${icon(n.icon)}<span>${esc(n.label)}</span></a>`).join('')}</nav>
      <p class="side-foot">Oktatási szimulátor. Nem kapcsolódik a Metához, a Facebookhoz vagy az Instagramhoz.</p>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="btn btn-secondary menu-btn" type="button" id="menu-btn" aria-controls="side" aria-expanded="false">${icon('menu')}<span>Menü</span></button>
        <div class="ws">${workspace
          ? `<b>${esc(workspace.title)}</b><small>${esc(workspace.sub)}</small>`
          : `<b>${esc(opts.roleLabel)}</b><small>${esc(opts.noWorkspace ?? '')}</small>`}</div>
        <div class="top-right">
          <div class="top-extra" id="top-extra"></div>
          <div class="user">
            <button class="user-btn" type="button" id="user-btn" aria-haspopup="menu" aria-expanded="false">
              <span class="avatar">${esc(initials(user.name))}</span><span>${esc(user.name)}</span>
            </button>
            <div class="user-menu" id="user-menu" role="menu" hidden>
              <div class="who"><b>${esc(user.name)}</b><small>${esc(user.sub)}</small></div>
              <button type="button" role="menuitem" id="sign-out">Kijelentkezés</button>
            </div>
          </div>
        </div>
      </header>
      <p class="alert alert-warn pc-hint" style="margin:12px 16px 0">PC-n kényelmesebb: a táblázatok és a kampányépítő széles képernyőre készültek.</p>
      <main class="content" id="page" tabindex="-1"></main>
    </div>`;

  const page = root.querySelector('#page');
  const menuBtn = root.querySelector('#menu-btn');
  const userBtn = root.querySelector('#user-btn');
  const userMenu = root.querySelector('#user-menu');

  const setNav = (open) => { root.classList.toggle('nav-open', open); menuBtn.setAttribute('aria-expanded', String(open)); };
  menuBtn.addEventListener('click', () => setNav(!root.classList.contains('nav-open')));
  root.addEventListener('click', (e) => {
    if (root.classList.contains('nav-open') && (e.target === root || e.target.closest('.nav-item'))) setNav(false);
    if (!e.target.closest('.user')) { userMenu.hidden = true; userBtn.setAttribute('aria-expanded', 'false'); }
  });
  userBtn.addEventListener('click', () => {
    userMenu.hidden = !userMenu.hidden;
    userBtn.setAttribute('aria-expanded', String(!userMenu.hidden));
  });
  root.querySelector('#sign-out').addEventListener('click', opts.onSignOut);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setNav(false); userMenu.hidden = true; } });

  const show = () => {
    const entry = routeFor(nav, location.hash);
    root.querySelectorAll('.nav-item').forEach((a) => {
      if (a.dataset.id === entry.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = `${entry.label} · SMS`;
    opts.renderPage(entry, page);
  };
  window.addEventListener('hashchange', show);
  show();

  return {
    /** Re-renders the current view (after data changes). */
    refresh: show,
    /** Updates the workspace line of the top bar. */
    setWorkspace(title, sub) {
      root.querySelector('.ws').innerHTML = `<b>${esc(title)}</b><small>${esc(sub)}</small>`;
    },
    topExtra: root.querySelector('#top-extra'),
    page,
  };
}

/** A designed empty state for a view whose content arrives in a later phase. */
export function renderPlaceholder(entry, el) {
  el.innerHTML = `
    <div class="page-head"><h1>${esc(entry.label)}</h1></div>
    <section class="card empty">
      <div class="empty-icon">${icon(entry.icon)}</div>
      <h2>Ez a nézet még épül</h2>
      <p>${esc(entry.lead)}</p>
      <ul>${entry.parts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      <p class="phase">Elkészül: ${esc(entry.phase)} fázis</p>
    </section>`;
}

export { esc };
