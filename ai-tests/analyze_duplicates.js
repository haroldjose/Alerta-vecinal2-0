/**
 * Análisis del umbral de similitud para duplicados a partir de resultados ya guardados.
 * No llama a ningún servicio. Muestra el barrido de umbrales (solo informativo),
 * la validación cruzada dejando uno fuera (LOOCV) y los intervalos de incertidumbre.
 *
 *   node analyze_duplicates.js results/hf-AAAA-MM-DDTHH-MM-SS-SSSZ/resultados.json
 */
const fs = require('node:fs');
const file = process.argv[2];
if (!file) { console.error('Uso: node analyze_duplicates.js <resultados.json>'); process.exit(1); }
const rows = JSON.parse(fs.readFileSync(file, 'utf8')).results.duplicates.rows;
const JACCARD = 0.10; // prefiltro del servidor
const pct = (x) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
const predict = (r, th) => r.jaccard >= JACCARD && r.cosine >= th;

function metrics(rs, th) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const r of rs) {
    const p = predict(r, th);
    if (p && r.expected) tp++; else if (p) fp++; else if (r.expected) fn++; else tn++;
  }
  const prec = tp + fp ? tp / (tp + fp) : 0, rec = tp + fn ? tp / (tp + fn) : 0;
  const f1 = prec + rec ? (2 * prec * rec) / (prec + rec) : 0;
  return { tp, fp, fn, tn, prec, rec, f1, acc: (tp + tn) / rs.length };
}
function wilson(k, n, z = 1.96) {
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n);
  const a = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [(c - a) / d, (c + a) / d];
}
const ic = (k, n) => { const [a, b] = wilson(k, n); return `${pct(k / n)} (IC 95 %: ${pct(a)} a ${pct(b)})`; };

const grid = []; for (let t = 0.30; t < 0.901; t += 0.05) grid.push(Math.round(t * 100) / 100);
const nPos = rows.filter((r) => r.expected).length;

console.log(`# Duplicados: ${rows.length} pares (${nPos} duplicados y ${rows.length - nPos} distintos)\n`);
console.log('## Barrido de umbrales sobre los mismos pares (solo informativo: NO sirve para elegir el umbral)');
console.log('| Umbral | VP/FP/FN/VN | Precisión | Exhaustividad | F1 |\n|---|---|---|---|---|');
for (const t of [0.50, 0.55, 0.60, 0.65, 0.70]) {
  const m = metrics(rows, t);
  console.log(`| ${String(t).replace('.', ',')} | ${m.tp}/${m.fp}/${m.fn}/${m.tn} | ${pct(m.prec)} | ${pct(m.rec)} | ${pct(m.f1)} |`);
}

function bestThreshold(train) {
  const sc = grid.map((t) => [metrics(train, t).f1, t]);
  const mx = Math.max(...sc.map((s) => s[0]));
  const ts = sc.filter((s) => Math.abs(s[0] - mx) < 1e-9).map((s) => s[1]).sort((a, b) => a - b);
  return ts[Math.floor(ts.length / 2)]; // mediana de los empates
}
let tp = 0, fp = 0, fn = 0, tn = 0; const chosen = new Set();
rows.forEach((r, i) => {
  const t = bestThreshold(rows.filter((_, j) => j !== i)); chosen.add(t);
  const p = predict(r, t);
  if (p && r.expected) tp++; else if (p) fp++; else if (r.expected) fn++; else tn++;
});
const P = tp + fp ? tp / (tp + fp) : 0, R = tp / (tp + fn), F = P + R ? (2 * P * R) / (P + R) : 0;
console.log('\n## Validación cruzada dejando uno fuera (el umbral se elige sin ver el par evaluado)');
console.log(`Umbrales elegidos en los ${rows.length} pliegues: ${[...chosen].join(', ')}`);
console.log(`VP/FP/FN/VN ${tp}/${fp}/${fn}/${tn} | precisión ${pct(P)} | exhaustividad ${ic(tp, tp + fn)} | F1 ${pct(F)} | exactitud ${ic(tp + tn, rows.length)}`);

console.log('\n## Umbral fijado de antemano (0,70) con intervalos de Wilson');
const m7 = metrics(rows, 0.70);
console.log(`Exhaustividad ${ic(m7.tp, m7.tp + m7.fn)} | exactitud ${ic(m7.tp + m7.tn, rows.length)}`);

let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
function bootF1(th) {
  const fs_ = [];
  for (let b = 0; b < 5000; b++) {
    const s = rows.map(() => rows[Math.floor(rnd() * rows.length)]);
    if (!s.some((r) => r.expected)) continue;
    fs_.push(metrics(s, th).f1);
  }
  fs_.sort((a, b) => a - b);
  return `${pct(fs_[Math.floor(0.025 * fs_.length)])} a ${pct(fs_[Math.floor(0.975 * fs_.length)])}`;
}
console.log(`F1 con umbral 0,70, bootstrap IC 95 %: ${bootF1(0.70)} | con umbral 0,60: ${bootF1(0.60)}`);