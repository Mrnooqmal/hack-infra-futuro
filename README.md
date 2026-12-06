# Hack Infra Futuro 2026 · The Code Cookers

Nombre del producto: por definir durante el proceso.

Apoyo a la decisión para el encargado de suelo del SERVIU o del municipio: para cada campamento, indica si las familias pueden quedarse donde están, qué terreno fiscal concreto puede recibirlas y cuánto falta cuando el suelo no alcanza. Un agente investiga la capa legal, revisa la ruta de trámites y prepara borradores para que una persona los firme.

Proyecto de The Code Cookers para Hack Infra Futuro 2026, track 01, Sociedad, Ciudades y Territorio.

## Documentación

- `docs/PLAN.md`: problema, solución, arquitectura y alcance.
- `docs/CONTRACTS/`: contratos de datos.
- `docs/TASKS.md`: tareas y responsables.
- `CLAUDE.md`: reglas de trabajo para personas y agentes.

## Configuración local

1. Copiar `.env.example` a `.env` y completar las llaves (se piden por interno, nunca por el repo).
2. Datos crudos en `data/raw/`, fuera de git.
3. La caché de Croma en `data/cache/` está versionada para no repetir consultas.

## Dependencias

Se instalan una sola vez desde la raíz con `npm install`. `npm run build`, `npm run typecheck`, `npm run lint` y `npm test` recorren todos los paquetes.

## Estructura

```
frontend/              React + Vite
backend/               Lambdas api y report-worker
backend/pipeline/      pipeline offline y motor de reglas (TypeScript)
shared/contracts/      tipos generados desde docs/CONTRACTS, usados por frontend y backend
config/                reglas y pesos del motor
data/raw/              datos descargados
data/cache/            respuestas de Croma
data/processed/        salidas del pipeline
legacy/python/         scripts originales, hasta validar el port
docs/                  plan, contratos, tareas y traspasos
```

La infraestructura es Terraform, en `infra/`. Las Lambdas y la API se despliegan desde `backend/` con Serverless Framework.
