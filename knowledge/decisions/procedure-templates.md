---
type: decision
title: "Plantillas de ruta de trámites"
description: "Las rutas de trámites de los cuatro casos viven en config/procedure-templates.json, con sus artículos de Ley Chile como fuentes."
tags: [ruta, tramites, ley-chile, agente]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-06T01:40:00-03:00"
---

# Plantillas de ruta de trámites

- Decisión: las rutas de los cuatro casos (`fiscal_residential`, `fiscal_non_residential`, `stay_fiscal`, `stay_unknown_ownership`) se definen en `config/procedure-templates.json`. Cada paso lleva su `requirement`, y las fuentes `ley_chile` van en el mismo archivo, como en `config/prc-density.json`.
- Fecha: 2026-12-06, T08 (P2), aprobada por el orquestador.
- Reglas: `legal_basis_status`, `legal_term_status`, `legal_basis_search` y `legal_articles` existen solo en la configuración, no en el contrato. Un paso con base legal pendiente va con `legal_basis_source_ids` vacío. `legal_term_days: null` en un paso pendiente significa plazo no verificado, no "sin plazo legal". `legal_basis_search` es una hipótesis de búsqueda, nunca una cita.
- Hallazgo: Croma no indexa la LGUC, la OGUC ni el DL 1.939. Los pasos que dependen de ellas quedan con base legal pendiente hasta obtener el texto por otra vía.

## Relaciones

- La usa el agente de [decisions/case-file-agent](case-file-agent.md) para revisar cada paso.
