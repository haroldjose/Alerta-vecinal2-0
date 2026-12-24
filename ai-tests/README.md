# Pruebas de la IA y de la API

Pruebas de las funciones de inteligencia artificial de Alerta Vecinal: efectividad de los tres modelos de Hugging Face y comportamiento de las Cloud Functions.

## Contenido

| Archivo | Para qué sirve |
|---|---|
| `dataset.json` | Conjunto de ajuste: 114 muestras etiquetadas (40 de tipo de problema, 44 de lenguaje ofensivo y 30 pares de reportes, duplicados y distintos), redactadas por el autor |
| `dataset_evaluacion.json` | Conjunto de evaluación independiente de duplicados: 59 pares (16 duplicados y 43 distintos) de reportes reales, anonimizados y etiquetados por dos personas (kappa 0,81). Los 5 pares con desacuerdo se excluyeron |
| `run_tests.js` | Script de Node (18 o superior, sin paquetes que instalar). Modo `hf`: efectividad y latencia de los modelos (acepta `--dataset=` para elegir el conjunto). Modo `functions`: prueba las Cloud Functions desplegadas |
| `local_hf_server.py` | Servidor local que imita la API de Hugging Face con los mismos modelos, para medir la efectividad sin gastar créditos |
| `evaluate_holdout.js` | Calcula precisión, exhaustividad y F1 de las tres configuraciones de duplicados sobre `dataset_evaluacion.json`, con intervalos de Wilson |
| `analyze_duplicates.js` | Barrido de umbrales, validación cruzada (dejando uno fuera) e intervalos sobre el conjunto de ajuste |
| `analyze_offensive.js` | Compara la lista local, el modelo de Hugging Face y su combinación en lenguaje ofensivo |
| `moderation_openai.js` | Evalúa la API de moderación de OpenAI con las 44 muestras sintéticas de lenguaje (requiere `OPENAI_API_KEY`) |
| `run_degraded.js` | Mide el comportamiento cuando Hugging Face no responde (modo degradado); usa la lógica de `functions/index.js` |
| `export_reports.js` | Exporta solo el texto de los reportes de Firestore para armar pares de prueba. Genera `reportes_export.json`, que **no se sube** al repositorio |
| `postman_collection.json` | Colección de Postman con 13 solicitudes (0 a 12) |
| `results/` | Resultados guardados: ejecución del conjunto de ajuste (octubre), ejecución del conjunto de evaluación (diciembre) y la evaluación de OpenAI |

## Modo `hf` (efectividad de los modelos)

Llama a los tres modelos y calcula precisión, exhaustividad y F1 contra `dataset.json`. Requiere la variable `HF_API_KEY`.

```
cd ai-tests
node run_tests.js hf
node run_tests.js hf --only=offensive,type,duplicates --delay=300
```

El servicio alojado de Hugging Face requiere créditos prepagados. Sin ellos responde HTTP 402.

### Sin créditos: servidor local

Los modelos se descargan gratis (unos 3 GB la primera vez) y el cálculo ocurre en tu equipo.

```
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install transformers sentence-transformers

python local_hf_server.py          # terminal 1 (puerto 8000 por defecto)
```

En otra terminal, dentro de `ai-tests` (PowerShell):

```
$env:HF_API_KEY="hf_local"
$env:HF_BASE_URL="http://127.0.0.1:8000/hf-inference/models"
node run_tests.js hf --delay=0
```

Los resultados de efectividad son los del modelo. La **latencia y los códigos HTTP son los del servidor local**, no los del servicio de Hugging Face.

## Modo `functions` (Cloud Functions desplegadas)

Comprueba que las funciones exijan sesión y validen la entrada. Por defecto apunta al proyecto del autor; para usar el tuyo define `FUNCTIONS_BASE_URL` (por ejemplo `https://us-central1-<tu-proyecto>.cloudfunctions.net`).

Credenciales (una de las dos opciones):

- `ID_TOKEN`, o
- `FIREBASE_API_KEY` + `TEST_EMAIL` + `TEST_PASSWORD` (el script obtiene el token).

Si tu clave de Firebase está restringida a una app Android (recomendado), el inicio de sesión desde fuera de la app responde 403. Define además `ANDROID_PACKAGE` (nombre del paquete) y `ANDROID_CERT` (huella SHA-1 del certificado de la app, en hexadecimal y sin los dos puntos) para que el script envíe los encabezados `X-Android-Package` y `X-Android-Cert`.

```
node run_tests.js functions
```

Usa una cuenta de prueba. No compartas los tokens ni los registros de la ejecución.

## Reproducir las tablas de la monografía

Todos los comandos se ejecutan dentro de `ai-tests`. Los modelos se ejecutan con el servidor local descrito arriba.

```
# Conjunto de ajuste (114 muestras)
node run_tests.js hf --delay=0
node analyze_duplicates.js results/hf-<fecha>/resultados.json
node analyze_offensive.js results/hf-<fecha>/resultados.json

# Conjunto de evaluación de duplicados (59 pares), una sola ejecución
node run_tests.js hf --only=duplicates --dataset=dataset_evaluacion.json --delay=0
node evaluate_holdout.js results/hf-<fecha>/resultados.json

# Modo degradado (no llama a ningún servicio)
node run_degraded.js

# Moderación de OpenAI (solo textos sintéticos)
OPENAI_API_KEY=<clave> node moderation_openai.js
```

Las tres configuraciones de `evaluate_holdout.js` se fijaron antes de ejecutar el conjunto de evaluación y no deben cambiarse después de ver los resultados: A (filtro de Jaccard 0,10 y similitud 0,70, la desplegada), B (Jaccard 0,10 y 0,60) y C (sin filtro de Jaccard y 0,60).

## Datos personales

`export_reports.js` (requiere `ID_TOKEN`) guarda en `reportes_export.json` el texto de reportes reales. Ese archivo, la hoja de anotación (`pares_para_anotar.csv`) y la clave de etiquetas (`clave_pares.json`) están en `.gitignore` y no deben subirse. `dataset_evaluacion.json` se anonimizó antes de incluirse.

## Colección de Postman

Variables: `hf_base`, `hf_token`, `functions_base`, `id_token`, `firebase_api_key`, `test_email`, `test_password`, `uid_destino`, `android_package`, `android_cert`. La solicitud 0 envía `android_package` y `android_cert` como encabezados `X-Android-Package` y `X-Android-Cert` porque la clave de Firebase está restringida a la app Android; si usas una clave sin esa restricción, no tienen efecto. Completa los valores en tu entorno de Postman; no los guardes en el archivo exportado.

En las pruebas negativas de gestión de usuarios usa solo `updateManagedUser`. No uses `deleteManagedUser`: elimina cuentas reales.