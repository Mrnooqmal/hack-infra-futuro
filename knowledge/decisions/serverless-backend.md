---
type: decision
title: "Serverless para el backend, Terraform para el resto"
description: "Las Lambdas y la API HTTP se despliegan con Serverless Framework; el resto de la infraestructura con Terraform."
tags: [backend, serverless, terraform, aws]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-05T20:37:54-03:00"
---

# Serverless para el backend, Terraform para el resto

- Decisión: Serverless Framework despliega las Lambdas api y report-worker, la API HTTP, sus límites por ruta y la conexión con la cola. Terraform crea CloudFront, buckets, tablas, cola, llaves, parámetros, roles, grupos de logs de las Lambdas, alarmas y presupuesto.
- Fecha: 2026-12-05, decisión de Benja S, confirmada por el orquestador el mismo día.
- Conexión: Terraform publica nombres y ARN en Parameter Store bajo /hif-<stage>/config/ y Serverless los lee al desplegar. Terraform lee la dirección de la API desde el stack de Serverless cuando connect_backend es verdadero.
- Orden de despliegue: terraform apply, luego npm run deploy en backend/, luego terraform apply con connect_backend verdadero.
- Desarrollo local: npm run dev no consulta AWS.

## Relaciones

- Cambia el alcance de [decisions/terraform](terraform.md): ya no reemplaza backend/serverless.yml.
- La organización de los archivos está en [decisions/terraform-layout](terraform-layout.md).
