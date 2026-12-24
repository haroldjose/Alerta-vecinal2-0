# Resultados de las pruebas de IA (modo hf)

Fecha: 2026-12-24T00:43:30.831Z · Node v22.15.1
Modelos: toxicity: s-nlp/roberta_toxicity_classifier; type: joeddav/xlm-roberta-large-xnli; similarity: sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2
Conjunto de datos: dataset_evaluacion.json
Muestras: 0 de tipo, 0 de lenguaje y 59 pares de duplicados.

## Pruebas de API: estado y latencia

| API | Llamadas | HTTP 200 | Códigos HTTP | Media (ms) | P50 (ms) | P95 (ms) | Máx (ms) | Arranques en frío (503) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| similarity | 59 | 100.0 % | 200×59 | 56 | 53 | 85 | 91 | 0 |

## Detección de reportes duplicados
Pares: 16 duplicados y 43 no duplicados. Umbral de Jaccard: 0.1. Umbral de similitud semántica: 0.7.

| Método | Precisión | Exhaustividad | F1 | Exactitud | VP/FP/FN/VN |
| --- | --- | --- | --- | --- | --- |
| Solo filtro Jaccard (≥ 0.1) | 46.4 % | 81.3 % | 59.1 % | 69.5 % | 13/15/3/28 |
| Solo Jaccard (≥ 0,45, respaldo sin IA) | 100.0 % | 12.5 % | 22.2 % | 76.3 % | 2/0/14/43 |
| Solo modelo de Hugging Face (≥ 0.7) | 100.0 % | 50.0 % | 66.7 % | 86.4 % | 8/0/8/43 |
| Combinado (como en checkDuplicateReport) | 100.0 % | 37.5 % | 54.5 % | 83.1 % | 6/0/10/43 |

Similitud semántica media: duplicados 0.698 / no duplicados 0.368.
Jaccard medio: duplicados 0.202 / no duplicados 0.055.
Duplicados reales que pasan el filtro Jaccard: 13 de 16. Los demás no llegan nunca al modelo.

**Variación del umbral de similitud (solo Hugging Face)**

| Método | Precisión | Exhaustividad | F1 | Exactitud | VP/FP/FN/VN |
| --- | --- | --- | --- | --- | --- |
| HF solo, umbral 0.5 | 64.0 % | 100.0 % | 78.0 % | 84.7 % | 16/9/0/34 |
| HF solo, umbral 0.55 | 75.0 % | 93.8 % | 83.3 % | 89.8 % | 15/5/1/38 |
| HF solo, umbral 0.6 | 73.3 % | 68.8 % | 71.0 % | 84.7 % | 11/4/5/39 |
| HF solo, umbral 0.65 | 100.0 % | 68.8 % | 81.5 % | 91.5 % | 11/0/5/43 |
| HF solo, umbral 0.7 | 100.0 % | 50.0 % | 66.7 % | 86.4 % | 8/0/8/43 |
| HF solo, umbral 0.75 | 100.0 % | 31.3 % | 47.6 % | 81.4 % | 5/0/11/43 |
| HF solo, umbral 0.8 | 100.0 % | 18.8 % | 31.6 % | 78.0 % | 3/0/13/43 |
| HF solo, umbral 0.85 | 100.0 % | 6.3 % | 11.8 % | 74.6 % | 1/0/15/43 |
| HF solo, umbral 0.9 | 100.0 % | 6.3 % | 11.8 % | 74.6 % | 1/0/15/43 |

**Errores del método combinado**

| ID | Real | Texto A | Texto B | Jaccard | Similitud |
| --- | --- | --- | --- | --- | --- |
| P10 | duplicado | Tras fiesta de aniversario quedan calles con… | Borrachera y falta de seguridad en verbena..… | 0.121 | 0.535 |
| P12 | duplicado | incendio de hierva. el vecino está quemando … | hojas quemandose en la calle. quema de hojas… | 0.071 | 0.744 |
| P23 | duplicado | Parque permanece con juegos rotos y sin ilum… | Parque deteriorado. El parque de muestra otb… | 0.091 | 0.585 |
| P38 | duplicado | No hay agua y el alcantarillado desprende ol… | aguas hervidas. lleva saliendo 5 días aguas … | 0.167 | 0.650 |
| P43 | duplicado | Música fuerte vecino. Mi vecino tiene fiesta… | vecino haciendo escándalo en la madrugada. u… | 0.267 | 0.589 |
| P44 | duplicado | Vecino haciendo escándalo en la madrugada. U… | Música fuerte vecino. Mi vecino tiene fiesta… | 0.167 | 0.561 |
| P45 | duplicado | Se necesita iluminación y seguridad del Parq… | Falta de alumbrado los robos preocupan y aum… | 0.111 | 0.654 |
| P58 | duplicado | Parque deteriorado. El parque de muestra otb… | abandono del parque [PARQUE]. existe un dete… | 0.095 | 0.722 |
| P61 | duplicado | Basura acumulada en la esquina de mi casa. D… | basura acumulada. basura acumulado por 8 dias | 0.214 | 0.586 |
| P64 | duplicado | Corte de agua en el barrio. Desde la mañana … | falta agua potable. el agua se corto a las 7… | 0.118 | 0.683 |
