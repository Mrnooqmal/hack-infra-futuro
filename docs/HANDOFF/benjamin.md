# Handoff: benjamin

## Última actualización

2026-12-06 (B3, confirmación de pasos; B2, ficha actualizada con el veredicto; D1, checklists de documentos; T29, documentos del caso; T23, actas de decisión)

## Ajustes del chat del asistente (rama fix/frontend-assistant-chat-ux)

### Qué hice

- `AssistantSummaryBar`: la barra de pasos sale del chat y va en la cabecera del panel (fila de "Agente de expediente"); al pulsarla abre un `Popover` con el siguiente paso y qué falta. En celular ocupa una segunda línea de la cabecera.
- Pesos del ranking: con el panel abierto, el listado de terrenos con puntajes y descartados se muestra en `WeightsPanel` bajo los ajustes y se oculta del detalle del campamento.
- `assistantThread.ts`: cada documento subido genera un mensaje enviado (`upload`) con el nombre del archivo, justo antes de la respuesta del agente ("Recibí ...").
- `Conversation.module.css`: el indicador de carga de las respuestas queda centrado en vertical con el texto.

### Qué falta

1. Revisar en el navegador en 360, 768 y 1280 px; solo corrí typecheck, lint y pruebas.
2. Sin commit todavía.

### Cómo probarlo

```
cd frontend && npm run typecheck && npm run lint && npm test
```

## B3, confirmación de un paso por una persona (Benja S, rama feat/backend-step-confirmation)

### Qué hice

- `POST /api/reports/{settlementId}/steps/{stepId}/confirmations` (`handlers/step-confirmations-routes.ts`, `services/step-confirmations/confirm-step.ts`). Errores 404 `report_not_found` y `step_not_found`, 409 `report_changed`, `risk_locked` e `idempotency_key_conflict`.
- Registro en S3 bajo `reports/step-confirmations/<campamento>/<id>.json` (`repositories/step-confirmations-repository.ts`), con escritura solo si no existe. El hash es SHA-256 del JSON canónico del registro sin `id` ni `content_hash`.
- Lógica pura en `services/report-updates/step-confirmations.ts`: los veredictos y la regla de riesgo no cambian un paso con `origin` `person`, y `finalizeReport` reaplica la última confirmación de cada paso en las fichas nuevas (el worker lee los registros con `stepConfirmations`).
- Configuración: `STEP_CONFIRMATIONS_PREFIX` en la API y el worker, armada en `serverless.yml` con el prefijo de fichas. Ruta con límite de solicitudes y `DependsOn` en el stage.
- Terraform: la API gana `s3:PutObject` sobre `reports/` (`aws_iam_role_policy.api`). El plan solo cambia esa política.
- Pruebas en `backend/test/step-confirmations/` (35). La nota personal no aparece en la ficha ni en los logs.
- Decisión en `knowledge/decisions/step-confirmation-backend.md`.

### Qué falta

1. Aplicar Terraform (`terraform -chdir=infra plan` y apply) y desplegar con `npm run deploy` desde `backend/`.
2. Probar en dev con `curl` contra `POST /api/reports/cnc2022-510994/steps/confirm_residential_use/confirmations` con `Idempotency-Key`, y comprobar con `GET /api/reports/{settlementId}` que el paso cambió y que `revision` subió.
3. Alonso activa el frontend con `CASE_FILE_FEATURES.stepConfirmation` al desplegar.
4. Límite conocido: si la función cae entre escribir la ficha y guardar el registro, el reintento con la misma llave vuelve a aplicar el paso (ver la decisión).

### Cómo probarlo

```
npm run typecheck && npm run lint && npm test && npm run format:check
cd backend && AWS_REGION=us-east-1 ALLOWED_ORIGINS=http://localhost:5173 npx serverless package --param=infraSource=local
```
2026-12-06 (B4, retiro y reemplazo de documentos; B2, ficha actualizada con el veredicto; D1, checklists de documentos; T29, documentos del caso; T23, actas de decisión)

## B4, retiro y reemplazo de documentos con versiones (rama feat/document-removal)

### Qué hice

- Contrato (`docs/CONTRACTS`): campos de versión en `case_document`, `replaces_document_id` en `document_upload_request`, `previous_status` en `status_note`, sección "Retiro, reemplazo y versiones" en el README y tipos regenerados en `shared/contracts`. Requiere visto bueno del orquestador.
- API: `POST .../documents` acepta `replaces_document_id`; `DELETE .../documents/{documentId}` (borrado lógico, idempotente); `GET .../documents/{documentId}/versions`. CORS del API suma `DELETE`.
- Extractor: salta documentos retirados, retira la versión anterior al dejar `ready` la nueva (con reconciliación en reintentos) y atiende el mensaje `documents_changed` refrescando la ficha.
- Ficha: `applyDocumentVerdicts` recalcula desde el estado base de cada paso y los documentos vigentes; restaura pasos y poda fuentes retiradas.
- Terraform: la política del rol api suma `dynamodb:GetItem`, `dynamodb:UpdateItem` sobre documentos y `sqs:SendMessage` sobre la cola de eventos de documentos.
- Frontend: solo se agregaron `series_id` y `version` a un mock y a una prueba para que compile con el contrato; la interfaz de retiro y reemplazo es de Alonso.
- Concepto: [decisions/document-versioning](../../knowledge/decisions/document-versioning.md).

### Qué falta

1. Clave nueva `CASE_DOCUMENT_QUEUE_URL` para `backend/.env.example` y `.env` (no pude tocarlos). En AWS sale de `custom.infra.caseDocumentQueueUrl`, que ya existía.
2. `terraform apply` (solo cambia la política del rol api) y `npm run deploy` desde `backend/`, con el extractor activo (`EXTRACTOR_ENABLED=true`).
3. Botones de retirar y reemplazar en el frontend.
4. Pendientes de la decisión: retención y borrado físico en S3, y carrera de dos reemplazos simultáneos.

### Cómo probarlo

`npm test` en `backend/` (sin red) y `serverless package --param=infraSource=local`. En dev: subir un documento, esperar `ready`, `DELETE` y comprobar con `GET /api/reports/{settlementId}` que el paso volvió a su estado anterior y subió `revision`; subir otro con `replaces_document_id` y ver `GET .../versions`.

## B2, ficha actualizada al quedar listo el veredicto (Benja S, rama feat/backend-document-verdict-trigger)

### Qué hice

