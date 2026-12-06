# TASKS

Estados: pendiente, en curso, en revisión, terminado, bloqueado.
Cada tarea va en su propia rama `feat/<area>-<tarea>`. Al terminar, nota en `docs/HANDOFF/<persona>.md`.

## Responsables

| Rol | Persona |
|---|---|
| Orquestador | Adrean (@Mrnooqmal) |
| P1, datos | Alonso (@Fewsher) |
| P2, capa legal y agente | Adrean (@Mrnooqmal) |
| P3, infraestructura, API y motor | Benja S (@Benjasncz2) |
| P4, frontend y voz | Benja P (@Elm3rfgr0a) |

## Resumen por rol

En orden de ejecución.

- Orquestador (Adrean): T01 cerrar contratos, V01 encontrar o tramitar, V02 Manuel Bustos y títulos, V06 estado real de los campamentos, V04 verificar el 41,7%, V07 nombre del producto (todos), T19 pitch, T18 publicación en redes.
- P1 (Alonso): T02 port de scripts Python, T03 settlements.geojson, T04 lands.geojson, V03 rol 2184-21 en el PRC, V05 capas de incendio y remoción, T12 densidad de zonas PRC (con P2), T16 consultas SII pendientes.
- P2 (Adrean): T07 agente de expediente, T08 plantillas de ruta de trámites, T12 densidad desde la ordenanza (con P1), T13 confirmar fallos de desalojo, T09 ficha en vivo (con P3), T11 fichas pre-generadas, T26 borrador de solicitud a Bienes Nacionales.
- P3 (Benja S): T00 monorepo (con P4), T24 infraestructura base, T05 motor de reglas y cobertura, T14 infraestructura completa, T09 ficha en vivo (con P2), T20 normalized y perfiles, T23 acta de decisión (con P4), T25 endpoint de voz.
- P4 (Benja P): T00 monorepo (con P3), T06 mapa, candidatos y cobertura, T10 vista de ficha con pasos del agente, T21 deslizadores y ranking, T22 indicador de robustez, T23 acta de decisión (con P3), T15 canal de voz, T17 video de respaldo.

Dependencias: P3 y P4 necesitan T03 y T04 de P1. Mientras tanto usan datos de ejemplo que respeten los contratos de docs/CONTRACTS/.

## Etapa: del documento al trámite cumplido (desde 2026-12-06, 08:30)

Orquestador de la etapa: Alonso (@Fewsher). Revisa y mergea los PR de la etapa.

Objetivo: al abrir el expediente se ven primero los trámites y el agente explica qué está listo, qué falta y qué hacer ahora. Al subir un documento, el sistema dice en segundos qué es, a qué trámite corresponde y si cumple punto por punto; el agente lo explica y marca el paso, y el documento queda en el repositorio del expediente con su veredicto. Demo: Miraflores Granadillas 6 y 5 (CIP, dominio vigente y Bienes Nacionales cumplen; un documento ajeno no cumple).

