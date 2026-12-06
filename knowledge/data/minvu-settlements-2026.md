---
type: data-source
title: "Catastro Nacional de Campamentos 2026, MINVU"
description: "Capa CAMPAMENTOS2026 del MINVU en ArcGIS: estado, estrategia y propiedad del suelo de cada campamento."
tags: [minvu, campamentos, catastro, 2026, arcgis]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T04:10:00-03:00"
---

# Catastro Nacional de Campamentos 2026, MINVU

- Qué trae: 1.345 campamentos con folio, nombre, comuna, estado, año de ingreso, hogares (catastro y censo), estrategia (radicación o relocalización) y propiedad del suelo (fiscal, privado, municipal, mixto o sin información). Viña del Mar: 106; Valparaíso: 93.
- Dónde: capa `CAMPAMENTOS2026` de la cuenta `campamentos_minvu` en ArcGIS Online. Se descarga sin geometría (`minvu_catastro_2026` en `config/data-sources.json`). El campo `PROPIETARI` no se descarga: puede traer nombres de personas.
- Uso en el pipeline (reglas del README de contratos): se cruza por folio con el id del catastro 2022. `land_ownership` pasa a `fiscal` si el catastro 2026 dice FISCAL; `policy_status` pasa a `radicacion_in_progress` si la estrategia empieza con RAD. Cualquier otro valor deja `unknown`. Fuente `minvu_catastro:cnc2026-<folio>`.
- Límites: 15 campamentos de 2022 no aparecen en 2026 (por ejemplo Simpson); conservan sus datos de 2022 y su fuente lo dice. Los 43 campamentos nuevos de 2026 no entran porque no tienen polígono en los datos del pipeline.

## Relaciones

- Complementa [data/minvu-settlements-2022](minvu-settlements-2022.md).
- Aplica [decisions/contract-conventions](../decisions/contract-conventions.md).