- `handlers/document-extractor-handler.ts`: tras procesar un mensaje, si el documento quedó `ready` (o ya lo estaba), llama a `updateReport(settlementId)`; si falla, el mensaje se reintenta. `handlers/documentExtractor.ts` lo conecta con `updateReportFromDocuments`.
- Configuración: la Lambda lee `REPORTS_TABLE_NAME`, `REPORTS_SETTLEMENT_INDEX_NAME`, `REPORTS_QUERY_PAGE_SIZE` y `REPORTS_PREFIX`. `REPORTS_SETTLEMENT_INDEX_NAME` y `REPORTS_QUERY_PAGE_SIZE` se agregaron al `serverless.yml` de la función; las otras dos ya eran comunes.
- Terraform (`infra/modules/access/iam.tf`): la Lambda gana `dynamodb:Query` sobre el índice de fichas y `s3:GetObject` y `s3:PutObject` sobre `reports/`.
- Pruebas nuevas en `backend/test/case-documents/report-refresh-after-document.test.ts`. Typecheck, lint, formato y pruebas pasan; `serverless package` funciona.

### Qué falta

1. `terraform -chdir=infra plan` y revisar: solo debe cambiar la política IAM `aws_iam_role_policy.document_extractor`. Terraform no está instalado en este equipo; no se validó el `.tf` con `terraform validate`.
2. Aplicar Terraform y después `npm run deploy` desde `backend/`, con el extractor y el worker activos (`EXTRACTOR_ENABLED` y `WORKER_ENABLED` en `true`).
3. Probar en dev con el CIP de Miraflores: generar la ficha, subir `cip-ficticio.pdf` y comprobar con `GET /api/reports/{settlementId}` que el paso del CIP pasó a cumplido o con observaciones, citando el documento (`report_step_updated` en los logs).
4. Volver a subir el CIP de Miraflores después de desplegar: los documentos subidos antes quedaron con `step_ids` vacío. Los vínculos de checklist a paso los fijaron #134 y #135, ya en main.

### Cómo probarlo

```
npm run typecheck && npm run lint && npm test && npm run format:check
cd backend && AWS_REGION=us-east-1 ALLOWED_ORIGINS=http://localhost:5173 npx serverless package --param=infraSource=local
```

## D4, cruces que faltan en el veredicto (Benja P, rama feat/data-document-cross-checks)

### Qué hice

- `document-review.ts`: cruces de comuna, superficie, uso residencial, densidad y viviendas cubiertas, con el patrón de rol y zona (`DECLARED_*_PATTERN` en `constants/document-checklists.ts`, línea en `documentLines` y un `case` en `crossCheck`). Los números usan `compareNumber` con tolerancia o con mínimo.
- Las líneas nuevas entran al extracto con que el agente cita el documento.
- Pruebas: `test/case-documents/document-cross-checks.test.ts` (coincide, no coincide, no declarado y sin dato del caso por cada cruce) y `compliance-fixtures.test.ts` con `buildDocumentReview`.
- Los PDF de D2 no se regeneraron: ya traen comuna, superficie, uso y densidad escritos de forma que los patrones los encuentran.

### Qué falta

- Los veredictos siguen en `meets_with_observations` por los puntos sin cruce (inscripción, titular, vigencia). Que "Cumple" dependa solo de los puntos cruzables es una decisión pendiente del orquestador y va en otra tarea (`verdictOf`).
- El uso residencial se lee de la primera línea de "Usos de suelo permitidos". Si un PDF corta la línea antes de "Residencial", daría no coincide; en los documentos actuales no pasa.

### Cómo probarlo

- `npx vitest run test/case-documents/document-cross-checks.test.ts test/case-documents/compliance-fixtures.test.ts` en `backend`.

## D2, documentos ficticios de cumplimiento (Benja P, rama feat/data-compliance-fixtures)

### Qué hice

- En `backend/test/case-documents/fixtures/`: `dominio-vigente-ficticio`, `bienes-nacionales-ficticio` (rol 2223-21, Fisco de Chile) y `cip-otro-rol-ficticio` (rol 2184-21, que no es el del caso). Contenido en el `.json` y PDF generado. Marca de ficticio, firmas como cargo y PDF sin autor en los metadatos.
- `backend/scripts/generate-case-document-fixtures.mts` genera los cuatro documentos; con nombres como argumento genera solo esos. Los nuevos son solo PDF y solo necesitan LibreOffice; el CIP sigue con PDF, DOCX y escaneado.
- Prueba `backend/test/case-documents/compliance-fixtures.test.ts`: extrae los tres PDF, los identifica y cruza el rol.
- Verificado con el código del PR #131 (B1): CIP, dominio y Bienes Nacionales dan `meets_with_observations`; el CIP ajeno da `does_not_meet`.

### Qué falta

- Para la demo en el sitio (O2) los documentos se suben a mano desde la interfaz. No los agregué a `config/case-documents.json`, que cambiaría las fichas pregeneradas.
- `meets` exige todos los puntos ok, y los puntos sin cruce por código quedan `not_checked`, así que ningún documento real llega a `meets` sin el agente.

### Cómo probarlo

- `npx vitest run test/case-documents/compliance-fixtures.test.ts` en `backend`.
- Regenerar: `npx tsx scripts/generate-case-document-fixtures.mts dominio-vigente-ficticio bienes-nacionales-ficticio cip-otro-rol-ficticio` en `backend` (requiere `soffice`).

## D1, checklists de documentos (Benja P, rama feat/data-document-checklists)

### Qué hice

- `config/document-checklists.json`: `bienes_nacionales`, `dominio_vigente`, `factibilidad_sanitaria` y `permiso_edificacion`, con el formato del CIP. Los puntos sin norma cargada llevan `note` en vez de `source_id` (todo el dominio vigente).
- `backend/src/config/document-checklists.ts`: `source_id` opcional en puntos y `validity`, con `note` obligatorio si falta.
- Fuente nueva `uploaded_document:oguc-art1.4.17` (caducidad del permiso), con `npm run procedure-sources`.
- `document-review.ts`: la identificación elige la checklist cuyo término aparece primero en el texto. Antes, un permiso que cita su CIP salía como CIP.
- Decisión en `knowledge/decisions/document-checklists.md`.
- `backend/prompts/case-file-agent/system.md`: dos líneas de la revisión con checklist; puntos sin `source_id` y vigencia por tipo de documento.
- Sin desplegar: el worker en dev sigue con las checklists anteriores hasta B2, y `uploaded_document:oguc-art1.4.17` necesita publicar `data/` (`scripts/publish-data.sh`) para que el agente la conozca.

### Qué falta

- B1 (Benja S): el código solo compara `land.rol` y `land.prc_zone.code` y da `land.risks` como referencia. Las checklists nuevas también cruzan `land.commune`, `land.area_m2`, `land.prc_zone.residential_allowed`, `land.prc_zone.max_density_hab_ha` y `land.estimated_capacity_households`; hoy quedan para el agente.
- B1: las checklists no dicen qué paso de la ruta respaldan (`step_ids` del veredicto). Si se quiere en la configuración, hay que acordar un campo nuevo con el orquestador.
- D2: los documentos ficticios deben usar los términos de `identify_by` en su título ("Certificado de dominio vigente", "Ficha del inmueble fiscal") y el rol en formato "Rol: 2223-21".

