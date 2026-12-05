---
type: data-source
title: "Croma"
description: "API usada para consultar SII, dictámenes de Contraloría, fallos judiciales y normas de Ley Chile."
tags: [croma, contraloria, fallos, ley-chile, cache]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Croma

- Qué trae:
  - SII por rol (ver [data/sii-mapas](sii-mapas.md)).
  - Dictámenes de Contraloría: funciona, con filtro por fecha y texto completo.
  - Fallos de la Corte Suprema y las Cortes de Apelaciones: funciona. Hay fallos de desalojo en Viña y Marga Marga.
  - Normas de Ley Chile: funciona (OGUC y artículos).
  - Extracción de la ordenanza en PDF.
- Estado: en uso. Compite por premio de mejor uso.
- Límites conocidos: tiene límite de consultas. Por eso se usa caché desde el primer minuto, versionada en `data/cache/`, y el pipeline solo consulta lo que falta.

## Relaciones

- Entrega la capa legal y los textos de normas de la [product/decision-report](../product/decision-report.md), incluidos los artículos de [glossary/oguc-lguc](../glossary/oguc-lguc.md).
- El formato exacto de su caché está en [decisions/python-port](../decisions/python-port.md).
