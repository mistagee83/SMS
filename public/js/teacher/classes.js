// Osztályok (SPEC 8.1): classes, student accounts from a pasted list, printable login slips, new password,
// archive and delete.
import { icon } from '../icons.js';
import { esc, toast, confirmDialog, openDrawer } from '../ui.js';
import { MISSIONS } from '/engines/tutorial/index.js';

const view = { classId: null };

export function renderClasses(el, ctx) {
  const { state, store } = ctx;
  const classes = state.classes;
  if (view.classId && !classes.some((c) => c.id === view.classId)) view.classId = null;
  const cls = classes.find((c) => c.id === view.classId) ?? null;
  if (!cls) return list(el, ctx);
  const students = state.students.filter((s) => s.classId === cls.id).sort((a, b) => a.displayName.localeCompare(b.displayName, 'hu'));
  el.innerHTML = `
    <div class="page-head"><button class="btn btn-text" type="button" id="back">← Osztályok</button></div>
    <div class="page-head"><h1>${esc(cls.name)}</h1>
      <span class="chip ${cls.archived ? 'chip-muted' : 'chip-ok'}">${cls.archived ? 'Archivált' : 'Aktív'}</span>
      <button class="btn btn-primary" type="button" id="add">${icon('plus')}<span>Diákok hozzáadása</span></button></div>
    <p class="page-lead">Osztálykód: <b class="num">${esc(cls.code)}</b> · ${esc(cls.year ?? '')} · ${students.length} diák. A felhasználónév formája: <span class="num">${esc(cls.code)}-keresztnév</span>. A jelszót csak létrehozáskor és új jelszó kérésekor látod: nyomtasd ki vagy add át rögtön.</p>
    <section class="panel table-wrap">
      ${students.length ? `<table class="data"><thead><tr><th>Név</th><th>Felhasználónév</th><th>Utolsó belépés</th><th>Bevezető</th><th></th></tr></thead><tbody>
        ${students.map((s) => `<tr><td><b>${esc(s.displayName)}</b></td><td class="num">${esc(s.username)}</td>
          <td>${s.lastLoginAt ? new Date(s.lastLoginAt.seconds * 1000).toLocaleString('hu-HU') : '<span class="muted">Még nem lépett be</span>'}</td>
          <td>${introText(state, s.id)}</td>
          <td class="r" style="white-space:nowrap"><button class="btn btn-text btn-sm" type="button" data-reset="${s.id}">Új jelszó</button>
          <button class="btn btn-text btn-sm" type="button" data-del="${s.id}" aria-label="${esc(s.displayName)} törlése">${icon('trash')}</button></td></tr>`).join('')}
      </tbody></table>` : '<div class="empty-row"><b>Még nincs diák az osztályban</b>A „Diákok hozzáadása” gombbal illeszd be a névsort.</div>'}
    </section>
    <div class="page-head">
      <button class="btn btn-secondary" type="button" id="archive">${cls.archived ? 'Archiválás visszavonása' : 'Osztály archiválása'}</button>
      <button class="btn btn-danger" type="button" id="delete">${icon('trash')}<span>Osztály törlése minden adattal</span></button>
    </div>
    <p class="help">Archivált osztály diákjai nem tudnak belépni. A törlés a diákfiókokat, a feladatokat és a munkaterületeket is törli, és nem vonható vissza.</p>`;

  el.querySelector('#back').onclick = () => { view.classId = null; ctx.refresh(); };
  el.querySelector('#add').onclick = () => addStudents(ctx, cls);
  el.querySelector('#archive').onclick = async () => {
    try { await store.updateClass(cls.id, { archived: !cls.archived }); toast(cls.archived ? 'Az osztály újra aktív.' : 'Archiválva.'); } catch { toast('Nem sikerült.'); }
  };
  el.querySelector('#delete').onclick = async () => {
    if (!await confirmDialog({ title: `${cls.name} törlése`, text: `${students.length} diákfiók, az osztály minden feladata és munkaterülete törlődik. Ez nem vonható vissza.`, ok: 'Végleges törlés' })) return;
    toast('Törlés folyamatban…');
    try { await store.call('deleteClass', { classId: cls.id }); view.classId = null; toast('Az osztály törölve.'); } catch { toast('A törlés nem sikerült.'); }
  };
  el.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', async () => {
    const s = students.find((x) => x.id === b.dataset.reset);
    if (!await confirmDialog({ title: 'Új jelszó', text: `${s.displayName} régi jelszava nem lesz érvényes.`, ok: 'Új jelszó', danger: false })) return;
    try { const r = await store.call('resetStudentPassword', { uid: s.id }); printSlips(cls, [{ name: s.displayName, username: r.username, password: r.password }]); }
    catch { toast('Nem sikerült új jelszót adni.'); }
  }));
  el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    const s = students.find((x) => x.id === b.dataset.del);
    if (!await confirmDialog({ title: `${s.displayName} törlése`, text: 'A diákfiók és az egyéni munkaterületei törlődnek. Csoportos munkából csak kikerül.' })) return;
    try { await store.call('deleteStudent', { uid: s.id }); toast('Törölve.'); } catch { toast('A törlés nem sikerült.'); }
  }));
}

