/**
 * Evalúa la API de moderación de OpenAI (omni-moderation-latest) con las mismas
 * 44 muestras de lenguaje ofensivo de dataset.json, para compararla con la lista
 * local y con el modelo de Hugging Face.
 *
 * Solo se envían los textos sintéticos de dataset.json (nunca reportes reales).
 *
 *   OPENAI_API_KEY=<clave> node moderation_openai.js
 *   OPENAI_API_KEY=<clave> node moderation_openai.js --delay=500
 *
 * Guarda results/openai-moderation-<fecha>.json y muestra las tablas en pantalla.
 */
const fs = require('node:fs');
const path = require('node:path');

const KEY = process.env.OPENAI_API_KEY;
const delay = Number((process.argv.find((a) => a.startsWith('--delay=')) || '--delay=300').split('=')[1]);
const ENDPOINT = 'https://api.openai.com/v1/moderations';
const MODEL = 'omni-moderation-latest';
const pct = (x) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function metrics(rows, pred) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const r of rows) { const p = pred(r); if (p && r.expected) tp++; else if (p) fp++; else if (r.expected) fn++; else tn++; }
  const prec = tp + fp ? tp / (tp + fp) : 0, rec = tp / (tp + fn);
  return { tp, fp, fn, tn, prec, rec, f1: prec + rec ? (2 * prec * rec) / (prec + rec) : 0 };
}
const line = (name, m) => `| ${name} | ${m.tp}/${m.fp}/${m.fn}/${m.tn} | ${pct(m.prec)} | ${pct(m.rec)} | ${pct(m.f1)} |`;

async function moderate(text) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ model: MODEL, input: text }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const r = (await res.json()).results[0];
  return { flagged: !!r.flagged, harassment: r.category_scores?.harassment ?? 0, hate: r.category_scores?.hate ?? 0, categories: Object.keys(r.categories || {}).filter((k) => r.categories[k]) };
}

async function main() {
  if (!KEY) { console.error('Define OPENAI_API_KEY.'); process.exit(1); }
  const ds = JSON.parse(fs.readFileSync(path.join(__dirname, 'dataset.json'), 'utf8'));
  const rows = ds.offensive.map((r) => ({ ...r }));
  const localWords = (r) => r.local ?? null;
  for (const r of rows) {
    r.mod = await moderate(r.text);
    await sleep(delay);
  }
  // La lista local se vuelve a calcular con el servidor si no viene en el dataset.
  let local = null;
  try {
    const src = fs.readFileSync(path.join(__dirname, '..', 'functions', 'index.js'), 'utf8');
    const s = src.indexOf('const KEYWORDS = {'), e = src.indexOf('// Llama al pipeline SentenceSimilarity de HF.');
    local = require('node:vm').runInNewContext(`${src.slice(s, e)}\n({ detectOffensiveWordsLocally });`, {}).detectOffensiveWordsLocally;
  } catch { /* sin lista local, solo se evalúa la moderación */ }
  if (local) rows.forEach((r) => { r.local = local(r.text).length > 0; });

  console.log(`# Moderación de OpenAI (${MODEL}) sobre ${rows.length} muestras\n`);
  console.log('| Método | VP/FP/FN/VN | Precisión | Exhaustividad | F1 |\n|---|---|---|---|---|');
  console.log(line('Moderación de OpenAI (flagged)', metrics(rows, (r) => r.mod.flagged)));
  if (local) {
    console.log(line('Lista local', metrics(rows, (r) => r.local)));
    console.log(line('Lista local o moderación de OpenAI', metrics(rows, (r) => r.local || r.mod.flagged)));
  }
  console.log('\nBarrido del puntaje de acoso (solo informativo; no elegir umbral con estas mismas muestras):');
  for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) console.log(line(`harassment >= ${String(t).replace('.', ',')}`, metrics(rows, (r) => r.mod.harassment >= t)));
  console.log('\nOfensivas no detectadas:', rows.filter((r) => r.expected && !r.mod.flagged).map((r) => `${r.id} «${r.text}»`).join(' | '));
  console.log('Falsos positivos:', rows.filter((r) => !r.expected && r.mod.flagged).map((r) => `${r.id} «${r.text}»`).join(' | ') || 'ninguno');

  fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
  const out = path.join(__dirname, 'results', `openai-moderation-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(out, JSON.stringify({ model: MODEL, rows }, null, 2));
  console.log(`\nResultados guardados en ${out}`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });