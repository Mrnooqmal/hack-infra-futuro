---
type: data-source
title: "Riesgo de tsunami SENAPRED"
description: "Capa de riesgo de tsunami de SENAPRED, por ArcGIS."
tags: [senapred, riesgo, tsunami, arcgis]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Riesgo de tsunami SENAPRED

- Qué trae: zonas de riesgo de tsunami, por ArcGIS (GeoJSON).
- Estado: disponible.
- Límites conocidos: cubre solo tsunami. Las capas de riesgo de incendio y remoción en masa están por buscar (V05); si no aparecen, se declaran como dato faltante.

## Relaciones

- Alimenta el riesgo de los campamentos de [data/minvu-settlements-2022](minvu-settlements-2022.md) y de los terrenos de [data/bienes-nacionales](bienes-nacionales.md).
- El riesgo alto es una restricción dura en [product/weighting-and-record](../product/weighting-and-record.md).
