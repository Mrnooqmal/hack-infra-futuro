---
type: decision
title: "Base legal desde normas que Croma no indexa"
description: "La LGUC, la OGUC y el D.L. 1.939 se publican limpias en data/documents y cada artículo citado es una fuente uploaded_document propia."
tags: [legal, documentos, plantillas, croma, t27]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T03:40:00-03:00"
---

# Base legal desde normas que Croma no indexa

- Fecha: 2026-12-06, T27 (P1). Pendiente de revisión del orquestador.
- Fuente del texto: extractor web de Croma sobre la vista de impresión de Ley Chile (`/leychile/navegar/imprimir?idNorma=<id>`). La vista normal solo trae los primeros artículos de la LGUC: carga el resto de forma dinámica. idNorma usados: LGUC 13560, OGUC 8201, D.L. 1.939 6778.
- Publicación: `config/legal-documents.json` lista los documentos y `npm run documents` (en `backend/pipeline`) escribe `data/documents/<slug>.md` desde la caché, sin consultas nuevas. Slugs: `ordenanza-prc-vina`, `lguc`, `oguc`, `dl-1939`. La respuesta original de Croma queda fuera del repo.
- Limpieza: cada firma (nombre seguido de cargo, después de ".-", de un punto o de "Saluda a usted,") se reemplaza por el cargo (`[presidente]`, `[ministro]`, `[contralor]`, etc.). El patrón no guarda nombres. `npm run documents -- --review` lista lo que todavía se parece a un nombre para revisarlo a mano.
- Citas: una fuente `uploaded_document:<slug>-art<número>` por artículo (por ejemplo `uploaded_document:lguc-art116`), porque una sola fuente por documento no permitiría que cada paso tenga un extracto que respalde su requisito. Se definen en `document_articles` de `config/procedure-templates.json`; `npm run procedure-sources` arma el extracto desde `data/documents` (sin notas de modificación de Ley Chile) y lo agrega a `sources.json`. Si el requisito está más abajo en el artículo, `fragment` hace que el extracto parta en ese texto.
- Resultado: 11 de 12 pasos con base legal. `title_study` queda pendiente: no hay hipótesis de qué norma respalda el estudio de títulos.
- Plazos: no se cargaron. El art. 118 de la LGUC fija 25 días hábiles para el permiso de edificación, pero `legal_term_days` no distingue días hábiles de corridos.

## Relaciones

- Completa [decisions/procedure-templates](procedure-templates.md).
- Sigue la regla de documentos oficiales de [decisions/contract-conventions](contract-conventions.md).
- Los documentos los lee el agente de [decisions/case-file-agent](case-file-agent.md).
