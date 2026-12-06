# Handoff: adrean

## Última actualización
2026-12-06 00:10

## Herramienta y cuenta en uso
Claude Code, cuenta de Adrean

## Qué hice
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

## Qué falta
- Comando que corra el agente para los campamentos de la demo y escriba `data/processed/agent-runs/<id>.json` y las fuentes. Espera que el orquestador elija los campamentos (V06) y defina si las fuentes se agregan a `data/processed/sources.json` o van en un archivo aparte, y que se mergee la rama de T08 (`buildProcedureRoute`).
- Llamadas reales: 3 a Croma para validar el formato y luego las ejecuciones del agente. Pedí el visto bueno al orquestador con cifras.
- Agregar a `backend/.env.example` `AGENT_EFFORT=medium`, `AGENT_MAX_TOOL_CALLS=8`, `AGENT_MAX_COST_USD=1.5` y `AGENT_MAX_TOKENS=16000`. Los permisos de la sesión del agente bloquean ese archivo.
- `leer_documento` no tiene implementación real: el almacén de documentos cargados (prefijo de evidencias en S3) es de T12 y T09.
- Empaquetado del prompt `system.md` en la Lambda: hoy `runCaseFileAgent` recibe el texto. `tools.json` ya entra por import JSON.
- Confirmar en la página oficial el precio de lectura de caché de `claude-haiku-5-5` (0,01 por millón, deducido).

## Qué está roto o a medias
- Croma en Lambda: `queryCroma` lee y escribe `data/cache/` en el disco del repo, que no existe en Lambda. Cambio mínimo propuesto para Alonso: que `cache.ts` reciba un almacén con `has`, `read` y `write` (disco por defecto, S3 en Lambda bajo el prefijo de evidencias) y que `queryCroma` lo acepte como parámetro opcional, con el mismo `cacheFileName` como llave. Las fichas pre-generadas (T11) corren en local y no lo necesitan.
- El reemplazo de nombres con código cubre los nombres de los campos estructurados (carátula, ministros, firmantes, redactor, relator, destinatarios, abogados), los RUT y los nombres que siguen a "don", "doña", "señor", "señora" o "abogado". Un nombre suelto en el texto que no esté en esos campos puede pasar. Hay que revisar los extractos reales antes de la demo.

## Cómo probarlo
```
npm ci
cd backend
npm test
npm run typecheck
npm run lint
```

## Rama y último commit
feat/agent-case-file / ver git log

## Decisiones que tomé y que otros deben saber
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
