---
type: decision
title: "Corpus legal local"
description: "Los dictámenes y fallos que ve el agente se guardan ya depurados en un archivo versionado y se consultan antes que Croma, con cuota de consultas en vivo."
tags: [agente, croma, corpus, cuota, datos-personales]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T12:00:00-03:00"
---

# Corpus legal local

- Decisión: el agente de expediente busca primero en un corpus local de dictámenes y fallos y solo consulta Croma en vivo cuando el corpus no alcanza y la cuota lo permite.
- Fecha: 2026-12-06, propuesta de la rama feat/legal-corpus, pendiente de revisión del orquestador.
- Contexto: Croma tiene cuota limitada (22 consultas aprobadas, 16 usadas) y la caché cruda de `data/cache/` no guarda ningún dictamen ni fallo.

## Qué se guarda

- `data/processed/legal-corpus.json`, validado con un esquema estricto (`backend/src/schemas/legal-corpus.ts`).
- Cada entrada es el resultado que ya ve el agente (`DictamenHit` o `RulingHit`), tal como lo producen `toDictamenHit` y `toRulingHit`, más la consulta que la originó, la ruta de Croma y la fecha de consulta (`retrieved_at`) para citar fuente y fecha.
- Un registro de consultas ya hechas (`searches`) para no repetir una consulta en vivo, aunque no haya devuelto resultados.
- El contador acumulado `live_queries_used`.

## Qué no se guarda

- La respuesta cruda de Croma.
- El texto libre de los fallos. Los fallos solo llevan campos estructurados (tipo de recurso, materias, descriptores, normas citadas y resultado); los títulos llevan tribunal y rol, nunca la carátula.
- Nombres sin reemplazar: la materia de los dictámenes sale con los nombres cambiados por su rol (`[destinatario]`, `[abogado]`).
- El esquema rechaza campos desconocidos, de modo que un campo crudo no entra por error. Hay una prueba con una respuesta cruda con nombres falsos.

## Cómo se consulta

- `createCorpusBackedLegalResearch` implementa el mismo puerto `CromaLegalResearch` y envuelve al cliente en vivo.
- La búsqueda normaliza sin tildes ni mayúsculas, compara raíces de palabras y puntúa por cuántas palabras de la consulta aparecen. El orden es por puntaje y luego por clave, así que es estable.
- Si el corpus devuelve menos resultados que `min_corpus_results`, la consulta no se hizo antes y la cuota lo permite, se consulta en vivo. Los resultados nuevos se agregan sin duplicar (los dictámenes se identifican por número y año) y se guardan.
- `readArticle` sigue leyendo la caché de Ley Chile.
- El `topic` de cada entrada también se indexa: una consulta parecida a la que originó una entrada la encuentra aunque el texto no repita las palabras. Las palabras vacías no cuentan en la razón mínima de coincidencia, y una consulta sin palabras útiles devuelve vacío sin consultar en vivo, sin gastar cuota y sin registrarse.
- Los valores (resultados máximos, umbrales, límites y temas) están en `config/legal-corpus.json`.

## Cuota

- Una unidad por ruta de Croma consultada: un dictamen cuesta 1 y una búsqueda de fallos cuesta 2 (Corte Suprema y Cortes de Apelaciones).
- Límite por ejecución (`per_run_limit`) y límite acumulado (`total_limit`) contra `live_queries_used`, que vive en el corpus. `used_before_corpus` parte el contador con las consultas gastadas antes del corpus (16).
- Si la cuota se agotó no se consulta: el agente recibe lo que hay en el corpus y queda un evento `legal_corpus_quota_exhausted` en el log.
- La cuota se cuenta completa (1 o 2 unidades) aunque la respuesta venga de la caché de `data/cache/`; solo el comando offline descuenta 0 por ruta en caché.
- Cuota agotada y sin resultados se ven igual para el agente (lista vacía); la diferencia solo queda en el evento del log.
- Una consulta en vivo que falla igual descuenta la cuota y se guarda el contador.

## Almacenes

- Archivo, para el comando y las pruebas.
- S3, para Lambda: objeto configurable con `LEGAL_CORPUS_BUCKET` y `LEGAL_CORPUS_OBJECT_KEY`, cliente inyectado. La escritura es condicional con el ETag leído (`IfMatch`, o `IfNoneMatch` si el objeto no existe). Ante un conflicto se relee, se fusiona (unión de entradas por clave y de consultas, y `live_queries_used` como el máximo) y se reintenta hasta `S3_SAVE_MAX_ATTEMPTS` veces; si persiste, falla sin pisar y el decorador deja el evento `legal_corpus_save_failed`. Limitación residual: al fusionar con el máximo, dos ejecuciones simultáneas que gastan cuota pueden contarla una sola vez, así que el contador puede quedar por debajo del gasto real.

## Comando

- `npm run legal-corpus -w backend/pipeline -- --dry-run` lista las consultas planeadas y cuántas unidades gastarían, sin llamar a Croma.
- Sin banderas, ejecuta el plan respetando la cuota y la caché, y guarda tras cada consulta.
- `--import-existing` siembra el corpus con los dictámenes y fallos ya depurados de `data/processed/sources.json`, usando las consultas de `data/processed/agent-runs/`. No llama a Croma.
- `npm run case-files -w backend/pipeline -- --use-corpus` hace que el agente use el corpus.

## Privacidad

Solo datos públicos y depurados. No hay RUT ni nombres de personas. Las consultas del modelo se guardan como tema; contienen identificadores internos y términos jurídicos. Los nombres de campamentos de la demo son públicos.
