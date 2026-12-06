# Handoff: adrean

## Última actualización
2026-12-06 12:30

## Herramienta y cuenta en uso
Claude Code, cuenta de Adrean

## Vista previa de la ficha y actualización de pasos (G1 #121, G2 #122)

Qué se hizo:
- Contrato: `briefing`, `step_id`, `status_note`, `revision` y `updated_at` en `report.schema.json`, todos opcionales. Falta la aprobación de Alonso.
- `services/report-updates/`: `finalizeReport` (worker y pipeline), `refreshReport` (solo veredictos), `applyDocumentVerdicts`, `buildBriefing` y `updateReportFromDocuments`, que lee la ficha con ETag, aplica los veredictos y la guarda con `If-Match`, con reintentos.
- `repositories/versioned-object-store.ts`: lectura con ETag y escritura condicional; un 412 se vuelve `StaleWriteError`.
- Worker: arma la ficha con `finalizeReport` y, tras marcar `done`, aplica los veredictos que llegaron mientras corría el agente. Si eso falla, el trabajo queda `done` y se registra `report_late_verdicts_failed`.
- Pipeline: `npm run reports` (y con `--with-case-documents`) agrega la vista previa sin correr el agente.

Qué falta:
- B2 (Benja S): llamar a `updateReportFromDocuments` cuando el extractor deja un documento `ready` con `review`. El rol de esa Lambda necesita `s3:GetObject` y `s3:PutObject` sobre `reports/` y `dynamodb:Query` sobre el índice por campamento.
- F1: la pestaña de vista previa lee `briefing`.
- Desplegar y probar de punta a punta con el CIP de Miraflores.

Cómo probarlo: `npx vitest run test/report-updates test/reports/worker-briefing.test.ts` en backend.

Rama: feat/report-briefing-step-updates

## Emisor, fecha y número del documento por código

Qué se hizo:
- `document-review.ts`: para el item `emisor_fecha_numero` el código busca el emisor (DOM o SEREMI), la fecha de emisión y el número, y los entrega como `cross_checks` `present` (con el valor encontrado) o `not_declared`, citando el documento. Se calculan aunque el caso no tenga terreno. Esas líneas entran al extracto de la fuente del documento.
- Prompt: `present` y `match` cuentan como informados; el modelo no puede decir que falta un dato que el código encontró.
- Corrida real de Miraflores con el CIP (aprobada, tope USD 0,3): USD 0,2167, 6 llamadas, `completed`. El resumen ya no dice que falten la fecha y el número. El paso 3 sigue `at_risk` porque el CIP no informa las áreas de riesgo del PRC (punto k). Resultado en `data/demo/cip-after/`; `data/processed/` sin cambios.

Cómo probarlo: `npm test -- document-checklists worker-case-documents prompt-rules` en backend.

Rama: fix/agent-document-identity

## Checklists de documentos en el agente de expediente

Qué se hizo:
- `config/document-checklists.json` se carga con `src/config/document-checklists.ts` (validado con zod).
- `services/case-file-agent/document-review.ts`: si el caso tiene documentos subidos, `buildCaseInput` agrega `case_documents` a la entrada del agente con las checklists y, por documento, `checklist_id` (por `identify_by`), `marked_fictional` y `cross_checks`.
- Los cruces los hace el código. `land.rol` y `land.prc_zone.code` dan `match`, `mismatch`, `not_declared` o `no_case_value`, citando el documento y la fuente del dato del terreno. `land.risks` sale como `reference_only`, con la nota de que no son las áreas de riesgo del PRC. El documento entra a `known_sources` con las líneas comparadas como extracto.
- Worker: `loadReadyCaseDocumentTexts` lee el texto limpio de los documentos `ready`; `ProcessJobDeps.documentChecklists` trae la configuración.
- Pipeline: con `--with-case-documents`, `case-files` y `reports` escriben en `data/demo/cip-after/` y no tocan `data/processed/` (tampoco `sources.json`). Ya no hay que mover archivos a mano.
- Prompt: sección "Revisión de documentos con checklist" en `system.md`.
- Corrida real de Miraflores con el CIP ficticio (aprobada por el usuario, tope USD 0,3): USD 0,2498, 7 llamadas, `completed`. El paso 3 pasó de `met` a `at_risk`; `missing_data` pide el CIP real, las áreas de riesgo del PRC y, por error del modelo, la fecha y el número (anotado en TASKS).

Cómo probarlo:
- `npm test -- document-checklists worker-case-documents prompt-rules` en backend.
- `npm run case-files -w backend/pipeline -- cnc2022-510994 --with-case-documents` y luego `npm run reports -w backend/pipeline -- --with-case-documents` (cuesta una corrida real).

Qué falta:
- Que el código verifique también fecha y número del CIP (`emisor_fecha_numero`).

Rama: feat/agent-document-checklists

## Densidad de la zona y paso de riesgo