### Cómo probarlo

- `npx vitest run test/document-checklists.test.ts` en `backend/pipeline` (21 pruebas, las cinco checklists).
- `npx vitest run --dir test` en `backend`. Si fallan los archivos de `case-documents` por `mammoth` o `@aws-sdk/s3-request-presigner`, falta `npm install` en la raíz.

## Publicación del frontend (rama chore/publish-frontend-script)

- `npm run publish:frontend` compila el frontend y lo sube al bucket web sin tocar `data/`, e invalida `index.html` en CloudFront. Exige `VITE_DATA_BASE_URL`, `VITE_MAP_STYLE_URL` y `VITE_CASE_FILE_MODE` en el entorno; `VITE_API_BASE_URL` va vacío para usar el mismo origen. El bucket sale de Parameter Store y la distribución de `terraform output` o de `DISTRIBUTION_ID`.
- Publicado el 2026-12-06 desde `main` con `VITE_DATA_BASE_URL=/data`, `VITE_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/positron`, `VITE_CASE_FILE_MODE=api` y `VITE_API_BASE_URL` vacío.

## Herramienta y cuenta en uso

Claude Code, perfil AWS local `hif`

## T29, documentos del caso: API, Terraform y worker (rama feat/case-documents-api, en revisión)

### Qué hice

- `POST /api/case-files/{settlementId}/documents` y `GET` del mismo camino (`handlers/documents-routes.ts`, `services/document-uploads/`, `repositories/case-documents-repository.ts`, `integrations/storage/upload-url-signer.ts`). La subida firma un `PUT` de S3 con tipo, largo exacto y cifrado con la llave de datos. Errores nuevos: `document_not_allowed` (403), `document_too_large` (400, con el máximo en MB), `document_limit_reached` (409) y `upload_expired` (solo al leer).
- Worker: `documents` de la ficha = generales + `ready` del campamento. El lector enruta por slug: general desde el bucket web, documento del caso desde `clean.txt` del bucket de artefactos (`integrations/documents/case-document-reader.ts`). `createDocumentReaderFrom` quedó igual; el nuevo `createDocumentReaderWith` acepta una función que resuelve la fuente.
- Terraform: tabla `case-documents`, permisos mínimos de la API y del worker, CORS del bucket de artefactos (`infra/cors.tf`) y tres parámetros nuevos de configuración.
- Dependencia nueva: `@aws-sdk/s3-request-presigner` 3.1185.0 en `backend/package.json`.
- Decisión en `knowledge/decisions/case-documents-api.md`.

### Qué falta

1. El punto 4: la Lambda de extracción. Se dispara con el evento de S3 sobre `evidence/case-documents/` con sufijo `original`, pasa el documento de `pending_upload` a `processing`, y deja `clean.txt` junto al original y el documento en `ready` o `failed`. Las claves salen de `repositories/case-document-keys.ts` (reutilizarlo) y el título y la fuente de `services/document-uploads/document-identity.ts`. Su rol necesita `dynamodb:UpdateItem` sobre la tabla, `s3:GetObject` del original y `s3:PutObject` de `clean.txt`.
2. Aplicar Terraform (no se aplicó nada): `terraform -chdir=infra plan` y revisar. Recursos nuevos: `aws_dynamodb_table.case_documents`, `aws_s3_bucket_cors_configuration.artifacts_uploads` y 3 parámetros SSM (`case-documents-table-name`, `case-documents-prefix`, `data-key-arn`); 2 políticas IAM modificadas (`aws_iam_role_policy.api` y `aws_iam_role_policy.worker`). El CORS usa `module.edge.site_url` y `extra_allowed_origins`: para probar desde `localhost` hay que tenerlo en `extra_allowed_origins`.
3. Claves nuevas en `backend/.env` y `.env.example` (valores de ejemplo, ajustables): `DOCUMENT_MAX_BYTES=10485760`, `DOCUMENT_MAX_PER_SETTLEMENT=10`, `DOCUMENT_UPLOAD_URL_TTL_SECONDS=300`, `DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS=900`. El despliegue contra AWS falla sin ellas. El vencimiento no puede ser menor que el TTL de la URL.
4. Desplegar la API y el worker con `npm run deploy` después de aplicar Terraform, porque leen los parámetros nuevos.
5. El texto limpio de la extracción debe ser texto plano; el lector devuelve el pasaje que mejor calza con la consulta aunque no tenga artículos.
6. Sin prueba contra AWS: la firma, los permisos de KMS y el CORS no se probaron contra la cuenta real.

### Cómo probarlo

```
npm run build && npm run typecheck && npm run lint && npm test && npm run format:check
cd backend && AWS_REGION=us-east-1 ALLOWED_ORIGINS=http://localhost:5173 npx serverless package --param=infraSource=local
terraform -chdir=infra fmt -check -recursive && terraform -chdir=infra validate
```

Las pruebas nuevas están en `backend/test/case-documents/` (validación, ticket, lista, configuración, repositorio y lector del worker).

Contra dev, ya aplicado y desplegado:

```
curl -s -X POST "$SITE/api/case-files/cnc2022-510930/documents" -H 'content-type: application/json' \
  -d '{"file_name":"prueba.pdf","content_type":"application/pdf","size_bytes":2048}'
```

La respuesta trae `upload_url`, `upload_headers` y `document_id`. Para subir el archivo (debe pesar exactamente `size_bytes`):

```
curl -s -X PUT "$UPLOAD_URL" -H 'content-type: application/pdf' \
  -H 'x-amz-server-side-encryption: aws:kms' \
  -H "x-amz-server-side-encryption-aws-kms-key-id: $KMS_KEY_ID" --data-binary @prueba.pdf
curl -s "$SITE/api/case-files/cnc2022-510930/documents"
```

Con otro tamaño o sin los encabezados, S3 responde 403. Hasta que exista la extracción, el documento queda en `pending_upload` y pasado el vencimiento se ve como `failed` con `upload_expired`.

## Pesos del ranking en el panel lateral (rama feat/frontend-weights-side-panel, PR #94)

