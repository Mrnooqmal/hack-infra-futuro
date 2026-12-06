---
type: decision
title: "Agente de expediente"
description: "La parte agéntica del producto investiga la capa legal, lee los documentos cargados, revisa cada requisito de la ruta de trámites y prepara borradores; los números los calcula código determinista."
tags: [agente, ia, capa-legal, tramites, croma]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-05T21:40:00-03:00"
---

# Agente de expediente

- Decisión: el valor agéntico está en adelantar el trabajo legal y de tramitación, no en el cruce de datos. El cruce geográfico, la capacidad y el ranking siguen siendo código determinista.
- Fecha: 2026-12-05, aprobada por el orquestador.

## Qué hace

Para un campamento y el terreno elegido, el agente (modelo con herramientas tipadas):

1. Planifica qué necesita saber según el caso (por ejemplo, terreno fiscal sin uso residencial: dictámenes sobre destinación, fallos en la zona, artículos de la LGUC).
2. Busca en Croma (dictámenes, fallos, Ley Chile), lee los resultados y decide si busca más. Por ejemplo, si encuentra un fallo de desalojo, busca la causa.
3. Lee los documentos que carga el equipo (ordenanza del PRC, oficios, informes) y extrae parámetros con cita textual, como la densidad máxima de una zona.
4. Revisa cada paso de la plantilla de ruta de trámites contra la evidencia: cumplido, falta, en riesgo o desconocido.
5. Prepara borradores, empezando por la solicitud de destinación a Bienes Nacionales. Nunca los envía: los revisa y firma una persona.

## Límites

- El modelo decide y la infraestructura ejecuta: un servicio determinista valida cada salida contra el contrato, exige `source_id` existente con `excerpt` y rechaza lo que no cumple.
- Cada paso queda en un registro de auditoría (`agent-run`): qué vio, qué decidió, qué ejecutó, cuándo y con qué resultado. Se muestra en la ficha.
- Límite de llamadas y de gasto por ejecución; si se alcanza, se detiene y lo informa.
- La espera se muestra como trabajo: mientras el agente corre, la pantalla muestra cada paso a medida que ocurre (`GET /api/agent-runs/{id}`). No hay un tiempo máximo fijo para la ficha completa; el primer paso debe verse en menos de 5 s.
- Prompts en archivos versionados. Al modelo se envían solo ids internos y datos públicos.

## Alcance para la demo

- Núcleo: pasos 1 a 4 (T07, T09, T12).
- Si alcanza el tiempo: paso 5 con un solo borrador (T26).
- Fuera de alcance: vigilar dictámenes y fallos nuevos sobre terrenos ya evaluados. Queda como trabajo futuro para el pitch.

## Relaciones

- Produce la capa legal, la revisión de la ruta y los borradores de [product/decision-report](../product/decision-report.md).
- Usa [data/croma](../data/croma.md) como herramienta principal y los documentos cargados como fuente `uploaded_document`.
- Extrae la densidad que necesita [decisions/coverage-gap](coverage-gap.md).
- Respeta [product/principles](../product/principles.md): la IA interpreta y cita, nunca inventa datos ni decide por la persona.

## Implementación (T07)

- El extracto de un fallo usa solo campos estructurados de Croma (tipo de recurso, materias, descriptores, normas citadas y resultado), nunca el texto libre: con datos reales, el texto libre nombra a ocupantes, abogados y domicilios que ningún reemplazo por patrones garantiza quitar. Los títulos de fallos llevan tribunal y rol, nunca la carátula.
- El extracto de un dictamen es la materia redactada por la Contraloría, con cada nombre reemplazado por su rol mediante código, antes de que lo vea el modelo o el repo.
- Demo: Manuel Bustos y Simpson, con un gasto real de USD 0,78 (USD 0,32 las dos corridas finales).