Qué se hizo:
- Lector de documentos: ignora palabras vacías ("de", "y", "en") al armar los términos de la consulta. Después de la sección de la zona pone los artículos que esa sección cita: V7 remite al artículo 6 por la Tabla 2, que ahora sale segundo.
- Los 4.000 caracteres del extracto se reparten entre los pasajes. Antes la sección de la zona los llenaba sola y los demás pasajes se cortaban. El mismo reparto se aplica a las lecturas repetidas de un documento en el registro de fuentes.
- Una segunda lectura del mismo documento le devuelve al modelo sus propios pasajes. Antes repetía el extracto de la primera lectura, y por eso Manuel Bustos no encontraba la densidad.
- Regla de riesgo en código, en `risk_rule` de `config/procedure-templates.json`:
  - Si el terreno, o el campamento cuando no hay terreno, tiene riesgo medio o alto de un tipo que el motor evalúa (`risk_rules` de `config/rules.json`: tsunami, remoción, incendio), el paso de riesgo queda en at_risk con esas fuentes.
  - El paso es `check_risk_area` o, si la plantilla no lo tiene, el permiso de edificación.
  - El modelo ve ese paso con `system_status` y no puede cambiarlo; su evidencia se suma.
  - Se aplica en `applyRiskRule` (pipeline) y en el worker por `RouteCatalog.build(templateId, risks)`.
- Manuel Bustos regenerado (USD 0,187). Densidad verificada en la Tabla 2, con fuente, y paso 3 at_risk fijado por la regla. Miraflores no se regeneró: su paso 5 ya estaba at_risk con la misma evidencia.

Cómo probarlo:
- `npx vitest run test/case-file-agent/document-reader.test.ts test/case-file-agent/read-document-flow.test.ts test/case-file-agent/locked-risk-step.test.ts` en backend.
- `npx vitest run test/procedure-templates.test.ts` en backend/pipeline.

Qué falta:
- La inundación no entra en la regla porque el motor no la evalúa.

## Documentos del caso y fuente rules_engine

### Qué hice
- Fuente `rules_engine:<rules_version>:<settlement_id>` (`services/case-file-agent/rules-engine-source.ts`), con extracto del resultado del motor ("cubren 68 de 88 hogares; faltan 20"). La crean `case-input.ts` (también la usa el worker por `buildCaseInput`) y el armador de fichas del pipeline. La línea de cobertura del borrador y el resumen la citan en vez del catastro y la zona.
- Extracción en `services/case-documents/extract-document.ts`: `extractDocument({ bytes, contentType }, { maxBytes, readScannedPdf })` devuelve `{ text, extraction, pages }`. Los PDF con texto se leen con unpdf 2.2.3 y los .docx con mammoth 1.13.0, ambos con versión exacta. Si el PDF tiene menos de `MIN_TEXT_CHARS_PER_PAGE` caracteres por página, se trata como escaneado y lo lee `integrations/anthropic/scanned-pdf-reader.ts` con `ANTHROPIC_MODEL_EXTRACT` y el prompt `prompts/case-documents/scanned-pdf.json`. Siempre pasa después por `integrations/documents/document-redaction.ts`, la misma limpieza que usa el lector del agente. Límites en `constants/case-documents.ts`; el tamaño máximo lo pasa quien llama (`DOCUMENT_MAX_BYTES` según el contrato).
- Bundle de esbuild con la configuración de serverless (CJS, minify, node22): 2,0 MB, 0,63 MB con gzip. unpdf ocupa 1,65 MB y mammoth con sus dependencias unos 0,35 MB. No necesita worker ni archivos en runtime: corrí el bundle con Node 24 y `--permission`, leyendo solo su carpeta y escribiendo solo en /tmp, con los tres formatos.
- El lector de documentos ahora lee como un solo bloque los documentos sin secciones `ARTICULO`/`Zona`, como un CIP. Antes devolvía cero pasajes.
- CIP ficticio del rol 2223-21: el contenido está en `backend/test/case-documents/fixtures/cip-ficticio.json`, sacado del art. 1.4.4 de la OGUC y de la Zona V 7 de la ordenanza; lo que no tiene dato público dice "no informado". `npm run fixtures:case-documents -w backend` genera el PDF con texto, el .docx y el PDF escaneado. Necesita LibreOffice, pdftoppm e ImageMagick y lo dice si faltan. Los tres archivos van en el repo.
- Para la demo, `config/case-documents.json` declara el CIP como documento del caso de Miraflores. Solo con `npm run case-files -w backend/pipeline -- cnc2022-510994 --with-case-documents` se extrae, se guarda en `data/demo/cip-after/case-documents/` y se le ofrece al agente como `uploaded_document:cnc2022-510994-cip-ficticio`. Sin esa opción la corrida no lo ve.
- La ficha publicada de Miraflores (`data/processed/`) queda como en main, sin el CIP. La corrida con el CIP es la ficha de demostración del "después" y está en `data/demo/cip-after/` (ficha, entrega, agent-run y texto extraído), que `publish:data` no sube. Con `--with-case-documents`, `case-files` y `reports` escriben directo en `data/demo/cip-after/`.
- Gasto (aprobado por el usuario): dos lecturas reales del CIP escaneado con `claude-haiku-4-5`, de unos USD 0,009 cada una (3.287 tokens de entrada y 1.160 de salida, a precio de lista; ese precio no está en la configuración). Una corrida de Miraflores: USD 0,235, 7 llamadas, 15 pasos, `completed`. El paso del CIP pasó de `unknown` a `met` citando el CIP. El resumen dice que es un documento ficticio que no reemplaza al real.

