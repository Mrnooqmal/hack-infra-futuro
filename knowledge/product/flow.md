---
type: concept
title: "Flujo del producto"
description: "Pasos desde elegir un campamento hasta la ficha de decisión, evaluando primero si las familias pueden quedarse."
tags: [flujo, radicacion, traslado, ranking]
status: draft
sources:
  - resource: "https://www.minvu.gob.cl/noticia/tras-dos-decadas-minvu-inicia-proceso-de-entrega-de-titulos-de-dominio-a-familias-de-campamentos-historicos-de-vina-del-mar/"
    title: "MINVU, títulos de dominio en campamentos de Viña del Mar"
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Flujo del producto

1. Seleccionar un campamento.
2. ¿Puede quedarse? Evaluar el suelo del propio campamento: zona del plan regulador, riesgos, propiedad (fiscal, SERVIU, privada) y fallos de desalojo vigentes. Si puede, recomendar radicación. Esto calza con la política actual: en julio de 2026 el MINVU empezó a entregar títulos de dominio a familias de campamentos históricos de Viña del Mar.
3. Si no puede quedarse, buscar terrenos fiscales cercanos, verificados uno a uno: eriazo según SII por rol, uso residencial permitido, fuera de zonas de riesgo, superficie suficiente para el número de hogares y servicios cercanos.
4. Rankear los terrenos con criterios explícitos y ponderados, visibles para el usuario, y mostrar cuántos hogares cubren y cuántos faltan.
5. Generar la ficha de decisión del terreno elegido, con capa legal, ruta de trámites revisada paso a paso y borradores, preparados por el agente de expediente.

## Relaciones

- El orden del paso 2 antes del 3 es la decisión [decisions/stay-before-relocate](../decisions/stay-before-relocate.md). Ver también [glossary/radicacion](../glossary/radicacion.md).
- El paso 3 usa [glossary/sitio-eriazo](../glossary/sitio-eriazo.md) desde [data/sii-mapas](../data/sii-mapas.md), el uso residencial desde [data/prc-vina](../data/prc-vina.md) y el riesgo desde [data/senapred](../data/senapred.md).
- Los pesos del paso 4 se pueden ajustar en [product/weighting-and-record](weighting-and-record.md).
- La cobertura del paso 4 sigue [decisions/coverage-gap](../decisions/coverage-gap.md).
- El paso 5 lo ejecuta el agente de [decisions/case-file-agent](../decisions/case-file-agent.md) y produce la [product/decision-report](decision-report.md).