### Qué hice
- "Ajustar pesos del ranking" abre `WeightsPanel.tsx` en la columna derecha, igual que el acta de decisión y el expediente. Antes desplegaba los deslizadores dentro de la lista de candidatos.
- `MapView` suma el tipo de panel `weights`; el manejador pasa por `SettlementList` y `SettlementDetail` hasta `CandidateList`, que ya no guarda estado propio para los pesos.
- El panel muestra perfil, deslizadores y la nota de robustez del campamento, que se recalcula al mover los pesos. La lista de candidatos de la izquierda también se reordena en vivo.
- `RankingWeights` ya no tiene borde propio y usa una sola columna para caber en el panel.
- Texto nuevo `map.weights.close`.
- `WeightsPanel` reutiliza `decision/DecisionPanel.module.css` para que las cabeceras de los paneles sean iguales. Si se quiere evitar esa dependencia, conviene un estilo de panel lateral compartido.

### Cómo probarlo
```
cd frontend && npx tsc -b --noEmit && npx eslint src && npx vitest run && npm run build
npm run dev
```
Elegir un campamento con candidatos elegibles (por ejemplo Nueva Constitución), pulsar "Ajustar pesos del ranking", mover los pesos y cerrar con la X para volver al mapa.

### Qué falta
- No se revisó en navegador en 360, 768 y 1280 px.

## T23 backend (rama feat/backend-t23-decisions)

### Qué hice

- `POST/GET /api/decisions` en `backend/src/handlers/decisions-routes.ts`, servicio en `backend/src/services/decisions/`, repositorios de DynamoDB y de S3, configuración en `backend/src/config/decisions-api.ts`. Los lectores de cuerpo, llave y parámetros de ruta quedaron compartidos en `request-readers.ts`.
- Pruebas en `backend/test/decisions/decisions-routes.test.ts`; lint, tipos y las 193 pruebas del backend pasan.

### Qué falta

- Desplegar con `npm run deploy` y probar en dev: no se probó contra AWS.
- Las rutas y los permisos ya existían en `serverless.yml` e `infra/`; no hubo cambios de infraestructura.

### Cómo probarlo

- `POST <sitio>/api/decisions` con el ejemplo de `docs/CONTRACTS/examples/decision-request.example.json` y una `Idempotency-Key`: 201 con `id` y `content_hash`. `GET <sitio>/api/decisions/<id>` devuelve el acta. Repetir la llave con otro cuerpo da 409.

## Subida de documentos del caso en el frontend (rama feat/frontend-document-upload)

### Qué hice
- Sigue el contrato del PR #89. `uploadDocument` con FormData se reemplazó por tres llamadas en `services/api/caseFile.ts`: `registerDocument` (`POST .../documents` con `file_name`, `content_type`, `size_bytes`), `putDocument` (PUT directo a `upload_url` con `upload_headers`) y `listDocuments` (`GET .../documents`).
- `useCaseDocuments` carga la lista al abrir el expediente y consulta cada `DOCUMENT_UPLOAD.pollIntervalMs` mientras haya documentos subiendo o procesándose, con un tope de `maxPollAttempts`.
- Formatos: PDF, .docx, .txt y .md. El tipo sale de la extensión, porque el navegador no siempre informa el de .md. Se validan formato y tamaño antes de llamar a la API.
- Un `pending_upload` que no se subió en esta sesión se muestra como subida incompleta. Solo se pueden quitar de la lista los documentos con problema, porque el contrato no tiene DELETE.
- Con documentos `ready` más nuevos que la ficha, la pestaña Documentos ofrece "Volver a ejecutar".
- Modo simulado: parte de `docs/CONTRACTS/examples/api-case-document-list.example.json` y `api-document-upload-ticket.example.json`, y pasa de procesando a listo en `MOCK_AGENT.documentProcessingMs`.
- `file_name` solo se muestra en la pestaña Documentos y se envía en el POST que exige el contrato. No aparece en logs ni en errores.

### Cómo probarlo
```
cd frontend && npx vitest run && npm run build
VITE_CASE_FILE_MODE=mock npm run dev
```

### Qué falta
- Probarlo contra la API real. Para el PUT, el bucket debe tener CORS que acepte el origen del frontend.
- No se revisó en navegador en 360, 768 y 1280 px.

## Activación de T09 en dev (rama feat/infra-enable-worker, PR abierto)

### Qué hice

- Apliqué en `infra/` los cambios de Terraform de la lista de T09: política de la API con `UpdateItem`, política del worker con lectura de datos publicados y secreto de Croma, parámetro `/hif-dev/croma-api-key`, parámetros de configuración nuevos, timeout del worker en 900 s y 5 recepciones en la cola. Plan: 4 recursos nuevos, 3 modificados, 0 destruidos.
- `POST /api/reports` responde 403 `report_not_allowed` si el campamento no está en `config/case-file-demo.json` (`backend/src/config/demo-cases.ts`, prueba en `backend/test/reports/report-allowlist.test.ts`). Los ids de la lista se empaquetan en la Lambda de la API.
- Desplegué con `npm run deploy` y publiqué en el bucket web, bajo `data/`, los datos procesados y las fichas pregeneradas. La llave de Croma está cargada en la versión 2 del parámetro.

### Qué falta

- `ANTHROPIC_BASE_URL` y `CROMA_BASE_URL` quedaron en el worker con texto de ejemplo, sin `https://`. La ficha en vivo falla en 3 s con `report_generation_failed` antes de llamar al agente, sin gasto. Hay que poner las URLs reales en `backend/.env` y volver a desplegar.
- Se decidió no probar la generación en vivo por ahora: la demo usa las fichas pregeneradas de `cnc2022-510930` y `cnc2022-510994`. Si no se va a probar, conviene `WORKER_ENABLED=false` y que la web no ofrezca generar en vivo.
- Prueba desde un teléfono real: no se hizo.
- Para republicar los datos (por ejemplo cuando T11 sube una ficha nueva) ejecuta `npm run publish:data` desde la raíz, con `AWS_PROFILE=hif` y `AWS_REGION=us-east-1`. Sube `data/processed/` completo al bucket web, bajo el prefijo de datos publicados, e invalida la caché de CloudFront. Lee el bucket y el prefijo de Parameter Store y el id de la distribución de `terraform output`, o de `DISTRIBUTION_ID`. Es repetible.
- El log del worker guarda solo el nombre del error, no su mensaje.

### Cómo probarlo

- `curl -X POST <sitio>/api/reports` con un `settlement_id` fuera de la lista y `Idempotency-Key` válida: 403 con `code: report_not_allowed`.
- `GET <sitio>/api/health`: 200.

## T09, ficha en vivo: API, cola y worker (rama feat/api-reports, sin commit, en revisión)

### Qué hice

