import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUDENT_NAV, TEACHER_NAV, routeFor } from '../public/js/nav.js';

test('the student menu follows SPEC 3. in order', () => {
  assert.deepEqual(STUDENT_NAV.map((n) => n.label), [
    'Kezdőlap', 'Feladatok', 'Tervező', 'Tartalom', 'Beérkezett üzenetek',
    'Statisztikák', 'Hirdetéskezelő', 'Közönségek', 'Fogalomtár', 'Beállítások',
  ]);
});

test('route ids are unique ASCII hash names', () => {
  for (const nav of [STUDENT_NAV, TEACHER_NAV]) {
    const ids = nav.map((n) => n.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.match(id, /^[a-z0-9-]+$/);
  }
});

test('routeFor finds the entry and falls back to the first', () => {
  assert.equal(routeFor(STUDENT_NAV, '#hirdeteskezelo').label, 'Hirdetéskezelő');
  assert.equal(routeFor(STUDENT_NAV, '').id, 'kezdolap');
  assert.equal(routeFor(TEACHER_NAV, '#nincs-ilyen').id, 'attekintes');
});
