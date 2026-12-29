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
const exportsOf = new Map();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]+)\}/g)) {
    m[1].split(',').forEach(s => { const n = s.trim().split(/\s+as\s+/).pop().trim(); if (n) names.add(n); });
  }
  exportsOf.set(f, names);
}
let bad = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/import\s+(?:\{([^}]*)\}|([A-Za-z0-9_$]+))?\s*(?:from\s*)?['"]([^'"]+)['"]/g)) {
    const spec = m[3];
    if (!spec.startsWith('.')) continue;
    const target = path.resolve(path.dirname(f), spec);
    if (!fs.existsSync(target)) { console.log('MISSING FILE', path.relative(root, f), '->', spec); bad++; continue; }
    const names = exportsOf.get(target) || new Set();
    const wanted = (m[1] || '').split(',').map(s => s.trim().split(/\s+as\s+/)[0].trim()).filter(Boolean);
    if (m[2]) wanted.push(m[2]);
    for (const w of wanted) if (!names.has(w)) { console.log('MISSING EXPORT', w, 'in', path.relative(root, target), 'imported by', path.relative(root, f)); bad++; }
  }
}
console.log(bad ? bad + ' problem(s)' : 'All imports resolve OK');