- `POST /api/reports`: valida con Ajv contra `report_request`, exige `Idempotency-Key` y crea el trabajo con una escritura condicional en DynamoDB; el id sale del hash de la llave. Misma llave y mismo cuerpo devuelve el mismo trabajo sin reencolar; otro cuerpo, 409. Si el encolado falla, el trabajo queda `failed` con el error del contrato y la llave sigue ocupada (reintentar exige llave nueva). Responde 202 con `report_job`.
- `GET /api/reports/{settlementId}`: el trabajo más reciente del campamento (GSI `settlement_id-index`, el más nuevo por `created_at`); si está `done` incluye la ficha leída de S3. `GET /api/agent-runs/{id}`: el registro desde S3 (404 si no existe). Ruta, evento y throttling (10 por segundo, ráfaga 20) en `backend/serverless.yml`.
- Worker (`reportWorker.ts` y `services/report-worker/`): toma el trabajo con transición condicional, arma el `CaseFileInput` desde los datos publicados, corre `runCaseFileAgent` y guarda el agent-run completo en S3 en cada cambio, arma la ficha con la evaluación (`report-assembler`), la valida con Ajv, la guarda en `reports/` y marca `done`. Agente `failed` o `stopped_by_limit`: ficha con la evaluación, sin capa legal y con el faltante en `missing_data`. Error inesperado: `failed` con el error del contrato y sin reintento. Error antes de tomar el trabajo: el mensaje vuelve a la cola.
- Capas: `handlers/` (router, rutas, worker), `services/reports/` y `services/report-worker/`, `repositories/` (DynamoDB y S3), `integrations/queue/` y `integrations/croma-http/`, `config/` (`reports-api.ts` y `report-worker.ts`, validan al iniciar). Errores en `constants/errors.ts`, textos en `constants/report-messages.ts`.
- Decisión registrada en `knowledge/decisions/live-report-worker.md`.

### Cómo probarlo

```
npm run build && npm run typecheck && npm run lint && npm test && npm run format:check
cd backend && AWS_REGION=us-east-1 ALLOWED_ORIGINS=http://localhost:5173 npx serverless package --param=infraSource=local
```

Las pruebas están en `backend/test/reports/` (69): idempotencia, transiciones, mensaje repetido, fallo de encolado, `stopped_by_limit`, plazo, validación Ajv, 404 y una prueba de punta a punta del worker con `runCaseFileAgent` y un modelo simulado que verifica que el agent-run se guarda en cada cambio. No hay prueba contra AWS ni contra Anthropic o Croma.

### Qué falta

1. Cambios de Terraform (no los hice, `infra/` quedó intacto):
   - `infra/modules/access/iam.tf`, política `api`: agregar `dynamodb:UpdateItem` sobre `var.reports_table_arn` (sin eso un fallo de encolado no puede marcar el trabajo como `failed`).
   - `infra/modules/access/iam.tf`, política `worker`: `s3:GetObject` sobre `<bucket web>/<prefijo de datos publicados>*` (variables nuevas `published_data_bucket_arn` y `published_data_prefix`, por defecto `data/`); el bucket web usa AES256, no hace falta KMS. Y `ssm:GetParameter` sobre el secreto de Croma además del de Anthropic (hoy `ReadAnthropicSecret` solo lista `var.secret_parameter_arns[var.anthropic_secret_key]`).
   - `infra/modules/data/ssm.tf`: agregar `croma = "croma-api-key"` a `secret_parameter_suffixes` (crea `/hif-<stage>/croma-api-key` como SecureString) y cargar la llave a mano con `aws ssm put-parameter --overwrite`.
   - `infra/exports.tf` (`backend_settings`): agregar `published-data-bucket-name` (nombre del bucket web), `published-data-prefix` (`data/`) y `croma-key-parameter-name` (`module.data.secret_parameter_names["croma"]`). `backend/deploy/infra.aws.yml` ya los lee.
   - OBLIGATORIO antes de habilitar el worker (`WORKER_ENABLED=true`): `worker_timeout_seconds` del módulo `data` (hoy 120) debe ser 900, igual que `custom.worker.timeoutSeconds` en `serverless.yml`. Con el multiplicador 6, la visibilidad de la cola queda en 5.400 s. Con 120 el mensaje reaparecería a los 720 s con el agente aún corriendo y, tras `queue_max_receive_count` recepciones, iría a la DLQ.
   - Los permisos de S3 sobre `reports/` ya cubren `reports/agent-runs/`, y SQS, la cola y el índice no cambian.
   - `queue_max_receive_count` debe ser mayor que `custom.worker.busyMaxReceives` (3) de `serverless.yml`.
2. Claves a agregar a mano en `.env.example` (raíz y `backend/`; no las pude tocar): `ANTHROPIC_BASE_URL`, `AGENT_EFFORT`, `AGENT_MAX_TOOL_CALLS`, `AGENT_MAX_COST_USD`, `AGENT_MAX_TOKENS`, `CROMA_BASE_URL` (y `WORKER_ENABLED=true` para activar el worker al desplegar). `backend/deploy/infra.aws.yml` las exige del entorno al desplegar; `infra.local.yml` tiene valores por defecto.
3. Publicar `settlements.geojson`, `lands.geojson`, `evaluations.json` y `sources.json` de `data/processed/` en el bucket web bajo `data/`. Sin ellos cada trabajo termina `failed` con `report_generation_failed`.
4. Desplegar con el visto bueno del equipo: `terraform apply`, `npm run deploy` en `backend/` y la prueba de punta a punta en el entorno de desarrollo (no se hizo; pendiente para cerrar la definición de terminado).
5. Con el visto bueno del orquestador, registrar la decisión como estable.

### Qué está roto o limitado

