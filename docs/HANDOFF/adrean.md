# Handoff: adrean

## Última actualización
2026-12-06 01:10

## Herramienta y cuenta en uso
Claude Code, cuenta de Adrean

## T08: plantillas de ruta de trámites

### Qué hice
- `config/procedure-templates.json`: las cuatro plantillas (`fiscal_residential`, `fiscal_non_residential`, `stay_fiscal`, `stay_unknown_ownership`). Cada paso se define una vez en `steps` y cada plantilla lista sus pasos en orden. Todos tienen `requirement`, una frase verificable.
- Base legal verificada desde Croma para 4 de 12 pasos, todos con artículos de la Ley 21.450 (norm_id 1176603), en la ley que aprueba su artículo cuarto (Gestión de Suelo y Plan de Emergencia Habitacional):
  - `request_serviu_transfer`: art. 14 (transferencia de terrenos fiscales calificados como aptos por Bienes Nacionales).
  - `enable_residential_use`: art. 3, 4, 8 y 9 (normas urbanísticas especiales). `legal_term_days: 30` sale del art. 8: plazo del Concejo Municipal para pronunciarse, con silencio positivo. Es el plazo de esa etapa, no del paso completo.
  - `define_acquisition_route`: art. 1 (adquisición por el SERVIU) y art. 28 (regularización ante Bienes Nacionales según el DL 2.695).
  - `stay_building_permit` (nuevo, solo en las plantillas de radicación): art. 20 (permisos en campamentos en saneamiento por la Ley 20.234).
- `npm run procedure-sources` (en `backend/pipeline`) arma `sources` desde la caché de Ley Chile, sin consultas nuevas; falla si la norma no está en caché. Los extractos son el texto del artículo con espacios normalizados, cortado en 1.500 caracteres.
- `backend/pipeline/src/sources/procedure-templates.ts`: `buildProcedureRoute(templateId)` y `procedureSources(route)`. No lee disco: el JSON entra con import.
- Pruebas en `backend/pipeline/test/procedure-templates.test.ts`: rutas válidas contra `report.schema.json`, fuentes válidas contra `source.schema.json`, cada id citado existe, y cada fuente se regenera desde la caché y debe coincidir con la guardada (nadie puede editar un extracto a mano).

### Qué falta
- 8 pasos siguen `pending`: `confirm_fiscal_ownership`, `confirm_residential_use`, `confirm_current_land_use`, `check_risk_area`, `title_study`, `sanitary_feasibility`, `approve_subdivision` y `building_permit`. Su base estaría en la LGUC, la OGUC y el DL 1.939, que Croma no tiene indexados (ver abajo). Por eso el criterio "cada paso tiene `legal_basis_source_ids`" se cumple solo en parte.
- Opciones para cerrarlos (decide el equipo): citar los artículos de leyes recientes que reescriben esos artículos (por ejemplo, Ley 21.718 sobre permisos), lo que requiere extractos por fragmento y no por artículo completo; o pedir a Croma que indexe la LGUC y la OGUC.

### Estado de Croma
- 16 consultas usadas de 22 aprobadas (2 de fase 1 y 14 de fase 2). Toda la caché está en `data/cache/cl_leychile_*` y va en el repo.
- Croma no tiene indexadas las normas base: `norms-search` por tipo y número (DFL 458, DL 1.939, DL 2.695, Decreto 47 de 1992) da 0 o trae otra norma, y `norm/v1` con "DFL 458" responde `found: false`. Sí tiene normas recientes: Ley 21.450 (1176603), Ley 21.558 (1191531) y Ley 21.718 (1208743), con su texto en caché.
- Forma de `norm/v1`: `cuerpo.data.{found, norm_id, norm: {official_url, articles[]}}`; cada parte trae `kind` ("Artículo", "Párrafo", "Capítulo"...), `name` (número como texto, null en transitorios), `text`, `transitory`, `version_date`, `part_id`.

### Qué está roto o a medias
- Nada roto. El `.env` del worktree lo creó el usuario; el checkout principal no tiene `.env`.

### Cómo probarlo
```
npm ci
cd backend/pipeline
npm run procedure-sources
npm test -- procedure-templates
npm run typecheck
npm run lint
```
`npm run procedure-sources` no consulta Croma: la cantidad de archivos `data/cache/cl_leychile_*` no cambia y `git diff config/` queda vacío.

### Rama y último commit
feat/agent-procedure-templates / ver git log

### Decisiones que tomé y que otros deben saber
- Las plantillas viven en `config/procedure-templates.json` (aprobado). Las fuentes `ley_chile` van en el mismo archivo, en `sources`, como en `config/prc-density.json`. `legal_articles` declara qué se cita (título y referencia) y el comando completa extracto, URL y fecha desde la caché.
- `legal_basis_status`, `legal_term_status`, `legal_basis_search` y `legal_articles` existen solo en config, no en el contrato ni en la ruta que devuelve `buildProcedureRoute`. Un paso `pending` va con `legal_basis_source_ids: []`; `legal_term_days: null` en un paso con `legal_term_status: pending` significa plazo no verificado, no "sin plazo legal".
- `legal_basis_search` guarda la hipótesis de búsqueda de los pasos pendientes. No es una cita.
- Los ids `ley_chile:1176603:art<n>` numeran los artículos de la ley contenida en el artículo cuarto de la Ley 21.450; los artículos de la ley principal van en palabras (primero a cuarto), así que no hay choque. El título de cada fuente lo explica.
- Las plantillas de radicación usan `stay_building_permit` (art. 20) en vez de `building_permit`.
- Acuerdo con T07: el agente usa `buildProcedureRoute` y `procedureSources`; el modelo solo entrega `status` y `evidence_source_ids` por `order` y el resto lo copia el código. Un paso `pending` no tiene base legal confirmada: el agente no debe inventarla.
- Pendiente de registrar en knowledge/ por el orquestador al mergear: decisión "plantillas de ruta de trámites" con lo anterior, y el hallazgo de que Croma no indexa la LGUC, la OGUC ni el DL 1.939.
