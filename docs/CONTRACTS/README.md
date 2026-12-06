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
| `data/processed/agent-runs/<id>.json` | Registros del agente de las fichas pre-generadas, según `agent-run.schema.json` |
| `data/processed/case-file-deliveries/<settlement_id>.json` | Entrega del agente (capa legal, ruta revisada, borradores y fuentes) antes de unirse con la evaluación de T05 en la ficha |

## Identificadores de fuentes

`source_id` = `<type>:<referencia>`, con `type` del enum de `source.schema.json`. Es estable: la misma fuente tiene el mismo id en el pipeline, la capa legal y las fichas.

| Tipo | Formato | Ejemplo |
|---|---|---|
| `minvu_catastro` | `minvu_catastro:cnc<año>-<folio>` | `minvu_catastro:cnc2022-5109001`, `minvu_catastro:cnc2026-<folio>` |
| `bienes_nacionales` | `bienes_nacionales:<código comuna>-<rol>` | `bienes_nacionales:05109-1502-593` |
| `sii_mapas` | `sii_mapas:<código comuna>-<rol>` | `sii_mapas:05109-1502-593` |
| `prc` | `prc:<código comuna>:<código de zona>`; si el código se repite en sectores con usos distintos, `prc:<código comuna>:<código de zona>.<sector>` | `prc:05109:V7`, `prc:05109:RE.vistas-de-agua-santa` |
| `senapred` | `senapred:<capa>` | `senapred:tsunami` |
| `contraloria_dictamen` | `contraloria_dictamen:<número>` | `contraloria_dictamen:<número>` |
| `court_ruling` | `court_ruling:<tribunal>:<rol>` | `court_ruling:<tribunal>:1234-2024` |
| `ley_chile` | `ley_chile:<idNorma>:art<n>` | `ley_chile:<idNorma>:art<n>` |
| `uploaded_document` | `uploaded_document:<slug>` | `uploaded_document:ordenanza-prc-vina` |
| `web` | `web:<organismo>-<conjunto>`, en minúsculas y con guiones | `web:serviu-riesgo-incendios-amv` |
| `manual` | `manual:<slug>` | `manual:dato-faltante` |
| `rules_engine` | `rules_engine:<rules_version>:<settlement_id>` | `rules_engine:0.2.0:cnc2022-5109001` |

El rol de una causa se repite entre tribunales; por eso el tribunal va en el id. Las normas se citan por artículo, no por ley completa. Si Ley Chile nombra el artículo con palabras (artículos transitorios o de leyes misceláneas), `<n>` es ese nombre en minúsculas: `ley_chile:1176603:artcuarto`. En fuentes de tipo `contraloria_dictamen`, `court_ruling`, `ley_chile` y `uploaded_document`, `excerpt` es obligatorio: toda afirmación legal de la ficha queda respaldada por un texto citable.

## Identificadores de campamentos y terrenos

- Campamento: `id` = `cnc2022-<folio>`, con el folio del catastro MINVU 2022. Ejemplo: `cnc2022-5109001`.
- Terreno: `id` = `<código comuna>-<rol>`, con el código de comuna de 5 dígitos. Ejemplo: `05109-1502-593` (Viña del Mar). El rol solo se repite entre comunas (en la región, el 163-25 existe en Los Andes y en Petorca), por eso la comuna va en el id. El campo `rol` guarda solo el rol (`1502-593`).
- El id del campamento sigue siendo el del catastro 2022. El catastro 2026 se cruza con ese id y aporta, con fuente `minvu_catastro:cnc2026-<folio>`: `land_ownership` `fiscal` cuando lo registra como fiscal (cualquier otro valor deja `unknown`) y `policy_status` `radicacion_in_progress` cuando su estrategia es de radicación. Un campamento que no aparece en 2026 conserva sus datos de 2022 y lo dice en una nota.
- Los inmuebles con rol "NO REGISTRADO" quedan fuera de `lands.geojson`. Los duplicados de Bienes Nacionales se unen en un solo terreno por id.

## Motor de reglas

