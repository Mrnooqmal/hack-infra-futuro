---
type: decision
title: "Monorepo con npm workspaces"
description: "Un solo lockfile en la raíz, el pipeline en backend/pipeline y tipos generados desde los contratos en shared/contracts."
tags: [monorepo, typescript, contratos]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T22:37:58-03:00"
---

# Monorepo con npm workspaces

- Fecha: 2026-12-05, decisión de Benja S en T00.
- Workspaces: shared/contracts, backend/pipeline, backend y frontend. Hay un solo package-lock.json en la raíz y las dependencias se instalan desde ahí.
- El pipeline pasa de packages/pipeline a backend/pipeline, como indican docs/PLAN.md y docs/TASKS.md.
- Los tipos de @hif/contracts se generan con npm run build desde docs/CONTRACTS y el resultado se versiona. No se editan a mano.
- npm test en la raíz valida los ejemplos de los contratos y corre las pruebas del pipeline.

## Relaciones

- Aplica [decisions/typescript-everywhere](typescript-everywhere.md).
- Los esquemas siguen las reglas de [decisions/contract-conventions](contract-conventions.md).
