# Alerta Vecinal

Aplicación móvil Full Stack, serverless y con inteligencia artificial, para que los vecinos de una comunidad reporten problemas de seguridad ciudadana y servicios básicos de forma estructurada. Proyecto académico (monografía de especialidad).

Desarrollada con **Flutter** y **Firebase**. La inteligencia artificial usa modelos de código abierto de **Hugging Face** desde Cloud Functions.

## Qué hace

- Registro y gestión de usuarios **solo por el usuario de seguridad** (los vecinos y administradores no se registran por su cuenta).
- Inicio de sesión con nombre de usuario y contraseña, con bloqueo temporal **en el dispositivo** tras 5 intentos fallidos.
- Reportes con tipo de problema, descripción, imagen comprimida y ubicación.
- IA al crear o editar un reporte: sugerencia del tipo de problema, detección de lenguaje ofensivo y detección de reportes duplicados.
- Notificaciones push por categoría, enviadas desde el servidor al crearse un reporte.
- Funcionamiento parcial sin conexión, con sincronización automática.

### Roles

| Rol | Puede |
|---|---|
| Vecino | Crear reportes y editar **solo los suyos** |
| Administrador | Crear reportes, editar los suyos, **cambiar el estado** de cualquier reporte y eliminarlo |
| Seguridad | Registrar usuarios y, mediante Cloud Functions, editar y eliminar los que registró. No crea reportes |

## Tecnologías

| Capa | Tecnologías |
|---|---|
| Aplicación | Flutter (Dart 3.7.2 o superior), Riverpod, Hive, SharedPreferences, Geolocator, Google Maps, image_picker, flutter_image_compress |
| Backend | Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase Cloud Messaging, Cloud Functions v2 (Node.js 22, `firebase-functions` 5, `firebase-admin` 12), Secret Manager |
| IA | Hugging Face: `s-nlp/roberta_toxicity_classifier`, `joeddav/xlm-roberta-large-xnli`, `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` |
| Pruebas | Emulador de Firebase (reglas de Firestore y Storage), Postman, scripts de Node (`ai-tests`) |

## Arquitectura

```
Aplicación Flutter
     │
     ├── Firebase Authentication
     ├── Cloud Firestore   ← reglas de seguridad (firestore.rules)
     ├── Firebase Storage  ← reglas de seguridad (storage.rules)
     └── Cloud Functions
              ├── suggestProblemType, checkOffensiveContent, checkDuplicateReport  → Hugging Face (exigen sesión)
              ├── resolveLogin       (correo asociado a un nombre de usuario; no exige sesión, limita por IP)
              ├── updateManagedUser, deleteManagedUser   (exigen sesión y rol de seguridad)
              └── notifyOnReportCreated   (disparador sobre la colección reports → FCM)
```

## Estructura del proyecto

```
alerta-vecinal/
 ┣ ai-tests/              pruebas de API y de efectividad de la IA (ver su README)
 ┣ functions/
 ┃ ┣ index.js             funciones de IA y exportación de todas las funciones
 ┃ ┣ login.js             resolveLogin
 ┃ ┣ manageUsers.js       updateManagedUser y deleteManagedUser
 ┃ ┣ notifications.js     notifyOnReportCreated
 ┃ ┗ security.js          verificación de sesión y lectura del cuerpo
 ┣ lib/
 ┃ ┣ core/
 ┃ ┃ ┣ constants/         colores y constantes
 ┃ ┃ ┣ services/          IA, conectividad, imágenes (image_service, image_benchmark_service),
 ┃ ┃ ┃                    almacenamiento local, ubicación, intentos de login
 ┃ ┃ ┃                    (login_attempt_service), notificaciones y sincronización
 ┃ ┃ ┗ utils/             validadores
 ┃ ┣ models/              modelos de usuario, reporte y datos locales
 ┃ ┣ providers/           estado con Riverpod
 ┃ ┣ screens/
 ┃ ┃ ┣ auth/              inicio de sesión y registro
 ┃ ┃ ┣ home/ problems/ reports/
 ┃ ┃ ┣ security/          directorio de usuarios (security_home_screen) y edición (edit_user_screen)
 ┃ ┃ ┗ settings/          configuración y prueba de carga de imágenes
 ┃ ┣ widgets/
 ┃ ┗ main.dart
 ┣ rules-tests/           pruebas de las reglas de Firestore y Storage (emulador)
 ┣ security-tests/        prueba del límite de solicitudes de resolveLogin
 ┣ firebase.json
 ┣ firestore.indexes.json
 ┣ firestore.rules
 ┗ storage.rules
```

