# Handoff: adrean

## Última actualización
2026-12-06 01:30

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
- 8 pasos siguen `pending`: `confirm_fiscal_ownership`, `confirm_residential_use`, `confirm_current_land_use`, `check_risk_area`, `title_study`, `sanitary_feasibility`, `approve_subdivision` y `building_permit`. Su base estaría en la LGUC, la OGUC y el DL 1.939, que Croma no tiene indexados (ver abajo). Por eso el criterio "cada paso tiene `legal_basis_source_ids`" se cumple solo en parte.
- Opciones para cerrarlos (decide el equipo): citar los artículos de leyes recientes que reescriben esos artículos (por ejemplo, Ley 21.718 sobre permisos), lo que requiere extractos por fragmento y no por artículo completo; o pedir a Croma que indexe la LGUC y la OGUC.

### Estado de Croma
- 16 consultas usadas de 22 aprobadas (2 de fase 1 y 14 de fase 2). Toda la caché está en `data/cache/cl_leychile_*` y va en el repo.
- Croma no tiene indexadas las normas base: `norms-search` por tipo y número (DFL 458, DL 1.939, DL 2.695, Decreto 47 de 1992) da 0 o trae otra norma, y `norm/v1` con "DFL 458" responde `found: false`. Sí tiene normas recientes: Ley 21.450 (1176603), Ley 21.558 (1191531) y Ley 21.718 (1208743), con su texto en caché.
- Forma de `norm/v1`: `cuerpo.data.{found, norm_id, norm: {official_url, articles[]}}`; cada parte trae `kind` ("Artículo", "Párrafo", "Capítulo"...), `name` (número como texto, null en transitorios), `text`, `transitory`, `version_date`, `part_id`.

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
feat/agent-procedure-templates / ver git log

### Decisiones que tomé y que otros deben saber
- Las plantillas viven en `config/procedure-templates.json` (aprobado). Las fuentes `ley_chile` van en el mismo archivo, en `sources`, como en `config/prc-density.json`. `legal_articles` declara qué se cita (título y referencia) y el comando completa extracto, URL y fecha desde la caché.
- `legal_basis_status`, `legal_term_status`, `legal_basis_search` y `legal_articles` existen solo en config, no en el contrato ni en la ruta que devuelve `buildProcedureRoute`. Un paso `pending` va con `legal_basis_source_ids: []`; `legal_term_days: null` en un paso con `legal_term_status: pending` significa plazo no verificado, no "sin plazo legal".
- `legal_basis_search` guarda la hipótesis de búsqueda de los pasos pendientes. No es una cita.
- Los ids `ley_chile:1176603:art<n>` numeran los artículos de la ley contenida en el artículo cuarto de la Ley 21.450; los artículos de la ley principal van en palabras (primero a cuarto), así que no hay choque. El título de cada fuente lo explica.
- Las plantillas de radicación usan `stay_building_permit` (art. 20) en vez de `building_permit`.
- Acuerdo con T07: el agente usa `buildProcedureRoute` y `procedureSources`; el modelo solo entrega `status` y `evidence_source_ids` por `order` y el resto lo copia el código. Un paso `pending` no tiene base legal confirmada: el agente no debe inventarla.
- Pendiente de registrar en knowledge/ por el orquestador al mergear: decisión "plantillas de ruta de trámites" con lo anterior, y el hallazgo de que Croma no indexa la LGUC, la OGUC ni el DL 1.939.

## T07: agente de expediente

### Qué hice
- T07, agente de expediente, en `backend/src/services/case-file-agent/`:
  - `run-agent.ts`: `runCaseFileAgent(input, deps)` corre el tool runner del SDK de Anthropic. Devuelve el `agent-run`, la entrega (`delivery`) y las fuentes. Recibe la ruta tal como la arma `buildProcedureRoute(templateId)` de T08 y sus fuentes (`procedureSources(route)`).
  - `tools/legal-tools.ts`: `buscar_dictamenes`, `buscar_fallos`, `leer_articulo` y `leer_documento`, tipadas con Zod. Cada una registra sus fuentes (`<tipo>:<referencia>` con extracto) y anota un paso.
  - `tools/deliver-report.ts`: `entregar_ficha`. El modelo entrega el resumen, la capa legal, el estado y la evidencia de cada paso por `order`, y los datos faltantes. El código copia título, `requirement`, responsable y base legal desde la plantilla. La entrega se rechaza (paso `validation` con `rejected` e `is_error` al modelo) si cita una fuente no capturada o sin extracto, si no revisa cada paso exactamente una vez, o si marca `met` o `at_risk` sin evidencia. Si se acepta, deja un paso `check_requirement` por cada paso de la ruta y la ejecución termina en `completed`.
  - `source-registry.ts` y `citation-validator.ts`: las citas las captura el código.
  - `agent-run-recorder.ts`: pasos, uso, costo y límite; `onRunChange` avisa cada cambio para mostrar los pasos en vivo.
  - `stop-handling.ts`: herramienta que falla, `max_tokens`, `refusal`, límite de llamadas o de gasto, y error de la API.
  - `external-content.ts`: el contenido externo va en etiquetas `contenido_externo` y no puede cerrarlas.
  - `name-redaction.ts`: reemplaza nombres por su rol.
