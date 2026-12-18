const crypto = require('crypto');
const { onRequest } = require('firebase-functions/v2/https');
const { getFirestore } = require('firebase-admin/firestore');

// Letras (con tildes y ñ) y dígitos, de 2 a 40 caracteres
const USERNAME_RE = /^[A-Za-zÁÉÍÓÚáéíóúÑñ0-9]{2,40}$/;

// Límite sencillo por IP (20 solicitudes por minuto).
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 20;


//
function clientIp(req) {
  const parts = (req.get('x-forwarded-for') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length ? parts[parts.length - 1] : req.ip || 'desconocida';
}

// modificado
async function tooManyRequests(ip) {
  const db = getFirestore();
  const id = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 40);
  const ref = db.collection('rateLimits').doc(id);
  const now = Date.now();

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    let count = snap.exists ? snap.data().count : 0;
    let windowStart = snap.exists ? snap.data().windowStart : now;
    if (now - windowStart >= WINDOW_MS) {
      count = 0;
      windowStart = now;
    }
    count += 1;
    tx.set(ref, {
      count,
      windowStart,
      expiresAt: new Date(now + 24 * 60 * 60 * 1000),
    });
    return count > MAX_PER_WINDOW;
  });
}

exports.resolveLogin = onRequest(
  {
    cors: false,
    region: 'us-central1',
    maxInstances: 5,
    timeoutSeconds: 15,
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Método no permitido. Use POST.' });
    }
   

    try {
      const ip = clientIp(req);
      if (await tooManyRequests(ip)) {
        return res.status(429).json({ error: 'Demasiadas solicitudes. Intenta más tarde.' });
      }

      const username = req.body && req.body.username;
      if (typeof username !== 'string' || !USERNAME_RE.test(username)) {
        return res.status(404).json({ error: 'not_found' });
      }

      const snap = await getFirestore()
        .collection('users')
        .where('username', '==', username)
        .limit(1)
        .get();

      if (snap.empty) {
        return res.status(404).json({ error: 'not_found' });
      }

      const email = snap.docs[0].data().email;
      if (typeof email !== 'string' || email.length === 0) {
        return res.status(404).json({ error: 'not_found' });
      }

      return res.status(200).json({ email });
    } catch (err) {
      console.error('[resolveLogin] Error:', err.message);
      return res.status(500).json({ error: 'Error interno del servidor.' });
    }
  }
);