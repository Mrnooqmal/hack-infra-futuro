---
type: decision
title: "El incendio alto advierte, no bloquea"
description: "Solo el tsunami y la remoción en masa altos bloquean la radicación y descartan candidatos. El incendio alto es mitigable y queda como advertencia."
tags: [riesgo, motor, radicacion, incendio]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-06T01:40:00-03:00"
---

# El incendio alto advierte, no bloquea

- Decisión: un riesgo alto bloquea (`risk_high`) solo si es de tsunami o de remoción en masa. El incendio alto se muestra en la ficha como advertencia con mitigación y descuenta en el criterio `risk`, sin bloquear.
- Fecha: 2026-12-06, decidida por el orquestador a propuesta de P1.
- Motivo: el riesgo de incendio es controlable con obras y manejo (cortafuegos, accesos, hidrantes); el tsunami y la remoción en masa no lo son a escala de un campamento. Con la capa de SERVIU Valparaíso, 48 campamentos quedan con incendio alto (28 en Viña, entre ellos Manuel Bustos, Felipe Camiroaga y Reñaca Alto). Si bloqueara, el motor recomendaría trasladar a todos, en contra de lo que hace el MINVU, que radica y entrega títulos en Viña.
- Configuración: `risk_rules` en `config/rules.json`. La aplica el motor de T05 (P3).
- Inundación: sin capa por ahora (`unknown`); se decide cuando haya datos.

## Relaciones

- Aplica [decisions/stay-before-relocate](stay-before-relocate.md): radicar primero cuando sea posible.
- Usa las capas de [decisions/settlement-layer-rules](settlement-layer-rules.md).
