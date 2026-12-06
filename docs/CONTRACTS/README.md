# Contratos

Fuente única de verdad de cómo se hablan el pipeline, el motor de reglas, el endpoint de ficha y el frontend. Si un cambio toca un contrato, se acuerda con el orquestador antes de implementarlo.

## Convenciones

- Nombres de campos en inglés, `snake_case`. Textos para el usuario en español.
- Geometrías en GeoJSON, EPSG:4326. Áreas y distancias se calculan de forma geodésica con `@turf/turf`, sin reproyectar, y se guardan en metros.
- Fechas en ISO 8601 con zona horaria.
- Todo dato que venga de una fuente externa referencia un `source_id` de `source.schema.json`. Ver "Identificadores de fuentes".
- Valores desconocidos se expresan como `unknown` o `null`, nunca se infieren.
- Riesgo sin capa disponible (por ejemplo incendio o remoción): `level: unknown` con `source_id` `manual:dato-faltante`, y el dato se declara en `missing_data` de la ficha.

## Archivos

| Archivo | Entidad | Lo produce | Lo consume |
|---|---|---|---|
| `source.schema.json` | Fuente consultada | Pipeline, capa legal | Todos |
| `settlement.schema.json` | Campamento | Pipeline | Motor, endpoint, frontend |
| `land.schema.json` | Terreno fiscal | Pipeline | Motor, endpoint, frontend |
| `evaluation.schema.json` | Evaluación de un campamento | Motor de reglas | Endpoint, frontend |
| `report.schema.json` | Ficha de decisión | Endpoint de ficha | Frontend |
| `decision-request.schema.json` | Cuerpo de `POST /api/decisions`: acta sin `id` ni `content_hash` | Frontend | API |
| `decision.schema.json` | Acta de decisión guardada, con `id` y `content_hash` del servidor (bonus) | API | Frontend, descarga, S3 |
| `api.schema.json` | Solicitudes, respuestas, estado de ficha y error de la API | API | Frontend, agente de voz |
| `commune-summary.schema.json` | Suelo elegible frente a la demanda de una comuna | Motor de reglas | Frontend, pitch |
| `agent-run.schema.json` | Registro de auditoría del agente de expediente | Worker | Frontend, auditoría |

En `examples/` hay un ejemplo ficticio y válido por esquema. P3 y P4 los usan como datos de prueba mientras P1 termina T03 y T04.

## Archivos de datos generados

| Ruta | Contenido |
|---|---|
| `data/processed/settlements.geojson` | FeatureCollection de campamentos, `properties` según `settlement.schema.json` |
| `data/processed/lands.geojson` | FeatureCollection de terrenos, `properties` según `land.schema.json` |
| `data/processed/evaluations.json` | Arreglo de evaluaciones |
| `data/processed/commune_summary.json` | Arreglo de resúmenes por comuna |
| `data/processed/sources.json` | Arreglo de fuentes |
| `data/processed/reports/<settlement_id>.json` | Fichas pre-generadas |

## Identificadores de fuentes

`source_id` = `<type>:<referencia>`, con `type` del enum de `source.schema.json`. Es estable: la misma fuente tiene el mismo id en el pipeline, la capa legal y las fichas.

| Tipo | Formato | Ejemplo |
|---|---|---|
| `minvu_catastro` | `minvu_catastro:cnc2022-<folio>` | `minvu_catastro:cnc2022-5109001` |
| `bienes_nacionales` | `bienes_nacionales:<código comuna>-<rol>` | `bienes_nacionales:05109-1502-593` |
| `sii_mapas` | `sii_mapas:<código comuna>-<rol>` | `sii_mapas:05109-1502-593` |
| `prc` | `prc:<código comuna>:<código de zona>` | `prc:05109:<zona>` |
| `senapred` | `senapred:<capa>` | `senapred:tsunami` |
| `contraloria_dictamen` | `contraloria_dictamen:<número>` | `contraloria_dictamen:<número>` |
| `court_ruling` | `court_ruling:<tribunal>:<rol>` | `court_ruling:<tribunal>:1234-2024` |
| `ley_chile` | `ley_chile:<idNorma>:art<n>` | `ley_chile:<idNorma>:art<n>` |
| `uploaded_document` | `uploaded_document:<slug>` | `uploaded_document:ordenanza-prc-vina` |
| `manual` | `manual:<slug>` | `manual:dato-faltante` |

El rol de una causa se repite entre tribunales; por eso el tribunal va en el id. Las normas se citan por artículo, no por ley completa. En fuentes de tipo `contraloria_dictamen`, `court_ruling`, `ley_chile` y `uploaded_document`, `excerpt` es obligatorio: toda afirmación legal de la ficha queda respaldada por un texto citable.

## Identificadores de campamentos y terrenos

- Campamento: `id` = `cnc2022-<folio>`, con el folio del catastro MINVU 2022. Ejemplo: `cnc2022-5109001`.
- Terreno: `id` = `<código comuna>-<rol>`, con el código de comuna de 5 dígitos. Ejemplo: `05109-1502-593` (Viña del Mar). El rol solo se repite entre comunas (en la región, el 163-25 existe en Los Andes y en Petorca), por eso la comuna va en el id. El campo `rol` guarda solo el rol (`1502-593`).
- Los inmuebles con rol "NO REGISTRADO" quedan fuera de `lands.geojson`. Los duplicados de Bienes Nacionales se unen en un solo terreno por id.

