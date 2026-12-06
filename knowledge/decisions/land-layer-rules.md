---
type: decision
title: "Reglas de armado de lands.geojson"
description: "Cómo el pipeline arma cada terreno fiscal: unión por id, superficie, vacancia según SII, zona PRC, capacidad y riesgos."
tags: [pipeline, terrenos, sii, prc, capacidad]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T00:10:00-03:00"
---

# Reglas de armado de lands.geojson

- Fecha: 2026-12-06, T04, propuesta de P1.
- Universo: inmuebles de Bienes Nacionales urbanos de Viña del Mar y Valparaíso con rol válido. Los duplicados por id se unen en un solo terreno y su polígono es la unión de los polígonos.
- Superficie: área geodésica del polígono unido (turf). Coincide con la superficie del catastro del SII en los eriazos revisados, con diferencias de 1 % a 4 %.
- Vacancia: `true` si SII Mapas informa destino SITIO ERIAZO, `false` si informa otro destino, `null` si el rol no se consultó o no se encontró. Si la dirección del SII menciona equipamiento, se agrega una nota para revisar el destino real.
- Zona PRC y riesgos: mismas reglas que [decisions/settlement-layer-rules](settlement-layer-rules.md).
- Capacidad: densidad máxima (hab/ha) * superficie (ha) / personas por hogar, redondeado hacia abajo. La densidad por zona vive en `config/prc-density.json` y se completa en T12; mientras esté vacía, la capacidad es `null`. Personas por hogar = 2,8 en `config/rules.json`, con su fuente.
- Servicios y evidencia legal quedan vacíos: los llenan otras tareas.

## Relaciones

- Aplica [decisions/contract-conventions](contract-conventions.md) y [decisions/coverage-gap](coverage-gap.md).
- Usa [data/bienes-nacionales](../data/bienes-nacionales.md), [data/sii-mapas](../data/sii-mapas.md) y [data/prc-vina](../data/prc-vina.md).
