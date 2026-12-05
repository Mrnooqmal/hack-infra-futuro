---
type: term
title: "Radicación"
description: "Que las familias de un campamento se queden donde están, en vez de trasladarse a otro terreno."
tags: [radicacion, campamentos]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Radicación

En el producto, radicar es que las familias del campamento puedan quedarse donde están. Es una de las tres recomendaciones posibles de la evaluación (`stay`, frente a `relocate` e `insufficient_information` en `docs/CONTRACTS/evaluation.schema.json`).

La ruta de trámites tiene dos casos de radicación: en suelo fiscal y en suelo de propiedad desconocida. TECHO evalúa la factibilidad de radicación de un campamento, pero no busca alternativa de suelo ni genera ruta de trámites.

## Relaciones

- Se evalúa antes que el traslado, según [decisions/stay-before-relocate](../decisions/stay-before-relocate.md).
- Aparece como recomendación en la [product/decision-report](../product/decision-report.md).