### Qué falta
- Benja S: cablear `extractDocument` en la Lambda disparada por S3, con `DOCUMENT_MAX_BYTES` desde la configuración y `createScannedPdfReader`.
- Agregar el precio de `claude-haiku-4-5` en `config/model-pricing.json` (anotado en TASKS).
- En esta corrida el paso 5 de Miraflores quedó en `unknown`; en la anterior estaba `at_risk`. Es variación del modelo.

### Cómo probarlo
```
cd backend && npm test -- case-documents case-input && npm run fixtures:case-documents
cd pipeline && npm test -- case-document-flow report-builder
```

### Rama
feat/agent-case-documents

## Contexto del motor y Ley Chile fuera de caché

### Qué hice
- `case-input.ts`: la entrada del caso trae `engine` con la recomendación del motor, la versión de reglas, la cobertura de `evaluations.json` (`households`, `covered_households`, `missing_households`, `status`) y el número de candidatos elegibles (sin `blocking_issues`). Lo pone el código. También lo usan el comando `case-files` y el worker (`process-report-job.ts`, con `data.evaluation`).
- `system.md`: el resumen dice cuántos hogares cubren los terrenos elegibles y cuántos quedan sin solución, con los números del motor tal cual. En radicación (`coverage: null`) no habla de cobertura.
- Borrador `bbnn_destination_request`: línea "los terrenos elegibles cubren X de Y hogares; Z quedan sin solución", puesta por código. No hay tipo de fuente para la evaluación en `source.schema.json`, así que cita el catastro MINVU (hogares) y la zona PRC del terreno (base de la capacidad). No cambié contratos.
- `leer_articulo`: si el artículo no está en la caché de Ley Chile (`ArticleUnavailableError`), la herramienta responde al modelo que lo deje en `missing_data` en vez de devolver error. Otros fallos siguen como error.
- Corridas con el modelo real (tope USD 0,3 cada una, aprobado por el usuario): Manuel Bustos USD 0,193, 6 llamadas, 15 pasos; Miraflores USD 0,222, 8 llamadas, 16 pasos. Ambas `completed`, con borrador.

### Cómo probarlo
```
cd backend && npm test -- case-input drafts read-article-unavailable croma-legal-research
npm run reports -w backend/pipeline && npm test -w backend/pipeline
```

### Rama
feat/agent-coverage-context

## T26: borradores del agente

### Qué hice
- Plantillas versionadas en `backend/config/draft-templates.json`. Según la plantilla de ruta: traslado (`fiscal_*`) prepara la solicitud de transferencia del terreno fiscal al SERVIU (`bbnn_destination_request`, Ley 21.450 art. 14 y art. cuarto); radicar (`stay_*`) prepara la solicitud de certificado de informaciones previas a la DOM (`dom_inquiry`, OGUC 1.4.4).
- `services/case-file-agent/draft-facts.ts`: el código arma los datos del caso con la fuente que los respalda (rol desde SII, inmueble fiscal desde Bienes Nacionales, zona desde el PRC, hogares y comuna desde el catastro MINVU). Sin dirección ni datos personales.
- `services/case-file-agent/drafts.ts`: rellena la plantilla. Cada línea con un dato o con la base legal termina en `[Fuentes: ...]`; si falta un dato, la línea queda como `[Completar: ...]` en vez de afirmarlo. Destinatario, predio a completar y firma quedan como marcadores para quien firma.
- `entregar_ficha` recibe `draft_grounds` (hasta 4 fundamentos, cada uno con fuentes). Se validan igual que la capa legal y pasan por la redacción de honoríficos y RUT. Queda un paso `draft` en el `agent-run`.
- Arreglo del lector de documentos: reconoce el código de zona de la consulta y pone primero esa sección. Antes "zona V7" dejaba la sección "Zona V 7" tercera y "Zona V 7" no la encontraba.
- Corridas con el modelo real (tope USD 0,3 cada una, aprobado por el usuario): Manuel Bustos USD 0,283, 6 llamadas, 15 pasos; Miraflores USD 0,202, 7 llamadas, 15 pasos. Ambas `completed`, cada una con un borrador de 4 fundamentos. Manuel Bustos ahora cita la zona V7 desde la ordenanza.

### Qué falta
- Revisar los borradores en la vista de T10 de punta a punta.
- Manuel Bustos sigue sin la Tabla 2 de densidad (el agente no la buscó); queda en `missing_data`.

### Cómo probarlo
```
cd backend && npm test -- drafts deliver-report case-input document-reader
npm run reports -w backend/pipeline && npm test -w backend/pipeline
```

### Rama
feat/agent-drafts

## T11: fichas pre-generadas

