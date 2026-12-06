# Handoff: benjamin

## Última actualización
2026-12-06

## Herramienta y cuenta en uso
Claude Code, perfil AWS local `hif`

## Corpus legal local (rama feat/legal-corpus, sin commit)
- El agente busca primero en `data/processed/legal-corpus.json` (dictámenes y fallos ya depurados, con consulta, ruta de Croma y `retrieved_at`) y solo consulta Croma si el corpus no alcanza y la cuota lo permite. Decisión en `knowledge/decisions/legal-corpus.md` (draft); valores en `config/legal-corpus.json`.
- El corpus quedó sembrado con `--import-existing` desde `sources.json` y `agent-runs`: 18 dictámenes, 9 fallos y 10 consultas registradas. `live_queries_used` parte en 16.
- Probar: `npm run legal-corpus -w backend/pipeline -- --dry-run` (no llama a Croma) y `npm test`. Para que el agente use el corpus: `npm run case-files -w backend/pipeline -- --use-corpus`.
- Toca código de otros en `backend/pipeline/src/commands/case-files.ts` (bandera `--use-corpus`, `legalResearchPort` pasó a async).
- Falta: llenar el corpus en vivo (T29); conectar el decorador en el worker con `createS3CorpusStore`, las variables `LEGAL_CORPUS_BUCKET` y `LEGAL_CORPUS_OBJECT_KEY`, el bucket y el permiso IAM (no hecho, es de la API); agregar `.env.example` con esas dos claves.

## T05 y T20, motor de reglas (rama feat/engine-rules, en revisión)
- `npm run evaluate` en `backend/pipeline` genera `data/processed/evaluations.json` (uno por campamento) y `commune_summary.json` (uno por comuna). Valida con Ajv y revisa que cada `source_id` exista en `sources.json`.
- Reglas, fórmulas y tabla de riesgo en `knowledge/decisions/engine-rules.md`. Todo sale de `config/rules.json` (versión 0.2.0): se quitaron `weights` de nivel superior y `hard_constraints_not_weightable`; los perfiles suman 1,0 y hay prueba.
- Probar: `npm run evaluate` y `npm test` en `backend/pipeline` (pruebas en `test/engine.test.ts`).
- Falta: `services` y `legal_clean` quedan en 0 sin dato hasta que haya capa de servicios y regla legal; robustez (T22) en el navegador; el frontend (`landModel.ts`) usa `candidate_filters` y excluye cualquier riesgo alto y uso residencial no confirmado, distinto del motor; `docs/CONTRACTS/README.md` aún describe `weights_editable` como fuente de las claves de pesos, que se mantiene.

## T06, shell y mapa (PR #48, en main)
- Se llevaron al código los componentes del boceto de diseño: `Header` y `Sidebar` (expandido, íconos y panel en celular) en `frontend/src/components/shell/`, `AppLayout` en `layouts/` y la vista de mapa en `components/map/` (barra de cobertura, mapa con capas y leyenda, lista con búsqueda y filtro, detalle del campamento y hoja de selección en celular).
- Componentes base nuevos en `components/ui/`: Button, IconButton, Card, Tabs, Select, Input, Checkbox, StatusPill, Breadcrumbs, Drawer, Popover con MenuItem, EmptyState, ErrorState y Spinner.
- Datos reales: campamentos y terrenos desde `data/processed/`. `evaluations.json` y `commune_summary.json` son opcionales: mientras T05 no los publique, los campamentos salen "Sin evaluación" y la barra de cobertura muestra que el resumen aún no está disponible.
- Decisión registrada en `knowledge/decisions/frontend-foundation.md` (en `draft`).
- Probar: en `frontend/`, crear `.env` desde `.env.example` (`VITE_DATA_BASE_URL=/data`, `VITE_MAP_STYLE_URL`) y ejecutar `npm run dev`.
- Pasan typecheck, lint, prettier y build. Layout revisado en 1280 y 360 px, y el mapa revisado en navegador real: se ven los campamentos y los terrenos. Mergeado a `main` en el PR #48.
- Falta: candidatos y cobertura por campamento (depende de T05), router para los demás módulos (hoy aparecen como "Disponible pronto"), capa de inundación por tsunami (no hay geometría publicada en `data/processed/`).
- El bundle pesa unos 1,3 MB por MapLibre; se puede separar con import dinámico si hace falta.

