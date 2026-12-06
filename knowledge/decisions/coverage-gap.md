---
type: decision
title: "Si hay suelo, cuánto cubre y cuánto falta"
description: "El producto no solo propone un terreno: dice qué parte de la demanda cubre el suelo fiscal elegible y cuánto falta."
tags: [cobertura, suelo, motor, pitch]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-05T21:40:00-03:00"
---

# Si hay suelo, cuánto cubre y cuánto falta

- Decisión: para cada campamento, el producto responde si hay suelo fiscal elegible, cuántos hogares cubre y cuántos faltan. Para cada comuna, suma el suelo elegible una sola vez y lo compara con la demanda total.
- Fecha: 2026-12-05, aprobada por el orquestador.
- Motivo: P1 calculó que los 15 terrenos eriazos cercanos a campamentos suman capacidad para unas 370 viviendas, frente a 8.070 hogares en campamentos de Viña del Mar. El mayor de Viña mide 0,85 ha. Aclaración de cifras al 2026-12-06: los 15 eriazos son 5 de Viña y 10 de Valparaíso, y con las viviendas por hectárea de la ordenanza los 5 de Viña suman 573 viviendas (ver [decisions/engine-rules](engine-rules.md)). Con la promesa anterior ("qué terreno puede recibirlas"), la respuesta honesta para casi todos los campamentos sería "ninguno alcanza".
- Valor: el faltante es el dato que necesita el encargado de suelo para justificar comprar o pedir terrenos, y confirma con datos el hallazgo de la Contraloría.
- Regla: sin densidad máxima de la zona no se estima capacidad. Por eso la extracción de densidad desde la ordenanza es crítica.
- Contrato: `coverage` en `docs/CONTRACTS/evaluation.schema.json` y `commune-summary.schema.json`.

## Relaciones

- Ajusta el paso 4 de [product/flow](../product/flow.md) y el resumen de [product/decision-report](../product/decision-report.md).
- Refuerza [problem/comptroller-land-criteria](../problem/comptroller-land-criteria.md): hay suelo, pero no donde está la necesidad ni en la cantidad necesaria.
- La densidad la extrae el agente de [decisions/case-file-agent](case-file-agent.md) desde la ordenanza de [data/prc-vina](../data/prc-vina.md).
- Cálculo de capacidad en [decisions/contract-conventions](contract-conventions.md).
