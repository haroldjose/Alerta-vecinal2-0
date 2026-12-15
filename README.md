# Alerta Vecinal

Aplicación móvil Full Stack, serverless y con inteligencia artificial, para que los vecinos de una comunidad reporten problemas de seguridad ciudadana y servicios básicos de forma estructurada. Proyecto académico (monografía de especialidad).

Desarrollada con **Flutter** y **Firebase**. La inteligencia artificial usa modelos de código abierto de **Hugging Face** desde Cloud Functions.

## Qué hace

- Registro y gestión de usuarios **solo por el usuario de seguridad**.
- Inicio de sesión con nombre de usuario y contraseña, con bloqueo temporal en el dispositivo tras 5 intentos fallidos.
- Reportes con tipo de problema, descripción, imagen comprimida y ubicación.
- IA al crear o editar un reporte: sugerencia del tipo de problema, detección de lenguaje ofensivo y detección de reportes duplicados.
- Notificaciones push por categoría, enviadas desde el servidor al crearse un reporte.
- Funcionamiento parcial sin conexión, con sincronización automática.

### Roles

| Rol | Puede |
|---|---|
| Vecino | Crear reportes y editar **solo los suyos** |
| Administrador | Crear reportes, editar los suyos, **cambiar el estado** de cualquier reporte y eliminarlo |
| Seguridad | Crear, editar y eliminar los usuarios que registró (mediante Cloud Functions). No crea reportes |

## Tecnologías

| Capa | Tecnologías |
|---|---|
| Aplicación | Flutter (Dart 3.7 o superior), Riverpod, Hive, SharedPreferences, Geolocator, Google Maps, image_picker, flutter_image_compress, connectivity_plus |
| Backend | Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase Cloud Messaging, Cloud Functions (Node.js), Secret Manager |
| IA | Hugging Face: `s-nlp/roberta_toxicity_classifier`, `joeddav/xlm-roberta-large-xnli`, `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` |
| Pruebas | Emulador de Firebase (reglas), Postman, scripts de Node (`ai-tests`) |

## Arquitectura

```
Aplicación Flutter
     │
     ├── Firebase Authentication
     ├── Cloud Firestore   ← reglas de seguridad (firestore.rules)
     ├── Firebase Storage  ← reglas de seguridad (storage.rules)
     └── Cloud Functions (HTTPS, exigen sesión salvo resolveLogin)
              ├── suggestProblemType, checkOffensiveContent, checkDuplicateReport  → Hugging Face
              ├── resolveLogin       (correo asociado a un nombre de usuario)
              ├── updateManagedUser, deleteManagedUser   (solo el usuario de seguridad)
              └── notifyOnReportCreated   (trigger sobre la colección reports → FCM)
```

## Estructura del proyecto

```
alerta-vecinal/
 ┣ ai-tests/              pruebas de API y de efectividad de la IA (ver su README)
 ┣ functions/
 ┃ ┣ index.js             funciones de IA y registro de todas las funciones
 ┃ ┣ login.js             resolveLogin
 ┃ ┣ manageUsers.js       updateManagedUser y deleteManagedUser
 ┃ ┣ notifications.js     notifyOnReportCreated
 ┃ ┗ security.js          verificación de sesión y validación de entrada
 ┣ lib/
 ┃ ┣ core/
 ┃ ┃ ┣ constants/         colores y constantes
 ┃ ┃ ┣ services/          IA, conectividad, imágenes, almacenamiento local, ubicación,
 ┃ ┃ ┃                    intentos de login, notificaciones y sincronización
 ┃ ┃ ┗ utils/             validadores
 ┃ ┣ models/              modelos de usuario, reporte y datos locales
 ┃ ┣ providers/           estado con Riverpod
 ┃ ┣ screens/
 ┃ ┃ ┣ auth/              inicio de sesión y registro
 ┃ ┃ ┣ home/ problems/ reports/
 ┃ ┃ ┣ security/          directorio de usuarios y edición de usuarios
 ┃ ┃ ┗ settings/          configuración y prueba de carga de imágenes (administrador)
 ┃ ┣ widgets/
 ┃ ┗ main.dart
 ┣ rules-tests/           pruebas automáticas de las reglas de Firestore
 ┣ firebase.json
 ┣ firestore.rules
 ┗ storage.rules
```

