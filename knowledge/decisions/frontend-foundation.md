---
type: decision
title: "Base del frontend: tokens, íconos, fuente y mapa base"
description: "El frontend toma los tokens y componentes del boceto de diseño, usa lucide-react como única librería de íconos, Source Sans 3 empaquetada y MapLibre con teselas de OpenFreeMap."
tags: [frontend, diseño, mapa]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T00:45:00-03:00"
---

# Base del frontend: tokens, íconos, fuente y mapa base

- Decisión: el frontend usa los tokens del boceto de diseño (artifact "Flujos y casos de uso"), que reemplazan a los del andamiaje inicial. Los breakpoints pasan a `--bp-sm` 640 px, `--bp-md` 1024 px y `--bp-lg` 1280 px; las vistas se siguen revisando en 360, 768 y 1280 px.
- Íconos: `lucide-react`, la misma familia que dibuja el boceto. Es la única librería de íconos del proyecto.
- Fuente: Source Sans 3 desde `@fontsource/source-sans-3`, servida por el propio sitio. Una sola familia en toda la interfaz.
- Mapa base: MapLibre GL con el estilo `positron` de OpenFreeMap, sin llave. La URL sale de `VITE_MAP_STYLE_URL`.
- Datos: el frontend lee `settlements.geojson`, `lands.geojson`, `evaluations.json` y `commune_summary.json` desde `VITE_DATA_BASE_URL` (en desarrollo, `/data`, servido por un plugin de Vite desde la carpeta `data/`). Evaluaciones y resumen son opcionales: si aún no existen, la vista lo dice en vez de inventar cifras.
- Terreno elegible en el mapa: se calcula con `candidate_filters` de `config/rules.json` (vacante, uso residencial, sin riesgo excluido), sin repetir umbrales en el código.
- Fecha: 2026-12-06. Pendiente de visto bueno del orquestador.
- Motivo: el boceto ya fue revisado por P4 en tres anchos; llevarlo al código con sus tokens evita una segunda paleta. OpenFreeMap no pide registro ni llave, lo que sirve para la demo.

## Relaciones

- Arquitectura y stack en [docs/PLAN.md](../../docs/PLAN.md).
- La vista de mapa muestra la cobertura de [decisions/coverage-gap](coverage-gap.md).
- Los colores por recomendación siguen [decisions/stay-before-relocate](stay-before-relocate.md).
