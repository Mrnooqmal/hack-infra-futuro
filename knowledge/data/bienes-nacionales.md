---
type: data-source
title: "Inmuebles fiscales de Bienes Nacionales"
description: "Terrenos fiscales de la región con rol y polígono, obtenidos por WFS."
tags: [bienes-nacionales, terrenos-fiscales, wfs]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Inmuebles fiscales de Bienes Nacionales

- Qué trae: inmuebles fiscales por WFS (GeoJSON), con rol y polígono.
- Estado: descargado. 461 inmuebles en la región, 377 urbanos.
- Límites conocidos: hay filas duplicadas (el rol 3110-5 aparece tres veces). El pipeline deduplica por rol.
- Superficie: se calcula desde el polígono, porque SII trae 0 para los fiscales.

## Relaciones

- Cada rol se consulta en [data/sii-mapas](sii-mapas.md) para saber si es [glossary/sitio-eriazo](../glossary/sitio-eriazo.md).
- Sus polígonos determinan la propiedad fiscal de los campamentos de [data/minvu-settlements-2022](minvu-settlements-2022.md).
- Su contrato es `docs/CONTRACTS/land.schema.json`.
