---
type: decision
title: "Confirmación de un paso por una persona en el backend"
description: "El endpoint guarda el registro de la confirmación en S3 y actualiza la ficha con escritura condicional; las fichas nuevas reaplican la última confirmación de cada paso."
tags: [ficha, ruta, confirmacion, api, s3]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T12:00:00-03:00"
---

# Confirmación de un paso por una persona en el backend

- Decisión (issue B3 #153): `POST /api/reports/{settlementId}/steps/{stepId}/confirmations` con `Idempotency-Key`, según el contrato de [CONTRACTS/README](../../docs/CONTRACTS/README.md), sección "Confirmación de un paso por una persona".
- Fecha: 2026-12-06. Pendiente del visto bueno del orquestador de la etapa.

## Flujo

- Busca el último trabajo terminado del campamento y lee su ficha con el almacén versionado de [decisions/report-step-updates](report-step-updates.md). Sin ficha terminada responde 404 `report_not_found`; con un `stepId` que la ruta no tiene, 404 `step_not_found`.
- `report_revision` distinto de la revisión vigente responde 409 `report_changed`. Si no se envía y la escritura condicional choca, se reintenta hasta `STEP_UPDATE_MAX_ATTEMPTS`; si se envió, el choque responde `report_changed` de inmediato.
- `confirm` sobre un paso fijado por la regla de riesgo responde 409 `risk_locked`; `reject` se permite.
- `confirm` deja el paso `met` y `reject` lo deja `missing`. La nota del paso queda con `origin` `person`, un texto con la decisión y el rol, y la fuente `manual:step-confirmation:<id>`, que entra a `sources` con un extracto (decisión, rol, fecha y hash). `evidence_source_ids` no cambia, así que se conserva el documento. Sube `revision` y se recalcula `briefing`.
- El registro `step_confirmation` lleva `content_hash`: SHA-256 del registro sin `id` ni `content_hash`, en JSON canónico RFC 8785 (el mismo `canonicalJson` del acta de decisión).

## Idempotencia

- El `id` sale del hash de la llave. Antes de tocar la ficha se busca el registro: si existe y la solicitud coincide (campamento, paso, decisión, rol y nota), se devuelve igual sin repetir el efecto; si no coincide, 409 `idempotency_key_conflict`.
- El orden es primero la ficha y después el registro. Una caída entre las dos escrituras deja la ficha cambiada sin registro; el reintento con la misma llave vuelve a aplicar el paso y genera un registro con `status_before` ya actualizado. Se acepta por ser una ventana mínima, y no se mitiga con más infraestructura.

## Dónde se guarda

- Un objeto JSON por confirmación en el bucket de artefactos, bajo `<reports>/step-confirmations/<settlement_id>/<id>.json`, escrito solo si no existe (`If-None-Match: *`). No se crea tabla ni parámetro nuevo: el prefijo se arma con el de fichas, igual que `agent-runs/`.
- La API gana `s3:PutObject` sobre el prefijo de fichas (reescribe la ficha y guarda el registro). El worker ya lee ese prefijo y lista el bucket.

## Reaplicación y prioridad

- Una ficha nueva del agente reaplica, por cada paso, la última confirmación (por `confirmed_at`), después de los veredictos de documentos. Un `confirm` guardado no se reaplica si la regla de riesgo fija hoy ese paso; un `reject` sí.
- `applyDocumentVerdicts` no cambia un paso con `origin` `person`, y la regla de riesgo no lo anota. Solo otra confirmación lo cambia.

## Datos personales

- `note` es texto libre `personal`: queda solo en el registro de S3. No va a la ficha, ni al modelo, ni a los logs; los logs llevan ids, decisión, estados y revisión. Tampoco se registra el rol.

## Relaciones

- Extiende [decisions/report-step-updates](report-step-updates.md) y usa el patrón de [decisions/document-verdict-report-refresh](document-verdict-report-refresh.md).
