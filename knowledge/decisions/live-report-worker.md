---
type: decision
title: "Ficha en vivo: API, cola y worker"
description: "Cómo la API crea trabajos de ficha de forma idempotente y cómo el worker los ejecuta, guarda el agent-run en cada cambio y arma la ficha con la evaluación."
tags: [api, worker, sqs, dynamodb, idempotencia, agente]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T03:30:00-03:00"
---

# Ficha en vivo: API, cola y worker

- Decisión: T09. La API crea el trabajo y responde 202; el worker corre el agente de expediente y deja la ficha y el registro del agente en S3.
- Fecha: 2026-12-06. Pendiente del visto bueno del orquestador.

## Idempotencia

- El id del trabajo sale del hash de la llave `Idempotency-Key` (`report-<24 hex>`). El trabajo se crea con una sola escritura condicional (`attribute_not_exists(id)`), sin transacciones ni un segundo ítem.
- El ítem guarda el hash del cuerpo (`settlement_id` y `land_id`, con `land_id` ausente igual a `null`). La misma llave con el mismo cuerpo devuelve el mismo trabajo sin volver a encolar; con otro cuerpo, 409.
- Si el encolado falla, el trabajo queda `failed` con el error del contrato y la llave sigue ocupada: repetir la solicitud devuelve ese trabajo fallido, y reintentar exige una llave nueva.

## Documentos legales en la nube

- El agente en Lambda lee la ordenanza del PRC de Viña del Mar, la LGUC, la OGUC y el DL 1.939 desde el bucket web, en `data/documents/<slug>.md`, con el mismo lector que usa en local (`createDocumentReaderFrom`) y un cargador sobre S3.
- La lista de documentos disponibles sale de `config/legal-documents.json`, empaquetado en la Lambda. El permiso de lectura del worker sobre `data/*` ya cubre esa carpeta, así que no hay cambios de Terraform.
- `npm run publish:data` sube `data/documents/*.md` con `text/markdown`. Los textos son normas públicas y quedan servidos por CloudFront junto con el resto de `data/`.

## Estados del worker

- `pending` a `running` con una actualización condicional que solo acepta `pending`, o `running` con `updated_at` más viejo que `REPORT_RUN_STALE_SECONDS` (un worker caído). Un mensaje repetido de un trabajo terminado, o en curso y reciente, se ignora.
- `running` a `done` o `failed`, también condicional. Un error antes de tomar el trabajo (por ejemplo, DynamoDB caído) devuelve el mensaje a la cola para reintento; un error después de tomarlo marca `failed` y no se reintenta, porque repetir el agente repite el gasto.
- El agente corre contra un plazo: el tiempo restante de la Lambda menos un margen. Si no termina, el trabajo queda `failed` con `report_timeout`.
- Si el agente termina `failed` o `stopped_by_limit`, la ficha se entrega igual (`done`) con la evaluación del motor, sin capa legal ni borradores, la ruta con todos los pasos en `unknown` y el faltante en `missing_data`.

- Mensaje que llega mientras el trabajo corre (`running` reciente): vuelve a la cola por `batchItemFailures` y reaparece tras la visibilidad de la cola. Se descarta al llegar a `REPORT_BUSY_MAX_RECEIVES` recepciones (`ApproximateReceiveCount`) para no terminar en la DLQ; `queue_max_receive_count` debe ser mayor que ese valor.
- Si `markDone` o `markFailed` devuelven false (otro actor cambió el estado), se registra `report_job_state_conflict` y no se registra `report_job_done`.
- Riesgo conocido del plazo: `withDeadline` solo abandona la espera; no cancela al agente porque `runCaseFileAgent` no recibe `AbortSignal`. Tras el plazo el worker marca `failed`, cierra el escritor del registro (no se guardan más cambios) y la Lambda termina, pero el agente puede haber gastado hasta el tope `AGENT_*`. Cancelar de verdad exige pasar un `AbortSignal` al agente (T07).

## Lectura y reintento desde la API

- `GET /api/reports/{settlementId}` presenta como `failed` con `report_timeout` (sin guardar) un trabajo `running` cuyo `updated_at` es más viejo que `REPORT_RUN_STALE_SECONDS` más `REPORT_STALE_MARGIN_SECONDS`.
- Repetir `POST` con la misma llave sobre un trabajo `pending` más viejo que `REPORT_PENDING_REQUEUE_SECONDS` lo reencola una sola vez: una escritura condicional sobre `updated_at` decide quién reencola. Cubre la caída de la API entre crear y encolar.

## Integridad de la ficha

- Los `source_ids` que no existen en las fuentes disponibles se quitan de resumen, criterios, capa legal, ruta y borradores. Los elementos que quedan sin fuente se omiten y un paso `met` o `at_risk` sin evidencia pasa a `unknown`; cada caso queda en `missing_data`. Antes de guardar se verifica que toda fuente citada exista en `sources`; si no, el trabajo falla con `report_integrity_failed`.

## Supuestos y acoplamientos

- Se asume que los terrenos del universo de la demo son fiscales (vienen de Bienes Nacionales), por eso las plantillas de traslado son `fiscal_residential` y `fiscal_non_residential`. Si el `land_id` no está entre los candidatos de la evaluación, no hay ruta.
- El worker importa `buildProcedureRoute` y `procedureSources` desde `backend/pipeline/src/sources/procedure-templates.ts`, y por eso `backend/tsconfig.json` activa `allowImportingTsExtensions`. Alternativa: mover las plantillas y sus funciones a un paquete compartido del workspace (por ejemplo, junto a `shared/contracts`) y que backend y pipeline lo importen.

## Datos y archivos

- El worker lee los datos publicados (`settlements.geojson`, `lands.geojson`, `evaluations.json`, `sources.json`) desde S3 con un prefijo configurable, a través del puerto `CaseDataSource`. Se eligió S3 y no empaquetarlos en la Lambda para que publicar datos no exija desplegar; pesan unos 1,6 MB en total.
- La plantilla de ruta se elige por código: radicación según el dominio del campamento (`stay_fiscal` o `stay_unknown_ownership`), traslado según si el candidato tiene el bloqueo `residential_not_allowed`. Sin terreno o con información insuficiente no hay ruta.
- Ficha: `reports/<report_id>.json`. Registro del agente: `reports/agent-runs/<run_id>.json`, con `run_id` = `run-<report_id>`. Va bajo el prefijo `reports/` para que los roles existentes ya tengan acceso.
- El registro se guarda completo en cada cambio, en orden y validado con Ajv. El `agent_run_id` del trabajo se fija al pasar a `running`, así la web puede consultar `GET /api/agent-runs/{id}` desde el inicio; responde 404 hasta que se guarda el primer paso.

## Relaciones

- Implementa [decisions/case-file-agent](case-file-agent.md) y el despliegue de [decisions/serverless-backend](serverless-backend.md).
