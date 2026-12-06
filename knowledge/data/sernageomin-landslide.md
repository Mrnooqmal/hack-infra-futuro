---
type: data-source
title: "Peligro de remociones en masa, SERNAGEOMIN 2005"
description: "Mapa de peligro de remociones en masa de Valparaíso, Viña del Mar y Concón, escala 1:10.000, en ArcGIS."
tags: [sernageomin, riesgo, remocion, arcgis]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T00:40:00-03:00"
---

# Peligro de remociones en masa, SERNAGEOMIN 2005

- Qué trae: 59.891 polígonos con peligro Alto, Moderado a Alto o Moderado (deslizamientos, flujos de barro y detritos, reptación, caída de rocas). Informe registrado IR-05-29, SERNAGEOMIN 2005, escala 1:10.000.
- Dónde: capa `REMOCIONES_EN_MASA_SNGM_2005_IR_05_29` en ArcGIS Online. Se descarga en páginas de 2.000 (`sernageomin_landslide_valparaiso` en `config/data-sources.json`).
- Estado: integrada en T03 y T04 (V05). Fuente `web:sernageomin-remociones-2005`.
- Límites conocidos: es de 2005. Su área de estudio cubre Viña del Mar y Concón pero no la ciudad de Valparaíso, donde el riesgo queda `unknown`. Dentro del área, un sitio sin polígono de peligro queda `low`, no `none`.

## Relaciones

- Alimenta el riesgo `landslide` de [data/minvu-settlements-2022](minvu-settlements-2022.md) y de [data/bienes-nacionales](bienes-nacionales.md), con las reglas de [decisions/settlement-layer-rules](../decisions/settlement-layer-rules.md).
