---
type: data-source
title: "Catastro de campamentos MINVU 2022"
description: "Campamentos de la región de Valparaíso según el catastro 2022 del MINVU."
tags: [minvu, campamentos, shapefile]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Catastro de campamentos MINVU 2022

- Qué trae: campamentos en formato shapefile. El pipeline construye `settlements.geojson` con hogares, área, propiedad fiscal por cruce de polígonos y riesgo tsunami (T03).
- Estado: descargado. 255 campamentos en la región de Valparaíso.
- Límites conocidos: los datos son de 2022. Hay que declarar la fecha en pantalla y, si se puede, actualizar con el visor 2026. El catastro 2026 está en un visor y su descarga está por confirmar.

- Superficie: los campos `SUP_M2` y `Shape_Area` del shapefile están medidos en Web Mercator y sobrestiman la superficie cerca de un 42 % a la latitud de Viña del Mar (Manuel Bustos: 95,3 ha en `SUP_M2` frente a 66,8 ha geodésicas). El pipeline no los usa: `area_m2` es el área geodésica del polígono (turf), y así lo dice el extracto de la fuente.

## Relaciones

- La propiedad fiscal de cada campamento sale del cruce con los polígonos de [data/bienes-nacionales](bienes-nacionales.md).
- El riesgo de tsunami sale de [data/senapred](senapred.md).
