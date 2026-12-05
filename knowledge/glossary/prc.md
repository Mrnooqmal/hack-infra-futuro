---
type: term
title: "PRC"
description: "Plan regulador comunal: define por zona los usos permitidos y prohibidos y, en su ordenanza, la densidad."
tags: [prc, plan-regulador, uso-de-suelo]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# PRC

Plan regulador comunal. Divide la comuna en zonas con usos permitidos y prohibidos. La densidad máxima de cada zona está en su ordenanza. En los contratos, `prc_zone` guarda `residential_allowed` y `max_density_hab_ha` cuando se extraiga de la ordenanza.

## Relaciones

- El de la demo es [data/prc-vina](../data/prc-vina.md).
- Si la zona de un terreno fiscal no permite uso residencial, el terreno requiere [glossary/habilitacion-normativa](habilitacion-normativa.md).
