---
type: decision
title: "Arquitectura completa con respaldo mínimo"
description: "El objetivo es la arquitectura completa; una versión mínima queda como respaldo si a la hora de corte algo crítico no funciona."
tags: [arquitectura, respaldo, aws]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Arquitectura completa con respaldo mínimo

- Decisión: el objetivo es la arquitectura completa de la sección 8 de docs/PLAN.md. La versión mínima queda solo como plan de respaldo si a la hora de corte algo crítico no funciona.
- Versión mínima: frontend y datos estáticos en S3 + CloudFront, una sola Lambda con Function URL detrás de CloudFront que genera la ficha de forma síncrona, fichas de la demo pre-generadas y acta solo descargable.
- Plazo: se decide a más tardar el domingo a las 08:00. La decisión la toma el orquestador.

## Relaciones

- Ambas versiones se despliegan con [decisions/terraform](terraform.md).
- En la versión mínima, la [product/decision-report](../product/decision-report.md) se genera de forma síncrona y el acta de [product/weighting-and-record](../product/weighting-and-record.md) solo se descarga.
