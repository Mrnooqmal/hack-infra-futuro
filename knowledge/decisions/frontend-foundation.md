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
- Datos: el frontend lee `settlements.geojson`, `lands.geojson`, `evaluations.json` y `commune_summary.json` desde `VITE_DATA_BASE_URL` (en desarrollo, `/data`, servido por un plugin de Vite desde la carpeta `data/processed/`, con la misma estructura que `publish-data.sh` sube a S3). Evaluaciones y resumen son opcionales: si aún no existen, la vista lo dice en vez de inventar cifras.
- Terreno elegible en el mapa: usa las mismas restricciones duras del motor ([decisions/engine-rules](engine-rules.md)), leídas de `config/rules.json`. Se descarta solo si no es eriazo, si la zona se conoce y no permite vivienda, o si tiene riesgo alto de un tipo de `risk_rules.blocking_types`; un dato desconocido y el incendio alto no descartan. En Viña del Mar da los mismos 5 terrenos y 573 viviendas que `commune_summary.json`.
- Candidatos por campamento: salen de `evaluations.json` en el orden del motor. El detalle muestra la cobertura del campamento y la lista de candidatos, y el mapa los destaca y encuadra al seleccionar el campamento.
- Ranking con pesos editables (T21): el navegador recalcula el puntaje con el `normalized` de cada criterio y los pesos del perfil elegido en `config/rules.json`, o con los que ajusta el usuario. El puntaje es 100 por la suma de peso por `normalized`, dividida por la suma de los pesos, para que siga entre 0 y 100 aunque los deslizadores no sumen 1; con un perfil, que suma 1, da lo mismo que el motor. El orden repite el del motor: elegibles por puntaje, distancia e id, y descartados al final con puntaje 0. Los pesos valen para todos los campamentos de la comuna, y los criterios sin datos (hoy servicios y situación legal) se marcan en el panel.
- Robustez (T22): con dos o más terrenos elegibles, el navegador simula `robustness.simulations` escenarios (500) en que cada peso varía al azar hasta `robustness.weight_perturbation` (15 %) y cuenta en cuántos sigue primero el mismo terreno. Es estable desde `robustness.stable_threshold` (70 %); si no, se advierte y se nombra el terreno que más veces le gana. El azar usa una semilla fija (`ROBUSTNESS_SEED`) para que el resultado no cambie entre renders y el acta de T23 registre el mismo `top_candidate_share`.
- Fuente de la ficha (T10): `VITE_CASE_FILE_MODE` elige `api` (rutas de T09, en el mismo origen o en `VITE_API_BASE_URL`) o `mock` (simulación con datos ficticios, por defecto para desarrollo). En ambos modos, si la API falla o no tiene ficha para el campamento, se muestra la ficha pregenerada de `data/processed/reports/` con su registro de `data/processed/agent-runs/`, marcada como pregenerada. Las lecturas opcionales de datos estáticos tratan 403 y 404 como archivo ausente, porque S3 detrás de CloudFront responde 403 cuando falta un objeto.
- Acta de decisión (T23): el detalle del campamento arma el `DecisionRequest` con el ranking que ve el usuario (puntajes con dos decimales), los pesos, si se apartan del perfil base, la robustez del terreno elegido (o del primero, si la decisión es radicar o postergar) y las fuentes. Al registrar, el navegador recalcula el `content_hash` (SHA-256 del JSON canónico del acta sin `id` ni `content_hash`) y avisa si no coincide con el del servidor. El rol de quien decide es obligatorio y la justificación pide no incluir nombres ni RUT. En modo `mock` el acta se registra solo en el navegador; si la API responde 503, se puede descargar la solicitud sin registrar.
- Fecha: 2026-12-06. Pendiente de visto bueno del orquestador.
- Motivo: el boceto ya fue revisado por P4 en tres anchos; llevarlo al código con sus tokens evita una segunda paleta. OpenFreeMap no pide registro ni llave, lo que sirve para la demo.

## Relaciones

- Arquitectura y stack en [docs/PLAN.md](../../docs/PLAN.md).
- La vista de mapa muestra la cobertura de [decisions/coverage-gap](coverage-gap.md).
- Los colores por recomendación siguen [decisions/stay-before-relocate](stay-before-relocate.md).
