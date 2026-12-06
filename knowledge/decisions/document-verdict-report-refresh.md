---
type: decision
title: "La ficha se actualiza al quedar listo el veredicto de un documento"
description: "La Lambda de extracción vincula cada checklist con pasos de la ruta y, al dejar el documento listo, actualiza la última ficha terminada del campamento por código."
tags: [documentos, veredicto, ficha, lambda, ruta]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T13:30:00-03:00"
---

# La ficha se actualiza al quedar listo el veredicto de un documento

- Decisión (issue B2 #120): el veredicto de B1 deja de quedarse en el registro del documento. Al terminar la extracción, la misma Lambda actualiza el paso de la ficha del campamento con `updateReportFromDocuments` (G2), sin llamar al modelo y sin rehacer la ficha.
- Fecha: 2026-12-06. Pendiente del visto bueno del orquestador de la etapa.

## Vínculo entre documento y paso

- Cada checklist de `config/document-checklists.json` declara `step_keys`, las claves de pasos de `config/procedure-templates.json` que su documento respalda. `build-document-review.ts` los copia a `review.step_ids`; sin checklist identificada, `step_ids` queda vacío.
- Vínculos iniciales: CIP con `confirm_residential_use` y `confirm_current_land_use`; Bienes Nacionales con `confirm_fiscal_ownership`; dominio vigente con `confirm_fiscal_ownership` y `title_study`; factibilidad sanitaria con `sanitary_feasibility`; permiso de edificación con `building_permit` y `stay_building_permit`.
- Bienes Nacionales no respalda `request_serviu_transfer`: ese paso exige además a la SEREMI de Vivienda, que ningún documento cargado acredita. Los vínculos de dominio vigente y permiso de edificación necesitan el visto bueno de quien lleva la capa legal.
- Un paso solo cambia si existe en la ruta de la ficha; un vínculo a un paso ausente de esa ruta no hace nada. Una prueba verifica que toda clave exista en las plantillas.

## Disparo

- Después de procesar un mensaje, si el documento quedó `ready` (o ya lo estaba), el manejador llama a `updateReport(settlementId)`. Si el documento queda `failed` o no existe, no hay nada que aplicar.
- Si la actualización falla, el mensaje vuelve a la cola. En la reentrega el documento ya está `ready`, se omite la extracción y se reintenta solo la actualización. Es idempotente: se recalcula sobre todos los veredictos y no escribe si nada cambia.
- Si el campamento no tiene ficha terminada, el resultado es `no_report` y no se escribe nada; la ficha que se genere después aplica los veredictos existentes (G2).

## Permisos y configuración

- El rol de la Lambda gana `dynamodb:Query` sobre el índice de fichas por campamento y `s3:GetObject` y `s3:PutObject` sobre el prefijo de fichas. La llave de datos ya cubría S3 y DynamoDB.
- La Lambda recibe `REPORTS_SETTLEMENT_INDEX_NAME` y `REPORTS_QUERY_PAGE_SIZE`; el resto sale de las variables comunes de la API. Sin `s3:ListBucket`, un objeto inexistente responde acceso denegado; solo ocurre si el registro dice `done` pero falta el archivo.

## Relaciones

- Extiende [decisions/document-verdict](document-verdict.md) y [decisions/report-step-updates](report-step-updates.md).
