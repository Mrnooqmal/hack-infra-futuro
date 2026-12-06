# Handoff: adrean

## Última actualización
2026-12-05 23:50

## Herramienta y cuenta en uso
Claude Code, cuenta de Adrean

## T08: plantillas de ruta de trámites

### Qué hice
- `config/procedure-templates.json`: las cuatro plantillas (`fiscal_residential`, `fiscal_non_residential`, `stay_fiscal`, `stay_unknown_ownership`). Cada paso se define una vez en `steps` y cada plantilla lista sus pasos en orden. Todos tienen `requirement`, una frase verificable.
- `backend/pipeline/src/sources/procedure-templates.ts`: `buildProcedureRoute(templateId)` devuelve la ruta del contrato (order 1..n, `status: "unknown"`, `evidence_source_ids: []`) y `procedureSources(route)` devuelve las fuentes `ley_chile` que cita. El JSON entra con import, así que esbuild lo empaqueta en la Lambda.
- `backend/pipeline/test/procedure-templates.test.ts`: valida cada ruta contra `report.schema.json`, que cada base legal esté confirmada o marcada `pending`, que los ids sigan `ley_chile:<idNorma>:art<n>` y existan en `sources` con `excerpt` válido según `source.schema.json`.

### Qué falta
- Fase 1 de Croma: `norms-search` de LGUC y OGUC (2 consultas aprobadas).
- Fase 2: buscar los artículos de cada paso según `legal_basis_search` y llenar `legal_basis_source_ids`, `sources` y, si el artículo lo fija, `legal_term_days`. Estimado: menos de 15 consultas, máximo 20. Falta el visto bueno del usuario.
- Comando reproducible que arme `sources` desde la caché de Ley Chile.
- Subir la caché `data/cache/cl_leychile_*` (sí va al repo).

### Estado de Croma (2026-12-06 00:30)
- Usadas 6 consultas a `/cl/leychile/norms-search/v1` (2 de fase 1 y 4 de la fase 2, que tiene tope de 20). Caché en `data/cache/cl_leychile_norms-search_v1_*`.
- Ninguna dio el `norm_id` de la LGUC ni de la OGUC: la búsqueda por texto trae solo leyes que las modifican. `{type:"dfl",number:"458"}`, `{type:"dl",number:"1939"}` y `{type:"dl",number:"2695"}` dieron 0, y `{type:"decreto",number:"47",query:"urbanismo"}` trajo otro Decreto 47 (norm_id 1192003, no es la OGUC).
- Siguiente intento: `/cl/leychile/norm/v1` acepta `official_url` en `norm_id`; probar con el idNorma de la LGUC y la OGUC tomado de bcn.cl (verificarlo en la página, no de memoria), o `norms-search` con `year` y sin `number`. Después, `articles-search` con `norm_id` y el tema de `legal_basis_search` de cada paso. Quedan 14 consultas del tope aprobado.

### Qué está roto o a medias
- Todavía no hay `.env` en el checkout principal; el del worktree lo creó el usuario.
- Mientras tanto todos los pasos tienen `legal_basis_status: "pending"`, `legal_basis_source_ids: []` y `legal_term_days: null`. Ningún artículo ni plazo está puesto de memoria.

### Cómo probarlo
```
npm ci
cd backend/pipeline
npm test -- procedure-templates
npm run typecheck
npm run lint
```

### Rama y último commit
feat/agent-procedure-templates / ver git log

### Decisiones que tomé y que otros deben saber
- Las plantillas viven en `config/procedure-templates.json` (aprobado): son datos con fuente, no constantes sueltas. Las fuentes `ley_chile` van en el mismo archivo, en `sources`, como en `config/prc-density.json`.
- `legal_basis_status` y `legal_term_status` (`pending` o `confirmed`) existen solo en config, no en el contrato. Un paso `pending` va con `legal_basis_source_ids: []`; `legal_term_days: null` en un paso `pending` significa "plazo no verificado", no "sin plazo legal".
- `legal_basis_search` guarda la hipótesis de búsqueda (norma y tema). No es una cita: DFL 458, DS 47, DL 1.939 y DL 2.695 son hipótesis hasta tener el texto desde Croma.
- Acuerdo con T07: el agente usa `buildProcedureRoute` y `procedureSources`; el modelo solo entrega `status` y `evidence_source_ids` por `order`, el resto lo copia el código. `leer_articulo` de T07 lee la caché `data/cache/cl_leychile_*` y necesita los `norm_id` de LGUC y OGUC.
- Pendiente de registrar en knowledge/ por el orquestador al mergear: decisión "plantillas de ruta de trámites" con lo anterior.
