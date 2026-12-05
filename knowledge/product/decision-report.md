---
type: concept
title: "Ficha de decisión"
description: "Contenido de la ficha que respalda la decisión sobre un campamento y su terreno."
tags: [ficha, capa-legal, ruta-de-tramites]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Ficha de decisión

- Resumen: recomendación (radicar o trasladar), terreno sugerido y por qué.
- Criterios: cada uno con su valor, peso y fuente.
- Capa legal: dictámenes de Contraloría que afectan al terreno o a su zona, fallos relacionados (por ejemplo de desalojo) y normas de Ley Chile aplicables, con cita.
- Ruta de trámites: plantilla fija por tipo de caso, no generada por la IA. Casos iniciales: fiscal con uso residencial permitido, fiscal sin uso residencial (requiere habilitación normativa), radicación en suelo fiscal, radicación en suelo de propiedad desconocida. Cada paso cita su artículo de la LGUC, la OGUC u otra ley, con el texto obtenido desde Ley Chile vía Croma.
- Lo que no sabemos: datos faltantes declarados explícitamente.

## Relaciones

- Es el último paso del [product/flow](flow.md).
- La capa legal y los textos de normas salen de [data/croma](../data/croma.md).
- Los términos de la ruta de trámites están en [glossary/habilitacion-normativa](../glossary/habilitacion-normativa.md), [glossary/oguc-lguc](../glossary/oguc-lguc.md) y [glossary/radicacion](../glossary/radicacion.md).
- Que la ruta sea plantilla y no texto de la IA aplica [product/principles](principles.md).
- Su contrato es `docs/CONTRACTS/report.schema.json`.
