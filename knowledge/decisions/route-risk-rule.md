---
type: decision
title: "El riesgo del terreno fija el estado del paso de riesgo por código"
description: "Con riesgo medio o alto de tsunami, remoción o incendio, el paso de riesgo de la ruta queda at_risk por regla, no por el modelo."
tags: [agente, ruta, riesgo, motor]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-06T06:35:00-03:00"
---

# El riesgo del terreno fija el estado del paso de riesgo por código

- Decisión: `risk_rule` en `config/procedure-templates.json`. Si el terreno (o el campamento, cuando no hay terreno) tiene riesgo medio o alto de un tipo que evalúa el motor (`risk_rules` de `config/rules.json`: tsunami, remoción en masa, incendio), el paso `check_risk_area` queda `at_risk`; si la plantilla no lo tiene, el permiso de edificación. Cita las fuentes del riesgo.
- El modelo ve ese paso con `system_status` y no puede cambiarlo; solo puede sumar evidencia.
- Fecha: 2026-12-06, aprobada por el usuario al mergear el PR #101.
- Motivo: con la misma evidencia el modelo alternaba entre `at_risk` y `unknown`. Una regla determinista da el mismo resultado en el pipeline y en el worker.
- Límite: la inundación no entra porque el motor no la evalúa. Las fuentes de incendio son de SERVIU y las de remoción de Sernageomin; SENAPRED aporta solo tsunami.

## Relaciones

- Extiende [decisions/case-file-agent](case-file-agent.md) y [decisions/wildfire-warning](wildfire-warning.md).
