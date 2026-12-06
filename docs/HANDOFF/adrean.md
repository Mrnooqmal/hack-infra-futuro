# Handoff: adrean

## Última actualización
2026-12-06 01:25

## Herramienta y cuenta en uso
Claude Code, cuenta de Adrean

## T08: plantillas de ruta de trámites

### Qué hice
- `config/procedure-templates.json`: las cuatro plantillas (`fiscal_residential`, `fiscal_non_residential`, `stay_fiscal`, `stay_unknown_ownership`). Cada paso se define una vez en `steps` y cada plantilla lista sus pasos en orden. Todos tienen `requirement`, una frase verificable.
- Base legal verificada desde Croma para 4 de 12 pasos, todos con artículos de la Ley 21.450 (norm_id 1176603), en la ley que aprueba su artículo cuarto (Gestión de Suelo y Plan de Emergencia Habitacional). Cada paso confirmado cita además el art. cuarto (`ley_chile:1176603:artcuarto`), que en su versión del 2025-12-31 fija la vigencia hasta el 31-12-2029. El art. 29 (versión 2025-04-26) decía 31-12-2025 "sin perjuicio de una eventual prórroga legal"; el art. cuarto vigente es esa prórroga.
  - `request_serviu_transfer`: art. 14. Responsable: Ministerio de Vivienda y Urbanismo, que es quien solicita la transferencia según el artículo; el requisito incluye que sea para un proyecto del Plan de Emergencia Habitacional.
  - `enable_residential_use`: art. 3, 4, 8 y 9 (normas urbanísticas especiales). Sin plazo del paso: el art. 8 fija plazos de etapas (10 días del alcalde, 30 del Concejo con silencio positivo, 30 de la SEREMI si hay rechazo), pero no del paso completo.
  - `define_acquisition_route`: solo art. 1 (adquisición con recursos del FSEV y resolución fundada del Ministro). Se quitó el art. 28: regulariza deslindes de poseedores con título inscrito y no sirve para un terreno de dominio desconocido.
  - `stay_building_permit` (nuevo, solo en las plantillas de radicación): art. 20, que aplica solo a campamentos en saneamiento por la Ley 20.234. El requisito lo dice; el agente debe marcar `unknown` o `missing` si el campamento no está en ese proceso.
- `npm run procedure-sources` (en `backend/pipeline`) arma `sources` desde la caché de Ley Chile, sin consultas nuevas; falla si la norma no está en caché. Los extractos son el texto del artículo con espacios normalizados, cortado en 1.500 caracteres.
- `backend/pipeline/src/sources/procedure-templates.ts`: `buildProcedureRoute(templateId)` y `procedureSources(route)`. No lee disco: el JSON entra con import.
- Pruebas en `backend/pipeline/test/procedure-templates.test.ts`: rutas válidas contra `report.schema.json`, fuentes válidas contra `source.schema.json`, cada id citado existe, y cada fuente se regenera desde la caché y debe coincidir con la guardada (nadie puede editar un extracto a mano).

### Qué falta
1. Abrir el PR de `feat/agent-procedure-templates` hacia main con `/pr` (sin firma) y pasarle el número al orquestador. La rama está en origin y no tiene PR.
2. Decidir el criterio de terminado de T08 (decide el orquestador). TASKS.md pide "cada paso tiene `legal_basis_source_ids`" y hoy 8 de 12 pasos siguen `pending`:
   - Sin base: `confirm_fiscal_ownership`, `confirm_residential_use`, `confirm_current_land_use`, `check_risk_area`, `title_study`, `sanitary_feasibility`, `approve_subdivision` y `building_permit`.
   - Cobertura por plantilla: `fiscal_residential` 1 de 5, `fiscal_non_residential` 2 de 6, `stay_fiscal` 2 de 6 y `stay_unknown_ownership` 2 de 6.
   - Opciones: aceptar T08 como parcial y dejar los pendientes en TASKS.md; citar las leyes recientes que reescriben artículos de la LGUC (Ley 21.718, ya en caché, o Ley 21.826), lo que exige extraer un fragmento del artículo en vez del artículo completo (cambio en `excerptOf`); o pedir a Croma que indexe la LGUC, la OGUC y el DL 1.939.