### Qué hice
- `config/case-file-demo.json`: los casos que decidió el usuario (V06). Radicar: Manuel Bustos (`cnc2022-510930`, `land_id: null`, `stay_fiscal` desde el catastro MINVU 2026; antes `stay_unknown_ownership`). Trasladar: Miraflores Granadillas 6 y 5 (`cnc2022-510994`, terreno `05109-2223-21`, `fiscal_residential`).
- Volví a correr el agente con el modelo real:
  - Manuel Bustos con `stay_unknown_ownership`: `completed`, USD 0,283. Reemplazada.
  - Manuel Bustos con `stay_fiscal`, después del catastro 2026 (tope USD 0,5, aprobado por el usuario): `completed`, USD 0,200, 7 llamadas, sin errores. Pasos: 1 `at_risk` (área de riesgo) y 5 `unknown`. El dominio fiscal queda en `unknown`: el catastro 2026 lo dice, pero no hay registro de Bienes Nacionales.
  - Miraflores, primera corrida: USD 0,256. Una lectura falló por el error de documentos de abajo, así que la reemplacé.
  - Miraflores, segunda corrida (tope USD 0,46): `completed`, USD 0,273, 7 llamadas, todas las lecturas sin error. Pasos: 1 `met` (dominio fiscal) y 4 `unknown`. No hay evidencia para la transferencia, el CIP, la factibilidad ni el permiso.
  - Total gastado en T11: USD 1,011. El usuario subió el tope para la última corrida.
- Después del catastro 2026 volví a armar la ficha de Miraflores sin volver a correr su agente: cambió su evaluación, porque el campamento ahora cae en la zona EE-2.
- Borré la entrega y la corrida de Simpson, y las corridas viejas de Manuel Bustos y de Miraflores.
- Arreglo en `case-files.ts`, con el servicio `services/readable-documents.ts`: los documentos que el agente puede leer salen de `config/legal-documents.json`, solo los que tienen archivo en `data/documents/`. Antes salían de todas las fuentes `uploaded_document` de `sources.json`, incluidas las de artículo de T27 (`oguc-art2.1.17`), que no tienen archivo; además, LGUC, OGUC y DL 1.939 no se podían leer completos. Las fuentes de artículo siguen siendo citables. Pruebas en `test/readable-documents.test.ts`.
- En la ficha, cada fuente conserva los metadatos de `sources.json` (url, referencia y fecha), pero lleva el extracto que leyó el agente. El lector devuelve pasajes según la consulta, así que el extracto de `sources.json` no siempre respalda lo que la ficha afirma.
- Comando `npm run reports -w backend/pipeline` (`commands/reports.ts` y `services/report-builder.ts`). Une la evaluación de `evaluations.json` con la entrega de `case-file-deliveries/` y escribe `data/processed/reports/<settlement_id>.json`, validadas contra `report.schema.json`.
  - De la evaluación salen la recomendación, los criterios, la cobertura y la versión de reglas. De la entrega salen el resumen, la capa legal, la ruta, los datos faltantes y los borradores.
  - `sources` lleva solo las fuentes citadas: primero se buscan en la entrega y después en `sources.json`. Falla si falta alguna.
  - Falla si la plantilla no calza con la recomendación del motor (`stay_*` exige `stay`, el resto `relocate`) o si el terreno de un traslado no es candidato.
  - Si la evaluación es `insufficient_information`, la ruta queda en `null`, como pide el contrato.
- Pruebas en `backend/pipeline/test/report-builder.test.ts`, con datos ficticios y las plantillas reales, más una validación de cada ficha guardada.

### Qué falta
- Revisar las fichas en la vista de T10 de punta a punta en el entorno de desarrollo.

### Qué está roto o a medias
- El mismo id `uploaded_document:ordenanza-prc-vina` tiene distinto extracto y metadatos en `sources.json` y en cada entrega, porque el extracto depende de la consulta. La ficha lo resuelve como se explica arriba, pero la regla del README de un id estable con un solo contenido no se cumple para los documentos. Es decisión del orquestador.

### Cómo probarlo
```
npm run reports -w backend/pipeline
npm test -w backend/pipeline -- report-builder readable-documents
npm run typecheck -w backend/pipeline && npm run lint -w backend/pipeline
```

### Rama y último commit
feat/agent-demo-reports / ver git log

## T12: lector de documentos y densidad PRC

### Qué hice
- `backend/src/integrations/documents/document-reader.ts`: `createDocumentReader({ documentsDir, sources })` devuelve `readDocument(slug, query)`. Valida el slug con `DOCUMENT_SLUG_PATTERN`, exige una fuente `uploaded_document:<slug>` en `sources.json` (el título sale de esa fuente), lee `data/documents/<slug>.md`, divide el texto en secciones por `ARTICULO`/`Zona`, puntúa cada sección por los términos de la consulta (normalizados, sin tildes), y devuelve hasta 5 pasajes con texto redactado (honoríficos, RUT y firmas). El pasaje arranca en la línea con más términos y se corta en 4.000 caracteres.
- `backend/src/constants/documents.ts`: `DOCUMENT_SLUG_PATTERN`, `MAX_QUERY_TERMS=8`, `MAX_PASSAGE_CHARS=4_000`.
- `run-agent.ts`: `available_documents` en `CaseFileInput` (slug + título), renderizado en el mensaje del usuario con `RUN_MESSAGES.availableDocuments`.
- `case-input.ts`: `availableDocuments` en `CaseSelection` y mapeado a `available_documents`.
- `case-files.ts` (pipeline): el comando crea el lector con `data/documents` y las fuentes leídas por caso (se releen por caso para que una fuente agregada por un caso anterior sea visible al siguiente), y pasa `availableDocuments` desde `sources.json` (solo `uploaded_document`, con slug no vacío).
- `system.md`: nuevas reglas de pertinencia (citar solo lo que respalda o pone en riesgo un paso concreto), `legal_layer` con el paso o requisito que aporta, `missing_data` con documento concreto, emisor y paso, y verificación de la densidad neta máxima de la zona contra la ordenanza cargada (Tabla de densidad y referencia de la zona).
- Pruebas: `document-reader.test.ts` (lector real contra la ordenanza del repo: pasajes V7, valores de `config/prc-density.json`, slug inválido/desconocido, consulta sin términos, redacción de nombres y de firmas), `prompt-rules.test.ts` (el prompt exige las reglas), `read-document-flow.test.ts` (modelo simulado: lee la ordenanza real, cita `uploaded_document:ordenanza-prc-vina` y la entrega se valida).