## Motor de reglas

- Las claves de `breakdown[].key` y de `weights` son las de `weights_editable` en `config/rules.json`: `distance`, `capacity_fit`, `risk`, `services`, `legal_clean`. Los perfiles son `default`, `serviu`, `municipio`, `comite` y `custom`.
- `normalized` va de 0 a 1. `points` = 100 * `weight` * `normalized`. `score` = suma de `points`.
- Restricciones duras (`blocking_issues`): `risk_high`, `residential_not_allowed`, `not_vacant`. Ningún peso las compensa. Los candidatos bloqueados se incluyen al final del ranking con `score` 0 y el motivo, para que el usuario vea por qué se descartaron.
- `estimated_capacity_households` = densidad máxima (hab/ha) * área (ha) / personas por hogar. Personas por hogar = 2,8 (promedio nacional, Censo 2024, INE): P1 lo agrega a `config/rules.json` como dato con su fuente. Sin densidad máxima, el campo va en `null`.

## Cobertura

- `evaluation.coverage` dice cuánto de la demanda del campamento cubren los candidatos elegibles: se suma `estimated_capacity_households` de los candidatos sin `blocking_issues`, en orden de ranking, hasta cubrir `households`. `null` cuando la recomendación es `stay`.
- Sin densidad máxima, la capacidad de un terreno es `null`: no se estima. Esos candidatos se cuentan en `candidates_without_capacity`.
- `status`: `covered` (falta 0), `partial` (falta más de 0 y al menos un candidato tiene capacidad), `none` (sin candidatos elegibles), `unknown` (hay elegibles, pero ninguno con capacidad).
- `commune_summary.json` cuenta cada terreno una sola vez para toda la comuna, aunque sea candidato de varios campamentos. Es la cifra de "cuánto suelo falta" del pitch.

## Ficha

- `procedure_route` es `null` cuando `recommendation` es `insufficient_information`. En ese caso `missing_data` dice qué falta para decidir.
- Cada paso de la ruta lleva `status` (`met`, `missing`, `at_risk`, `unknown`) y `evidence_source_ids`: la revisión del agente contra la evidencia. La confirma una persona.
- `drafts`: borradores que prepara el agente (solicitud de destinación a Bienes Nacionales, consulta a la DOM). Siempre `status: draft`, con fuentes. Nunca se envían solos.
- `agent_run_id` apunta al registro del agente (`agent-run.schema.json`).

## Agente de expediente

- Cada ejecución deja un `agent-run`: límites, uso, y un paso por cada plan, herramienta, documento leído, requisito revisado, borrador y validación. Sin datos personales: las entradas usan ids internos.
- Si se alcanza `max_tool_calls` o `max_cost_usd`, el agente se detiene con `status: stopped_by_limit` y la ficha lo informa en `missing_data`.
- Una salida del agente que no pasa la validación (fuente inexistente, sin `excerpt`, fuera de contrato) queda como paso `validation` con `result: rejected` y no llega a la ficha.
- Los documentos que carga el equipo (ordenanza, oficios, informes) se guardan en el bucket de artefactos, bajo el prefijo de evidencias, y se registran como fuente `uploaded_document:<slug>`.

## Acta de decisión y hash

- El frontend envía `decision-request`. El servidor asigna `id`, calcula `content_hash` y guarda `decision`.
- `content_hash` = SHA-256 en hexadecimal del acta sin `id` ni `content_hash`, serializada como JSON canónico: claves ordenadas en todos los niveles, sin espacios, UTF-8 y números sin ceros sobrantes (RFC 8785). Cualquiera puede recalcularlo para verificar que el acta no cambió.

## API

| Método y ruta | Solicitud | Respuesta |
|---|---|---|
| `GET /api/reports/{settlementId}` | | 200 `report_job` o 404 `error` |
| `POST /api/reports` | `report_request` | 202 `report_job` con `status` `pending` |
| `POST /api/decisions` | `decision-request.schema.json` | 201 `decision_created` |
| `GET /api/decisions/{id}` | | 200 `decision.schema.json` o 404 `error` |
| `POST /api/voice/query` | `voice_query_request` | 200 `voice_query_response` |
| `GET /api/agent-runs/{id}` | | 200 `agent-run.schema.json` o 404 `error` |

- Los nombres sin archivo son `$defs` de `api.schema.json`.
- Todo error responde con `error`: código estable, mensaje para el usuario y `trace_id`. Nunca trazas internas.
- `POST /api/reports` y `POST /api/decisions` reciben el encabezado `Idempotency-Key`. Repetir la solicitud con la misma llave devuelve la misma respuesta sin repetir el efecto.

## Clasificación de datos (Ley 21.719)

Todos los campos son `public`, salvo:

| Esquema | Campo | Clase | Regla |
|---|---|---|---|
| `settlement` | `eviction_rulings[].confirmed_by` | `personal` | Guarda el rol de quien confirmó, nunca su nombre |
| `decision-request`, `decision` | `decision.justification` | `personal` | Texto libre: no debe incluir nombres ni RUT. No se envía al modelo ni a los logs |
| `api` | `voice_query_request.question` | `personal` | Puede traer datos de quien pregunta. No se guarda en logs; al modelo se envía solo lo necesario |

`households` y los datos de campamentos son agregados y no identifican personas. Ningún esquema guarda RUT, nombres ni datos sensibles.
