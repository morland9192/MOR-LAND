import fs from 'node:fs';
import path from 'node:path';
const root = '/workspace/src';
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(p);
  }
})(root);
const i18n = fs.readFileSync(path.join(root, 'core/i18n.js'), 'utf8');
const defined = new Set([...i18n.matchAll(/'([a-zA-Z0-9_.]+)':/g)].map(m => m[1]));
const used = new Set();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\bt\('([a-zA-Z0-9_.]+)'\)/g)) used.add(m[1]);
}
const missing = [...used].filter(k => !defined.has(k)).sort();
console.log('used:', used.size, 'defined:', defined.size);
if (missing.length) { console.log('MISSING KEYS:'); missing.forEach(k => console.log('  ' + k)); }
else console.log('All translation keys defined OK');
