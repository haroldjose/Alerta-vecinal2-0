/**
 * Evaluación final de duplicados sobre los 59 pares independientes (dataset_evaluacion.json).
 * No llama a ningún servicio: lee el resultados.json de una corrida de run_tests.js.
 *
 *   node evaluate_holdout.js results/hf-AAAA-MM-DDTHH-MM-SS-SSSZ/resultados.json
 *
 * Las tres configuraciones están FIJADAS de antemano y no se cambian después de ver
 * los resultados:
 *   A) filtro Jaccard 0,10 + similitud >= 0,70  (configuración desplegada)
 *   B) filtro Jaccard 0,10 + similitud >= 0,60  (umbral propuesto por la validación cruzada)
 *   C) sin filtro Jaccard   + similitud >= 0,60
 * Metas del documento: exhaustividad >= 80 % y precisión >= 70 %.
 */
const fs = require('node:fs');
const file = process.argv[2];
if (!file) { console.error('Uso: node evaluate_holdout.js <resultados.json>'); process.exit(1); }
const rows = JSON.parse(fs.readFileSync(file, 'utf8')).results.duplicates.rows;
if (rows.some((r) => r.cosine === null)) { console.error('Hay pares sin similitud (la llamada falló). Repite la corrida.'); process.exit(1); }

const pct = (x) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
function wilson(k, n, z = 1.96) {
  if (!n) return [0, 0];
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n);
  const a = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [(c - a) / d, (c + a) / d];
}
const ic = (k, n) => { if (!n) return 'n/d'; const [a, b] = wilson(k, n); return `${pct(k / n)} (IC ${pct(a)} a ${pct(b)})`; };

const configs = [
  { nombre: 'A) Jaccard ≥ 0,10 y similitud ≥ 0,70', jac: 0.10, th: 0.70 },
  { nombre: 'B) Jaccard ≥ 0,10 y similitud ≥ 0,60', jac: 0.10, th: 0.60 },
  { nombre: 'C) sin filtro Jaccard y similitud ≥ 0,60', jac: 0, th: 0.60 },
];
const pos = rows.filter((r) => r.expected).length;
console.log(`# Duplicados, conjunto independiente: ${rows.length} pares (${pos} duplicados, ${rows.length - pos} distintos)\n`);
console.log('| Configuración | VP/FP/FN/VN | Precisión | Exhaustividad | Exactitud | F1 | Metas |');
console.log('|---|---|---|---|---|---|---|');
for (const c of configs) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const r of rows) {
    const p = r.jaccard >= c.jac && r.cosine >= c.th;
    if (p && r.expected) tp++; else if (p) fp++; else if (r.expected) fn++; else tn++;
  }
  const prec = tp + fp ? tp / (tp + fp) : 0, rec = tp / (tp + fn);
  const f1 = prec + rec ? (2 * prec * rec) / (prec + rec) : 0;
  const okR = rec >= 0.8, okP = prec >= 0.7;
  const meta = okR && okP ? 'cumple' : (!okR && !okP ? 'no cumple' : `cumple solo ${okR ? 'exhaustividad' : 'precisión'}`);
  console.log(`| ${c.nombre} | ${tp}/${fp}/${fn}/${tn} | ${ic(tp, tp + fp)} | ${ic(tp, tp + fn)} | ${ic(tp + tn, rows.length)} | ${pct(f1)} | ${meta} |`);
}
const pasan = rows.filter((r) => r.expected && r.jaccard >= 0.10).length;
console.log(`\nDuplicados reales que superan el filtro Jaccard 0,10: ${pasan} de ${pos} (tope de exhaustividad de A y B: ${pct(pasan / pos)}).`);
console.log('\nErrores de la configuración A:');
for (const r of rows) {
  const p = r.jaccard >= 0.10 && r.cosine >= 0.70;
  if (p !== r.expected) console.log(`- ${r.id}: real ${r.expected ? 'duplicado' : 'distinto'}, Jaccard ${r.jaccard.toFixed(2)}, similitud ${r.cosine.toFixed(3)}`);
}