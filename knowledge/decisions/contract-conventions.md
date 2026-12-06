---
type: decision
title: "Convenciones de los contratos"
description: "Reglas acordadas en T01 para ids de fuentes, cálculo geográfico, puntaje, ficha sin datos suficientes, hash del acta, API y clasificación de datos."
tags: [contratos, api, fuentes, motor, acta]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-05T21:10:00-03:00"
---

# Convenciones de los contratos

- Fecha: 2026-12-05, propuestas aprobadas por el orquestador en T01. Confirmadas por P1, P2, P3 y P4.
- Detalle normativo: `docs/CONTRACTS/README.md`. Este concepto resume las decisiones.

Decisiones:

1. La API tiene contrato propio en `api.schema.json`: solicitud de ficha, estado del trabajo (`pending`, `running`, `done`, `failed`), acta creada, consulta de voz y error con código, mensaje y `trace_id`.
2. El frontend envía el acta sin `id` ni `content_hash` (`decision-request.schema.json`). El servidor asigna el id y calcula el hash SHA-256 sobre JSON canónico (RFC 8785).
3. Todo `source_id` sigue el formato `<type>:<referencia>`. Los fallos llevan el tribunal en el id y las normas se citan por artículo.
4. Los campos `personal` están listados en el README; el resto es `public`. `confirmed_by` guarda un rol, nunca un nombre.
5. Las claves de pesos y los perfiles son enums alineados con `weights_editable` y `profiles` de `config/rules.json`. Las restricciones duras son enums del contrato; la config define cuáles aplican a campamentos (`stay.blocking`) y a terrenos (`candidate_filters`).
6. Los candidatos bloqueados se muestran al final del ranking con puntaje 0 y el motivo.
7. `score` = suma de `points`, con `points` = 100 * `weight` * `normalized`.
8. Áreas y distancias geodésicas con `@turf/turf`, sin reproyectar.
9. Un riesgo sin capa se declara `unknown` con `manual:dato-faltante` y va a `missing_data`.
10. Sin información suficiente, la ficha no tiene ruta de trámites (`procedure_route: null`).
11. La capacidad estimada usa las viviendas por hectárea de la tabla de densidad de la ordenanza por el área, sin dividir por personas por hogar (cambio de T12, ver [decisions/land-layer-rules](land-layer-rules.md)). Personas por hogar = 2,8 (Censo 2024, INE) queda en `config/rules.json` solo como dato demográfico.
12. Las distancias a servicios llevan sus propias fuentes.
13. Las fuentes de dictámenes, fallos y normas llevan `excerpt` obligatorio.
14. Campamento: `cnc2022-<folio>` del catastro MINVU 2022. Terreno: `<código comuna>-<rol>`, porque el rol se repite entre comunas. Las fuentes de SII, Bienes Nacionales y PRC también llevan el código de comuna. Los roles "NO REGISTRADO" quedan fuera y los duplicados de Bienes Nacionales se unen.
15. Cada paso de la ruta de trámites lleva `requirement`, la frase verificable que el agente revisa contra la evidencia.
16. La caché de Croma de Contraloría y del Poder Judicial queda fuera del repo porque trae nombres reales. Al repo, a las fichas y a los registros del agente llegan solo extractos con cada nombre reemplazado por su rol.
17. Las fuentes `web` usan `web:<organismo>-<conjunto>`.
18. Los textos oficiales completos (ordenanzas, decretos) se suben con cada nombre de persona reemplazado por su cargo, también el de quienes firman.
19. Si un código de zona del PRC se repite en sectores distintos, el id de la fuente lleva el sector: `prc:<comuna>:<zona>.<sector>`.
20. El catastro MINVU 2026 se cruza con los ids de 2022 y puede fijar `land_ownership: fiscal` y `policy_status: radicacion_in_progress`, siempre con su fuente.
21. Las cifras del motor se citan como `rules_engine:<rules_version>:<settlement_id>`, con el resultado en `excerpt`.

## Relaciones

- Aplica [product/principles](../product/principles.md): todo dato con fuente y nada inferido.
- La decisión 10 sigue la lógica de [product/decision-report](../product/decision-report.md): la ruta de trámites supone una decisión tomada.
- El acta de la decisión 2 es la de [product/weighting-and-record](../product/weighting-and-record.md).