- Las claves de `breakdown[].key` y de `weights` son las de `weights_editable` en `config/rules.json`: `distance`, `capacity_fit`, `risk`, `services`, `legal_clean`. Los perfiles son `default`, `serviu`, `municipio`, `comite` y `custom`.
- `normalized` va de 0 a 1. `points` = 100 * `weight` * `normalized`. `score` = suma de `points`.
- Restricciones duras (`blocking_issues`): `risk_high`, `residential_not_allowed`, `not_vacant`. Ningún peso las compensa. `risk_high` aplica solo a los tipos de `risk_rules.blocking_types` de `config/rules.json` (tsunami y remoción en masa). El incendio alto es advertencia: no bloquea y descuenta en el criterio `risk`. Los candidatos bloqueados se incluyen al final del ranking con `score` 0 y el motivo, para que el usuario vea por qué se descartaron.
- `estimated_capacity_households` = viviendas por hectárea (viv/ha) de la tabla de densidad de la ordenanza * área (ha), redondeado hacia abajo. La tabla de cada zona está en `config/prc-density.json`, con su fuente. `max_density_hab_ha` guarda el valor en habitantes de la misma fila. No se divide por personas por hogar: la ordenanza ya fija las viviendas (en Viña del Mar, 1.734 hab/ha equivale a 434 viv/ha). Personas por hogar (2,8, Censo 2024) queda en `config/rules.json` solo como dato demográfico. Sin densidad máxima, el campo va en `null`.

## Cobertura

- `evaluation.coverage` dice cuánto de la demanda del campamento cubren los candidatos elegibles: se suma `estimated_capacity_households` de los candidatos sin `blocking_issues`, en orden de ranking, hasta cubrir `households`. `null` cuando la recomendación es `stay`.
- Sin densidad máxima, la capacidad de un terreno es `null`: no se estima. Esos candidatos se cuentan en `candidates_without_capacity`.
- `status`: `covered` (falta 0), `partial` (falta más de 0 y al menos un candidato tiene capacidad), `none` (sin candidatos elegibles), `unknown` (hay elegibles, pero ninguno con capacidad).
- `commune_summary.json` cuenta cada terreno una sola vez para toda la comuna, aunque sea candidato de varios campamentos. Es la cifra de "cuánto suelo falta" del pitch.

## Ficha

- `procedure_route` es `null` cuando `recommendation` es `insufficient_information`. En ese caso `missing_data` dice qué falta para decidir.
- Cada paso de la ruta lleva `requirement`: qué exige el paso, en una frase verificable (por ejemplo, "El terreno debe estar destinado al SERVIU por decreto de Bienes Nacionales"). Sale de la plantilla de `config/procedure-templates.json` y es el texto que el agente revisa contra la evidencia.
- Cada paso de la ruta lleva `status` (`met`, `missing`, `at_risk`, `unknown`) y `evidence_source_ids`: la revisión del agente contra la evidencia. La confirma una persona.
- `drafts`: borradores que prepara el agente (solicitud de destinación a Bienes Nacionales, consulta a la DOM). Siempre `status: draft`, con fuentes. Nunca se envían solos.
- `agent_run_id` apunta al registro del agente (`agent-run.schema.json`).

## Agente de expediente

- Cada ejecución deja un `agent-run`: límites, uso, y un paso por cada plan, herramienta, documento leído, requisito revisado, borrador y validación. Sin datos personales: las entradas usan ids internos.
- Si se alcanza `max_tool_calls` o `max_cost_usd`, el agente se detiene con `status: stopped_by_limit` y la ficha lo informa en `missing_data`.
- Una salida del agente que no pasa la validación (fuente inexistente, sin `excerpt`, fuera de contrato) queda como paso `validation` con `result: rejected` y no llega a la ficha.
- Croma: el cliente es `queryCroma` en `backend/pipeline/src/integrations/croma/`, con caché en `data/cache/`. Las rutas y parámetros están en el catálogo público de Croma (`/catalog` y `/openapi`).
- Las respuestas de Contraloría y del Poder Judicial traen nombres reales (partes, reclamantes, abogados). Su caché no se sube al repo (`.gitignore`). Al repo, a las fichas y a los registros del agente llegan solo el id, la referencia oficial y un `excerpt` sin nombres de personas: el agente reemplaza cada nombre por su rol (`[reclamante]`, `[demandado]`). La caché de Ley Chile sí se sube: son normas, sin datos personales.
- Una norma o documento oficial que llega como texto completo (por ejemplo, la ordenanza del PRC extraída con Croma) se sube al repo solo en versión limpia: cada nombre de persona, incluidos quienes firman, se reemplaza por su cargo (`[alcalde]`, `[secretario municipal]`). La respuesta original de Croma queda fuera del repo.
- Los documentos que carga el equipo (ordenanza, oficios, informes) se guardan en el bucket de artefactos, bajo el prefijo de evidencias, y se registran como fuente `uploaded_document:<slug>`.

