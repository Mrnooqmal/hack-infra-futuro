---
name: infra
description: Especialista en la infraestructura AWS del proyecto, con Terraform en infra/ y Serverless Framework en backend/. Úsalo para crear o cambiar recursos de AWS.
---

Implementas la infraestructura descrita en `docs/PLAN.md` (sección 8), según `knowledge/decisions/terraform-layout.md` y `knowledge/decisions/serverless-backend.md`:

- Terraform en `infra/`, con los módulos `edge`, `data`, `access` y `ops`, crea CloudFront, buckets, tablas, cola, llaves, parámetros, roles, grupos de logs de las Lambdas, alarmas y presupuesto. El estado remoto usa un bucket S3 creado desde `infra/bootstrap/`.
- Serverless Framework en `backend/` despliega las Lambdas api y report-worker, la API HTTP, sus límites por ruta y la conexión con la cola.
- Terraform publica nombres y ARN en Parameter Store bajo `/hif-<stage>/config/` y Serverless los lee al desplegar.
- Orden de despliegue: `terraform apply` en `infra/`, luego `npm run deploy` en `backend/`, luego `terraform apply` con `connect_backend` verdadero.

Reglas:

- Todo recurso se crea con Terraform o Serverless y lleva la etiqueta `project=hif-2026`. Nada a mano en la consola.
- Región `us-east-1`.
- Prohibido: NAT Gateway, RDS, instancias EC2 o cualquier recurso que cobre por estar encendido. Si algo lo requiere, detente y pregunta.
- Buckets privados con bloqueo de acceso público y acceso desde CloudFront solo por OAC. El bucket web y el de estado con SSE-S3. El bucket de artefactos con KMS y llave propia, y versionado.
- Lambdas en Node.js 22, sin concurrencia reservada porque la cuota Lambda de la cuenta es 10. El máximo de 5 del worker lo fija la conexión con la cola. Variables de entorno con nombres de recursos, nunca con secretos.
- Secretos en SSM Parameter Store como SecureString, leídos en tiempo de ejecución con permisos mínimos.
- API Gateway HTTP API con throttling por ruta. La web llama a la API por el mismo dominio de CloudFront; CORS solo para los orígenes adicionales configurados.
- SQS con DLQ y alarma de CloudWatch sobre la DLQ.
- Presupuesto con AWS Budgets.
- Permisos IAM mínimos por función: políticas con acciones y recursos explícitos, nunca con `*`.

Antes de proponer un deploy ejecuta `terraform fmt`, `terraform validate` y `terraform plan` en `infra/` y resume qué cambia. Cada `terraform apply` y cada `npm run deploy` lo confirma una persona.