- Sin autenticación: `POST /api/reports` lanza un agente que gasta créditos y solo lo protegen el throttling (1 por segundo) y los topes `AGENT_*`. Falta autenticar o fijar un tope de gasto en la consola de Anthropic.
- Croma en Lambda: el worker consulta Croma por HTTP (`integrations/croma-http/`) con la llave de Parameter Store, sin caché en disco. Los artículos de Ley Chile se leen de `data/cache/cl_leychile_*`, que `serverless.yml` empaqueta con un patrón `../data/cache/...`; por un comportamiento de serverless-esbuild ese patrón también entra en el zip de la Lambda `api` (3 MB, inofensivo). La rama `feat/legal-corpus` puede reemplazar esta lectura: reconciliar al mergear.
- `leer_documento` ya se ofrece en la nube: el worker lee `data/documents/*.md` del bucket web (se suben con `npm run publish:data`) y la lista sale de `config/legal-documents.json`. Si falta un archivo en el bucket, el paso del agente queda como fallido.
- Correcciones de la revisión: `POST` valida `settlement_id` y `land_id` (400 `invalid_resource_id`); la ficha no deja `source_ids` inexistentes y se verifica antes de guardar (`report_integrity_failed`); `GET` presenta como `failed` con `report_timeout` un trabajo `running` abandonado; un mensaje que llega con el trabajo en curso vuelve a la cola hasta `REPORT_BUSY_MAX_RECEIVES`; un `POST` repetido reencola un `pending` huérfano; traslado sin el `land_id` entre los candidatos no tiene ruta. Variables nuevas en `serverless.yml`: `REPORT_STALE_MARGIN_SECONDS`, `REPORT_PENDING_REQUEUE_SECONDS`, `REPORT_BUSY_MAX_RECEIVES`.
- `withDeadline` no cancela al agente (no hay `AbortSignal`); riesgo documentado en `knowledge/decisions/live-report-worker.md`.
- Hasta que se guarda el primer paso, `GET /api/agent-runs/{id}` responde 404; la web debe tratar ese 404 como "aún sin pasos" mientras el trabajo está `running`.
- El trabajo `failed` por error tras tomarlo no se reintenta, ni siquiera si el error fue transitorio (por ejemplo, S3 al guardar la ficha): se pide de nuevo con otra llave.
- La ficha no incluye candidatos: `report.schema.json` no tiene ese campo (`additionalProperties: false`); solo `recommendation`, `criteria`, `coverage` y `rules_version` salen de la evaluación. El terreno que se revisa es el `land_id` de la solicitud.
- El worker importa `buildProcedureRoute` y `procedureSources` desde `backend/pipeline/src/sources/procedure-templates.ts`; por eso `backend/tsconfig.json` activa `allowImportingTsExtensions`.
- Formateé con prettier tres archivos de T12 que ya fallaban `format:check` en main (`document-reader.ts` y dos pruebas), sin cambios de lógica.

## Chat de voz oculto en el expediente (rama feat/frontend-hide-voice-chat)

- Revisado en `main`: la subida en dos pasos (`POST` con `document_upload_request`, luego `PUT` a la URL firmada con `upload_headers`), los formatos PDF, DOCX, TXT y MD, y "Volver a ejecutar" (en el encabezado y como aviso en Documentos cuando hay documentos listos sin leer) ya estaban.
- Faltaba ocultar el chat de voz: la barra inferior del expediente (texto, micrófono y adjuntar) llamaba a `POST /api/voice/query`, que responde 503 mientras T25 esté pendiente. Queda oculta con `CASE_FILE_FEATURES.agentChat` en `constants/caseFile.ts`. Los documentos se suben desde la pestaña Documentos.
- Para volver a mostrarla, cuando T25 esté desplegado: `agentChat: true`.
- Probar: `npm run dev` en `frontend/`, abrir un expediente y confirmar que no aparece la barra inferior y que la pestaña Documentos sube archivos. Pasan typecheck, lint y pruebas. No se revisó en navegador real.

## T05 y T20, motor de reglas (rama feat/engine-rules, en revisión)

- `npm run evaluate` en `backend/pipeline` genera `data/processed/evaluations.json` (uno por campamento) y `commune_summary.json` (uno por comuna). Valida con Ajv y revisa que cada `source_id` exista en `sources.json`.
- Reglas, fórmulas y tabla de riesgo en `knowledge/decisions/engine-rules.md`. Todo sale de `config/rules.json` (versión 0.2.0): se quitaron `weights` de nivel superior y `hard_constraints_not_weightable`; los perfiles suman 1,0 y hay prueba.
- Probar: `npm run evaluate` y `npm test` en `backend/pipeline` (pruebas en `test/engine.test.ts`).
- Falta: `services` y `legal_clean` quedan en 0 sin dato hasta que haya capa de servicios y regla legal; robustez (T22) en el navegador; el frontend (`landModel.ts`) usa `candidate_filters` y excluye cualquier riesgo alto y uso residencial no confirmado, distinto del motor; `docs/CONTRACTS/README.md` aún describe `weights_editable` como fuente de las claves de pesos, que se mantiene.

## T06, shell y mapa (PR #48, en main)

- Se llevaron al código los componentes del boceto de diseño: `Header` y `Sidebar` (expandido, íconos y panel en celular) en `frontend/src/components/shell/`, `AppLayout` en `layouts/` y la vista de mapa en `components/map/` (barra de cobertura, mapa con capas y leyenda, lista con búsqueda y filtro, detalle del campamento y hoja de selección en celular).
- Componentes base nuevos en `components/ui/`: Button, IconButton, Card, Tabs, Select, Input, Checkbox, StatusPill, Breadcrumbs, Drawer, Popover con MenuItem, EmptyState, ErrorState y Spinner.
- Datos reales: campamentos y terrenos desde `data/processed/`. `evaluations.json` y `commune_summary.json` son opcionales: mientras T05 no los publique, los campamentos salen "Sin evaluación" y la barra de cobertura muestra que el resumen aún no está disponible.
- Decisión registrada en `knowledge/decisions/frontend-foundation.md` (en `draft`).
- Probar: en `frontend/`, crear `.env` desde `.env.example` (`VITE_DATA_BASE_URL=/data`, `VITE_MAP_STYLE_URL`) y ejecutar `npm run dev`.
- Pasan typecheck, lint, prettier y build. Layout revisado en 1280 y 360 px, y el mapa revisado en navegador real: se ven los campamentos y los terrenos. Mergeado a `main` en el PR #48.
- Falta: candidatos y cobertura por campamento (depende de T05), router para los demás módulos (hoy aparecen como "Disponible pronto"), capa de inundación por tsunami (no hay geometría publicada en `data/processed/`).
- El bundle pesa unos 1,3 MB por MapLibre; se puede separar con import dinámico si hace falta.

## Rediseño del mapa y panel del agente (PR #57, en main)

- Escritorio: la lista de campamentos es la columna principal y el mapa un panel lateral de 400 px (`--size-map-panel`). En celular y tablet siguen las pestañas Mapa y Lista.
- Detalle del campamento en `SettlementDetail.tsx`: dos columnas simples (suelo y normativa, riesgos naturales), cobertura cercana y botón "Abrir expediente". Muestra los cuatro riesgos del contrato (tsunami, inundación, remoción en masa, incendio); `settlementModel.ts` expone `landChecks` y `riskChecks`.
- Botón "Abrir expediente" en el detalle y en la hoja de selección del mapa. Abre `AgentPanel.tsx` en la columna derecha: el mapa sale hacia la derecha, el panel entra por la derecha y la columna crece a 720 px (`--size-agent-panel`, duración y curva en `--duration-slide` y `--ease-slide`). Elegir otro campamento cierra el expediente y vuelve al mapa centrado en el nuevo.
- Terrenos elegibles en verde y descartados en rojo (`--color-land-eligible`, `--color-land-discarded`), con relleno de opacidad 0,4. La lista se desplaza hasta el campamento elegido en el mapa.
- Probar: `npm run dev` en `frontend/`; abrir un campamento y pulsar "Abrir expediente". Pasan typecheck, lint y prettier. No se revisó en navegador real ni en 360, 768 y 1280 px.
- Falta: el contenido del panel del agente. Hoy muestra un aviso de que no está conectado; el contenido real depende de T09 (API y `agent-run`) y T10 (vista de ficha). No se inventó ningún endpoint.
- Falta: mapa base con color. Hoy es el estilo `positron` (grises) de OpenFreeMap; para tener áreas verdes y agua hay que cambiar `VITE_MAP_STYLE_URL` (por ejemplo al estilo `bright`) y actualizar `knowledge/decisions/frontend-foundation.md`.
- Falta: el ancho del panel lateral no se guarda al recargar; se probó un tirador para ajustarlo y se descartó.

