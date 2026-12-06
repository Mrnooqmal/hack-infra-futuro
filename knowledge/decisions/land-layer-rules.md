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
- Capacidad (actualizado en T12): viviendas por hectárea de la tabla de densidad de la ordenanza * superficie (ha), redondeado hacia abajo. `config/prc-density.json` asocia cada zona a una tabla que fija la densidad según la superficie del predio; `max_density_hab_ha` es el valor en habitantes de esa misma fila. No se usa 2,8 personas por hogar: la ordenanza de Viña del Mar equivale 1.734 hab/há a 434 viv/há (4 por vivienda), y dividir por 2,8 daría un 43 % más de hogares de los que la norma permite construir.
- Zonas con densidad cargada: V7 (D.A. 10.949/2002, art. 17 y Tabla 2 del art. 6). REP-2 viene de un plan seccional que no está en el texto del D.A. 10.949 y queda sin densidad.
- La densidad neta máxima es un techo normativo. La cabida real depende de alturas, rasantes, pendiente y del proyecto.
- Servicios y evidencia legal quedan vacíos: los llenan otras tareas.

## Relaciones

- Aplica [decisions/contract-conventions](contract-conventions.md) y [decisions/coverage-gap](coverage-gap.md).
- Usa [data/bienes-nacionales](../data/bienes-nacionales.md), [data/sii-mapas](../data/sii-mapas.md) y [data/prc-vina](../data/prc-vina.md).