3. `title_study` no tiene hipótesis de búsqueda (`legal_basis_search: null`). Alguien con criterio legal debe decir qué norma lo respalda o si el paso queda sin base.
4. Si se buscan más artículos: quedan 6 de las 22 consultas aprobadas. Cada consulta nueva se pide antes al usuario y se guarda en `data/cache/`. Después se agrega el id en `legal_articles`, se corre `npm run procedure-sources` y se pasa el paso a `confirmed`.
5. Confirmar con el orquestador que la caché `cl_leychile_*` se sube con las URLs firmadas de files.croma.run, y que el id `ley_chile:1176603:artcuarto` respeta la convención del README.
6. El orquestador registra en knowledge/ la decisión de las plantillas y el hallazgo de que Croma no indexa las normas base. Yo no edito knowledge/ en esta rama.
7. Marcar T08 en docs/TASKS.md según lo que se decida en el punto 2. Hoy sigue `pendiente`.
8. Verificar que T07 mezcle la rama y que sus fichas de Manuel Bustos y Simpson usen `buildProcedureRoute`, sin base legal inventada para los pasos `pending`.
9. Revisar las rutas en la ficha de punta a punta en el entorno de desarrollo cuando T07 y T09 estén integrados (definición de terminado, CLAUDE.md sección 11). Hasta ahora solo hay pruebas locales.

### Estado de Croma
- 16 consultas usadas de 22 aprobadas (2 de fase 1 y 14 de fase 2), así que quedan 6. Toda la caché está en `data/cache/cl_leychile_*` y va en el repo.
- Croma no tiene indexadas las normas base: `norms-search` por tipo y número (DFL 458, DL 1.939, DL 2.695, Decreto 47 de 1992) da 0 o trae otra norma, y `norm/v1` con "DFL 458" responde `found: false`. Sí tiene normas recientes: Ley 21.450 (1176603), Ley 21.558 (1191531) y Ley 21.718 (1208743), con su texto en caché.
- Forma de `norm/v1`: `cuerpo.data.{found, norm_id, norm: {official_url, has_more, next_offset, articles[]}}`; cada parte trae `kind` ("Artículo", "Párrafo", "Capítulo"...), `name` (número como texto, "cuarto" en la ley principal, null en transitorios), `text`, `transitory`, `version_date`, `part_id`.

### Qué está roto o a medias
- Nada roto. El `.env` del worktree lo creó el usuario; el checkout principal no tiene `.env`.
- Para el orquestador: la caché `cl_leychile_*` guarda la respuesta cruda de Croma, que incluye URLs firmadas de files.croma.run (`document_url`, `xml_url` con `?sig=`). No son la llave de la API, pero el escáner de secretos podría marcarlas. Confirmar si se suben tal cual.
- Para el orquestador: el art. cuarto queda con id `ley_chile:1176603:artcuarto` (el `<n>` del README es el nombre del artículo en Ley Chile). Los artículos de la ley aprobada por el art. cuarto usan números, así que no chocan.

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
feat/agent-procedure-templates (en origin, sin PR) / ver git log

### Decisiones que tomé y que otros deben saber
- Las plantillas viven en `config/procedure-templates.json` (aprobado). Las fuentes `ley_chile` van en el mismo archivo, en `sources`, como en `config/prc-density.json`. `legal_articles` declara qué se cita (título y referencia) y el comando completa extracto, URL y fecha desde la caché.
- `legal_basis_status`, `legal_term_status`, `legal_basis_search` y `legal_articles` existen solo en config, no en el contrato ni en la ruta que devuelve `buildProcedureRoute`. Un paso `pending` va con `legal_basis_source_ids: []`; `legal_term_days: null` en un paso con `legal_term_status: pending` significa plazo no verificado, no "sin plazo legal".
- `legal_basis_search` guarda la hipótesis de búsqueda de los pasos pendientes. No es una cita.
- Los ids `ley_chile:1176603:art<n>` numeran los artículos de la ley contenida en el artículo cuarto de la Ley 21.450; los artículos de la ley principal van en palabras (primero a cuarto), así que no hay choque. El título de cada fuente lo explica.
- Las plantillas de radicación usan `stay_building_permit` (art. 20) en vez de `building_permit`.
- Acuerdo con T07: el agente usa `buildProcedureRoute` y `procedureSources`; el modelo solo entrega `status` y `evidence_source_ids` por `order` y el resto lo copia el código. Un paso `pending` no tiene base legal confirmada: el agente no debe inventarla.
- Pendiente de registrar en knowledge/ por el orquestador al mergear: decisión "plantillas de ruta de trámites" con lo anterior, y el hallazgo de que Croma no indexa la LGUC, la OGUC ni el DL 1.939.