## T23, acta de decisión en el frontend (rama feat/frontend-t23-decision-record)
- `components/decision/`: `DecisionSection` (formulario plegable en el detalle del campamento), `decisionModel.ts` (arma el `DecisionRequest`), `contentHash.ts` (JSON canónico y SHA-256 con `crypto.subtle`), `exportActa.ts` (JSON y PDF por impresión) y `DecisionResult.tsx`.
- `services/api/decisions.ts`: en modo `api` llama `POST /api/decisions` con `Idempotency-Key`; en `mock` registra en el navegador. `http.ts` queda como cliente común de `caseFile.ts` y `decisions.ts`.
- Falta el backend (P3): `POST/GET /api/decisions` hoy responde 503. El frontend lo muestra y deja descargar la solicitud sin registrar. El hash del servidor debe calcularse igual que `contentHash.ts` (claves ordenadas, sin espacios, sin `id` ni `content_hash`), o el frontend avisará que no coincide.
- Probado en modo `mock` en 360 y 1280 px con Miraflores Granadillas: valida el rol vacío, registra, verifica el hash y descarga el JSON.
- Probar: `npm test` en `frontend/` (20 pruebas).

## T10, ficha conectada a la API (rama feat/frontend-t10-connect-api)
- `VITE_CASE_FILE_MODE`: `api` usa las rutas de T09; `mock` (por defecto) simula con datos ficticios. `VITE_API_BASE_URL` es opcional: vacía significa el mismo origen, que es el caso de CloudFront (`/api/*`). Hay que agregar ambas claves a `frontend/.env.example`; no lo hice porque las reglas no me dejan leer ese archivo.
- Para el despliegue: compilar el frontend con `VITE_CASE_FILE_MODE=api`.
- Respaldo: si la API falla o no tiene la ficha, `caseFile.ts` muestra la ficha pregenerada (`data/processed/reports/{settlementId}.json`) y su registro (`data/processed/agent-runs/{runId}.json`). Hoy existen para Manuel Bustos y Miraflores Granadillas 6 y 5. Para los demás campamentos, con la API caída, se avisa que el servicio no está disponible.
- Si "Volver a ejecutar" falla, se mantiene la ficha visible y se muestra un aviso.
- Probado con una API local que sigue los contratos, con respuesta normal y con 503. Falta probar contra la API desplegada.

## T22, robustez del primer lugar (rama feat/frontend-t22-robustness)
- `robustness.ts`: `simulateRobustness(candidates, weights)` devuelve `topLandId`, `topCandidateShare`, `simulations`, `stable` y el terreno alternativo más frecuente. Usa `config/rules.json` (`robustness`) y una semilla fija (`ROBUSTNESS_SEED` en `constants/map.ts`), así que el resultado es reproducible.
- `RobustnessNote.tsx` se muestra sobre la lista de candidatos cuando hay dos o más elegibles, y se recalcula al mover los pesos (unos 1,5 ms por campamento).
- Para T23: `topCandidateShare` y `simulations` calzan con `robustness` de `decision-request.schema.json`.
- Demo: Nueva Constitución con perfil base da 80 % (estable, alternativa rol 2223-21); al subir un paso la cercanía pasa a frágil, 63 %.
- Probar: `npm test` en `frontend/` (11 pruebas).

## T21, pesos editables y ranking (rama feat/frontend-t21-weights)
- `ranking.ts`: `scoreFor` (100 por la suma de peso por `normalized`, dividida por la suma de pesos) y `rankCandidates` (elegibles por puntaje, distancia e id; descartados al final con 0). Con el perfil base da el mismo puntaje y orden que el motor en todas las evaluaciones.
- Estado en `hooks/useRankingWeights.ts` y `RankingContext` (en `MapView`): perfil de `config/rules.json` o "Personalizado" al mover un deslizador. Los pesos valen para todos los campamentos.
- `RankingWeights.tsx` se abre con "Ajustar pesos del ranking" en la lista de candidatos. Componente base nuevo: `Slider` (agregado al catálogo de CLAUDE.md).
- Pruebas: `npm test` en `frontend/` (vitest 5.1.2, misma versión que el pipeline).
- Demo: en Nueva Constitución, los perfiles base y SERVIU ponen primero el rol 2184-21 y los perfiles municipio y comité el 2223-21.
- Falta: T22 (robustez) puede reutilizar `scoreFor` y `rankCandidates`.

## T06, candidatos y cobertura por campamento (rama feat/frontend-t06-candidates)
- `settlementModel.ts` arma `candidates` (rol, dirección, distancia, capacidad, puntaje o motivo de descarte) y `coverage` (cubiertos, faltantes y nota si hay terrenos sin capacidad) desde `evaluations.json` y `lands.geojson`.
- `CandidateList.tsx` muestra los candidatos en el detalle del campamento: los primeros `VISIBLE_CANDIDATES` y un botón para ver el resto.
- El mapa destaca los candidatos del campamento elegido (capa `lands-candidates`, también en la leyenda) y encuadra el campamento con sus candidatos.
- `landModel.ts` usa las restricciones duras del motor: en Viña marca 5 terrenos elegibles, igual que `commune_summary.json`.
- Probar: `npm run dev` en `frontend/`, buscar "Miraflores Granadillas" (68 de 88 hogares, 1 de 4 elegibles) o "Nueva Constitución" (7 candidatos). Pasan typecheck, lint, prettier y build. Revisado en 360, 768 y 1280 px.