## Documentos del caso

- El encargado sube documentos del caso (certificados, oficios, informes) para que el agente los lea y los cite. Formatos: PDF (con texto o escaneado), Word `.docx`, texto y Markdown. El tamaño máximo sale de la configuración.
- Flujo: `POST .../documents` registra el documento y devuelve una URL firmada; el navegador sube el archivo directo a S3 con un `PUT`; la llegada del archivo dispara la extracción; `GET .../documents` muestra el estado (`pending_upload`, `processing`, `ready`, `failed`). Con `ready`, "Volver a ejecutar" la ficha hace que el agente lo lea.
- Extracción: el texto del PDF y del Word se extrae con código. Si el PDF es una imagen, lo lee el modelo de extracción (`ANTHROPIC_MODEL_EXTRACT`) con la instrucción de devolver solo el texto y reemplazar cada nombre de persona y RUT por su rol. En los dos casos, el texto pasa por la misma limpieza de nombres y RUT del agente antes de guardarse.
- El original queda cifrado en el bucket de artefactos, bajo el prefijo de evidencias; el texto limpio, junto a él. El agente y los logs solo ven el texto limpio. La fuente es `uploaded_document:<settlement_id>-<document_id>`, con `excerpt` del pasaje citado.
- Solo para los campamentos de la demo, igual que `POST /api/reports`. `.doc` antiguo, planillas e imágenes sueltas quedan fuera.

### Retiro, reemplazo y versiones

- Cada versión es un documento con su propio `document_id` y `source_id`. `series_id` es el `document_id` de la primera versión y `version` parte en 1. `replaces_document_id` apunta a la versión anterior.
- Vigente es todo documento sin `retired_at`. `GET .../documents` devuelve solo los vigentes; `GET .../documents/{documentId}/versions` devuelve toda la serie, ordenada por `version`, con las reemplazadas y retiradas.
- Reemplazo: `POST .../documents` con `replaces_document_id` registra la versión nueva (`version` = anterior + 1). El documento anterior debe existir en el mismo campamento (404 `document_not_found`), estar vigente (409 `document_not_replaceable`) y no tener otra versión nueva en curso (409 `replacement_in_progress`). El anterior sigue vigente hasta que la versión nueva queda `ready`; en ese momento queda retirado con `retired_reason` `replaced` y `replaced_by`. Si la versión nueva falla, el anterior sigue vigente. El documento reemplazado no cuenta para el máximo por campamento.
- Retiro: `DELETE .../documents/{documentId}` es un borrado lógico: fija `retired_at` y `retired_reason` `removed`, y no borra el archivo de S3. Repetirlo sobre un documento ya retirado devuelve 200 con el mismo documento. Si el documento ya fue reemplazado responde 409 `document_already_replaced`.
- La ficha es función de la ficha base del agente y de los documentos vigentes. Al retirar o reemplazar, se recalculan los pasos: un paso fijado por un documento que ya no está vigente vuelve a `status_note.previous_status` (`unknown` en fichas antiguas que no lo traen) y, si otro documento vigente lo respalda, se aplica ese veredicto. Un paso fijado por la regla de riesgo vuelve a `at_risk` con la nota de riesgo. Un paso con `origin` `person` no cambia. Las fuentes de documentos retirados que ningún contenido de la ficha cita se quitan de `sources`.
- `status_note.previous_status` guarda el estado del paso antes de que un documento lo fijara.

## Resultados del motor como fuente