| ID | Tarea | Resp. | Estado | Issue | Depende de |
|---|---|---|---|---|---|
| O1 | Contrato del veredicto del documento (`checklist_id`, `step_ids`, `verdict`, `items` en `case_document`) | Alonso | terminado | #115 | — |
| F1 | Expediente con los trámites primero y la explicación del agente arriba | Alonso | en revisión | #116 | G1 |
| F2 | Subida por paso y repositorio de documentos con veredicto | Alonso | en curso | #117 | O1, B1 |
| O2 | Orquestación y prueba de punta a punta en el sitio publicado | Alonso | en curso | #118 | todas |
| B1 | Veredicto inmediato al terminar la extracción | Benja S | en revisión | #119 | O1 |
| B2 | Conectar el veredicto con la actualización del agente y desplegar | Benja S | en curso: código y pruebas listos en la rama; falta aplicar Terraform, desplegar y probar en dev con el CIP de Miraflores | #120 | B1, G2 |
| B3 | Endpoint de confirmación de paso por una persona | Benja S | en curso: backend y pruebas listos en la rama; falta desplegar y probar en dev | #153 | O1 |
| G1 | Explicación amigable del agente al abrir el expediente | Adrean | pendiente | #121 | — |
| G2 | Actualización del paso con el veredicto del documento | Adrean | pendiente | #122 | B1 |
| G3 | Pitch con el nuevo flujo y nombre del producto (V07) | Adrean | pendiente | #123 | F1, F2, G2 |
| D1 | Checklists de Bienes Nacionales, dominio vigente, factibilidad y permiso | Benja P | en revisión: cinco checklists; la prueba del pipeline pasa para las cinco | #124 | — |
| D2 | Documentos ficticios para la demo de cumplimiento | Benja P | en revisión: dominio vigente y Bienes Nacionales del rol 2223-21 cumplen (meets_with_observations); CIP del rol 2184-21 no cumple (does_not_meet) | #125 | D1 |
| D3 | Video de respaldo del flujo | Benja P | pendiente | #126 | F2, G2 |
| D4 | Cruces que faltan en el veredicto del documento (comuna, superficie, uso residencial, densidad, viviendas cubiertas) | Benja P | en revisión: con el terreno de Miraflores, los puntos cruzables del CIP, dominio vigente y Bienes Nacionales quedan ok; el CIP del rol 2184-21 sigue does_not_meet | #136 | D2 |
| F3 | Confirmación o rechazo de un paso por una persona, con rol, fecha y hash (propuesta) | Alonso (contrato, frontend y mock); Benja P (backend) | en curso: contrato en PR #140 (confirmar un paso fijado por la regla de riesgo responde 409 risk_locked; rechazar se permite); frontend y mock en local | #140 | G2 |

Orden: primero O1, D1 y G1 en paralelo (F1 puede partir); con O1, B1 y F2; con B1, G2 y B2; al final O2, D3 y G3.

## Hito 1: base de punta a punta (meta: sábado 23:00)

| ID | Tarea | Resp. | Estado | Terminado cuando |
|---|---|---|---|---|
| T01 | Cerrar contratos de `docs/CONTRACTS/` con todo el equipo | Orq. | terminado | Los cuatro confirman que pueden producir o consumir su parte |
| T00 | Monorepo con npm workspaces: `frontend`, `backend` (api y report-worker), `backend/pipeline` y `shared/contracts` (tipos generados) | P3 + P4 | terminado | `npm run build` compila todo con los tipos compartidos |
| T02 | Port a TypeScript de `croma.py` y `sii_terrenos.py` (originales en `legacy/python/`), con caché compatible | P1 | terminado | Regenera `terrenos_sii.json` con los mismos resultados y cero consultas nuevas |
| T03 | Pipeline: `settlements.geojson` de Viña y Valparaíso con hogares, área, propiedad fiscal por cruce de polígonos y riesgo tsunami | P1 | terminado | Valida contra `settlement.schema.json` |
| T04 | Pipeline: `lands.geojson` deduplicado por rol, con área desde polígono, resultado SII, zona PRC y riesgos | P1 | terminado | Sin roles repetidos, valida contra `land.schema.json` |
| T05 | Motor de reglas en `backend/pipeline`: evaluación de radicación, ranking según `config/rules.json` con `normalized` por criterio, `coverage` por campamento y `commune_summary.json` | P3 | terminada: verificado el 2026-12-06 por el orquestador. Las 171 evaluaciones y los 2 resúmenes comunales validan contra sus contratos, cada candidato trae `breakdown` con `normalized`, peso y puntos, y el pipeline pasa sus 177 pruebas | `evaluations.json` y `commune_summary.json` validan, y cada puntaje muestra su desglose |
| T06 | Frontend: mapa con capas estáticas, selección de campamento, lista de candidatos y cobertura (cuántos hogares cubre y cuántos faltan) | P4 | terminado: candidatos por campamento con puntaje, distancia, capacidad y motivo de descarte; cobertura por campamento; candidatos destacados en el mapa; terrenos elegibles con las restricciones duras del motor (coincide con el resumen comunal). Revisado en 360, 768 y 1280 px con datos reales | Funciona en 360 px y 1280 px con datos reales |
| T07 | Agente de expediente: herramientas tipadas sobre Croma (dictámenes, fallos, Ley Chile) y lectura de documentos cargados, prompts versionados; planifica, busca según lo que encuentra y revisa cada paso de la ruta contra la evidencia. Caché de Croma | P2 | terminado | Para los campamentos de la demo: `sources.json` con extractos y un `agent-run` válido con cada paso |
| T08 | Plantillas de ruta de trámites para los cuatro casos, con artículos desde Ley Chile | P2 | terminado en parte: 11 de 12 pasos con base legal (Ley 21.450, y LGUC, OGUC y DL 1.939 desde T27); falta `title_study` | Cada paso tiene `legal_basis_source_ids` |