function list(el, ctx) {
  const { state, store } = ctx;
  const count = (id) => state.students.filter((s) => s.classId === id).length;
  el.innerHTML = `
    <div class="page-head"><h1>Osztályok</h1><button class="btn btn-primary" type="button" id="new">${icon('plus')}<span>Új osztály</span></button></div>
    <section class="panel table-wrap">
      ${state.classes.length ? `<table class="data"><thead><tr><th>Osztály</th><th>Kód</th><th>Tanév</th><th class="r">Diákok</th><th>Állapot</th></tr></thead><tbody>
        ${state.classes.map((c) => `<tr><td><div class="cell-name"><button type="button" data-open="${c.id}">${esc(c.name)}</button></div></td><td class="num">${esc(c.code)}</td><td>${esc(c.year ?? '')}</td>
          <td class="r num">${count(c.id)}</td><td><span class="chip ${c.archived ? 'chip-muted' : 'chip-ok'}">${c.archived ? 'Archivált' : 'Aktív'}</span></td></tr>`).join('')}
      </tbody></table>` : '<div class="empty-row"><b>Még nincs osztályod</b>Hozz létre egyet, és add hozzá a diákokat a névsorból.</div>'}
    </section>`;
  el.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { view.classId = b.dataset.open; ctx.refresh(); }));
  el.querySelector('#new').onclick = () => {
    const { body, close } = openDrawer('Új osztály');
    body.innerHTML = `<form class="form-card" id="f" novalidate>
      <label class="field" for="c-name"><span>Név</span><input class="input" id="c-name" placeholder="pl. 11.B kereskedő" maxlength="40" required></label>
      <div class="field-row">
        <label class="field" for="c-code"><span>Osztálykód (a felhasználónév eleje)</span><input class="input num" id="c-code" placeholder="pl. 11b" maxlength="10"></label>
        <label class="field" for="c-year"><span>Tanév</span><input class="input" id="c-year" value="2026/27" maxlength="12"></label>
      </div>
      <p class="help">A kódban csak kisbetű és szám maradhat (a többit elhagyjuk). Kollégáknak például „kollegak”.</p>
      <p class="err" id="err" hidden></p>
      <div><button class="btn btn-primary" type="submit">Létrehozás</button></div></form>`;
    body.querySelector('#f').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = body.querySelector('#c-name').value.trim();
      if (!name) return;
      try {
        const r = await store.call('createClass', { name, code: body.querySelector('#c-code').value || name, year: body.querySelector('#c-year').value });
        close(); view.classId = r.id; ctx.refresh(); toast('Osztály létrehozva.');
      } catch (err) {
        const m = body.querySelector('#err');
        m.textContent = err.reason === 'code-taken' ? 'Ez az osztálykód már foglalt. Válassz másikat.' : 'Nem sikerült létrehozni.';
        m.hidden = false;
      }
    });
  };
}

