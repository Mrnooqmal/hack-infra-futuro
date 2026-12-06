---
type: decision
title: "Retiro, reemplazo y versiones de los documentos del caso"
description: "Un documento se puede retirar o reemplazar por una versión nueva, con historial, y la ficha se recalcula solo con los documentos vigentes."
tags: [documentos, versiones, ficha, ruta, cola]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T15:00:00-03:00"
---

# Retiro, reemplazo y versiones de los documentos del caso

- Decisión (issue B4 #154): el encargado puede retirar un documento del expediente o reemplazarlo por una versión nueva. Los documentos no se editan: cada versión es un documento nuevo, y la ficha se recalcula con los vigentes.
- Fecha: 2026-12-06. Pendiente del visto bueno del orquestador, que aprueba el cambio de contrato en el PR.

## Modelo

- Cada versión tiene su `document_id` y su `source_id`. `series_id` es el `document_id` de la primera versión, `version` parte en 1 y `replaces_document_id` apunta a la anterior.
- Vigente es todo documento sin `retired_at`. Retirar es un borrado lógico con `retired_reason` `removed` (una persona) o `replaced` (la versión nueva quedó `ready`, con `replaced_by`).
- Los documentos guardados antes de este cambio no traen los campos nuevos: el repositorio los normaliza al leer (`series_id` igual a `document_id`, `version` 1).
- Un reemplazo no cuenta contra el máximo por campamento y la versión anterior sigue vigente hasta que la nueva queda `ready`. Si la nueva falla, nada cambia.

## La ficha es función de la ficha base y de los documentos vigentes

- `status_note.previous_status` guarda el estado del paso antes de que un documento lo fijara. Un paso fijado por un documento (`origin` `document_review`, o `risk_rule` con `document_id`) se reconstruye siempre desde ese estado base y se le aplica el mejor veredicto vigente. Si ya no hay documento vigente que lo respalde, queda restaurado: estado base, sin nota (o la nota de la regla de riesgo y `at_risk`).
- Las fichas anteriores a este cambio no traen `previous_status`; si su documento sigue vigente se conserva el estado actual del paso, para no bajarlo sin que cambie ningún documento; si el documento se retiró, el paso vuelve a `unknown`.
- Los pasos con `origin` `person` no se tocan, ni sus fuentes: si una persona modificó un paso que antes fijó un documento y luego ese documento se retira, la ficha puede seguir citando su fuente. Es intencional, porque la decisión de la persona no la deshace un cambio de documentos.
- Las fuentes `uploaded_document` de documentos retirados se quitan de `sources` salvo que alguna parte de la ficha las siga citando. El briefing se reconstruye sin ellas.
- El cálculo no depende del orden ni de cuántas veces corra; si no hay cambios no se escribe y `revision` no sube.

## Por qué una cola y no un recálculo en la API

- Recalcular la ficha exige leer y escribir el objeto de la ficha en S3 y consultar el índice de fichas. La API tiene permisos mínimos sobre las fichas y el extractor ya los tiene. En vez de ampliar el rol de la API, `DELETE` retira el documento y publica `{"type":"documents_changed","settlement_id":"..."}` en la cola de eventos de documentos; la Lambda extractora lo distingue de los eventos de S3 y llama a `updateReport`.
- Si el recálculo falla, el mensaje vuelve a la cola y se reintenta. La respuesta de la API no espera a la ficha; el frontend la vuelve a leer.
- La política del rol de la API gana `dynamodb:GetItem` y `dynamodb:UpdateItem` sobre la tabla de documentos y `sqs:SendMessage` sobre la cola de eventos de documentos. La cola usa cifrado administrado por SQS, así que no hace falta permiso de KMS adicional.

## Reglas de borde

- Retirar una versión mientras otra versión está en curso la retira como `removed`; la versión en curso, si termina `ready`, queda vigente y la serie reaparece. Es el comportamiento esperado: el usuario retiró una versión, no la serie.
- `DELETE` publica el aviso de cambio también cuando el documento ya estaba retirado. El refresco de la ficha es idempotente, y así un reintento tras una falla de la cola no deja la ficha citando un documento retirado.
- Al restaurar un paso se pierde la nota anterior, si la había. Hoy el agente no crea notas de paso, así que no se pierde nada; si eso cambia, habrá que guardar también la nota previa.

## Pendientes

- Retención y borrado físico: el retiro no borra los objetos de S3 (original y texto limpio); quedan para auditoría. Falta definir la política de retención y el borrado efectivo (Ley 21.719).
- Carrera de dos reemplazos simultáneos: la validación de "ya hay una versión en curso" lee y luego escribe sin condición atómica. Dos solicitudes casi simultáneas pueden crear dos versiones hermanas del mismo documento; la primera en quedar `ready` retira al anterior y la segunda lo encuentra ya retirado. Se acepta para la demo.
- Botón de retirar y de reemplazar en el frontend: lo implementa Alonso con el contrato de [CONTRACTS/README](../../docs/CONTRACTS/README.md).

## Relaciones

- Extiende [decisions/case-documents-api](case-documents-api.md), [decisions/document-verdict-report-refresh](document-verdict-report-refresh.md) y [decisions/report-step-updates](report-step-updates.md).
