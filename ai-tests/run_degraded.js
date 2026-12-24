 //Mide cómo se comporta la IA cuando Hugging Face no responde (modo degradado).
 // Usa la misma lógica del servidor (functions/index.js) sobre dataset.json.
 //No llama a ningún servicio externo.
 
 //   node run_degraded.js
 
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const file = process.env.FUNCTIONS_INDEX || path.join(__dirname, '..', 'functions', 'index.js');
const src = fs.readFileSync(file, 'utf8');
const start = src.indexOf('const KEYWORDS = {');
const end = src.indexOf('// Llama al pipeline SentenceSimilarity de HF.');
if (start < 0 || end < start) throw new Error('No pude extraer la lógica de index.js.');
const L = vm.runInNewContext(
  `${src.slice(start, end)}\n({ classifyByKeywords, detectOffensiveWordsLocally, jaccardSimilarity });`, {});
const ds = JSON.parse(fs.readFileSync(path.join(__dirname, 'dataset.json'), 'utf8'));
const pct = (x) => (Number.isFinite(x) ? `${(x * 100).toFixed(1).replace('.', ',')} %` : 'n/a');

// 1) Lenguaje ofensivo: la lista local se evalúa siempre primero; si HF falla, responde "no ofensivo".
let tp = 0, fp = 0, fn = 0, tn = 0;
for (const r of ds.offensive) {
  const p = L.detectOffensiveWordsLocally(r.text).length > 0;
  if (p && r.expected) tp++; else if (p) fp++; else if (r.expected) fn++; else tn++;
}
console.log('## Lenguaje ofensivo (solo lista local)');
console.log(`VP ${tp}, FP ${fp}, FN ${fn}, VN ${tn} | precisión ${pct(tp / (tp + fp))} | exhaustividad ${pct(tp / (tp + fn))} | exactitud ${pct((tp + tn) / ds.offensive.length)}`);

// 2) Duplicados: si HF falla, siempre "no duplicado". Sin clave, se usa Jaccard >= 0,45 (como en el servidor).
const dups = ds.duplicates;
const nDup = dups.filter((r) => r.expected).length;
let a = { tp: 0, fp: 0, fn: 0, tn: 0 };
const dj = [];
for (const r of dups) {
  const j = L.jaccardSimilarity(r.a, r.b);
  if (r.expected) dj.push(j);
  const p = j >= 0.45;
  if (p && r.expected) a.tp++; else if (p) a.fp++; else if (r.expected) a.fn++; else a.tn++;
}
dj.sort((x, y) => x - y);
console.log('\n## Reportes duplicados');
console.log(`HF con error: siempre "no duplicado" -> detectados 0 de ${nDup}; exactitud ${pct((dups.length - nDup) / dups.length)}`);
console.log(`Sin clave (Jaccard >= 0,45): VP ${a.tp}, FP ${a.fp}, FN ${a.fn}, VN ${a.tn}; Jaccard de los duplicados reales: mín ${dj[0].toFixed(2)}, máx ${dj[dj.length - 1].toFixed(2)}`);

// 3) Tipo de problema: palabras clave; si no hay coincidencia, el servidor responde 502 (sin sugerencia).
let ans = 0, ok = 0;
const per = {};
for (const r of ds.problemType) {
  const k = L.classifyByKeywords(r.text);
  per[r.expected] ??= { n: 0, ans: 0, ok: 0 };
  per[r.expected].n++;
  if (k) { ans++; per[r.expected].ans++; if (k.type === r.expected) { ok++; per[r.expected].ok++; } }
}
console.log('\n## Tipo de problema (solo palabras clave)');
console.log(`Con sugerencia: ${ans} de ${ds.problemType.length}; aciertos: ${ok}; exactitud total ${pct(ok / ds.problemType.length)}; sobre las respondidas ${pct(ok / ans)}`);
for (const [c, v] of Object.entries(per)) console.log(`  ${c}: ${v.ok} aciertos, ${v.ans} con sugerencia, de ${v.n}`);