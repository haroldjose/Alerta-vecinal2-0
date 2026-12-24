/**
 * Exporta los reportes existentes en Firestore SOLO con los campos de texto,
 * sin autor, ubicación ni imagen, para armar pares de prueba.
 *
 * Usa la API REST de Firestore con el token de un usuario registrado
 * (las reglas permiten leer los reportes a cualquier usuario registrado).
 *
 *   ID_TOKEN=<token> node export_reports.js
 *
 * Genera reportes_export.json (NO subirlo al repositorio: puede contener datos
 * personales escritos por los vecinos; revisarlo y anonimizarlo antes de usarlo).
 */
const fs = require('node:fs');
const PROJECT = process.env.FIREBASE_PROJECT || 'alerta-vecinal-297eb';
const token = process.env.ID_TOKEN;
if (!token) { console.error('Define ID_TOKEN (token de un usuario registrado).'); process.exit(1); }

const val = (f) => (f && (f.stringValue ?? f.timestampValue)) ?? null;

async function main() {
  const out = [];
  let pageToken = '';
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/reports?pageSize=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { console.error('Error', res.status, (await res.text()).slice(0, 300)); process.exit(1); }
    const data = await res.json();
    for (const d of data.documents || []) {
      const f = d.fields || {};
      out.push({
        n: out.length + 1,
        problemType: val(f.problemType),
        status: val(f.status),
        title: val(f.title),
        description: val(f.description),
        createdAt: val(f.createdAt),
      });
    }
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  fs.writeFileSync('reportes_export.json', JSON.stringify(out, null, 2), 'utf8');
  const byType = {};
  out.forEach((r) => { byType[r.problemType] = (byType[r.problemType] || 0) + 1; });
  console.log(`Reportes exportados: ${out.length}`, byType);
}
main();