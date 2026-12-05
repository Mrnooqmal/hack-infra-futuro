---
type: data-source
title: "SII Mapas vía Croma"
description: "Destino SII de cada rol fiscal, consultado a través de Croma, para saber si el terreno es eriazo."
tags: [sii, eriazo, croma]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# SII Mapas vía Croma

- Qué trae: el destino SII de cada rol.
- Estado: 76 de 96 inmuebles fiscales urbanos de Viña y Valparaíso consultados, todos encontrados en SII. 15 eriazos cerca de campamentos: 5 en Viña y 10 en Valparaíso. Los 20 restantes (los más lejanos de Valparaíso) se consultan el domingo (T16). Resultados en `data/processed/terrenos_sii.json` y caché en `data/cache/`.
- Límites conocidos: SII trae superficie 0 para los terrenos fiscales, por lo que la superficie se calcula desde el polígono de [data/bienes-nacionales](bienes-nacionales.md).

## Relaciones

- Se consulta mediante [data/croma](croma.md), con su caché.
- Define si un terreno es [glossary/sitio-eriazo](../glossary/sitio-eriazo.md).
- Los scripts que hicieron estas consultas se portan según [decisions/python-port](../decisions/python-port.md).