## Rediseño del mapa y panel del agente (PR #57, en main)
- Escritorio: la lista de campamentos es la columna principal y el mapa un panel lateral de 400 px (`--size-map-panel`). En celular y tablet siguen las pestañas Mapa y Lista.
- Detalle del campamento en `SettlementDetail.tsx`: dos columnas simples (suelo y normativa, riesgos naturales), cobertura cercana y botón "Abrir expediente". Muestra los cuatro riesgos del contrato (tsunami, inundación, remoción en masa, incendio); `settlementModel.ts` expone `landChecks` y `riskChecks`.
- Botón "Abrir expediente" en el detalle y en la hoja de selección del mapa. Abre `AgentPanel.tsx` en la columna derecha: el mapa sale hacia la derecha, el panel entra por la derecha y la columna crece a 720 px (`--size-agent-panel`, duración y curva en `--duration-slide` y `--ease-slide`). Elegir otro campamento cierra el expediente y vuelve al mapa centrado en el nuevo.
- Terrenos elegibles en verde y descartados en rojo (`--color-land-eligible`, `--color-land-discarded`), con relleno de opacidad 0,4. La lista se desplaza hasta el campamento elegido en el mapa.
- Probar: `npm run dev` en `frontend/`; abrir un campamento y pulsar "Abrir expediente". Pasan typecheck, lint y prettier. No se revisó en navegador real ni en 360, 768 y 1280 px.
- Falta: el contenido del panel del agente. Hoy muestra un aviso de que no está conectado; el contenido real depende de T09 (API y `agent-run`) y T10 (vista de ficha). No se inventó ningún endpoint.
- Falta: mapa base con color. Hoy es el estilo `positron` (grises) de OpenFreeMap; para tener áreas verdes y agua hay que cambiar `VITE_MAP_STYLE_URL` (por ejemplo al estilo `bright`) y actualizar `knowledge/decisions/frontend-foundation.md`.
- Falta: el ancho del panel lateral no se guarda al recargar; se probó un tirador para ajustarlo y se descartó.

## T10, esqueleto del agente de expediente (rama feat/frontend-case-file-skeleton)
- `AgentPanel` ahora monta `components/caseFile/CaseFilePanel.tsx`: encabezado con estado de la ficha y "Volver a ejecutar"; pestañas Agente (pasos del agente en vivo, llamadas, gasto y modelo, conversación), Ficha (resumen, recomendación, cobertura, criterios, capa legal, datos faltantes y fuentes con extracto), Trámites (ruta con estado por paso, base legal, evidencia y borradores con copiar) y Documentos (carga de varios archivos con arrastrar y soltar); compositor fijo abajo con adjuntar, texto y dictado por micrófono (Web Speech API, `es-CL`; deshabilitado si el navegador no lo soporta).
- Cada número de fuente abre la pestaña Ficha y enfoca la fuente citada.
- Servicio en `services/api/caseFile.ts`, con tipos de `@hif/contracts` (`ReportJob`, `AgentRun`, `VoiceQuery*`). Si `VITE_API_BASE_URL` está vacía, usa `caseFileMock.ts`, que simula la ejecución paso a paso con datos ficticios y muestra el aviso "Modo simulado". Para conectar el backend basta con definir `VITE_API_BASE_URL` (falta agregarla a `.env.example`).
- Hooks: `useCaseFile` (consulta `GET /api/reports/{id}` y `GET /api/agent-runs/{id}` cada `REPORT_POLL_INTERVAL_MS` mientras está en curso), `useAgentChat`, `useCaseDocuments`, `useSpeechInput`.
- Componentes base nuevos: `Textarea` y `FileUpload`; `StatusPill` suma los tonos `success` y `danger`.
- Pendiente de contrato: carga de documentos y conversación (ver hallazgos en docs/TASKS.md).
- Probar: `npm run dev` en `frontend/`, abrir un campamento, "Abrir expediente", "Generar ficha". Pasan typecheck, lint y prettier. Revisado en navegador real en 1280 y 360 px; falta 768 px.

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
