# Handoff: benjamin

## Última actualización
2026-12-05

## Herramienta y cuenta en uso
Claude Code, perfil AWS local `hif`

## Qué hice
- Terraform de la arquitectura de `docs/PLAN.md` sección 8 en `infra/`, rama `feat/infra-terraform`.
- Pasa `fmt`, `validate` y `tflint`. No se ha ejecutado `plan` contra AWS ni `apply`.

## Qué falta
- Visto bueno para aplicar.
- Anotar `infra/` como ubicación de los `.tf` en `CLAUDE.md`, `docs/PLAN.md`, `docs/TASKS.md` y `README.md`. Ya está en `knowledge/decisions/`.
- Reemplazar `backend/serverless.yml`, según `knowledge/decisions/terraform.md`.
- Generar los paquetes de `api` y `report-worker` y pasarlos en `api_package_path` y `worker_package_path`.
- Proteger `POST /api/reports` y `POST /api/voice/query` y fijar un tope de gasto en la consola de Anthropic.

## Qué está roto o limitado
- La cuota de concurrencia Lambda de la cuenta es 10: `worker_reserved_concurrency` queda en -1 y el límite de 5 lo pone el origen de eventos.
- Sin paquetes reales solo responde `GET /api/health` y el worker queda deshabilitado.

## Cómo probarlo
1. En `infra/bootstrap`: `terraform init` y `terraform apply` para crear el bucket de estado.
2. En `infra`: copiar `backend.hcl.example` a `backend.hcl` y `terraform.tfvars.example` a `terraform.tfvars`.
3. `terraform init -backend-config=backend.hcl`, `terraform plan -out=hif.tfplan`, revisar y `terraform apply hif.tfplan`.
4. Confirmar la suscripción de correo de SNS.
5. Cargar las llaves con `aws ssm put-parameter --overwrite --type SecureString --key-id alias/hif-dev-data`, sin dejarlas en el historial del shell.
6. Subir el frontend compilado y `data/` al bucket web e invalidar la distribución.
