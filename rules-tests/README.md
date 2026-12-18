# Pruebas de las reglas de seguridad (Firestore y Storage)

Verifican con el emulador de Firebase lo que la monografía afirma sobre las reglas
`firestore.rules` y `storage.rules` (en la raíz del proyecto). No prueban la interfaz.

## Requisitos
- Node.js 22 y Firebase CLI (`npm install -g firebase-tools`).
- Un JDK instalado y disponible en el PATH (lo exige el emulador). Con la versión de `firebase-tools`
  usada en el desarrollo se necesitó JDK 25 o superior; si tu versión pide otra, el mensaje de error lo indica.

## Ejecución (desde la raíz del proyecto)
```
cd rules-tests && npm install && cd ..
firebase emulators:exec --only firestore "node --test rules-tests/rules.test.js"
firebase emulators:exec --only firestore,storage "node --test rules-tests/storage.test.js"
```
La primera vez, el CLI descarga los emuladores. Cada prueba imprime `✔` o `✖`.

## Qué cubren
- `rules.test.js` (S01 a S28): lectura de perfiles y datos personales, creación de usuarios
  por seguridad (y su creador), que nadie cambia su rol ni sus datos de identidad, reportes
  (creación, edición del dueño, estado solo del administrador, eliminación solo del
  administrador) y colecciones cerradas (`notifications`, `rateLimits`).
- `storage.test.js` (T01 a T11): lectura, tipo y tamaño de las imágenes, reemplazo solo del dueño,
  eliminación solo del administrador, imágenes de perfil y rutas denegadas.

## Pruebas "LIMITACIÓN DOCUMENTADA"
S06, S15, T06 y T07 comprueban comportamientos que la monografía declara como limitaciones
(administrador y seguridad leen el token de otros; la regla no limita los usuarios de seguridad;
el tipo de archivo es el declarado por el cliente; se pueden crear archivos sin reporte).
Pasan mientras la limitación exista. Si las reglas se endurecen, deben cambiarse a `assertFails`.