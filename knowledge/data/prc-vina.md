---
type: data-source
title: "Plan regulador de Viña del Mar"
description: "Zonas del plan regulador de Viña del Mar con usos permitidos y prohibidos."
tags: [prc, vina-del-mar, arcgis, uso-de-suelo]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Plan regulador de Viña del Mar

- Qué trae: 2.531 zonas con usos permitidos y prohibidos, desde ArcGIS Hub de Viña del Mar.
- Estado: descargado.
- Límites conocidos: la capa no trae altura, densidad ni constructibilidad. El uso residencial se lee del texto de usos de la capa ([decisions/settlement-layer-rules](../decisions/settlement-layer-rules.md)).
- Densidad (T12): sale de la ordenanza, D.A. 10.949 de 2002 (Ley Chile, idNorma 208029). La zona V7 remite a la Tabla 2 del artículo 6, que fija la densidad según la superficie del predio (de 239 a 434 viv/há). Está en `config/prc-density.json` con fuentes `ley_chile:208029:art6` y `ley_chile:208029:art17`. El texto se obtuvo con el extractor web de Croma, porque Ley Chile bloquea la descarga directa y Croma no tiene la ordenanza en su base de normas.
- Texto para el agente: versión limpia de la ordenanza en `data/documents/ordenanza-prc-vina.md` (fuente `uploaded_document:ordenanza-prc-vina`), generada con `npm run ordinance-document` desde la caché de Croma sin guardar nombres: cada firmante queda como su cargo.
- Pendiente: la zona REP-2 se rige por el Plan Seccional Vistas de Agua Santa (Resolución 31-4-075 de 1999 del Gobierno Regional), que no está en Ley Chile ni en Croma. El terreno 05109-1050-122 queda sin densidad.

## Relaciones

- Es el [glossary/prc](../glossary/prc.md) de la comuna de la demo.
- Define si un terreno tiene uso residencial permitido. Si no lo tiene, requiere [glossary/habilitacion-normativa](../glossary/habilitacion-normativa.md).