### Qué falta
- No corrí el agente con el modelo real: falta el visto bueno del orquestador (Alonso debe agregar extractos a Bienes Nacionales, SII y riesgos antes; hasta entonces los pasos siguen en `unknown`). Con el visto bueno, volver a correr Manuel Bustos y Simpson con tope de USD 1,0 en total.
- No agregué `uploaded_document:ordenanza-prc-vina` a los `source_ids` de los terrenos V7: lo paso al orquestador para que se lo pase a Alonso.
- El lector asume documentos pre-redactados (el pipeline lo exige al publicar); el backstop cubre honoríficos, RUT y firmas, no nombres en texto plano.

### Qué está roto o a medias
- Nada.

### Cómo probarlo
```
cd backend && npm test && npm run typecheck && npm run lint
cd pipeline && npm run typecheck && npm run lint
```

### Rama y último commit
feat/agent-read-document / ver git log

### Decisiones que tomé y que otros deben saber
- El lector vive en `integrations/documents/` y no en `legal-research-port.ts`: el puerto es la interfaz; el lector lee disco. El orquestador aprobó esa ubicación.
- Los pasajes salen de secciones (`ARTICULO`/`Zona`), no de párrafos sueltos: las tablas se dividen en líneas y un párrafo suelto no se entiende.
- La redacción de nombres en el lector cubre honoríficos (`don`, `doña`, `señor`, `señora`), RUT y firmas de alcaldes/secretarios/directores; no cubre nombres en texto plano, por lo que los documentos deben venir pre-redactados (el pipeline lo exige).

## T08: plantillas de ruta de trámites

### Qué hice
- `config/procedure-templates.json`: las cuatro plantillas (`fiscal_residential`, `fiscal_non_residential`, `stay_fiscal`, `stay_unknown_ownership`). Cada paso se define una vez en `steps` y cada plantilla lista sus pasos en orden. Todos tienen `requirement`, una frase verificable.
- Base legal verificada desde Croma para 4 de 12 pasos, todos con artículos de la Ley 21.450 (norm_id 1176603), en la ley que aprueba su artículo cuarto (Gestión de Suelo y Plan de Emergencia Habitacional). Cada paso confirmado cita además el art. cuarto (`ley_chile:1176603:artcuarto`), que en su versión del 2025-12-31 fija la vigencia hasta el 31-12-2029. El art. 29 (versión 2025-04-26) decía 31-12-2025 "sin perjuicio de una eventual prórroga legal"; el art. cuarto vigente es esa prórroga.
  - `request_serviu_transfer`: art. 14. Responsable: Ministerio de Vivienda y Urbanismo, que es quien solicita la transferencia según el artículo; el requisito incluye que sea para un proyecto del Plan de Emergencia Habitacional.
  - `enable_residential_use`: art. 3, 4, 8 y 9 (normas urbanísticas especiales). Sin plazo del paso: el art. 8 fija plazos de etapas (10 días del alcalde, 30 del Concejo con silencio positivo, 30 de la SEREMI si hay rechazo), pero no del paso completo.
  - `define_acquisition_route`: solo art. 1 (adquisición con recursos del FSEV y resolución fundada del Ministro). Se quitó el art. 28: regulariza deslindes de poseedores con título inscrito y no sirve para un terreno de dominio desconocido.
  - `stay_building_permit` (nuevo, solo en las plantillas de radicación): art. 20, que aplica solo a campamentos en saneamiento por la Ley 20.234. El requisito lo dice; el agente debe marcar `unknown` o `missing` si el campamento no está en ese proceso.
- `npm run procedure-sources` (en `backend/pipeline`) arma `sources` desde la caché de Ley Chile, sin consultas nuevas; falla si la norma no está en caché. Los extractos son el texto del artículo con espacios normalizados, cortado en 1.500 caracteres.
- `backend/pipeline/src/sources/procedure-templates.ts`: `buildProcedureRoute(templateId)` y `procedureSources(route)`. No lee disco: el JSON entra con import.
- Pruebas en `backend/pipeline/test/procedure-templates.test.ts`: rutas válidas contra `report.schema.json`, fuentes válidas contra `source.schema.json`, cada id citado existe, y cada fuente se regenera desde la caché y debe coincidir con la guardada (nadie puede editar un extracto a mano).