## Requisitos

- Flutter con Dart 3.7.2 o superior y un dispositivo o emulador Android.
- Node.js 22 y Firebase CLI (`npm install -g firebase-tools`). Las funciones se despliegan con el entorno `nodejs22` (campo `engines` de `functions/package.json`).
- Para las pruebas de reglas: un JDK instalado. Con la versión de `firebase-tools` usada en el desarrollo, el emulador exigió **JDK 25 o superior**; si tu versión pide otra, el mensaje de error lo indica.
- Un proyecto de Firebase propio con **Authentication (correo y contraseña)**, **Firestore**, **Storage** y **Cloud Messaging**, en el plan Blaze (las Cloud Functions lo requieren).

## Instalación

1. Clonar el repositorio:

   ```
   git clone https://github.com/haroldjose/Alerta-vecinal2-0.git
   cd Alerta-vecinal2-0
   ```

2. Instalar las dependencias de la aplicación:

   ```
   flutter pub get
   ```

3. **Usar tu propio proyecto de Firebase.** El repositorio está configurado para el proyecto del autor (`alerta-vecinal-297eb`), por lo que debes cambiar lo siguiente:
   - `.firebaserc`: ejecuta `firebase use --add` y elige tu proyecto (o edita el identificador).
   - `android/app/google-services.json`: reemplázalo por el de tu proyecto (consola de Firebase → Configuración del proyecto → tu aplicación Android). El paquete de la aplicación debe coincidir con el registrado.
   - **Direcciones de las Cloud Functions.** Están escritas en el código con el identificador del proyecto del autor. Busca `cloudfunctions.net` y reemplaza `alerta-vecinal-297eb` por tu identificador en:
     - `lib/providers/auth_provider.dart` (dirección de `resolveLogin` y dirección base de las funciones de gestión de usuarios)
     - `lib/core/services/ai_suggestion_service.dart` (tres funciones de IA)
   - Las funciones HTTPS se despliegan en la región `us-central1` (está en el código de cada función); si cambias la región, ajusta también esas direcciones.

4. Clave de Google Maps: reemplaza el valor de `com.google.android.geo.API_KEY` en `android/app/src/main/AndroidManifest.xml` por una clave propia.

5. Restringe las claves en Google Cloud (credenciales de tu proyecto): la clave de Firebase a tu aplicación Android (nombre del paquete y huella SHA-1) y a las APIs necesarias, y la clave de Maps a la API de Maps SDK for Android.

6. Funciones y secreto de IA:

   ```
   cd functions
   npm install
   cd ..
   firebase functions:secrets:set HF_API_KEY
   ```

   `HF_API_KEY` es tu token de Hugging Face; se guarda en **Secret Manager** y las funciones de IA lo leen en tiempo de ejecución (no está en el código ni en el repositorio). El servicio alojado de Hugging Face requiere créditos prepagados. Sin él, el comportamiento es degradado:

   | Situación | Lenguaje ofensivo | Tipo de problema | Duplicados |
   |---|---|---|---|
   | `HF_API_KEY` no configurada | Solo lista local de palabras | Palabras clave | Similitud de palabras (Jaccard) |
   | El servicio responde con error (por ejemplo, sin créditos) | Solo lista local de palabras | Palabras clave | No se detectan |

7. Habilita Storage en la consola de Firebase (crea el bucket) y despliega funciones, reglas e índices (con tu proyecto seleccionado):

   ```
   firebase deploy --only functions,firestore,storage
   ```

   `firestore` incluye las reglas (`firestore.rules`) y los índices (`firestore.indexes.json`).

