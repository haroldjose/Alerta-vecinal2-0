

const { test, before, after, beforeEach } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} = require('@firebase/rules-unit-testing');
const firebase = require('firebase/compat/app');
require('firebase/compat/firestore');

let env;
const ts = () => firebase.firestore.Timestamp.now();

const newReport = (over = {}) => ({
  userId: 'alice',
  userName: 'Alice',
  problemType: 'inseguridad',
  status: 'pendiente',
  title: 'Robo en la esquina',
  description: 'Intentaron robar en un negocio del barrio',
  imageUrl: null,
  location: { latitude: -17.39, longitude: -66.15, address: 'Lat: -17.390000, Lng: -66.150000' },
  createdAt: ts(),
  updatedAt: ts(),
  ...over,
});

// Perfil tal como lo escribe la aplicación.
const newUser = (over = {}) => ({
  name: 'Pedro Gomez',
  email: 'pedro@example.com',
  role: 'vecino',
  cedula: '1234567',
  username: 'Pedro12',
  celular: '70000000',
  cargo: null,
  profileImage: null,
  createdAt: ts(),
  notificationPreferences: { enabled: true, allCategories: true, selectedCategories: [] },
  ...over,
});

const db = (uid) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'alerta-vecinal-test',
    firestore: {
      rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await d.collection('users').doc('alice').set(newUser({ name: 'Alice', username: 'Alice11' }));
    await d.collection('users').doc('bob').set(
      newUser({ name: 'Bob', username: 'Bob22', fcmToken: 'token-secreto-de-bob' })
    );
    await d.collection('users').doc('carla').set(newUser({ name: 'Carla', role: 'admin', username: 'Carla33' }));
    await d.collection('users').doc('sam').set(newUser({ name: 'Sam', role: 'security', username: 'Sam44' }));
    await d.collection('reports').doc('r1').set(newReport());
    await d.collection('reports').doc('r2').set(newReport({ userId: 'carla', userName: 'Carla' }));
  });
});

// users: lectura
test('S01 sin sesión NO puede leer perfiles de usuarios', async () => {
  await assertFails(anon().collection('users').doc('alice').get());
  await assertFails(anon().collection('users').get());
});

test('S02 sin sesión NO puede leer reportes', async () => {
  await assertFails(anon().collection('reports').doc('r1').get());
  await assertFails(anon().collection('reports').get());
});

test('S03 cada usuario SÍ puede leer su propio perfil', async () => {
  await assertSucceeds(db('alice').collection('users').doc('alice').get());
});

test('S04 un vecino NO puede leer el perfil de otro vecino (cédula, celular, token)', async () => {
  await assertFails(db('alice').collection('users').doc('bob').get());
});

test('S05 administrador y seguridad SÍ pueden listar usuarios; el vecino NO', async () => {
  await assertSucceeds(db('carla').collection('users').get());
  await assertSucceeds(db('sam').collection('users').get());
  await assertFails(db('alice').collection('users').get());
});

test('S06 LIMITACIÓN DOCUMENTADA: administrador y seguridad leen el perfil completo de otros, incluido el token de notificaciones', async () => {
  const adminRead = await assertSucceeds(db('carla').collection('users').doc('bob').get());
  const secRead = await assertSucceeds(db('sam').collection('users').doc('bob').get());
  if (adminRead.data().fcmToken !== 'token-secreto-de-bob') throw new Error('el administrador debería leer el token');
  if (secRead.data().fcmToken !== 'token-secreto-de-bob') throw new Error('seguridad debería leer el token');
});

// users: escritura
test('S07 solo el usuario de seguridad crea perfiles, y debe registrarse como creador', async () => {
  await assertFails(db('alice').collection('users').doc('nuevo').set(newUser({ createdBy: 'alice' })));
  await assertFails(db('carla').collection('users').doc('nuevo').set(newUser({ createdBy: 'carla' })));
  await assertSucceeds(db('sam').collection('users').doc('nuevo').set(newUser({ createdBy: 'sam' })));
});

test('S08 seguridad NO puede crear un perfil a nombre de otro creador ni sin creador', async () => {
  await assertFails(db('sam').collection('users').doc('n1').set(newUser({ createdBy: 'carla' })));
  await assertFails(db('sam').collection('users').doc('n2').set(newUser()));
});

test('S09 un perfil no puede crearse con campos extra ni con rol inválido', async () => {
  await assertFails(db('sam').collection('users').doc('n1').set(newUser({ createdBy: 'sam', extra: 'x' })));
  await assertFails(db('sam').collection('users').doc('n2').set(newUser({ createdBy: 'sam', role: 'superadmin' })));
});

test('S10 ningún usuario puede eliminar perfiles desde la aplicación', async () => {
  await assertFails(db('alice').collection('users').doc('alice').delete());
  await assertFails(db('sam').collection('users').doc('alice').delete());
  await assertFails(db('carla').collection('users').doc('alice').delete());
});

test('S11 nadie puede cambiar su propio rol (vecino, administrador y seguridad)', async () => {
  await assertFails(db('alice').collection('users').doc('alice').update({ role: 'admin' }));
  await assertFails(db('carla').collection('users').doc('carla').update({ role: 'security' }));
  await assertFails(db('sam').collection('users').doc('sam').update({ role: 'admin' }));
});

