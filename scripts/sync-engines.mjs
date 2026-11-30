// Copies engines/ into functions/engines/ and public/engines/, so the Cloud Functions and the browser run
// exactly the same simulation code (SPEC 13.). Runs before every functions and hosting deploy (firebase.json
// predeploy) and before the emulators. The copies are gitignored: never edit them.
import { cpSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
for (const target of [join(root, 'functions', 'engines'), join(root, 'public', 'engines')]) {
  rmSync(target, { recursive: true, force: true });
  cpSync(join(root, 'engines'), target, { recursive: true });
}
console.log('functions/engines/ and public/engines/ refreshed');