### Qué falta
1. Abrir el PR de `feat/agent-procedure-templates` hacia main con `/pr` (sin firma) y pasarle el número al orquestador. La rama está en origin y no tiene PR.
2. Decidir el criterio de terminado de T08 (decide el orquestador). TASKS.md pide "cada paso tiene `legal_basis_source_ids`" y hoy 8 de 12 pasos siguen `pending`:
   - Sin base: `confirm_fiscal_ownership`, `confirm_residential_use`, `confirm_current_land_use`, `check_risk_area`, `title_study`, `sanitary_feasibility`, `approve_subdivision` y `building_permit`.
   - Cobertura por plantilla: `fiscal_residential` 1 de 5, `fiscal_non_residential` 2 de 6, `stay_fiscal` 2 de 6 y `stay_unknown_ownership` 2 de 6.
   - Opciones: aceptar T08 como parcial y dejar los pendientes en TASKS.md; citar las leyes recientes que reescriben artículos de la LGUC (Ley 21.718, ya en caché, o Ley 21.826), lo que exige extraer un fragmento del artículo en vez del artículo completo (cambio en `excerptOf`); o pedir a Croma que indexe la LGUC, la OGUC y el DL 1.939.
3. `title_study` no tiene hipótesis de búsqueda (`legal_basis_search: null`). Alguien con criterio legal debe decir qué norma lo respalda o si el paso queda sin base.
4. Si se buscan más artículos: quedan 6 de las 22 consultas aprobadas. Cada consulta nueva se pide antes al usuario y se guarda en `data/cache/`. Después se agrega el id en `legal_articles`, se corre `npm run procedure-sources` y se pasa el paso a `confirmed`.
5. Confirmar con el orquestador que la caché `cl_leychile_*` se sube con las URLs firmadas de files.croma.run, y que el id `ley_chile:1176603:artcuarto` respeta la convención del README.
6. El orquestador registra en knowledge/ la decisión de las plantillas y el hallazgo de que Croma no indexa las normas base. Yo no edito knowledge/ en esta rama.
7. Marcar T08 en docs/TASKS.md según lo que se decida en el punto 2. Hoy sigue `pendiente`.
8. Verificar que T07 mezcle la rama y que sus fichas de Manuel Bustos y Simpson usen `buildProcedureRoute`, sin base legal inventada para los pasos `pending`.
9. Revisar las rutas en la ficha de punta a punta en el entorno de desarrollo cuando T07 y T09 estén integrados (definición de terminado, CLAUDE.md sección 11). Hasta ahora solo hay pruebas locales.

### Estado de Croma
- 16 consultas usadas de 22 aprobadas (2 de fase 1 y 14 de fase 2), así que quedan 6. Toda la caché está en `data/cache/cl_leychile_*` y va en el repo.
- Croma no tiene indexadas las normas base: `norms-search` por tipo y número (DFL 458, DL 1.939, DL 2.695, Decreto 47 de 1992) da 0 o trae otra norma, y `norm/v1` con "DFL 458" responde `found: false`. Sí tiene normas recientes: Ley 21.450 (1176603), Ley 21.558 (1191531) y Ley 21.718 (1208743), con su texto en caché.
- Forma de `norm/v1`: `cuerpo.data.{found, norm_id, norm: {official_url, has_more, next_offset, articles[]}}`; cada parte trae `kind` ("Artículo", "Párrafo", "Capítulo"...), `name` (número como texto, "cuarto" en la ley principal, null en transitorios), `text`, `transitory`, `version_date`, `part_id`.

### Qué está roto o a medias
- Nada roto. El `.env` del worktree lo creó el usuario; el checkout principal no tiene `.env`.
- Para el orquestador: la caché `cl_leychile_*` guarda la respuesta cruda de Croma, que incluye URLs firmadas de files.croma.run (`document_url`, `xml_url` con `?sig=`). No son la llave de la API, pero el escáner de secretos podría marcarlas. Confirmar si se suben tal cual.
- Para el orquestador: el art. cuarto queda con id `ley_chile:1176603:artcuarto` (el `<n>` del README es el nombre del artículo en Ley Chile). Los artículos de la ley aprobada por el art. cuarto usan números, así que no chocan.

### Cómo probarlo
```
npm ci
cd backend/pipeline
npm run procedure-sources
npm test -- procedure-templates
npm run typecheck
npm run lint
```
`npm run procedure-sources` no consulta Croma: la cantidad de archivos `data/cache/cl_leychile_*` no cambia y `git diff config/` queda vacío.

### Rama y último commit
feat/agent-procedure-templates (en origin, sin PR) / ver git log

### Decisiones que tomé y que otros deben saber
- Las plantillas viven en `config/procedure-templates.json` (aprobado). Las fuentes `ley_chile` van en el mismo archivo, en `sources`, como en `config/prc-density.json`. `legal_articles` declara qué se cita (título y referencia) y el comando completa extracto, URL y fecha desde la caché.
- `legal_basis_status`, `legal_term_status`, `legal_basis_search` y `legal_articles` existen solo en config, no en el contrato ni en la ruta que devuelve `buildProcedureRoute`. Un paso `pending` va con `legal_basis_source_ids: []`; `legal_term_days: null` en un paso con `legal_term_status: pending` significa plazo no verificado, no "sin plazo legal".
- `legal_basis_search` guarda la hipótesis de búsqueda de los pasos pendientes. No es una cita.
- Los ids `ley_chile:1176603:art<n>` numeran los artículos de la ley contenida en el artículo cuarto de la Ley 21.450; los artículos de la ley principal van en palabras (primero a cuarto), así que no hay choque. El título de cada fuente lo explica.
- Las plantillas de radicación usan `stay_building_permit` (art. 20) en vez de `building_permit`.
- Acuerdo con T07: el agente usa `buildProcedureRoute` y `procedureSources`; el modelo solo entrega `status` y `evidence_source_ids` por `order` y el resto lo copia el código. Un paso `pending` no tiene base legal confirmada: el agente no debe inventarla.
- Pendiente de registrar en knowledge/ por el orquestador al mergear: decisión "plantillas de ruta de trámites" con lo anterior, y el hallazgo de que Croma no indexa la LGUC, la OGUC ni el DL 1.939.

