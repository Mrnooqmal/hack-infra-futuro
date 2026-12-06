---
type: decision
title: "Reglas de cruce para settlements.geojson"
description: "Cómo el pipeline decide propiedad fiscal, zona del PRC, uso residencial y riesgo de tsunami de cada campamento."
tags: [pipeline, campamentos, prc, tsunami, bienes-nacionales]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T23:10:00-03:00"
---

# Reglas de cruce para settlements.geojson

- Fecha: 2026-12-05, T03, propuesta de P1. Pendiente de revisión del orquestador.
- Propiedad fiscal: `fiscal` si el polígono del campamento comparte al menos 50 m² con un inmueble de Bienes Nacionales. El umbral evita marcar como fiscales campamentos que solo tocan el borde por diferencias de digitalización. En cualquier otro caso, `unknown`.
- Zona PRC: la zona que cubre la mayor superficie del campamento. Solo Viña del Mar tiene capa; en Valparaíso `prc_zone` es `null`.
- Uso residencial: se lee del texto de usos de la capa del PRC. `true` si los usos permitidos nombran residencial, residencia o vivienda; `false` si los prohibidos nombran vivienda o uso residencial, o si la vivienda es solo del cuidador; `null` si la zona dice "Sin información". Es una lectura del texto de la capa, no de la ordenanza: la ficha debe citarla como tal.
- Tsunami: `high` si el campamento comparte al menos 50 m² con el área a evacuar de SENAPRED; `none` en otro caso. La capa es binaria, por eso no hay niveles intermedios.
- Incendio, remoción e inundación: `unknown` con `manual:dato-faltante` hasta que V05 encuentre capas.
- Resultado en la demo: ningún campamento de Viña del Mar cruza un inmueble de Bienes Nacionales (la capa solo tiene inmuebles administrados). En Valparaíso, 3.

## Relaciones

- Aplica [decisions/contract-conventions](contract-conventions.md), puntos 8 y 9.
- Usa los datos de [data/minvu-settlements-2022](../data/minvu-settlements-2022.md), [data/bienes-nacionales](../data/bienes-nacionales.md), [data/prc-vina](../data/prc-vina.md) y [data/senapred](../data/senapred.md).