## Hito 2: ficha y demo (meta: domingo 08:00)

| ID | Tarea | Resp. | Estado | Terminado cuando |
|---|---|---|---|---|
| T09 | API (`POST/GET /api/reports`, `GET /api/agent-runs/{id}`) + SQS + `report-worker` que ejecuta el agente con límite de llamadas y gasto, valida cada salida con Ajv y guarda ficha y `agent-run` en S3 y DynamoDB | P3 + P2 | terminada con un desvío: verificado en dev el 2026-12-06 (Miraflores, 10:01 UTC). La ficha en vivo terminó en 38 s con 7 llamadas y USD 0,20, y todas sus fuentes se resuelven. El primer paso del agente apareció a los 9 s, no en menos de 5 s; mientras tanto la vista muestra el trabajo en curso | El primer paso del agente se ve en menos de 5 s y cada paso nuevo aparece mientras trabaja; la ficha termina dentro de los límites de llamadas y gasto, sin afirmaciones sin fuente |
| T10 | Vista de ficha en el frontend | P4 | en revisión: conectada a la API de T09 con `VITE_CASE_FILE_MODE=api` (probada contra una API local que sigue los contratos: crea la ficha con `Idempotency-Key`, muestra los pasos en vivo y luego la ficha). Si la API no responde o no tiene la ficha, muestra la pregenerada de T11. Falta probarla contra la API desplegada, que depende de desplegar T09 | Mientras la ficha se genera, muestra los pasos del agente a medida que ocurren; al terminar, muestra cobertura, criterios, capa legal, ruta con estado por paso, borradores y datos faltantes con fuentes |
| T11 | Fichas pre-generadas de los campamentos de la demo | P2 | terminado: Manuel Bustos (radicar, `stay_unknown_ownership`) y Miraflores Granadillas 6 y 5 (trasladar, `fiscal_residential`), armadas con `npm run reports -w backend/pipeline` y validadas contra `report.schema.json` | Guardadas en `data/processed/reports/` |
| T12 | Densidad máxima de las zonas PRC donde caen los candidatos: el agente lee la ordenanza cargada y la extrae con cita; P1 la revisa | P1 + P2 | terminado: V7 con densidad (4 eriazos de Viña con capacidad) y ordenanza limpia en data/documents para la revisión del agente; REP-2 sigue sin densidad porque su plan seccional no está disponible | `max_density_hab_ha` y `estimated_capacity_households` llenos para los candidatos, cada uno con fuente `uploaded_document` y revisión humana |
| T13 | Confirmar a mano los fallos de desalojo vinculados a campamentos de la demo | P1 | terminada: sin causas vinculadas a cnc2022-510930 ni a cnc2022-510994 (búsqueda manual del 2026-12-06 en jurisprudencia del Poder Judicial vía Croma y en la OJV por partes en los Juzgados Civiles de Viña y la C.A. de Valparaíso; 5 fallos del sector son precarios y desahucios individuales). Límite: la OJV busca solo por partes. `eviction_rulings` queda vacío | `confirmed_by_human` en true solo con revisión |
| T24 | Infraestructura base temprana: primer `terraform apply` en `infra/` y `npm run deploy` en `backend/`, con bucket, CloudFront y una ruta de salud de la API | P3 | terminado: CloudFront, bucket, API HTTP y Lambdas desplegados el 5 de diciembre; `GET /api/health` responde 200 por la URL pública | URL pública respondiendo antes de las 23:00 del sábado |
| T14 | Infraestructura con Terraform en `infra/` y backend con Serverless en `backend/`: buckets, CloudFront con dos orígenes, API Gateway, Lambdas, SQS con DLQ, DynamoDB, parámetros, alarmas y presupuesto | P3 | terminada: Terraform y Serverless desplegados en dev, CloudFront sirve el frontend, `/data` y `/api`; extractor, worker y regla de riesgo activos. La revisión desde el teléfono queda en T30 | `terraform apply` y `npm run deploy` levantan todo y el jurado lo abre desde su teléfono |

