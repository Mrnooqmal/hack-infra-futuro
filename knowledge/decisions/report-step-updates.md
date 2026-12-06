---
type: decision
title: "La vista previa de la ficha y el estado de cada paso los calcula el código"
description: "La ficha trae un resumen (briefing) armado por código y el veredicto de un documento actualiza el paso sin volver a correr el agente."
tags: [agente, ruta, documentos, ficha, frontend]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T12:30:00-03:00"
---

# La vista previa de la ficha y el estado de cada paso los calcula el código

- Decisión (issues G1 #121 y G2 #122): la ficha agrega `briefing` (avance por estado y líneas de cobertura, cumplido, con observaciones, pendiente y siguiente acción, cada una con sus fuentes), `step_id` y `status_note` por paso, `revision` y `updated_at`. Ver la sección "Vista previa y actualización de pasos" del README de contratos.
- El veredicto del documento (`case_document.review`, O1) se aplica a los pasos de su `step_ids` con una función pura: `meets` deja el paso `met`, `meets_with_observations` lo deja `at_risk` y nombra lo que falta, `does_not_meet` lo deja `missing`; ninguno de los dos baja un paso que ya estaba `met`, que se mantiene y registra la observación en `status_note`, y `unidentified` no cambia nada. Un paso fijado por la regla de riesgo ([decisions/route-risk-rule](route-risk-rule.md)) no sube de `at_risk`.
- Se recalcula sobre todos los veredictos del caso, así que repetir un evento o recibirlos en otro orden da la misma ficha. Si nada cambia, no se escribe.
- La escritura en S3 es condicional (`If-Match` con el ETag leído). Si otro proceso cambió la ficha en medio, se vuelve a leer y se reintenta hasta `STEP_UPDATE_MAX_ATTEMPTS`; nunca se sobrescribe a ciegas. Cada cambio deja el evento `report_step_updated` en los logs.
- El worker aplica los veredictos existentes antes de guardar una ficha nueva y, tras marcar el trabajo `done`, aplica los que llegaron mientras corría el agente.
- G6 (#143): la línea de pendientes nombra, por paso, el documento que lo respalda según `expected_documents`, y la siguiente acción dice qué subir. Si el paso no tiene documento esperado (por ejemplo, la transferencia al SERVIU), la siguiente acción pide lo que indica `missing_data` para ese paso. El frontend puede armar la lista estructurada con `step_orders` y `expected_documents`, sin cambio de contrato.
- Punto de entrada para el disparo de B2: `updateReportFromDocuments(settlementId, deps)` en `backend/src/services/report-updates/`.
- Motivo: el usuario pidió que el paso se actualice sin rehacer la ficha y que la primera pestaña muestre lo más importante resumido. Hacerlo por código evita gastar en el modelo, da el mismo resultado en el pipeline y en el worker, y cada línea queda citada.
- Fecha: 2026-12-06. Cambio de contrato pendiente de revisión del orquestador de la etapa.

## Relaciones

- Extiende [decisions/case-file-agent](case-file-agent.md), [decisions/route-risk-rule](route-risk-rule.md) y [decisions/live-report-worker](live-report-worker.md).
