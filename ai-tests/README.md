# Pruebas de la IA y de la API

Pruebas de las funciones de inteligencia artificial de Alerta Vecinal: efectividad de los tres modelos de Hugging Face y comportamiento de las Cloud Functions.

## Contenido

| Archivo | Para qué sirve |
|---|---|
| `dataset.json` | 114 muestras etiquetadas: 40 de tipo de problema, 44 de lenguaje ofensivo y 30 pares de reportes (duplicados y distintos) |
| `run_tests.js` | Script de Node (18 o superior, sin paquetes que instalar). Modo `hf`: efectividad y latencia de los modelos. Modo `functions`: prueba las Cloud Functions desplegadas |
| `local_hf_server.py` | Servidor local que imita la API de Hugging Face con los mismos modelos, para medir la efectividad sin gastar créditos |
| `postman_collection.json` | Colección de Postman (10 solicitudes en la versión anterior; ver la monografía para las pruebas de `updateManagedUser`) |
| `results/` | Resultados de una ejecución (`resultados.json` y `resumen.md`) |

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

```
node run_tests.js functions
```

Usa una cuenta de prueba. No compartas los tokens ni los registros de la ejecución.

## Colección de Postman

Variables: `hf_base`, `hf_token`, `functions_base`, `id_token`, `firebase_api_key`, `test_email`, `test_password`. Completa los valores en tu entorno de Postman; no los guardes en el archivo exportado.

En las pruebas negativas de gestión de usuarios usa solo `updateManagedUser`. No uses `deleteManagedUser`: elimina cuentas reales.