---
type: decision
title: "TypeScript en todo el código"
description: "Frontend, API, workers y pipeline en TypeScript, con tipos generados desde los contratos."
tags: [typescript, stack, contratos]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# TypeScript en todo el código

- Decisión: un solo lenguaje, TypeScript, en frontend, API, workers y pipeline. Los tipos se generan desde los JSON Schema de `docs/CONTRACTS/` y viven en `shared/contracts/`, usados por frontend y backend.
- Alcance: la infraestructura quedó fuera de esta regla desde [decisions/terraform](terraform.md).

## Relaciones

- Obliga a portar los scripts de Python, según [decisions/python-port](python-port.md).
