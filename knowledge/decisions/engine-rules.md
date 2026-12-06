---
type: decision
title: "Reglas del motor de evaluación"
description: "Cómo el motor decide la recomendación de cada campamento, bloquea y puntúa terrenos candidatos, calcula la cobertura y resume la comuna."
tags: [motor, reglas, puntaje, cobertura, riesgo]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T02:00:00-03:00"
---

# Reglas del motor de evaluación

- Fecha: 2026-12-06, T05 y T20, aprobadas por el usuario. Pendiente de revisión del orquestador.
- Comando: `npm run evaluate` en `backend/pipeline`. Lee `settlements.geojson`, `lands.geojson`, `sources.json` y `config/rules.json`; escribe `evaluations.json` y `commune_summary.json`, validados con los esquemas de `docs/CONTRACTS` y con los `source_id` presentes en `sources.json`.
- Todos los umbrales, tablas, pesos y etiquetas salen de `config/rules.json` (versión 0.2.0).

## Recomendación por campamento

- `relocate`: tiene un bloqueo duro de `stay.blocking`: `risk_high` (tsunami o remoción en masa en nivel de `candidate_filters.exclude_risk_levels`) o `residential_not_allowed` (la zona PRC no permite vivienda).
- `insufficient_information`: sin bloqueo, pero la zona PRC no se conoce (`prc_zone` nula, o `residential_allowed` nulo). Hoy son todos los de Valparaíso.
- `stay`: en otro caso. `coverage` es `null` y `candidates` va vacío.
- `criteria`: zona conocida, uso residencial, un criterio por riesgo (`risk_tsunami`, `risk_landslide`, `risk_wildfire`) y `services` y `legal_clean` con `passes` null mientras ningún candidato tenga dato.

## Riesgo

- Redefine `risk_high`: significa tsunami alto o remoción alta. El incendio alto no bloquea (ver [decisions/wildfire-warning](wildfire-warning.md)): `passes` false en `criteria` y criterio `risk` en 0 por la tabla.
- Tabla `risk_scores`: none 1,0; low 0,67; medium 0,33; high 0,0; unknown 0,5.
- `risk.normalized` es el del peor nivel conocido entre tsunami, remoción e incendio. Los niveles `unknown` no entran al cálculo y quedan visibles en `raw_value`; si ningún tipo tiene dato, vale el puntaje de `unknown`.

## Terrenos candidatos

- Universo: terrenos de la misma comuna a no más de `max_distance_m` (distancia geodésica entre centroides, turf).
- Bloqueos (`blocking_issues`): `risk_high`, `residential_not_allowed` (solo si la zona se conoce y no permite vivienda) y `not_vacant` (`vacant.value` false). Un dato desconocido no bloquea y queda con `passes` null o con el puntaje de `unknown`.
- Los bloqueados van al final, con `score` 0 y `normalized` 0 en el desglose (se conserva `raw_value`). Los demás se ordenan por puntaje, distancia e id.

## Puntaje

- `distance`: 1 hasta `full_points_until`, 0 desde `zero_points_at`, lineal entre ambos (`distance_scoring_m`).
- `capacity_fit`: `min(1, capacidad estimada / hogares)`; sin capacidad, 0.
- `risk`: ver arriba.
- `services`: promedio del puntaje lineal (`services_scoring_m`) de las distancias disponibles; sin datos, 0 con `raw_value` null.
- `legal_clean`: 0 con `raw_value` null hasta que se defina su regla.
- No se redistribuyen pesos en el servidor: cada criterio lleva `normalized` de 0 a 1 para que el navegador recalcule con cualquier peso.
- `points` = 100 * peso * `normalized`; `score` = suma de `points` con el perfil `default`. Redondeo: `normalized` a 4 decimales, `points` y `score` a 2, distancias a 1 (constantes en `constants/engine.ts`).
- Perfiles `default`, `serviu`, `municipio` y `comite` en `config/rules.json`; cada uno suma 1,0 (lo verifica una prueba). Se eliminó el bloque `weights` de nivel superior y `hard_constraints_not_weightable`, que repetían información.

## Cobertura y comuna

- `coverage.covered_households`: suma de capacidades de los candidatos sin bloqueos, en orden de ranking, con tope en `households`. `status`: `none`, `covered`, `partial` o `unknown` según el esquema.
- Se calculan candidatos y cobertura para `relocate` e `insufficient_information`.
- `commune_summary.json`: cada terreno cuenta una vez si no tiene bloqueos y está dentro de la distancia máxima de algún campamento de la comuna, sea cual sea su recomendación. `households` suma todos los campamentos de la comuna.
- `households` de `commune_summary.json` suma todos los campamentos de la comuna, incluidos los que el motor recomienda `stay` (en Viña, 6.790 de 8.070 hogares), porque [decisions/coverage-gap](coverage-gap.md) compara el suelo contra la demanda total.
- `eligible_lands` y `capacity_households` incluyen terrenos que son candidatos de campamentos `stay`. En Viña el resumen cuenta 5 terrenos y 573 viviendas; las evaluaciones, que solo listan candidatos de `relocate` e `insufficient_information`, muestran 3 terrenos y 505 viviendas.
- Los candidatos de un campamento son solo terrenos de su misma comuna.
- La robustez frente a cambios de pesos no se calcula aquí: es de T22 en el navegador.

## Relaciones

- Aplica [decisions/coverage-gap](coverage-gap.md), [decisions/wildfire-warning](wildfire-warning.md) y [decisions/stay-before-relocate](stay-before-relocate.md).
- Usa los datos de [decisions/settlement-layer-rules](settlement-layer-rules.md) y [decisions/land-layer-rules](land-layer-rules.md).