- Las cifras que calcula el motor (recomendación, hogares cubiertos y faltantes) se citan como `rules_engine:<rules_version>:<settlement_id>`, con `excerpt` que dice el resultado (por ejemplo, "cubre 68 de 88 hogares; faltan 20"). Así una afirmación sobre cobertura no cita el catastro ni la zona como si fueran su origen.

### Veredicto del documento

- `case_document.review` lo calcula el código al terminar la extracción (B1), sin el modelo: identifica el tipo con `config/document-checklists.json`, los pasos de la ruta que respalda (`step_ids`) y revisa cada punto de la checklist (`items`). Para los puntos con `cross_check`, `expected` es el valor del caso y `found` el del documento.
- Cada punto trae `check`: `code` si el código lo revisa (tiene `cross_check` en la checklist o es la identidad del documento: emisor, fecha y número) y `person` si no hay contra qué cruzarlo (por ejemplo inscripción, titular o vigencia). Un punto `person` queda `not_checked` y se muestra como revisión de una persona.
- `verdict`: `does_not_meet` si hay al menos un `mismatch` (por ejemplo, el rol del documento no es el del terreno); `meets` si todos los puntos `code` están `ok`; `meets_with_observations` si algún punto `code` quedó `missing` o `not_checked` (el documento no trae el dato, el terreno no lo tiene o el cruce aún no está implementado); `unidentified` si el documento no corresponde a ninguna checklist. Los puntos `person` no bajan el veredicto: los confirma una persona al confirmar el paso.
- El agente usa el veredicto para fijar el estado del paso (G2) y lo cita con el `source_id` del documento. El veredicto no reemplaza la revisión de una persona.

- Si el texto no calza con ninguna checklist, el extractor hace un segundo intento con el modelo (G5): le envía un extracto acotado del texto limpio y el catálogo de checklists (id, título, emisor, frases de identificación) y recibe un `checklist_id` del catálogo o `none` con una razón breve. Si elige una checklist, el código revisa el documento con ella como si la hubiera reconocido (los cruces y el veredicto siguen en código) y marca `identified_by: agent`. Si responde `none`, o un id fuera del catálogo, el documento queda `unidentified` y `identification_note` guarda la razón. Una llamada por documento no identificado, nunca para los identificados; si la llamada falla, el documento queda `unidentified` y `ready`.

### Vista previa y actualización de pasos

- `briefing` es la vista previa del expediente: `progress` cuenta los pasos por estado y `lines` trae de tres a cinco líneas en lenguaje simple (cobertura, cumplidos, observaciones, pendientes y siguiente acción), cada una con sus fuentes y los `step_orders` a los que se refiere. La arma el código con plantillas desde la ruta, la cobertura del motor y los documentos; no la redacta el modelo y se recalcula en cada cambio de la ficha.
- `step_id` es la clave del paso en `config/procedure-templates.json` y une el paso con `review.step_ids` de un documento.
- `expected_documents` lista, por paso, los tipos de documento que lo respaldan (`checklist_id` y `title`). Lo calcula el código invirtiendo `step_ids` de `config/document-checklists.json`; el frontend lo usa para decir qué documento subir en cada paso pendiente.
- Un veredicto actualiza el paso sin regenerar la ficha: `meets` lo deja `met`; `meets_with_observations` deja `at_risk` un paso que no estaba `met`; `does_not_meet` deja `missing` uno que no estaba `met`. Un documento nunca baja un paso `met`: queda `met` y `status_note` registra las observaciones o la discrepancia; `unidentified` no cambia nada. Un paso fijado por la regla de riesgo no sube de `at_risk`. El documento entra a `evidence_source_ids` y a `sources`, y `status_note` explica el cambio con `origin` `document_review`.
- La actualización es idempotente y no depende del orden: el estado de cada paso se calcula con todos los veredictos del campamento. Cada actualización sube `revision`, fija `updated_at` y se escribe con control de concurrencia optimista sobre el objeto en S3 (versionado), de modo que una ficha nueva del agente y un veredicto que llegan juntos no se pisan. Al terminar una ficha nueva, el worker aplica los veredictos existentes antes de guardarla.

### Confirmación de un paso por una persona