8. Crear el **primer usuario de seguridad**. Solo este rol puede registrar usuarios, así que el primero se crea a mano en la consola de Firebase:
   - En Authentication, agrega un usuario con correo y contraseña.
   - En Firestore, crea el documento `users/<uid del usuario>` con los campos `name`, `email` (el mismo de Authentication), `username` (solo letras y números, entre 2 y 40 caracteres), `role` = `security` y `createdAt` (fecha). La aplicación también lee, si existen, `cedula`, `celular` y `cargo`.
   - Inicia sesión en la aplicación con ese `username` y registra desde ella a los demás usuarios. La aplicación exige contraseñas de 14 o más caracteres con mayúscula, minúscula, número y símbolo para los usuarios que registra; la consola no impone esa política, así que úsala también aquí.

9. Ejecutar la aplicación:

   ```
   flutter run
   ```

## Pruebas

### Reglas de seguridad (emulador de Firebase)

Desde la raíz del proyecto:

```
cd rules-tests
npm install
cd ..
firebase emulators:exec --only firestore "node --test rules-tests/rules.test.js"
firebase emulators:exec --only firestore,storage "node --test rules-tests/storage.test.js"
```

Son 28 pruebas de Firestore (S01 a S28) y 11 de Storage (T01 a T11). Algunas están marcadas como **LIMITACIÓN DOCUMENTADA**: pasan mientras la limitación exista (ver la sección siguiente). Los emuladores se descargan la primera vez.

### Límite de solicitudes de `resolveLogin`

`security-tests/test_rate_limit.js` (Node 22) llama a la función desplegada con un usuario que no existe: 30 solicitudes normales, una espera de 70 segundos y 30 solicitudes con un `X-Forwarded-For` distinto en cada una. En ambos casos el resultado esperado es respuesta 404 hasta la solicitud 20 y 429 desde la 21. Antes de ejecutarlo, cambia la constante `URL` por la dirección de tu función. Dura unos dos minutos y escribe documentos en la colección `rateLimits` del proyecto desplegado.

```
node security-tests/test_rate_limit.js
```

### IA y API

Ver `ai-tests/README.md`: conjunto de 114 muestras, script de efectividad, colección de Postman y servidor local con los mismos modelos.

### Pruebas de aceptación y de rendimiento

Los casos TC (TC-001 a TC-037), la comparación de tiempos de carga de imágenes, la colección de Postman y la evaluación de la IA se describen en la monografía, con sus resultados y sus límites. Algunas pruebas del servicio alojado de Hugging Face no pudieron verificarse por falta de créditos (respuesta HTTP 402); la monografía indica cuáles.

## Seguridad y limitaciones conocidas

- Las reglas de Firestore y Storage están en `firestore.rules` y `storage.rules`.
- El bloqueo por intentos fallidos se registra **en el dispositivo**; no es un bloqueo de la cuenta.
- El nombre de usuario deriva del primer nombre y de dos dígitos de la cédula, y `resolveLogin` devuelve el correo sin exigir sesión, con un límite de 20 solicitudes por minuto por IP guardado en Firestore. Aun así, permite comprobar si un usuario existe.
- El máximo de dos usuarios de seguridad se verifica solo en la aplicación; las reglas no lo imponen.
- El administrador y el usuario de seguridad pueden leer el perfil completo de otros usuarios, incluido el token de notificaciones.
- Storage valida el tipo de imagen que declara el cliente, no su contenido, y permite crear archivos en `reports/` antes de que exista el reporte.
- El código no elimina la imagen de Storage al eliminar un reporte.
- Los datos locales para el modo sin conexión (Hive) no están cifrados.
- Los resultados de efectividad de la IA corresponden a los modelos ejecutados localmente; el servicio desplegado depende de los créditos de Hugging Face.

## Autor

**Harold Joseph Sanchez Nogales**. Proyecto académico de desarrollo Full Stack y sistemas inteligentes para la gestión comunitaria.