- Croma en `backend/src/integrations/croma/`:
  - `legal-research.ts`: búsqueda de dictámenes (`/cl/contraloria-cl/dictamenes-search/v1`) y de fallos en Corte Suprema y Cortes de Apelaciones (`/cl/pjud/*-rulings-search/v1`), con `per_page` 5. Recibe una función `query` con la forma de `queryCroma` del pipeline, que se inyecta, sin duplicar el cliente.
  - `legal-schemas.ts`: valida las respuestas de Croma con Zod.
  - `ley-chile-cache.ts`: `leer_articulo` lee solo los archivos `data/cache/cl_leychile_*` que guarda T08. No consulta Croma.
- Configuración en `backend/src/config/agent.ts`; prompts en `backend/prompts/case-file-agent/` (`system.md` y `tools.json`); precios en `backend/config/model-pricing.json`; validación de contratos en `backend/src/schemas/contracts.ts`.
- Dependencias en `backend/package.json` y lockfile de la raíz regenerado.
- 33 pruebas con el modelo simulado y respuestas de Croma ficticias con la forma del catálogo.

### Qué falta
- Comando que corra el agente para los campamentos de la demo y escriba `data/processed/agent-runs/<id>.json` y las fuentes. Espera que el orquestador elija los campamentos (V06) y defina si las fuentes se agregan a `data/processed/sources.json` o van en un archivo aparte, y que se mergee la rama de T08 (`buildProcedureRoute`).
- Llamadas reales: 3 a Croma para validar el formato y luego las ejecuciones del agente. Pedí el visto bueno al orquestador con cifras.
- Agregar a `backend/.env.example` `AGENT_EFFORT=medium`, `AGENT_MAX_TOOL_CALLS=8`, `AGENT_MAX_COST_USD=1.5` y `AGENT_MAX_TOKENS=16000`. Los permisos de la sesión del agente bloquean ese archivo.
- `leer_documento` no tiene implementación real: el almacén de documentos cargados (prefijo de evidencias en S3) es de T12 y T09.
- Empaquetado del prompt `system.md` en la Lambda: hoy `runCaseFileAgent` recibe el texto. `tools.json` ya entra por import JSON.
- Confirmar en la página oficial el precio de lectura de caché de `claude-haiku-5-5` (0,01 por millón, deducido).

### Qué está roto o a medias
- Croma en Lambda: `queryCroma` lee y escribe `data/cache/` en el disco del repo, que no existe en Lambda. Cambio mínimo propuesto para Alonso: que `cache.ts` reciba un almacén con `has`, `read` y `write` (disco por defecto, S3 en Lambda bajo el prefijo de evidencias) y que `queryCroma` lo acepte como parámetro opcional, con el mismo `cacheFileName` como llave. Las fichas pre-generadas (T11) corren en local y no lo necesitan.
- El reemplazo de nombres con código cubre los nombres de los campos estructurados (carátula, ministros, firmantes, redactor, relator, destinatarios, abogados), los RUT y los nombres que siguen a "don", "doña", "señor", "señora" o "abogado". Un nombre suelto en el texto que no esté en esos campos puede pasar. Hay que revisar los extractos reales antes de la demo.

### Cómo probarlo
```
npm ci
cd backend
npm test
npm run typecheck
npm run lint
```

### Rama y último commit
feat/agent-case-file / ver git log

### Decisiones que tomé y que otros deben saber
- El modelo sale de `ANTHROPIC_MODEL_REPORT`; effort, máximo de llamadas, tope de gasto y máximo de tokens salen de `AGENT_*`.
- Tool runner con `thread: false`, para que no quede una copia de la conversación en el servidor de Anthropic. La caché de prompts cubre el costo.
- Sin respaldo automático de modelo ante un rechazo: termina en `failed` y queda en el `agent-run`.
- `entregar_ficha` no cuenta contra `max_tool_calls`, para que una investigación que agotó sus llamadas pueda entregar igual. El tope de gasto sí corta siempre. `max_iterations` del runner = máximo de llamadas + 3 intentos de entrega + 1.
- Los nombres de Contraloría y del Poder Judicial se reemplazan por su rol con código, antes de que el texto llegue al modelo, al registro de fuentes o al repo. El modelo nunca ve los nombres reales. La caché cruda con nombres queda en `data/cache/`, fuera de git.
- Los títulos de las fuentes de fallos se arman con el tribunal y el rol, nunca con la carátula. Los fallos sin rol se descartan porque no pueden tener `source_id`.
- `buscar_fallos` consulta la Corte Suprema y las Cortes de Apelaciones: 2 llamadas a Croma por búsqueda.
- Extracto de dictamen: la materia que redacta la Contraloría. Extracto de fallo: el inicio del texto que publica el Poder Judicial, más el resultado. Recortados a `MAX_EXCERPT_CHARS` (4.000).
- Los pasajes de un mismo documento cargado se unen en un solo extracto por `uploaded_document:<slug>`, y el modelo ve exactamente lo guardado.
- Una fuente se puede citar solo si fue capturada, tiene extracto y cumple `source.schema.json`.
- Ante cualquier error, el agent-run se cierra en `failed` antes de relanzar el error. El agent-run final se valida contra el contrato.
- Riesgo abierto: el `input` de cada paso guarda la `consulta` que escribe el modelo. El prompt le prohíbe datos personales, pero el código no la filtra.