## T07: agente de expediente

### Qué hice
- Agente en `backend/src/services/case-file-agent/`:
  - `run-agent.ts`: `runCaseFileAgent(input, deps)` corre el tool runner del SDK de Anthropic y devuelve el `agent-run`, la entrega (`delivery`) y las fuentes.
  - `case-input.ts`: arma la entrada desde el campamento, el terreno, la ruta de T08 (`buildProcedureRoute` y `procedureSources`) y las fuentes que el caso ya cita. Solo pasan los fallos con `confirmed_by_human`, sin decir quién los confirmó, y no pasa la dirección del terreno.
  - Herramientas en `tools/`: `buscar_dictamenes`, `buscar_fallos`, `leer_articulo` y `leer_documento`, más `entregar_ficha`.
  - `entregar_ficha`: el modelo pone el resumen, la capa legal, el estado y la evidencia de cada paso por `order`, y los datos faltantes. El código copia de la plantilla el título, el requisito, el responsable y la base legal, así que el modelo no puede inventar base legal. La entrega se rechaza si cita una fuente no capturada o sin extracto, si se salta o repite un paso, o si marca `met` o `at_risk` sin evidencia.
  - Al modelo le llegan las fuentes que el caso ya cita, con su extracto, dentro de `contenido_externo`, y el número de búsquedas que tiene.
  - `name-redaction.ts`: reemplaza nombres por su rol.
- Croma en `backend/src/integrations/croma/`: dictámenes, fallos de la Corte Suprema y de las Cortes de Apelaciones, y lectura de Ley Chile solo desde la caché.
- Cliente de Anthropic en `backend/src/integrations/anthropic/client.ts`: lee la llave del parámetro `ANTHROPIC_API_KEY_PARAMETER_NAME` en Parameter Store y usa `ANTHROPIC_BASE_URL`.
- Comando `npm run case-files -w backend/pipeline [settlement_id]` en `backend/pipeline/src/commands/case-files.ts`. Corre los casos de `config/case-file-demo.json` y escribe:
  - `data/processed/agent-runs/<id>.json`;
  - `data/processed/case-file-deliveries/<settlement_id>.json`;
  - las fuentes nuevas en `data/processed/sources.json`, con `upsertSources` del pipeline.
- Corridas reales del 2026-12-06:
  - Manuel Bustos (`cnc2022-510930`, terreno `05109-2184-21`, `fiscal_residential`): `completed`, plan, 7 búsquedas, 5 pasos revisados y validación.
  - Simpson (`cnc2022-510181`, terreno `05101-7278-2`, `stay_fiscal`): `completed`, plan, 6 búsquedas, 6 pasos revisados y validación.
  - Todos los pasos quedan en `unknown`, porque las fuentes de Bienes Nacionales y de riesgos no traen texto. Las fichas dicen qué falta, incluida la nota de equipamiento del rol 2184-21 y el riesgo de incendio.
  - Gasto real según el proxy: USD 0,78 en total. Incluye una corrida cortada por un error del límite y dos corridas completas sin paso de plan; las tres se descartaron después de corregir. El aprobado era USD 3. Las dos corridas que quedaron costaron USD 0,32 según el código.
- 43 pruebas con el modelo simulado y respuestas ficticias con la forma de Croma.

### Qué falta
- PR #51 ya está mergeado en `main` (cierra #9) e incluye la rama `feat/agent-procedure-templates` de T08. Lo que sigue son pendientes de otras tareas o de configuración.
- Fichas completas en `data/processed/reports/` (T11): esperan a T05, porque `recommendation`, `criteria`, `coverage` y `rules_version` salen de la evaluación. La entrega del agente ya está en `data/processed/case-file-deliveries/`. T11 solo tiene que unirla con la evaluación, sin volver a correr el agente.
- `.env.example` (raíz y `backend/`): está bloqueado para las sesiones de agente; hay que agregar a mano:
  ```
  ANTHROPIC_BASE_URL=https://api.anthropic.com
  AGENT_EFFORT=medium
  AGENT_MAX_TOOL_CALLS=8
  AGENT_MAX_COST_USD=1.5
  AGENT_MAX_TOKENS=16000
  ```
  En las corridas se usó `ANTHROPIC_BASE_URL` = la URL del proxy de créditos del equipo, `ANTHROPIC_MODEL_REPORT=claude-opus-5-5` y `ANTHROPIC_MODEL_EXTRACT=claude-haiku-4-5` (el proxy no tiene `claude-haiku-5-5`). Las claves se pasaron por el entorno del comando y no quedaron en ningún archivo.