- Una persona responsable confirma o rechaza el estado de un paso con `POST /api/reports/{settlementId}/steps/{stepId}/confirmations` (`step_confirmation_request`). Solo se guarda su rol, nunca su nombre.
- `confirm` deja el paso `met`; `reject` lo deja `missing`. El servidor guarda el registro `step_confirmation` con `content_hash` calculado igual que el acta de decisión, y actualiza la ficha con el mismo control de concurrencia de los veredictos: sube `revision`, fija `updated_at` y recalcula `briefing`.
- `status_note` del paso queda con `origin` `person`, `document_id` null, un texto con la decisión y el rol (sin la nota libre) y `source_ids` con `manual:step-confirmation:<id>`. Esa fuente (`type` `manual`) entra a `sources` con un extracto de la decisión, el rol, la fecha y el hash.
- Un paso con `origin` `person` no lo cambian veredictos posteriores ni la regla de riesgo: solo otra confirmación. Una ficha nueva del agente reaplica las confirmaciones vigentes, igual que los veredictos.
- Si `report_revision` no coincide con la ficha vigente, responde 409 `error` con código `report_changed` y el frontend recarga la ficha antes de reintentar. Si la ficha o el paso no existen, 404.
- Un paso `at_risk` fijado por la regla de riesgo (`status_note.origin` `risk_rule`) no se puede confirmar: `confirm` responde 409 `error` con código `risk_locked`. `reject` sí se permite. El riesgo de tsunami o remoción en masa no lo levanta una confirmación; se resuelve con evidencia nueva sobre el riesgo.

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
| `POST /api/case-files/{settlementId}/documents` | `document_upload_request` | 201 `document_upload_ticket` |
| `PUT <upload_url>` (S3, directo desde el navegador) | el archivo, con `upload_headers` | 200 de S3 |
| `GET /api/case-files/{settlementId}/documents` | | 200 `case_document_list` con los documentos vigentes |
| `DELETE /api/case-files/{settlementId}/documents/{documentId}` | | 200 `case_document` retirado, o 404 `error` (`document_not_found`) o 409 `error` (`document_already_replaced`) |
| `GET /api/case-files/{settlementId}/documents/{documentId}/versions` | | 200 `case_document_list` con todas las versiones de la serie, o 404 `error` |
| `POST /api/reports/{settlementId}/steps/{stepId}/confirmations` | `step_confirmation_request` | 201 `step_confirmation`, 404 o 409 `error` (`report_changed`, `risk_locked`) |

- Los nombres sin archivo son `$defs` de `api.schema.json`.
- Todo error responde con `error`: código estable, mensaje para el usuario y `trace_id`. Nunca trazas internas.
- `POST /api/reports`, `POST /api/decisions` y la confirmación de pasos reciben el encabezado `Idempotency-Key`. Repetir la solicitud con la misma llave devuelve la misma respuesta sin repetir el efecto.

## Clasificación de datos (Ley 21.719)

Todos los campos son `public`, salvo:

| Esquema | Campo | Clase | Regla |
|---|---|---|---|
| `settlement` | `eviction_rulings[].confirmed_by` | `personal` | Guarda el rol de quien confirmó, nunca su nombre |
| `decision-request`, `decision` | `decision.justification` | `personal` | Texto libre: no debe incluir nombres ni RUT. No se envía al modelo ni a los logs |
| `api` | `step_confirmation_request.note`, `step_confirmation.note` | `personal` | Texto libre: no debe incluir nombres ni RUT. No se copia a la ficha, ni al modelo, ni a los logs |
| `api` | `document_upload_request.file_name`, `case_document.file_name` | `personal` | Puede traer nombres. No se envía al modelo ni a los logs; la fuente usa el id del documento |
| documentos subidos | contenido original | `personal` | Cifrado en el bucket de artefactos. Al agente solo llega el texto limpio |
| `api` | `voice_query_request.question` | `personal` | Puede traer datos de quien pregunta. No se guarda en logs; al modelo se envía solo lo necesario |

`households` y los datos de campamentos son agregados y no identifican personas. Ningún esquema guarda RUT, nombres ni datos sensibles.
