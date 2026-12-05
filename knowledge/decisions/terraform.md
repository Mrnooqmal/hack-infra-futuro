---
type: decision
title: "Infraestructura con Terraform"
description: "La infraestructura se crea con Terraform, en vez de AWS CDK."
tags: [infraestructura, terraform, aws]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Infraestructura con Terraform

- Decisión: la infraestructura se crea con Terraform, salvo lo que despliega el backend. Nada se crea a mano en la consola. Todo recurso lleva la etiqueta `project=hif-2026`.
- Fecha: 2026-12-05, decisión del equipo.
- Reemplaza a: AWS CDK en TypeScript, que era el plan original.
- Ubicación de los archivos `.tf`: `infra/`, según [decisions/terraform-layout](terraform-layout.md). Las Lambdas y la API quedan en Serverless, según [decisions/serverless-backend](serverless-backend.md).
- Despliegue: `terraform apply` desde un equipo con credenciales. GitHub Actions con OIDC solo si sobra tiempo.

## Relaciones

- Deja fuera de [decisions/typescript-everywhere](typescript-everywhere.md) a la infraestructura.
- Despliega la arquitectura de [decisions/full-architecture-with-fallback](full-architecture-with-fallback.md).