- `serverless.yml` (T09): agregar `ANTHROPIC_BASE_URL` y las `AGENT_*` al entorno de la Lambda del worker.
- `leer_documento` no tiene implementación real: el almacén de documentos cargados es de T12 y T09. Mientras el port no tenga `readDocument`, la herramienta no se le ofrece al modelo.
- Las capas de riesgo (`senapred`, `web:serviu-riesgo-incendios-amv`, `web:sernageomin-remociones-2005`) y `bienes_nacionales:*` no tienen `excerpt` en `sources.json`, así que el agente no las puede citar y lo deja en `missing_data`. Le toca al pipeline (Alonso).
- Confirmar el precio de lectura de caché en `backend/config/model-pricing.json`: el costo que calcula el código fue algo mayor que lo que cobró el proxy, así que el tope queda del lado seguro.
- Rotar después de la hackathon las credenciales de AWS del perfil local `hif` y la llave del proxy en `/hif-dev/anthropic-api-key` (cuenta 692580092934): se compartieron por chat.
- Sugerencias del revisor que no apliqué: usar la fecha del archivo de caché como `retrieved_at` de Ley Chile (hoy es la hora de la lectura), y unificar `LEY_CHILE_ARTICLE_KIND` y `CROMA_HTTP_OK`, que están en `backend/src/constants/croma-legal.ts` y en `backend/pipeline/src/constants/croma.ts`.

### Qué está roto o a medias
- Croma en Lambda: `queryCroma` lee y escribe `data/cache/` en disco. Cambio mínimo propuesto para Alonso: que `cache.ts` reciba un almacén con `has`, `read` y `write` (disco por defecto, S3 en Lambda bajo el prefijo de evidencias), con la misma llave `cacheFileName`.
- Riesgo abierto: el `input` de cada paso guarda la `consulta` que escribe el modelo. El prompt le prohíbe datos de personas y el nombre del campamento, y en las corridas finales solo llevó temas, comunas y normas, pero el código no la filtra.

### Cómo probarlo
```
npm ci
cd backend && npm test && npm run typecheck && npm run lint
cd pipeline && npm run typecheck && npm run lint
```
Corrida real (gasta saldo; con perfil de AWS de la cuenta del proyecto):
```
AWS_PROFILE=<perfil> ANTHROPIC_BASE_URL=... ANTHROPIC_MODEL_REPORT=claude-opus-5-5 ANTHROPIC_MODEL_EXTRACT=claude-haiku-4-5 ANTHROPIC_API_KEY_PARAMETER_NAME=/hif-dev/anthropic-api-key AGENT_EFFORT=medium AGENT_MAX_TOOL_CALLS=8 AGENT_MAX_COST_USD=1.5 AGENT_MAX_TOKENS=16000 npm run case-files -w backend/pipeline cnc2022-510930
```

### Rama y último commit
feat/agent-case-file / ver git log

### Decisiones que tomé y que otros deben saber
- Extracto de un fallo: solo campos estructurados de Croma (tipo de recurso, materias, descriptores, normas citadas y resultado), nunca el texto libre. Con datos reales, el texto libre nombra a ocupantes, abogados y representantes que no aparecen en ningún campo, además de domicilios y cédulas, y ningún reemplazo por patrones lo garantiza. Las Cortes de Apelaciones casi no traen descriptores, así que sus fallos aportan poco.
- Extracto de un dictamen: la materia que redacta la Contraloría, con reemplazo de nombres por palabra. Si una palabra de un nombre conocido (destinatarios, abogados) aparece en una secuencia con mayúscula, se reemplaza la secuencia completa por el rol. También se reemplazan los RUT y los nombres después de "don", "doña", "señor" o "señora". En las corridas no quedó ningún nombre.
- Títulos de fallos con tribunal y rol, nunca con la carátula.
- Llave de Anthropic en Parameter Store (`/hif-dev/anthropic-api-key`, cargada el 2026-12-06 con la llave del proxy del equipo), leída con `@aws-sdk/client-ssm` 3.1185.0. `ANTHROPIC_BASE_URL` es una clave nueva y necesaria para usar el proxy.
- El comando vive en `backend/pipeline` porque el pipeline es ESM, ya tiene `queryCroma`, las plantillas y `upsertSources`, y es dueño de `data/processed`.
- El comando guarda en `sources.json` todas las fuentes que capturó el agente y que no existían, para que cada id de un `agent-run` se pueda resolver. Nunca reemplaza una fuente que ya existe, incluidas las de T08.
- Al modelo le llega la lista de normas que hay en la caché de Ley Chile, y no recibe el nombre del campamento: trabaja con su id y la comuna.
- Apenas se acepta `entregar_ficha`, la ejecución termina sin pedir otra respuesta al modelo.
- Límites: `entregar_ficha` no cuenta contra `max_tool_calls`. Pasado el máximo, cada búsqueda devuelve `is_error` y pide entregar con lo que hay. La ejecución termina en `stopped_by_limit` solo si se rechazó una búsqueda y no hubo entrega, o si se llega al tope de gasto, que corta siempre.
- Tool runner con `thread: false` y sin respaldo automático de modelo.
- Una fuente se puede citar solo si fue capturada, tiene extracto y cumple `source.schema.json`.
- Ante cualquier error, el agent-run se cierra en `failed` antes de relanzar el error. El agent-run final se valida contra el contrato.
