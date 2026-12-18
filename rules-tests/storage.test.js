// Pruebas de las reglas de Storage (emulador). Las reglas de Storage consultan el
// perfil y los reportes en Firestore, por lo que se ejecutan ambos emuladores.
//
// Ejecutar desde la raíz del proyecto:
//   cd rules-tests && npm install && cd ..
//   firebase emulators:exec --only firestore,storage "node --test rules-tests/storage.test.js"

const { test, before, after, beforeEach } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} = require('@firebase/rules-unit-testing');
require('firebase/compat/app');
require('firebase/compat/storage');

let env;
const MB = 1024 * 1024;
const JPEG = 'image/jpeg';

const st = (uid) => env.authenticatedContext(uid).storage();
const anonSt = () => env.unauthenticatedContext().storage();
const put = (storage, p, size, contentType) =>
  Promise.resolve(storage.ref(p).put(new Uint8Array(size), { contentType }));

before(async () => {
  env = await initializeTestEnvironment({
    
    projectId: process.env.GCLOUD_PROJECT || 'alerta-vecinal-test',
    firestore: {
      rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
    storage: {
      rules: fs.readFileSync(path.join(__dirname, '..', 'storage.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 9199,
    },
  });
});

after(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await d.collection('users').doc('alice').set({ role: 'vecino' });
    await d.collection('users').doc('bob').set({ role: 'vecino' });
    await d.collection('users').doc('carla').set({ role: 'admin' });
    await d.collection('users').doc('sam').set({ role: 'security' });
    await d.collection('reports').doc('r1').set({ userId: 'alice' });
    // Imagen ya existente del reporte r1 (de alice) y foto de perfil de alice.
    await put(ctx.storage(), 'reports/r1', 10, JPEG);
    await put(ctx.storage(), 'profile_images/alice', 10, JPEG);
  });
});

// lectura
test('T01 sin sesión NO puede leer imágenes; un usuario registrado SÍ', async () => {
  await assertFails(Promise.resolve(anonSt().ref('reports/r1').getMetadata()));
  await assertSucceeds(Promise.resolve(st('bob').ref('reports/r1').getMetadata()));
});

test('T02 una cuenta SIN perfil registrado no puede leer ni subir imágenes', async () => {
  await assertFails(Promise.resolve(st('fantasma').ref('reports/r1').getMetadata()));
  await assertFails(put(st('fantasma'), 'reports/nueva', 10, JPEG));
});

// creación y tipo
test('T03 un usuario registrado sube una imagen de menos de 5 MB', async () => {
  await assertSucceeds(put(st('bob'), 'reports/nueva', 1 * MB, JPEG));
});

test('T04 un archivo declarado como no imagen es rechazado', async () => {
  await assertFails(put(st('bob'), 'reports/pdf', 10, 'application/pdf'));
});

test('T05 una imagen de 5 MB o más es rechazada', async () => {
  await assertFails(put(st('bob'), 'reports/grande', 5 * MB, JPEG));
});

test('T06 LIMITACIÓN DOCUMENTADA: el tipo es el que declara el cliente (un archivo cualquiera declarado image/png se acepta)', async () => {
  // Las reglas no inspeccionan el contenido: estos bytes no son un PNG real.
  await assertSucceeds(put(st('bob'), 'reports/falso', 100, 'image/png'));
});

test('T07 LIMITACIÓN DOCUMENTADA: cualquier usuario registrado crea archivos en reports/ sin reporte asociado', async () => {
  await assertSucceeds(put(st('bob'), 'reports/sin-reporte-1', 10, JPEG));
});

// reemplazo y eliminación
test('T08 solo el dueño del reporte reemplaza su imagen', async () => {
  await assertFails(put(st('bob'), 'reports/r1', 10, JPEG));
  await assertSucceeds(put(st('alice'), 'reports/r1', 10, JPEG));
});

test('T09 solo el administrador elimina imágenes de reportes', async () => {
  await assertFails(Promise.resolve(st('alice').ref('reports/r1').delete()));
  await assertFails(Promise.resolve(st('sam').ref('reports/r1').delete()));
  await assertSucceeds(Promise.resolve(st('carla').ref('reports/r1').delete()));
});

// imágenes de perfil
test('T10 solo el dueño sube y elimina su imagen de perfil', async () => {
  await assertFails(put(st('bob'), 'profile_images/alice', 10, JPEG));
  await assertSucceeds(put(st('alice'), 'profile_images/alice', 10, JPEG));
  await assertFails(Promise.resolve(st('bob').ref('profile_images/alice').delete()));
  await assertSucceeds(Promise.resolve(st('alice').ref('profile_images/alice').delete()));
});

// otras rutas
test('T11 cualquier otra ruta está denegada', async () => {
  await assertFails(put(st('carla'), 'otros/archivo', 10, JPEG));
  await assertFails(Promise.resolve(st('carla').ref('otros/archivo').getMetadata()));
});