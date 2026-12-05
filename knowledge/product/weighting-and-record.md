---
type: concept
title: "Ponderación y acta de decisión"
description: "Módulo bonus para ajustar los pesos de los criterios y dejar registro de con qué pesos se decidió."
tags: [ponderacion, acta, robustez, bonus]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Ponderación y acta de decisión

Idea conversada con un mentor: que quien decide pueda ajustar la importancia de cada criterio según su realidad, sin perder trazabilidad.

- Pesos ajustables: deslizadores para distancia, capacidad, riesgo, servicios y situación legal. El ranking se recalcula al instante en el navegador, con los puntajes normalizados que ya trae `evaluations.json`. No requiere backend.
- Perfiles predefinidos: criterio base, SERVIU, municipio y comité, en `config/rules.json`. Sirven para mostrar que actores distintos pueden llegar a rankings distintos y discutirlo con datos.
- Restricciones duras no ponderables: riesgo alto, uso no residencial y terreno no eriazo. Ningún peso las compensa.
- Robustez: el navegador simula cientos de variaciones pequeñas de los pesos y muestra qué tan seguido el mejor candidato sigue primero ("estable en el 82% de los escenarios"). Si la recomendación cambia con cualquier ajuste menor, se advierte.
- Acta de decisión: al elegir, se genera un registro con los pesos usados, si se apartan del criterio base, el ranking completo, la robustez, las fuentes, el rol de quien decide (sin nombre) y un hash del contenido. Se descarga como JSON o PDF.

Por qué suma: responde directo al hallazgo de la Contraloría. No basta con tener criterios: hay que poder mostrar después con qué criterios y pesos se decidió. Además evita que los pesos se usen para justificar una decisión ya tomada, porque queda registrado cuándo se apartaron del criterio base y qué tan frágil era el resultado.

Se implementa solo cuando la ficha funcione de punta a punta (hito 2).

## Relaciones

- Responde a [problem/comptroller-land-criteria](../problem/comptroller-land-criteria.md).
- Ajusta el paso 4 del [product/flow](flow.md) y se apoya en la [product/decision-report](decision-report.md), que debe funcionar antes.
- La restricción de terreno no eriazo usa [glossary/sitio-eriazo](../glossary/sitio-eriazo.md).
- Su contrato es `docs/CONTRACTS/decision.schema.json`.
