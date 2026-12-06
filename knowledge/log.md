# Log

## 2026-12-06

- T21: deslizadores y selector de perfil en el detalle del campamento; el ranking se recalcula en el navegador con la misma fórmula y orden del motor (verificado contra los 94 candidatos elegibles de `evaluations.json`). Ver [decisions/frontend-foundation](decisions/frontend-foundation.md).
- T11 (PR #77): Manuel Bustos vuelve a correr con `stay_fiscal` tras el catastro 2026. El agente no toma el catastro como prueba de dominio y pide la inscripción del Conservador. Gasto del agente acumulado: unos USD 2,0 de USD 3 aprobados.
- T06: el mapa marca los terrenos elegibles con las restricciones duras del motor y coincide con el resumen comunal (5 terrenos y 573 viviendas en Viña). El detalle del campamento muestra la cobertura y los candidatos de `evaluations.json`. Ver [decisions/frontend-foundation](decisions/frontend-foundation.md).
- Se integra el catastro MINVU 2026 ([data/minvu-settlements-2026](data/minvu-settlements-2026.md)) con las reglas de contratos: propiedad fiscal y radicación en curso. Corrección: el PRC de Viña del Mar ya no se aplica a campamentos ni terrenos de Valparaíso cercanos al límite comunal (4 campamentos y 2 terrenos lo tenían).
- Corrección: en el PRC de Viña del Mar cinco códigos de zona se repiten en sectores con usos distintos, y su fuente guardaba un solo extracto. El id de esas fuentes agrega el sector; cambio de convención propuesto en el README de contratos, pendiente del orquestador.
- T11 (PR #72): fichas de Manuel Bustos (radicar) y Miraflores Granadillas 6 y 5 (trasladar, 68 de 88) en `data/processed/reports/`. Gasto del agente acumulado: USD 1,59 de USD 3 aprobados. Manuel Bustos se vuelve a correr con `stay_fiscal` cuando entre el catastro MINVU 2026.
- T09: API de fichas (`POST/GET /api/reports`, `GET /api/agent-runs/{id}`), cola y worker implementados y probados con dobles; decisión en [decisions/live-report-worker](decisions/live-report-worker.md), en `draft` hasta aplicar la infraestructura y confirmar el despliegue.
- [decisions/contract-conventions](decisions/contract-conventions.md): ids `prc` con sector cuando el código de zona se repite, y catastro MINVU 2026 como fuente de propiedad fiscal y estrategia de radicación (consultas de P1).
- V06: el usuario cambia los casos de la demo según el motor de T05: Manuel Bustos (radicar, `stay_unknown_ownership`) y Miraflores Granadillas 6 y 5 (trasladar a 05109-2223-21, que cubre 68 de 88 hogares). Simpson queda fuera porque el motor lo deja en `insufficient_information`.
- El extracto del catastro incluye la superficie geodésica del campamento. `SUP_M2` del MINVU no se usa: está en Web Mercator y sobrestima cerca de un 42 % (ver [data/minvu-settlements-2022](data/minvu-settlements-2022.md)). Se registra la propuesta [decisions/title-study-basis](decisions/title-study-basis.md), sin validar.
- T27: LGUC, OGUC y D.L. 1.939 publicadas limpias en `data/documents/` desde la vista de impresión de Ley Chile; 7 de los 8 pasos pendientes de T08 citan artículos como `uploaded_document:<slug>-art<n>`. `title_study` sigue pendiente. Ver [decisions/legal-base-documents](decisions/legal-base-documents.md).
- T28: todas las fuentes del pipeline llevan `excerpt` (catastro, Bienes Nacionales, SII, PRC, SENAPRED, SERVIU, SERNAGEOMIN y dato faltante). Los textos salen de plantillas en `backend/pipeline/src/constants/excerpts.ts` y, para las capas, de `config/data-sources.json`. Los terrenos en zona V7 citan `uploaded_document:ordenanza-prc-vina`, y los `source_ids` de campamentos y terrenos incluyen las fuentes de cada riesgo.
- T12: el agente lee documentos cargados de `data/documents/` y verifica la densidad de la zona contra la ordenanza, con cita. El lector y las reglas del prompt quedan en `backend/src/integrations/documents/document-reader.ts` y `backend/prompts/case-file-agent/system.md` (PR #61).
- Resuelto el pendiente de V01: [problem/find-vs-process](problem/find-vs-process.md), con datos públicos y en `draft` hasta confirmarlo con los mentores de la CChC. Enlazado desde docs/PLAN.md.
- T27 pasa a P1 y se crea T28 (extractos de las fuentes del pipeline), también de P1.
- Se registra la decisión [decisions/engine-rules](decisions/engine-rules.md) de T05 y T20: reglas del motor, tabla de riesgo y perfiles. Redefine `risk_high` (solo tsunami y remoción altos) y quita `weights` y `hard_constraints_not_weightable` de `config/rules.json`.
- T08 se acepta en parte: 4 de 12 pasos con base legal desde la Ley 21.450. Los 8 restantes pasan a T27 (LGUC, OGUC y DL 1.939 extraídos con Croma como documentos cargados). Los artículos con nombre en palabras se citan como `ley_chile:<idNorma>:art<nombre>`.
- T12: versión limpia de la ordenanza del PRC de Viña del Mar en `data/documents/ordenanza-prc-vina.md`, con los firmantes reemplazados por su cargo, según la regla de contratos. REP-2 queda sin densidad: su plan seccional no está disponible.
- Se registra la decisión [decisions/wildfire-warning](decisions/wildfire-warning.md): solo tsunami y remoción alta bloquean; el incendio alto es advertencia.
- Se registra la decisión [decisions/procedure-templates](decisions/procedure-templates.md) de T08, y se agregan a [decisions/case-file-agent](decisions/case-file-agent.md) las reglas de extractos de T07 (PR #51).
- [decisions/contract-conventions](decisions/contract-conventions.md): formato de fuentes `web` y regla para textos oficiales completos con nombres de firmantes (consultas de P1 tras V05 y T12).
- Se registra la decisión [decisions/frontend-foundation](decisions/frontend-foundation.md) en T06: el frontend toma los tokens y componentes del boceto de diseño, usa lucide-react, Source Sans 3 empaquetada y MapLibre con teselas de OpenFreeMap. En `draft` hasta el visto bueno del orquestador.
- Se agregan los conceptos [data/serviu-wildfire](data/serviu-wildfire.md) y [data/sernageomin-landslide](data/sernageomin-landslide.md), se actualizan [data/prc-vina](data/prc-vina.md) (densidad desde la ordenanza) y [data/senapred](data/senapred.md). Se borra `legacy/python/`: el port de T02 pasó su prueba.
- [decisions/contract-conventions](decisions/contract-conventions.md): los pasos de la ruta llevan `requirement`; los registros del agente de las fichas pre-generadas van en `data/processed/agent-runs/<id>.json`; la caché de Croma de Contraloría y del Poder Judicial queda fuera del repo y solo se guardan extractos sin nombres.
- El orquestador confirma la fórmula de capacidad de T12 (viviendas por hectárea de la ordenanza). Queda alineada en el README de contratos y en [decisions/contract-conventions](decisions/contract-conventions.md).
- V05: capas de incendio (SERVIU Valparaíso) y remoción en masa (SERNAGEOMIN 2005) integradas al pipeline; reglas en [decisions/settlement-layer-rules](decisions/settlement-layer-rules.md). Queda abierta la decisión de si el incendio alto bloquea la radicación.
- T12: densidad de la zona V7 cargada desde la ordenanza del PRC de Viña del Mar (D.A. 10.949/2002). La capacidad usa viviendas por hectárea de la ordenanza en vez de 2,8 personas por hogar; ver [decisions/land-layer-rules](decisions/land-layer-rules.md). Pendiente de confirmar con el orquestador porque cambia la fórmula del README de contratos.
- Se registra la decisión [decisions/land-layer-rules](decisions/land-layer-rules.md): reglas de T04 para lands.geojson. Personas por hogar (2,8, Censo 2024) queda en config/rules.json con su fuente.

## 2026-12-05

- Se registra la decisión [decisions/settlement-layer-rules](decisions/settlement-layer-rules.md): reglas de cruce de T03 para propiedad fiscal, zona PRC, uso residencial y tsunami.
- Se registra la decisión [decisions/monorepo-workspaces](decisions/monorepo-workspaces.md) en T00.
- [decisions/case-file-agent](decisions/case-file-agent.md): la ficha en vivo muestra los pasos del agente mientras trabaja, en vez de exigir que termine en 45 s.
- Se registran las decisiones [decisions/coverage-gap](decisions/coverage-gap.md) y [decisions/case-file-agent](decisions/case-file-agent.md). Los contratos agregan cobertura, resumen por comuna, revisión de cada paso de la ruta, borradores y registro del agente.
- Resuelto el pendiente sobre el mensaje del producto: pasa a "si hay suelo, cuánto cubre y cuánto falta".
- [decisions/contract-conventions](decisions/contract-conventions.md) pasa a `stable`: P1 confirma los ids de campamentos y terrenos, y personas por hogar = 2,8 (Censo 2024).
- Pendiente: los 15 terrenos eriazos cercanos suman capacidad para unas 370 viviendas frente a 8.070 hogares en campamentos de Viña (cálculo de P1). Hay que decidir si el mensaje del producto pasa a "si hay suelo y cuánto falta".
- Se registra la decisión [decisions/contract-conventions](decisions/contract-conventions.md): convenciones de los contratos de T01, en `draft` hasta que confirmen los cuatro roles.
- El orquestador confirma la decisión [decisions/serverless-backend](decisions/serverless-backend.md), que pasa a `stable`.
- Se registra la decisión [decisions/serverless-backend](decisions/serverless-backend.md): Serverless despliega el backend y Terraform el resto.
- Se registra la decisión [decisions/terraform-layout](decisions/terraform-layout.md): los archivos .tf quedan en `infra/`.
- Se crea la base de conocimiento en formato OKF v0.2 con las carpetas problem, product, data, decisions y glossary. El contenido se extrae de docs/PLAN.md, que ahora enlaza a estos conceptos.
- Se registra la decisión [decisions/terraform](decisions/terraform.md): la infraestructura se hace con Terraform en vez de AWS CDK.
- Pendiente: cuando se responda V01 (¿encontrar o tramitar?, a preguntar a mentores de la CChC), la respuesta pasa a un concepto `problem/find-vs-process.md` y se enlaza desde docs/PLAN.md.