## T10, esqueleto del agente de expediente (rama feat/frontend-case-file-skeleton)
- `AgentPanel` ahora monta `components/caseFile/CaseFilePanel.tsx`: encabezado con estado de la ficha y "Volver a ejecutar"; pestañas Agente (pasos del agente en vivo, llamadas, gasto y modelo, conversación), Ficha (resumen, recomendación, cobertura, criterios, capa legal, datos faltantes y fuentes con extracto), Trámites (ruta con estado por paso, base legal, evidencia y borradores con copiar) y Documentos (carga de varios archivos con arrastrar y soltar); compositor fijo abajo con adjuntar, texto y dictado por micrófono (Web Speech API, `es-CL`; deshabilitado si el navegador no lo soporta).
- Cada número de fuente abre la pestaña Ficha y enfoca la fuente citada.
- Servicio en `services/api/caseFile.ts`, con tipos de `@hif/contracts` (`ReportJob`, `AgentRun`, `VoiceQuery*`). Si `VITE_API_BASE_URL` está vacía, usa `caseFileMock.ts`, que simula la ejecución paso a paso con datos ficticios y muestra el aviso "Modo simulado". Para conectar el backend basta con definir `VITE_API_BASE_URL` (falta agregarla a `.env.example`).
- Hooks: `useCaseFile` (consulta `GET /api/reports/{id}` y `GET /api/agent-runs/{id}` cada `REPORT_POLL_INTERVAL_MS` mientras está en curso), `useAgentChat`, `useCaseDocuments`, `useSpeechInput`.
- Componentes base nuevos: `Textarea` y `FileUpload`; `StatusPill` suma los tonos `success` y `danger`.
- Pendiente de contrato: carga de documentos y conversación (ver hallazgos en docs/TASKS.md).
- Probar: `npm run dev` en `frontend/`, abrir un campamento, "Abrir expediente", "Generar ficha". Pasan typecheck, lint y prettier. Revisado en navegador real en 1280 y 360 px; falta 768 px.

## T00, monorepo (rama chore/monorepo-workspaces)

- npm workspaces con un solo lockfile en la raíz; `packages/pipeline/` se movió a `backend/pipeline/`.
- Tipos generados en `shared/contracts/` (`@hif/contracts`).
- Probar: en la raíz `npm install`, `npm run build`, `npm test`. En `backend/`: `npm run package:local` y `npm run dev`.
- No se probó `npm run deploy` con workspaces.
- Alonso: después del merge, borrar `node_modules` locales, ejecutar `npm install` en la raíz y trabajar en `backend/pipeline/`.

## Qué hice

- Terraform en `infra/` y backend con Serverless conectado a esa infraestructura, rama `feat/infra-terraform`.
- Pasan `fmt`, `validate` y `tflint`, una prueba de Terraform con AWS simulado, `typecheck`, lint y formato del backend, el empaquetado local y `GET /api/health` en local. No se ha ejecutado `plan` contra AWS, `apply` ni `deploy`.

## Qué falta

- Visto bueno para aplicar y desplegar.
- Confirmación del orquestador de `knowledge/decisions/serverless-backend.md` y ajuste de `CLAUDE.md` sección 10.
- Lógica de fichas, actas, voz y worker.
- Proteger `POST /api/reports` y `POST /api/voice/query` y fijar un tope de gasto en la consola de Anthropic.

## Qué está roto o limitado

- Las rutas de fichas y agent-runs (T09) están implementadas; `POST /api/decisions`, `GET /api/decisions/{id}` y `POST /api/voice/query` siguen devolviendo 503.
- El worker se despliega deshabilitado por defecto (`WORKER_ENABLED=false`); ver la sección T09 para habilitarlo.
- La cuota de concurrencia Lambda de la cuenta es 10: no hay concurrencia reservada.
- Serverless v3 avisa que `nodejs22.x` no está en su lista de runtimes; empaqueta igual.

## Cómo probarlo

Local: en `backend/`, completar `.env` desde `.env.example` y ejecutar `npm run dev`.

Despliegue:

1. En `infra/bootstrap`: `terraform init` y `terraform apply` para crear el bucket de estado.
2. En `infra`: copiar `backend.hcl.example` a `backend.hcl` y `terraform.tfvars.example` a `terraform.tfvars`.
3. `terraform init -backend-config=backend.hcl`, `terraform plan -out=hif.tfplan`, revisar y `terraform apply hif.tfplan`.
4. Confirmar la suscripción de correo de SNS y cargar las llaves con `aws ssm put-parameter --overwrite --type SecureString --key-id alias/hif-dev-data`, sin dejarlas en el historial del shell.
5. En `backend/`: `npm run deploy`.
6. En `infra`: poner `connect_backend = true` y repetir `plan` y `apply`.
7. Subir el frontend compilado y `data/` al bucket web e invalidar la distribución.

## T29: Lambda de extracción de documentos del caso (rama feat/document-extractor)

- Hecho: Lambda `documentExtractor` (`backend/src/handlers/documentExtractor.ts`), servicio `process-case-document`, configuración `config/document-extractor.ts`, métodos `markProcessing`, `complete` y `fail` en el repositorio, almacén de objetos `document-object-store` y Terraform (cola de eventos con cola de errores, notificación del bucket, rol, política y log group). Concepto: [decisions/case-document-extractor](../../knowledge/decisions/case-document-extractor.md).
- Falta: `terraform apply` y `serverless deploy` (no se ejecutaron), habilitar con `EXTRACTOR_ENABLED=true` y probar subiendo un PDF, un Word y un escaneado.
- Claves nuevas para `.env` y `backend/.env.example` (no pude tocarlas): `EXTRACTOR_ENABLED` (por ejemplo `true`). `DOCUMENT_EXTRACTOR_TIMEOUT_SECONDS` y `DOCUMENT_EXTRACTION_MAX_RECEIVES` solo cuentan para `infraSource=local`, con valores por defecto.
- Antes de aplicar: `terraform plan` debe mostrar solo recursos nuevos (colas, política, notificación del bucket, rol, política del rol, log group y parámetros SSM) y ningún cambio en la notificación existente, porque no había otra.
- Probar: `npm test` en `backend/` (pruebas sin red) y `serverless package --param=infraSource=local`.

## B1: veredicto del documento al terminar la extracción (rama feat/document-verdict)

- Hecho: `build-document-review.ts` traduce `reviewCaseDocuments` a `document_review`; la Lambda de extracción lo guarda como `review` en la misma actualización que pasa a `ready`. El terreno sale de `case-file-demo.json` y los datos publicados. Concepto: [decisions/document-verdict](../../knowledge/decisions/document-verdict.md).
- Falta: `terraform apply` (nueva sentencia `ReadPublishedDataForReview` en el rol del extractor) y `serverless deploy` (el extractor recibe `PUBLISHED_DATA_BUCKET_NAME` y `PUBLISHED_DATA_PREFIX`); no se ejecutaron.
- Pendiente de decisión: `step_ids` queda vacío porque la config no vincula tipo de documento con pasos. Con la checklist actual un CIP real da `meets_with_observations`, porque varios puntos no tienen revisión automática.
- Probar: `npm test` en `backend/` (`test/case-documents/document-verdict.test.ts`, sin red).
