---
type: decision
title: "Organización del Terraform en infra/"
description: "Ubicación de los archivos .tf, estado remoto y desvíos respecto de las reglas del agente de infraestructura."
tags: [infraestructura, terraform, aws]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:28:41-03:00"
---

# Organización del Terraform en infra/

- Ubicación: los archivos .tf viven en `infra/`, con los módulos `edge`, `data`, `access` y `ops`. El estado remoto usa un bucket S3 que se crea desde `infra/bootstrap/`.
- Cifrado del bucket de artefactos: KMS con llave propia, por la sección 8 de CLAUDE.md. Difiere del SSE-S3 que indica `.claude/agents/infra.md`. El bucket web y el de estado usan SSE-S3.
- Concurrencia del worker: sin reserva, porque la cuota Lambda de la cuenta es 10. El máximo de 5 lo fija la conexión con la cola.
- CORS: la web llama a la API por el mismo dominio de CloudFront. Solo se habilitan los orígenes adicionales configurados.
- Lambdas y API: ver [decisions/serverless-backend](serverless-backend.md).

## Relaciones

- Concreta [decisions/terraform](terraform.md).
- Despliega la arquitectura completa de [decisions/full-architecture-with-fallback](full-architecture-with-fallback.md). La versión mínima de respaldo todavía no está escrita en Terraform.
