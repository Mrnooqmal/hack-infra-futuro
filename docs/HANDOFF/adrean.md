# Handoff: adrean

## Última actualización
2026-12-05 23:30

## Herramienta y cuenta en uso
Claude Code, cuenta de Adrean

## Qué hice
- T07, agente de expediente, primera parte en `backend/src/services/case-file-agent/`:
  - `run-agent.ts`: `runCaseFileAgent(input, deps)` corre el tool runner del SDK de Anthropic y devuelve el `agent-run` y las fuentes citables.
  - `tools/`: `buscar_dictamenes`, `buscar_fallos`, `leer_articulo` y `leer_documento`, tipadas con Zod. Cada una registra sus fuentes (`<tipo>:<referencia>` con extracto) y anota un paso en el `agent-run`.
  - `source-registry.ts` y `citation-validator.ts`: las citas las captura el código; se rechaza todo `source_id` no capturado o sin extracto.
  - `agent-run-recorder.ts`: pasos, uso, costo y límite; avisa cada cambio con `onRunChange` para mostrar los pasos en vivo.
  - `stop-handling.ts`: herramienta que falla (`is_error` y paso `error`), respuesta cortada por `max_tokens` (no ejecuta sus herramientas, `failed`), rechazo (`failed` con la categoría), límite de llamadas o de gasto (`stopped_by_limit`) y error de la API (`failed`).
  - `external-content.ts`: el contenido de Croma y de los documentos va dentro de etiquetas `contenido_externo` y no puede cerrarlas.
  - `legal-research-port.ts`: interfaz que implementará el adaptador de Croma.
- Configuración en `backend/src/config/agent.ts`, validada al cargar.
- Prompt en `backend/prompts/case-file-agent/system.md`.
- Precios por modelo con fuente y fecha en `backend/config/model-pricing.json`.
- Validación de contratos con Ajv en `backend/src/schemas/contracts.ts`.
- 21 pruebas con el modelo simulado (`fetch` inyectado en el cliente) y respuestas de Croma ficticias.

## Qué falta
- `entregar_ficha`: espera el campo `requirement` en `procedure_route.steps` (orquestador). Al llegar, la ejecución que entrega y pasa el validador termina en `completed`; hoy toda ejecución termina en `failed` con "terminó sin entregar la ficha".
- Adaptador de Croma que implemente `LegalResearchPort`: faltan las rutas y el cuerpo de dictámenes y fallos (Alonso) y el acuerdo sobre la caché intercambiable disco o S3.
- Ley Chile: reusar la caché que guarde T08 (LGUC y OGUC), sin consultas propias.
- Comando que corra el agente para los campamentos de la demo y escriba `data/processed/sources.json` y `data/processed/agent-runs/<id>.json`.
- Carpeta y punto de entrada por confirmar con Benja S (T09).
- Lockfile: hay que regenerarlo con las dependencias nuevas después de avisar a Benja S. Hasta entonces `npm ci` falla en esta rama; no hacer push sin regenerarlo.
- Agregar a `backend/.env.example` las claves `AGENT_EFFORT`, `AGENT_MAX_TOOL_CALLS`, `AGENT_MAX_COST_USD` y `AGENT_MAX_TOKENS` (el archivo está bloqueado para la sesión del agente).
- Empaquetado del prompt en la Lambda: hoy `runCaseFileAgent` recibe el texto del prompt; T09 decide cómo se incluye `backend/prompts/` en el paquete.
- Confirmar en la página oficial el precio de lectura de caché de `claude-haiku-5-5` (0,01 por millón, deducido).

## Qué está roto o a medias
- Sin `entregar_ficha`, ninguna ejecución termina en `completed`.
- Sin adaptador de Croma, el agente no corre fuera de las pruebas.

## Cómo probarlo
```
npm ci
npm install --no-save -w backend @anthropic-ai/sdk@1.17.0 zod@4.6.7 ajv@8.20.0 ajv-formats@3.0.1 vitest@5.1.2
cd backend
npm test
npm run typecheck
npm run lint
```

## Rama y último commit
feat/agent-case-file / ver git log

## Decisiones que tomé y que otros deben saber
- El modelo sale de `ANTHROPIC_MODEL_REPORT`; effort, máximo de llamadas, tope de gasto y máximo de tokens salen de `AGENT_*`. Nada fijo en el código.
- Tool runner con `thread: false`: el historial se manda completo en cada vuelta y la caché de prompts cubre el costo. Así no queda una copia de la conversación en el servidor de Anthropic.
- Sin respaldo automático de modelo ante un rechazo: un rechazo termina la ejecución en `failed` y queda en el `agent-run`, para que el costo y el modelo usado sean siempre los configurados.
- `max_iterations` del runner = máximo de llamadas + 1. El corte por límite lo hace el código antes de ejecutar herramientas: si las llamadas pedidas superan el máximo, no se ejecuta ninguna y la ejecución queda en `stopped_by_limit`.
- Un resultado de búsqueda sin texto se registra, pero no se puede citar.
- Los pasajes de un mismo documento cargado comparten el id `uploaded_document:<slug>`, como dice el contrato. Se unen en un solo extracto y las lecturas siguientes se agregan al final, recortado a `MAX_EXCERPT_CHARS`. El modelo ve el mismo texto que queda guardado, así que cada cita apunta al texto que leyó.
- Una fuente se puede citar solo si fue capturada, tiene extracto y cumple `source.schema.json`. Se usa el mismo criterio para las citas y para las fuentes que devuelve el agente.
- Los textos que ve el usuario están en `backend/src/constants/case-file-agent-messages.ts`. Las descripciones de las herramientas para el modelo están en `backend/prompts/case-file-agent/tools.json`.
- El límite de gasto corta en cualquier vuelta. El de llamadas corta solo si la vuelta pide herramientas que lo superarían: una ejecución que usó todas sus llamadas igual puede cerrar su última vuelta. Hay que decidir si `entregar_ficha` cuenta contra el límite. Propuesta: que no cuente, para que una investigación que agotó sus llamadas pueda entregar igual.
- Ante cualquier error, el agent-run se cierra en `failed` antes de relanzar el error. El agent-run final se valida contra el contrato antes de devolverlo.
- Riesgo abierto: el `input` de cada paso guarda la `consulta` que escribe el modelo. El prompt le prohíbe poner datos personales, pero el código no lo filtra.
- Extractos recortados a `MAX_EXCERPT_CHARS` (4.000 caracteres) y máximo 5 resultados por búsqueda, en `backend/src/constants/case-file-agent.ts`.
- La entrada al modelo solo lleva ids internos (`settlement_id`, `land_id`) y datos públicos del caso.
