# Handoff: benjamin

## Última actualización
2026-12-05

## Herramienta y cuenta en uso
Claude Code, perfil AWS local `hif`

## T00, monorepo (rama chore/monorepo-workspaces)
- npm workspaces con un solo lockfile en la raíz; `packages/pipeline/` se movió a `backend/pipeline/`.
- Tipos generados en `shared/contracts/` (`@hif/contracts`).
- Probar: en la raíz `npm install`, `npm run build`, `npm test`. En `backend/`: `npm run package:local` y `npm run dev`.
- No se probó `npm run deploy` con workspaces.
- Alonso: después del merge, borrar `node_modules` locales, ejecutar `npm install` en la raíz y trabajar en `backend/pipeline/`.

## Qué hice
- Terraform en `infra/` y backend con Serverless conectado a esa infraestructura, rama `feat/infra-terraform`.
- Pasan `fmt`, `validate` y `tflint`, una prueba de Terraform con AWS simulado, `typecheck`, lint y formato del backend, el empaquetado local y `GET /api/health` en local. No se ha ejecutado `plan` contra AWS, `apply` ni `deploy`.

## Qué falta
- Visto bueno para aplicar y desplegar.
- Confirmación del orquestador de `knowledge/decisions/serverless-backend.md` y ajuste de `CLAUDE.md` sección 10.
- Lógica de fichas, actas, voz y worker.
- Proteger `POST /api/reports` y `POST /api/voice/query` y fijar un tope de gasto en la consola de Anthropic.

## Qué está roto o limitado
- Solo responde `GET /api/health`; las demás rutas devuelven 503.
- El worker queda deshabilitado con `WORKER_ENABLED=false`.
- La cuota de concurrencia Lambda de la cuenta es 10: no hay concurrencia reservada.
- Serverless v3 avisa que `nodejs22.x` no está en su lista de runtimes; empaqueta igual.

## Cómo probarlo
Local: en `backend/`, completar `.env` desde `.env.example` y ejecutar `npm run dev`.

Despliegue:
1. En `infra/bootstrap`: `terraform init` y `terraform apply` para crear el bucket de estado.
2. En `infra`: copiar `backend.hcl.example` a `backend.hcl` y `terraform.tfvars.example` a `terraform.tfvars`.
3. `terraform init -backend-config=backend.hcl`, `terraform plan -out=hif.tfplan`, revisar y `terraform apply hif.tfplan`.
4. Confirmar la suscripción de correo de SNS y cargar las llaves con `aws ssm put-parameter --overwrite --type SecureString --key-id alias/hif-dev-data`, sin dejarlas en el historial del shell.
5. En `backend/`: `npm run deploy`.
6. En `infra`: poner `connect_backend = true` y repetir `plan` y `apply`.
7. Subir el frontend compilado y `data/` al bucket web e invalidar la distribución.
