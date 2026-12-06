---
type: data-source
title: "Riesgo de incendios urbano forestales, SERVIU Valparaíso"
description: "Zonificación de riesgo de incendio para el Área Metropolitana de Valparaíso, publicada por SERVIU Valparaíso en ArcGIS."
tags: [serviu, riesgo, incendio, arcgis]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T00:40:00-03:00"
---

# Riesgo de incendios urbano forestales, SERVIU Valparaíso

- Qué trae: tres zonas (BAJO, MEDIO, ALTO) para el Área Metropolitana de Valparaíso, hechas con la metodología "Determinación del riesgo frente a incendios forestales en la Región de Valparaíso" (CONAF, 2022): interfaz urbano forestal, pendiente, vegetación, red vial, servicios y campamentos.
- Dónde: capa `Riesgo_Incendios_AMV` del usuario SERVIU5_ADMIN en ArcGIS Online; visor oficial en minvu.maps.arcgis.com. La descarga está en `config/data-sources.json` (`serviu_wildfire_risk_amv`).
- Estado: integrada en T03 y T04 (V05). Fuente `web:serviu-riesgo-incendios-amv`.
- Límites conocidos: no trae fecha de elaboración ni escala en sus metadatos. Es una zonificación de riesgo, no el perímetro de incendios pasados.

## Relaciones

- Alimenta el riesgo `wildfire` de [data/minvu-settlements-2022](minvu-settlements-2022.md) y de [data/bienes-nacionales](bienes-nacionales.md), con las reglas de [decisions/settlement-layer-rules](../decisions/settlement-layer-rules.md).
- El nivel `high` es hoy restricción dura en [product/weighting-and-record](../product/weighting-and-record.md): pendiente decidir si bloquea o advierte.