## Requisitos

- Flutter con Dart 3.7 o superior y un dispositivo o emulador Android.
- Node.js 20 o superior y Firebase CLI (`npm install -g firebase-tools`).
- Java (para el emulador de Firebase que ejecuta las pruebas de reglas).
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

3. Configurar Firebase. Descarga `google-services.json` de tu proyecto y colócalo en `android/app/`. Este archivo no debe subirse con claves reales: restringe la clave de API en Google Cloud (aplicación Android y APIs permitidas).

4. Clave de Google Maps: reemplaza el valor de `com.google.android.geo.API_KEY` en `android/app/src/main/AndroidManifest.xml` por una clave propia restringida.

5. Cloud Functions y secreto de IA:

   ```
   cd functions
   npm install
   firebase functions:secrets:set HF_API_KEY
   ```

   `HF_API_KEY` es tu token de Hugging Face. El servicio alojado de Hugging Face requiere créditos prepagados: sin ellos las funciones de IA siguen respondiendo, pero en modo degradado (solo lista local de palabras ofensivas y palabras clave, sin detección de duplicados).

6. Desplegar funciones y reglas (con tu proyecto seleccionado con `firebase use`):

   ```
   firebase deploy --only functions,firestore:rules,storage
   ```

7. Crear el **primer usuario de seguridad**. Como solo este rol puede crear usuarios, el primero se crea a mano en la consola de Firebase:
   - En Authentication, agrega un usuario con correo y contraseña (mínimo 14 caracteres, con mayúscula, minúscula, número y carácter especial).
   - En Firestore, crea el documento `users/<uid del usuario>` con los campos `name`, `email`, `username`, `cedula`, `celular`, `role` = `security` y `createdAt` (fecha).
   - Inicia sesión con ese `username` y registra desde la aplicación a los demás usuarios.

8. Ejecutar la aplicación:

   ```
   flutter run
   ```

## Pruebas

- **Reglas de seguridad** (emulador de Firebase):

  ```
  cd rules-tests
  npm install
  cd ..
  firebase emulators:exec --only firestore "node --test rules-tests/rules.test.js"
  ```

- **IA y API**: ver `ai-tests/README.md` (conjunto de 114 muestras, script de efectividad, colección de Postman y servidor local con los mismos modelos).
- **Pruebas de aceptación y de rendimiento**: los casos TC-001 a TC-033, la comparación de tiempos de carga de imágenes, la colección de Postman y la evaluación de la IA se describen, con sus resultados y límites, en la monografía.

## Seguridad y limitaciones conocidas

- Las reglas de Firestore y Storage están en `firestore.rules` y `storage.rules`.
- El bloqueo por intentos fallidos se registra **en el dispositivo**; no es un bloqueo de la cuenta.
- El nombre de usuario deriva del primer nombre y de dos dígitos de la cédula, y `resolveLogin` devuelve el correo sin exigir sesión (con un límite de solicitudes por IP). Esto permite enumerar usuarios y correos.
- El máximo de dos usuarios de seguridad se verifica en la aplicación.
- Las imágenes se validan por el tipo que declara el cliente y se descargan con enlaces con token.
- Los datos locales para el modo sin conexión (Hive) no están cifrados.
- Los resultados de efectividad de la IA corresponden a los modelos ejecutados localmente; el servicio desplegado depende de los créditos de Hugging Face.


## Autor

**Harold Joseph Sanchez Nogales**. Proyecto académico de desarrollo Full Stack y sistemas inteligentes para la gestión comunitaria.