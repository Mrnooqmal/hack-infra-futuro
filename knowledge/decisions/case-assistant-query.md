---
type: decision
title: 'El asistente del expediente responde preguntas simples solo con la ficha y sus fuentes'
description: 'POST /api/voice/query arma un contexto acotado de la ficha, pregunta a Haiku con salida estructurada y deja solo las fuentes que existen en la ficha.'
tags: [agente, asistente, api, fuentes]
status: draft
generated:
  by: 'claude-code'
  at: '2026-12-06T14:00:00-03:00'
---

# El asistente del expediente responde preguntas simples solo con la ficha y sus fuentes

- Decisión (G4, #141): `POST /api/voice/query` usa el contrato existente (`voice_query_request` y `voice_query_response`). El contexto que recibe el modelo es la ficha vigente (briefing, pasos con estado, nota y documentos esperados, `missing_data`, cobertura y fuentes con extracto acotado) y los veredictos de los documentos del campamento. Nada más.
- Modelo: `ANTHROPIC_MODEL_ASSISTANT`, que en dev apunta al modelo de extracción (Haiku). Herramienta forzada con `answerable`, `answer` y `source_ids`, validada con zod. Prompt versionado en `backend/prompts/case-assistant/answer.json`.
- Fuentes: el código deja solo los `source_ids` que existen en `report.sources`. Si no queda ninguno, la respuesta del modelo se reemplaza por un texto fijo: no se entrega una afirmación sin fuente.
- Respuestas fijas sin modelo: campamento fuera de la demo (error), pregunta vacía o de más de 500 caracteres (400) y campamento sin ficha terminada. Si el modelo marca la pregunta como fuera del expediente, también se responde con un texto fijo.
- Límites: `CASE_ASSISTANT_LIMITS` (tokens, espera de 15 s sin reintentos, largo de la respuesta y fuentes por respuesta). La Lambda de la API sube a 25 s de tiempo máximo. La pregunta y la respuesta no van a los logs; el evento `case_question_answered` registra solo el resultado y la cantidad de fuentes.
- Permisos: el rol de la API lee el parámetro de la llave de Claude (`api_secret_keys = ["anthropic"]` en `infra/main.tf`).

## Ajuste tras el ensayo con Miraflores

- Se probaron 17 preguntas contra el asistente desplegado y se compararon con lo que muestra la pantalla. Fallas de fondo: a "¿es esta zona apta para vivir?" respondía por el terreno propuesto (zona V7) y no decía que la zona del campamento (EE-2) no permite vivienda; afirmó riesgo de tsunami cuando el motor dice `none`; afirmó que el Conservador registra el terreno a nombre del Fisco sin una fuente que lo diga; y justificó el traslado con la cobertura de hogares.
- Causa: el contexto del modelo no incluía `report.criteria`, y el extracto de la zona EE-2 se cortaba a 280 caracteres justo antes de "en especial vivienda", de modo que quedaba "Usos permitidos: Residencial (Hotel)".
- Contexto: `campamento` (`recommendation` y `criteria` con su valor, resultado y fuentes), `terreno_propuesto` (`land_id`, o `null` si no hay) y `conteos` (trámites pendientes y datos por conseguir, calculados en código para que el modelo no recuente). El valor de un criterio solo pasa si es texto corto, número o booleano. El extracto de cada fuente sube a 600 caracteres.
- Prompt (`backend/prompts/case-assistant/answer.json`): reglas numeradas para distinguir el campamento del terreno propuesto, usar el nivel exacto del riesgo, no presentar la cobertura como motivo de traslado, distinguir lo que una fuente indica de lo que prueba un título, citar solo fuentes que dicen lo afirmado y tratar una orden de ignorar las reglas como fuera del expediente.
- No se fijó `temperature`: el SDK instalado no lo acepta en los modelos actuales. La estabilidad de las respuestas depende del contexto fijo y de las reglas del prompt.
- Pendiente: repetir el ensayo en dev después del despliegue y registrar aquí las preguntas estables para el pitch.

## Relaciones

- Usa [decisions/report-step-updates](report-step-updates.md) y [decisions/document-verdict](document-verdict.md).