test('S12 nadie puede cambiar sus datos de identidad (nombre, cédula, celular, correo, usuario, creador)', async () => {
  const ref = db('alice').collection('users').doc('alice');
  await assertFails(ref.update({ name: 'Otro Nombre' }));
  await assertFails(ref.update({ cedula: '9999999' }));
  await assertFails(ref.update({ celular: '71111111' }));
  await assertFails(ref.update({ email: 'otro@example.com' }));
  await assertFails(ref.update({ username: 'Otro99' }));
  await assertFails(ref.update({ createdBy: 'alice' }));
  await assertFails(db('sam').collection('users').doc('sam').update({ cedula: '9999999' }));
});

test('S13 un usuario SÍ puede actualizar su token, preferencias, última actividad e imagen de perfil', async () => {
  await assertSucceeds(
    db('alice').collection('users').doc('alice').update({
      fcmToken: 'token-abc',
      tokenUpdatedAt: ts(),
      notificationPreferences: { enabled: false, allCategories: true, selectedCategories: [] },
      lastActive: ts(),
      profileImage: 'https://example.com/foto.jpg',
    })
  );
});

test('S14 un usuario NO puede modificar el perfil de otro', async () => {
  await assertFails(db('alice').collection('users').doc('bob').update({ fcmToken: 'robado' }));
  await assertFails(db('sam').collection('users').doc('bob').update({ fcmToken: 'robado' }));
});

test('S15 LIMITACIÓN DOCUMENTADA: la regla no limita el número de usuarios de seguridad (el tope está solo en la aplicación)', async () => {
  await assertSucceeds(db('sam').collection('users').doc('seg2').set(newUser({ role: 'security', createdBy: 'sam' })));
  await assertSucceeds(db('sam').collection('users').doc('seg3').set(newUser({ role: 'security', createdBy: 'sam' })));
});

//  reports
test('S16 una cuenta autenticada SIN perfil no puede leer ni crear reportes', async () => {
  await assertFails(db('fantasma').collection('reports').doc('r1').get());
  await assertFails(db('fantasma').collection('reports').doc('x').set(newReport({ userId: 'fantasma' })));
});

test('S17 un vecino crea un reporte válido a su nombre', async () => {
  await assertSucceeds(db('alice').collection('reports').doc('nuevo').set(newReport()));
});

test('S18 un reporte NO puede crearse a nombre de otro usuario', async () => {
  await assertFails(db('alice').collection('reports').doc('x').set(newReport({ userId: 'bob' })));
});

test('S19 un reporte nuevo NO puede nacer con estado distinto de "pendiente"', async () => {
  await assertFails(db('alice').collection('reports').doc('x').set(newReport({ status: 'resuelto' })));
});

test('S20 un reporte con estructura inválida es rechazado', async () => {
  const col = db('alice').collection('reports');
  await assertFails(col.doc('a').set(newReport({ problemType: 'otra' })));
  await assertFails(col.doc('b').set(newReport({ title: 'abc' })));
  await assertFails(col.doc('c').set(newReport({ description: 'corta' })));
  await assertFails(col.doc('d').set(newReport({ extra: 'campo no permitido' })));
  await assertFails(col.doc('e').set(newReport({ location: { latitude: 500, longitude: 0 } })));
});

test('S21 el dueño edita su reporte, pero NO su estado ni su autor', async () => {
  const r = db('alice').collection('reports').doc('r1');
  await assertSucceeds(r.update({ title: 'Título corregido', updatedAt: ts() }));
  await assertFails(r.update({ status: 'resuelto', updatedAt: ts() }));
  await assertFails(r.update({ userId: 'bob' }));
});

test('S22 un vecino NO puede editar ni cambiar el estado del reporte de otro', async () => {
  const r = db('bob').collection('reports').doc('r1');
  await assertFails(r.update({ title: 'Cambiado por Bob', updatedAt: ts() }));
  await assertFails(r.update({ status: 'resuelto', updatedAt: ts() }));
});

test('S23 el administrador cambia el estado de un reporte ajeno, pero NO su contenido', async () => {
  const r = db('carla').collection('reports').doc('r1');
  await assertSucceeds(r.update({ status: 'enRevision', updatedAt: ts() }));
  await assertFails(r.update({ title: 'Título cambiado por admin', updatedAt: ts() }));
  await assertFails(r.update({ status: 'invalido', updatedAt: ts() }));
});

test('S24 el administrador SÍ edita el contenido de su propio reporte', async () => {
  await assertSucceeds(db('carla').collection('reports').doc('r2').update({ title: 'Mi reporte editado', updatedAt: ts() }));
});

test('S25 el usuario de seguridad NO cambia el estado ni el contenido de reportes', async () => {
  await assertFails(db('sam').collection('reports').doc('r1').update({ status: 'resuelto', updatedAt: ts() }));
});

test('S26 solo el administrador elimina reportes; el vecino y seguridad NO', async () => {
  await assertFails(db('alice').collection('reports').doc('r1').delete());
  await assertFails(db('sam').collection('reports').doc('r1').delete());
  await assertSucceeds(db('carla').collection('reports').doc('r1').delete());
});

// colecciones cerradas
test('S27 la colección notifications está cerrada para los clientes', async () => {
  await assertFails(db('alice').collection('notifications').add({ title: 'falsa', tokens: ['x'], status: 'pending' }));
  await assertFails(db('alice').collection('notifications').get());
  await assertFails(anon().collection('notifications').get());
});

test('S28 la colección rateLimits (límite de resolveLogin) está cerrada para los clientes, incluido seguridad', async () => {
  await assertFails(db('alice').collection('rateLimits').doc('x').set({ count: 0, windowStart: 0 }));
  await assertFails(db('alice').collection('rateLimits').doc('x').get());
  await assertFails(db('sam').collection('rateLimits').doc('x').get());
  await assertFails(anon().collection('rateLimits').doc('x').get());
});