## Plan de respaldo

Si el domingo a las 08:00 la arquitectura completa no funciona de punta a punta, se activa la versión mínima de `docs/PLAN.md` (8.8). La decisión la toma el orquestador.

## Hito 3: pulido y pitch (meta: domingo 12:30)

| ID | Tarea | Resp. | Estado | Terminado cuando |
|---|---|---|---|---|
| T27 | Base legal de los 8 pasos pendientes de T08: extraer la LGUC, la OGUC y el DL 1.939 con el extractor de Croma, subirlos limpios a `data/documents/` como `uploaded_document` y citarlos por artículo | P1 | terminado: 11 de 12 pasos con base legal; `title_study` queda sin base (propuesta en knowledge/decisions/title-study-basis.md, sin validar) | Los 12 pasos de las plantillas tienen `legal_basis_source_ids` con extracto |
| T28 | Extractos en las fuentes del pipeline que hoy no tienen texto citable: Bienes Nacionales, SII (destino y dirección), PRC, catastro MINVU y capas de riesgo (SERVIU incendio, SERNAGEOMIN remoción, SENAPRED tsunami). Agregar `uploaded_document:ordenanza-prc-vina` a los `source_ids` de los terrenos en zona V7 | P1 | terminado | Cada fuente de un terreno o campamento de la demo tiene `excerpt` con el dato que respalda, y el agente puede citarla |
| T26 | Agente: borrador de solicitud de destinación a Bienes Nacionales para el terreno elegido (opcional) | P2 | terminada: borradores (PR #81), cobertura del motor y fuente `rules_engine` (PR #86, #93), extracción de PDF, Word y PDF escaneado con CIP ficticio de prueba (PR #93), densidad de la Tabla 2 y regla de riesgo por código (PR #101) | El borrador aparece en la ficha con `status: draft` y cada afirmación con fuente |
| T15 | Canal de voz con ElevenLabs que consulta el endpoint (opcional) | P4 | pendiente | Un dirigente pregunta y recibe respuesta simple sin promesas |
| T16 | Completar las 20 consultas SII pendientes de Valparaíso con el script en TypeScript (domingo temprano) | P1 | terminado | `terrenos_sii.json` con 96 de 96 |
| T17 | Video de respaldo de la demo | P4 | pendiente | Grabado antes de las 12:00 |
| T18 | Publicación en redes (requisito de entrega) | Orq. | pendiente | Publicado antes de las 13:00 |
| T19 | Pitch y respuestas a preguntas difíciles | Orq. | pendiente | Ensayado dos veces |

## Ponderación y acta (después de la ficha en vivo)

| ID | Tarea | Resp. | Estado | Terminado cuando |
|---|---|---|---|---|
| T20 | Motor: incluir `normalized` por criterio en `evaluations.json` y perfiles en `config/rules.json` | P3 | terminado: revisado por P1 (normalized en todos los desgloses; perfiles suman 1) | El navegador puede recalcular el puntaje con cualquier peso |
| T21 | Frontend: deslizadores, selector de perfil y ranking que se recalcula al instante, con restricciones duras fijas | P4 | terminado: selector de perfil y deslizadores en el detalle del campamento; el ranking se recalcula en el navegador con la fórmula y el orden del motor, con los descartados fijos al final. Recalcular todas las comunas con los cuatro perfiles toma 3 ms. Pruebas en `frontend/src/components/map/ranking.test.ts` | Cambiar un peso reordena la lista en menos de 100 ms |
| T22 | Frontend: indicador de robustez con simulación de pesos perturbados | P4 | terminado: robustez del primer lugar en la lista de candidatos (porcentaje, estable o frágil, terreno alternativo), recalculada al mover los pesos; semilla fija para que el acta (T23) registre el mismo valor. Pruebas en `frontend/src/components/map/robustness.test.ts` | Muestra el porcentaje de escenarios en que el primero se mantiene |
| T23 | Acta de decisión: `POST/GET /api/decisions`, validación, hash en el servidor y registro en DynamoDB y S3 versionado; descarga en JSON o PDF | P3 + P4 | frontend terminado (P4): formulario en el detalle del campamento con tipo de decisión, terreno, pesos, ranking y robustez del momento, rol de quien decide y justificación opcional; verifica el hash que devuelve el servidor y descarga el acta en JSON o PDF. Si la API responde 503, permite descargar la solicitud sin registrar. Backend (P3) implementado en la rama `feat/backend-t23-decisions`: `POST/GET /api/decisions` con validación contra `decision-request.schema.json`, `Idempotency-Key`, hash SHA-256 del JSON canónico calculado en el servidor, registro en DynamoDB y copia en el bucket versionado. Falta desplegar y probar en dev | El acta valida, se puede recuperar por id y su hash cambia si se altera |
| T25 | Endpoint `POST /api/voice/query` para la herramienta de ElevenLabs | P3 | pendiente | Responde en menos de 3 s con texto simple y sin promesas |
| T29 | Documentos del caso: API de subida (`POST` y `GET /api/case-files/{settlementId}/documents`), tabla DynamoDB, CORS del bucket de artefactos y lectura del worker de los documentos `ready` | P3 | terminada: verificado en dev con Manuel Bustos. PDF, Word y Markdown subidos con el `PUT` firmado llegaron a `ready`, aparecen en el `GET` y la ficha en vivo los cita (`uploaded_document:cnc2022-510930-...`) | Se sube un PDF con el `PUT` firmado, aparece en el `GET` y, ya `ready`, el agente lo lee y lo cita |
| T30 | Prueba de punta a punta en dev: subir el CIP ficticio (PDF, Word y escaneado) a Miraflores, esperar `ready`, volver a ejecutar y ver que el paso del CIP cambia de estado con razones correctas citando el documento (con el CIP ficticio queda `at_risk` por el punto k, áreas de riesgo del PRC no informadas); revisar la ficha en 360, 768 y 1280 px | P4 | en curso, espera el despliegue de T29 y del extractor | El paso del CIP cambia de estado con razones correctas citando el documento, en la URL desplegada, con capturas sin datos personales |
| T31 | Despliegue del extractor de documentos (PR #99) y fichas en vivo de los dos casos de la demo en dev, con pasos `read_document` en el agent-run | P3 | terminada: extractor desplegado, fichas en vivo de los dos casos con `GET /api/reports` en 200 y regla de riesgo activa (paso 5 de Miraflores at_risk) | `GET /api/reports/{id}` responde 200 en los dos casos y un documento subido llega a `ready` |

## Verificaciones pendientes (no son código)

| ID | Qué | Resp. | Estado |
|---|---|---|---|
| V01 | Preguntar a mentores de la CChC: ¿el cuello es encontrar el suelo o tramitarlo? | Orq. | resuelta con datos públicos (knowledge/problem/find-vs-process.md); falta confirmar con mentores |
| V02 | Confirmar si Manuel Bustos está en entrega de títulos de dominio (caso "radicar") | Orq. | pendiente |
| V03 | Revisar en el PRC si el rol 2184-21 (dirección "EQUIP DEPORTIVO") permite vivienda | P1 | terminado: según la capa del PRC, el rol 2184-21 cae en zona V7, que permite vivienda. Falta confirmarlo en la ordenanza |
| V04 | Verificar el 41,7% en el PDF de TECHO | Orq. | pendiente |
| V05 | Buscar capas de riesgo de incendio y remoción en masa | P1 | terminado: incendio (SERVIU Valparaíso) y remoción (SERNAGEOMIN 2005) en settlements y lands; inundación sigue faltante |
| V06 | Revisar el estado real de los campamentos elegidos para la demo | Orq. | casos elegidos: Manuel Bustos (radicar) y Miraflores Granadillas 6 y 5 (trasladar a 05109-2223-21); falta revisar su estado real |
| V07 | Definir el nombre del producto (antes del video y la publicación en redes) | Todos | terminado: Urbee (knowledge/decisions/product-name-urbee.md) |

## Hallazgos y errores fuera de alcance

Anotar aquí lo que se encuentre y no corresponda a la tarea en curso.

- 2026-12-05, P1: los 15 terrenos eriazos cercanos a campamentos son chicos. El mayor de Viña mide 0,85 ha (unas 85 viviendas) y entre todos caben unas 370, frente a 8.070 hogares en campamentos de Viña. Resuelto: ver knowledge/decisions/coverage-gap.md.
- 2026-12-06, orquestador: el dictamen E310/2025 aparece en `sources.json` con dos ids (`contraloria_dictamen:000E310N25` y `contraloria_dictamen:00E310N25`). Hay que normalizar el número del dictamen en el agente (T07).
- 2026-12-06, T07: todos los pasos de la ruta quedan en `unknown` porque las fuentes de Bienes Nacionales y de riesgos no tienen `excerpt`. P1 debe agregarlo para que el agente pueda citarlas.
- 2026-12-06, T12: los terrenos V7 de Viña del Mar no citan `uploaded_document:ordenanza-prc-vina` en sus `source_ids`; el agente lee el documento por slug, pero el terreno no lo cita. Pasado al orquestador para que se lo pase a Alonso.
- 2026-12-06, T10: el esqueleto del panel del agente carga documentos y conversa, pero no hay contrato para esas dos cosas. La carga usa como propuesta `POST /api/case-files/{settlementId}/documents` (multipart, responde `{ id, name, sizeBytes, status }`), y la conversación reutiliza `POST /api/voice/query`, pensado para respuestas cortas de voz. Hay que acordar con el orquestador ambos endpoints en docs/CONTRACTS antes de conectarlos.
- 2026-12-06, orquestador: la vista de ficha (PR #65) sube documentos, pero no hay endpoint de subida en docs/CONTRACTS. Hoy solo funciona en modo simulado; hay que definirlo en T09 antes de conectarlo.
- 2026-12-06, orquestador: el lector de documentos cita el mismo id (`uploaded_document:ordenanza-prc-vina`) con extractos distintos según el pasaje leído, lo que rompe la regla de id estable del README de contratos. Aceptado para la demo; después, cada pasaje debe tener su propio id (`<slug>-art<n>` o `<slug>-<sección>`), como los artículos de T27.
- 2026-12-06, orquestador: en la corrida de Manuel Bustos el lector de documentos no encontró el artículo de la zona V7 en la ordenanza (probablemente no normaliza "Zona V 7"). Quedó como dato faltante. Revisar la búsqueda de `document-reader.ts`. Resuelto en T26: el lector reconoce el código de zona de la consulta ("zona V7", "Zona V 7", "V-7") y pone primero esa sección.
- 2026-12-06, P2: `npm audit --omit=dev` marca `ajv` 8.17.1 (ReDoS con la opción `$data`) en `backend/node_modules/ajv`. Viene del lockfile de main, aunque `backend/package.json` fija 8.20.0; no lo trajeron unpdf ni mammoth. Hay que regenerar esa entrada del lockfile.
- (resuelto) 2026-12-06, P2: `config/model-pricing.json` no tenía el precio del modelo de extracción (`claude-haiku-4-5`), así que el costo de leer un PDF escaneado no se puede calcular con `priceFor`. Agregarlo antes de cablear la Lambda de extracción.
- (resuelto en fix/agent-document-identity: el código entrega emisor, fecha y número como hechos `present`/`not_declared`) 2026-12-06, checklists del CIP: en la corrida real con la checklist, el modelo dijo que el CIP ficticio no trae fecha ni número, aunque el texto extraído tiene "Fecha de emisión: 6 de diciembre de 2026" y "N° 0000/2026". Queda en `missing_data` de `data/demo/cip-after/`. Propuesta: que el código verifique también `emisor_fecha_numero` como hecho, igual que el rol y la zona.
- (resuelto: criterio de T30 actualizado, decisión del usuario) 2026-12-06, checklists del CIP: con la checklist, el CIP ficticio deja el paso del CIP en `at_risk` (no informa las áreas de riesgo del PRC y es ficticio). El criterio de T30 ("ver el paso del CIP en `met`") ya no aplica tal cual; debe decir que el paso cambia de estado citando el documento.
- 2026-12-06, checklists del CIP: `prettier --check` de backend falla en main por `backend/test/case-documents/fixtures/cip-ficticio.json` (desde el commit 32f71f4). No lo corregí porque lo genera el script de fixtures.
