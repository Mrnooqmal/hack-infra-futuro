---
okf_version: "0.2"
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Base de conocimiento

Conocimiento del producto en formato OKF v0.2. El ID de cada concepto es su ruta dentro de esta carpeta, sin la extensión `.md` (por ejemplo, `decisions/terraform`).

## Carpetas

- [problem/](problem/index.md): el problema que resolvemos, con sus fuentes.
- [product/](product/index.md): usuario, flujo, ficha de decisión, ponderación y acta, y principios.
- [data/](data/index.md): una fuente de datos por concepto, con qué trae, sus límites y su estado.
- [decisions/](decisions/index.md): decisiones tomadas por el equipo.
- [glossary/](glossary/index.md): términos del dominio.

## Historial

- [log.md](log.md): cambios a la base de conocimiento, lo más reciente primero.

## Reglas

- Toda decisión nueva se registra como concepto en `decisions/` y en `log.md`.
- El campo `verified` del frontmatter lo agrega una persona después de revisar el concepto.