function addStudents(ctx, cls) {
  const { body, close } = openDrawer(`Diákok hozzáadása – ${cls.name}`);
  body.innerHTML = `<form class="form-card" id="f" novalidate>
    <label class="field" for="names"><span>Névsor (soronként egy név)</span>
      <textarea class="input" id="names" style="min-height:240px" placeholder="Kovács Anna&#10;Nagy Béla&#10;Szabó Cili"></textarea></label>
    <p class="help">Beillesztheted az e-naplóból is; a sorszámokat elhagyjuk. A felhasználónév a keresztnévből lesz (pl. ${esc(cls.code)}-anna). E-mail-cím nem kell.</p>
    <div><button class="btn btn-primary" type="submit">Fiókok létrehozása</button></div></form>`;
  body.querySelector('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const names = body.querySelector('#names').value;
    if (!names.trim()) return;
    const btn = body.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Létrehozás…';
    try {
      const r = await ctx.store.call('createStudents', { classId: cls.id, names });
      close();
      printSlips(cls, r.students.map((s) => ({ name: s.name, username: s.username, password: s.password })));
    } catch { btn.disabled = false; btn.textContent = 'Fiókok létrehozása'; toast('Nem sikerült létrehozni a fiókokat.'); }
  });
}

/** A student's intro missions (SPEC 8.4): „2/3 kész · 3. folyamatban”. */
function introText(state, uid) {
  const mine = state.introWorkspaces.filter((w) => (w.memberUids ?? []).includes(uid));
  if (!mine.length) return '<span class="muted">Nem kezdte el</span>';
  const done = mine.filter((w) => (w.tutorial?.seen ?? []).includes('complete')).length;
  const open = mine.filter((w) => !(w.tutorial?.seen ?? []).includes('complete')).map((w) => w.tutorial.mission);
  const chip = done === MISSIONS.length ? 'chip-ok' : 'chip-learn';
  return `<span class="chip ${chip}">${done}/${MISSIONS.length} kész</span>${open.length ? ` <span class="help">${open.join(', ')}. folyamatban</span>` : ''}`;
}

/** Login slips: shown once, printable (one card per student, cut along the lines). */
export function printSlips(cls, rows) {
  document.dispatchEvent(new CustomEvent('sms:seen', { detail: 'slips' }));
  const { body } = openDrawer(`Belépési adatok – ${cls.name}`);
  body.innerHTML = `
    <p class="alert alert-warn">A jelszavakat most látod utoljára. Nyomtasd ki vagy másold ki, mielőtt bezárod.</p>
    <div class="page-head"><button class="btn btn-primary" type="button" id="print">Nyomtatás</button><button class="btn btn-secondary" type="button" id="copy">Másolás táblázatként</button></div>
    <div class="slips">${rows.map((r) => `<div class="slip"><b>${esc(r.name)}</b>
      <span>Cím: <span class="num">${esc(location.host)}</span></span>
      <span>Felhasználónév: <span class="num">${esc(r.username)}</span></span>
      <span>Jelszó: <span class="num">${esc(r.password)}</span></span></div>`).join('')}</div>`;
  body.querySelector('#print').onclick = () => {
    const sheet = document.createElement('div');
    sheet.className = 'print-sheet';
    sheet.innerHTML = `<h1>SMS – ${esc(cls.name)}</h1>${body.querySelector('.slips').outerHTML}`;
    document.body.appendChild(sheet);
    window.print();
    setTimeout(() => sheet.remove(), 500);
  };
  body.querySelector('#copy').onclick = async () => {
    const text = ['Név\tFelhasználónév\tJelszó', ...rows.map((r) => `${r.name}\t${r.username}\t${r.password}`)].join('\n');
    try { await navigator.clipboard.writeText(text); toast('Kimásolva. Táblázatkezelőbe beillesztheted.'); } catch { toast('A másolás nem sikerült.'); }
  };
}
