# PLAN del producto (nombre por definir)

El nombre se decide durante el proceso: ver [decisions/product-name-pending](../knowledge/decisions/product-name-pending.md).

Track 01, Sociedad, Ciudades y Territorio (CChC). Hack Infra Futuro, 5 y 6 de diciembre de 2026.
Entrega: domingo 6, 13:00. Evaluación: impacto 35%, creatividad 25%, funcionalidad 25%, complejidad técnica 15%.

## 1. En una frase

El producto le dice al encargado de suelo del SERVIU o del municipio, campamento por campamento, si las familias pueden quedarse donde están, qué terreno fiscal concreto puede recibirlas y cuánto falta cuando el suelo no alcanza, con criterios explícitos, respaldo legal y la ruta de trámites que un agente investiga y prepara para que ese terreno se convierta en vivienda. Ver [decisions/coverage-gap](../knowledge/decisions/coverage-gap.md) y [decisions/case-file-agent](../knowledge/decisions/case-file-agent.md).

## 2. El problema, validado con fuentes

- [problem/peh-progress-in-settlements](../knowledge/problem/peh-progress-in-settlements.md): Chile cumplió su meta de vivienda, pero no con los campamentos.
- [problem/comptroller-land-criteria](../knowledge/problem/comptroller-land-criteria.md): el cuello de botella es el suelo, pero no por falta de terrenos. Hay suelo, pero no está donde está la necesidad, y no existen criterios explícitos para decidir qué terreno sirve para qué familias.
- [problem/processing-delays](../knowledge/problem/processing-delays.md): y cuando se encuentra, tramitarlo toma años.
- [problem/find-vs-process](../knowledge/problem/find-vs-process.md): son las dos cosas, y el cuello más medible está después de tener el terreno: en la región de Valparaíso, solo el 8 % de los terrenos que compró el SERVIU en 2022 y 2023 tenía obra iniciada en 2024.

### ¿Encontrar o tramitar? Respuesta

Apertura del pitch: la Contraloría dijo que el Estado compraba suelo sin criterios mínimos de localización. El producto entrega esos criterios, explícitos y auditables.

Los dos duelen, pero el dolor más caro está en la decisión: comprar o asignar el terreno equivocado hace que todo el trámite posterior sea en vano, y eso es lo que la Contraloría observó a nivel nacional. Por eso el producto parte por la decisión (qué terreno, para quién, con qué criterio) y entrega, para el terreno elegido, la ruta de trámites que le falta. El trámite no lo ejecutamos: lo hacemos visible y anticipable.

Pendiente de validar en el evento: preguntar a mentores de la CChC y a quien conozca un SERVIU si hoy el cuello está en encontrar el suelo o en tramitarlo. Si la respuesta es "tramitar", el peso del producto se mueve hacia la ruta de trámites y la capa legal.

## 3. Usuario

Ver [product/user](../knowledge/product/user.md). Principal: encargado de gestión de suelo del SERVIU regional o de la municipalidad.

## 4. Solución

- [product/flow](../knowledge/product/flow.md): flujo de uso, que evalúa radicar antes de trasladar ([decisions/stay-before-relocate](../knowledge/decisions/stay-before-relocate.md)).
- [product/decision-report](../knowledge/product/decision-report.md): contenido de la ficha de decisión.
- [product/principles](../knowledge/product/principles.md): principios del producto.
- [product/weighting-and-record](../knowledge/product/weighting-and-record.md): módulo de ponderación y acta de decisión (bonus). Se implementa solo cuando la ficha funcione de punta a punta (hito 2).

## 5. Por qué no es una copia

| Existe | Qué hace | Qué no hace |
|---|---|---|
| Plan Local (Déficit Cero) | Mapa agregado de suelo eriazo, planes reguladores, accesibilidad y densidades en ~100 comunas | No baja a un campamento ni a un predio concreto, no tiene capa legal |
| Visor CChC Concepción + UCSC | Capacidad habitacional vs demanda en 12 comunas | Inventario agregado, sin decisión caso a caso |
| TECHO, factibilidad de radicación | Evalúa si un campamento puede quedarse | No busca alternativa de suelo ni genera ruta de trámites |
| Portal Bienes Nacionales | Visor de inmuebles fiscales | No dice para qué sirve cada terreno ni para quién |
| Revi (CChC) | Revisión de expedientes de permisos | Trabaja después de elegir el terreno, no antes |

Frase de pitch: "TECHO sabe qué campamentos no pueden quedarse. Déficit Cero sabe dónde hay suelo. La Contraloría dijo que el Estado compraba suelo sin criterios de localización. Nosotros conectamos a esta familia con ese terreno, con criterios explícitos y respaldo legal."

## 6. Alcance de la demo

- Comunas: Viña del Mar y Valparaíso. Viña concentra los campamentos grandes; Valparaíso aporta la mayoría de los terrenos eriazos verificados.
- Material disponible (catastro MINVU 2022, calculado el 5 de diciembre): Viña tiene 97 campamentos con 8.070 hogares, y 93 de ellos tienen al menos un inmueble fiscal urbano a menos de 1,5 km. Valparaíso tiene 74 campamentos con 2.924 hogares, 62 con un inmueble fiscal cercano.
- Campamentos más grandes de Viña: Manuel Bustos (1.647 hogares), Felipe Camiroaga (669) y Reñaca Alto (663). Si se confirma que Manuel Bustos está entre los campamentos históricos que reciben títulos de dominio, es el caso ejemplo de "radicar".
- Terrenos eriazos verificados en Viña: 1502-593 (cerca de Nuevo Horizonte-Los Boldos), 2184-21 (cerca de Manuel Bustos), 2223-21 (Amanecer), 2462-440 (Caupolicán) y 1050-122 (Nueva Aurora). En Valparaíso destacan 7278-2 (a unos 73 m de Simpson) y 206-42 (a unos 117 m de El Pimentón). Distancias aproximadas centro a centro; el pipeline las recalcula con la geometría completa.
- Advertencia: el rol 2184-21, cercano a Manuel Bustos, figura en SII con dirección "EQUIP DEPORTIVO". Antes de usarlo hay que confirmar en el plan regulador si su zona permite vivienda.
- Campamentos de la demo: revisar uno por uno su estado real (radicación en curso, títulos entregados) antes de mostrarlos. Elegir al menos uno donde la recomendación sea radicar y uno donde sea trasladar.
- Guion:
  1. Mapa de Viña y Valparaíso con campamentos y terrenos fiscales.
  2. El jurado elige un campamento.
  3. El sistema responde si puede quedarse y por qué.
  4. Si no, muestra los terrenos candidatos rankeados y cuántos hogares cubren y cuántos faltan.
  5. Abre la ficha del mejor: el agente muestra qué buscó y leyó, la capa legal, la ruta de trámites revisada paso a paso y el borrador de solicitud a Bienes Nacionales.
  6. Opcional: un dirigente pregunta por teléfono o voz "¿qué pasa con nuestro campamento?" y recibe una explicación simple.

## 7. Datos (validados el 5 de diciembre)

Cada fuente tiene su concepto con qué trae, sus límites y su estado:

- Campamentos: [data/minvu-settlements-2022](../knowledge/data/minvu-settlements-2022.md).
- Terrenos fiscales y superficie desde el polígono: [data/bienes-nacionales](../knowledge/data/bienes-nacionales.md).
- Eriazo por rol: [data/sii-mapas](../knowledge/data/sii-mapas.md).
- Usos del plan regulador: [data/prc-vina](../knowledge/data/prc-vina.md).
- Riesgo tsunami: [data/senapred](../knowledge/data/senapred.md).
- Dictámenes, fallos y normas: [data/croma](../knowledge/data/croma.md).

Piezas sin concepto propio todavía:

| Pieza | Fuente | Estado |
|---|---|---|
| Riesgo incendio y remoción | Por buscar | Si no aparece, se declara como dato faltante |
| Colegios y consultorios | MINEDUC y MINSAL datos abiertos | Por descargar |

## 8. Arquitectura

### 8.1 Objetivo y respaldo

El objetivo es la arquitectura completa de esta sección, con una versión mínima de respaldo: ver [decisions/full-architecture-with-fallback](../knowledge/decisions/full-architecture-with-fallback.md).

Principios:
- Lo geográfico se calcula offline, una vez, y se publica. La nube sirve, genera fichas y registra decisiones.
- Un solo lenguaje, TypeScript, salvo la infraestructura: ver [decisions/typescript-everywhere](../knowledge/decisions/typescript-everywhere.md).
- Infraestructura con Terraform en `infra/` y backend con Serverless Framework: ver [decisions/serverless-backend](../knowledge/decisions/serverless-backend.md).

### 8.2 Componentes en AWS

| Componente | Servicio | Rol |
|---|---|---|
| Borde | CloudFront | HTTPS y caché. `/` va al bucket web, `/api/*` va a API Gateway |
| Sitio y datos | S3 `web` (privado, OAC) | Frontend compilado y datos publicados por el pipeline (`data/`) |
| API | API Gateway HTTP API | Rutas, throttling por ruta, CORS cerrado al dominio de CloudFront |
| Lógica de API | Lambda `api` (Node.js 22, TS) | Lee fichas y actas, crea trabajos de ficha, valida y guarda actas |
| Cola | SQS `report-jobs` + DLQ | Desacopla la generación de fichas del request. API Gateway corta a los 30 s y el LLM puede tardar más |
| Generación de ficha | Lambda `report-worker` (Node.js 22, TS) | Arma evidencias, llama al LLM, valida con Ajv y guarda |
| Estado | DynamoDB `reports` y `decisions` (on-demand) | Estado de cada trabajo de ficha y registro de actas |
| Artefactos | S3 `artifacts` (privado, versionado) | Fichas JSON, actas JSON y caché de evidencias de Croma |
| Secretos | SSM Parameter Store (SecureString) | Llaves de Anthropic y ElevenLabs |
| Observabilidad | CloudWatch | Logs estructurados sin datos personales, alarma si llegan mensajes a la DLQ o suben los errores |
| Costos | AWS Budgets | Alerta de gasto |
| LLM | API de Claude (alternativa: Bedrock) | Redacción de la ficha con citas |

### 8.3 Rutas de la API

| Método y ruta | Qué hace |
|---|---|
| `GET /api/reports/{settlementId}` | Devuelve la ficha si existe, o su estado (`pending`, `running`, `done`, `failed`) |
| `POST /api/reports` | Crea un trabajo de ficha y responde 202 con el `reportId`. El frontend consulta el estado cada pocos segundos |
| `POST /api/decisions` | Recibe un acta, la valida contra `decision.schema.json`, calcula el hash en el servidor y la guarda |
| `GET /api/decisions/{id}` | Devuelve un acta para verificarla |
| `POST /api/voice/query` | Herramienta para el agente de ElevenLabs: responde en lenguaje simple el estado y las opciones de un campamento |

### 8.4 Flujos

- Consulta: el frontend carga capas y evaluaciones estáticas desde CloudFront. Al abrir un campamento pide la ficha; si existe pre-generada o ya generada, la recibe al instante.
- Ficha en vivo: `POST /api/reports` crea el registro en DynamoDB (`pending`) y encola el trabajo. El worker ejecuta el agente de expediente ([decisions/case-file-agent](../knowledge/decisions/case-file-agent.md)): planifica, busca en Croma, lee los documentos cargados, revisa la ruta y prepara borradores, con límite de llamadas y gasto. Un servicio determinista valida cada salida, guarda la ficha y el registro del agente en S3, marca `done` y el frontend la muestra con los pasos del agente.
- Decisión: el frontend arma el acta con los pesos y el ranking. La API la valida, calcula el hash y la guarda en DynamoDB y en S3 versionado.
- Voz: el agente de ElevenLabs llama a `/api/voice/query` como herramienta y lee la respuesta.

### 8.5 Pipeline offline (TypeScript)

Corre en los computadores del equipo con `npm run pipeline`:
- Lee el shapefile del catastro con `shapefile`, consulta WFS y ArcGIS (devuelven GeoJSON) y reproyecta con `proj4` de EPSG:3857 a EPSG:4326.
- Cruces, áreas y distancias con `@turf/turf` (geodésico, sin necesidad de reproyectar a metros).
- Motor de reglas determinista según `config/rules.json`, que produce `evaluations.json` con puntajes normalizados por criterio.
- Cliente de Croma con caché compatible con la de Alonso (ver 8.7) y Firecrawl para la ordenanza.
- Valida todo con Ajv contra los contratos y publica `data/` en el bucket `web`.

### 8.6 Stack

| Capa | Tecnología |
|---|---|
| Frontend | React, TypeScript, Vite, MapLibre GL |
| API y workers | Node.js 22, TypeScript, AWS Lambda, API Gateway HTTP API, SQS, DynamoDB, SDK de Anthropic, Ajv |
| Pipeline y motor de reglas | Node.js 22, TypeScript, `shapefile`, `proj4`, `@turf/turf`, Ajv |
| Tipos compartidos | `shared/contracts/`, generados desde `docs/CONTRACTS/*.schema.json` |
| Infraestructura | Terraform; Serverless Framework para las Lambdas y la API |
| Despliegue | `terraform apply` en `infra/` y `npm run deploy` en `backend/` desde un equipo con credenciales. GitHub Actions con OIDC solo si sobra tiempo |

Estructura del repo:

```
frontend/              React + Vite
backend/               Lambdas api y report-worker
backend/pipeline/      pipeline offline y motor de reglas
shared/contracts/      tipos generados desde docs/CONTRACTS, usados por frontend y backend
config/                rules.json
data/                  raw, cache y processed
docs/
```

Los archivos de Terraform están en `infra/`.

### 8.7 Migración de los scripts de Python

Ver [decisions/python-port](../knowledge/decisions/python-port.md), con la fórmula exacta de la caché de Croma y la prueba obligatoria.

### 8.8 Respaldo: versión mínima

Ver [decisions/full-architecture-with-fallback](../knowledge/decisions/full-architecture-with-fallback.md). Se decide a más tardar el domingo a las 08:00.

### 8.9 Costos y límites

- Sin RDS ni NAT. Todo serverless.
- Concurrencia reservada en el worker (5) y throttling en API Gateway para proteger la llave del LLM.
- Croma: caché versionada; el pipeline solo consulta lo que falta.
- Modelo: uno económico para extraer y clasificar, uno más capaz solo para redactar la ficha.

## 9. Contratos

La fuente de verdad son los JSON Schema de `docs/CONTRACTS/` (campos en inglés, textos en español). Resumen:

- `settlement.schema.json` (campamento): `land_ownership` solo `fiscal` o `unknown`, obtenido por cruce de polígonos con Bienes Nacionales, nunca se infiere privado. `eviction_rulings` con `confirmed_by_human`: solo los vínculos confirmados se usan en la evaluación y la demo. `policy_status` para marcar radicación en curso o títulos entregados.
- `land.schema.json` (terreno): único por rol. `area_m2` calculada desde el polígono. `vacant` con el destino SII y notas de advertencia. `prc_zone` con `residential_allowed` y `max_density_hab_ha` cuando se extraiga de la ordenanza.
- `evaluation.schema.json`: salida determinista del motor. `recommendation` stay, relocate o insufficient_information, criterios con fuente y candidatos con desglose de puntaje.
- `report.schema.json` (ficha): resumen, criterios, capa legal, ruta de trámites por plantilla y datos faltantes. Toda afirmación con `source_ids`; sin fuente no se muestra.
- `source.schema.json`: cada fuente con tipo, referencia, extracto, fecha del dato y fecha de consulta.

Pesos y umbrales del motor en `config/rules.json` (propuesta inicial a validar por el equipo).

## 10. Herramientas

| Herramienta | Uso |
|---|---|
| Croma | SII por rol, dictámenes, fallos, Ley Chile, extracción de la ordenanza en PDF. Compite por premio de mejor uso |
| Firecrawl | Bajar páginas y PDFs municipales que Croma no cubra |
| API de Claude | Agente de ficha y extracción de criterios legales |
| ElevenLabs | Canal de voz para dirigentes. Compite por premio de mejor uso |
| AWS | Lambda, API Gateway, S3, DynamoDB, alerta de presupuesto |
| Wispr Flow | Dictado de prompts para el equipo |

## 11. Riesgos

1. Datos de 2022 en campamentos: declarar la fecha en pantalla y, si se puede, actualizar con el visor 2026.
2. Ética: nunca mostrar una recomendación de traslado como decisión. Lenguaje de apoyo a la decisión. La voz informa, no promete.
3. Campamentos de la demo con estado real distinto al dato: verificar antes.
4. Límite de Croma: caché desde el primer minuto.
5. Cifras del pitch: solo las de este documento, con su fuente.

## 12. Reparto

| Persona | Tarea |
|---|---|
| 1 | Pipeline en TypeScript: port de los scripts de Alonso, capas, geometría, superficies, distancias, riesgos y densidad de las zonas candidatas |
| 2 | Capa legal: Croma (dictámenes, fallos, normas), caché, confirmación manual de fallos, plantillas de ruta de trámites y agente de ficha con citas |
| 3 | Infraestructura con Terraform, API, cola y worker de ficha, motor de reglas |
| 4 | Frontend: mapa, panel, ranking, ficha y voz si hay tiempo |
| Orquestador | Contratos, integración, merges, pitch y validación con mentores |

### Primera hora

- Lanzar hoy las consultas a SII Mapas de los inmuebles fiscales cercanos a campamentos de Viña, ordenadas por cercanía, dejando unas 10 consultas de margen. La caché se comparte con el equipo.
- Cerrar los contratos de la sección 9 en `docs/CONTRACTS/`.
- Subir los datos crudos a la ubicación compartida acordada (fuera de git).
- Buscar capas de incendio y remoción en masa.
- Preguntar a mentores de la CChC: ¿el cuello es encontrar el suelo o tramitarlo?
- Elegir los dos campamentos de la demo y verificar su estado real.

## 13. Fuentes

- MINVU, Presentación final PEH, cierre febrero 2026: https://www.minvu.gob.cl/wp-content/uploads/2026/03/Presentacion-final-PEH_Cierre-febrero-2026.pdf
- Chilevisión sobre reporte TECHO (27% en campamentos): https://www.chilevision.cl/noticias/nacional/segun-estudio-de-techo-chile-plan-de-emergencia-habitacional-cumpliria-solo-el-27-de-su-meta-en-campamentos/
- TECHO, Tercer reporte de avances PEH en campamentos (feb 2026): https://cl.techo.org/wp-content/uploads/sites/9/2026/02/Tercer-reporte-de-avances-PEH-en-campamentos.pdf
- Emol, 10° reporte Déficit Cero (24% en campamentos): https://www.emol.com/noticias/Nacional/2026/05/22/1200721/informe-deficit-cero-politica-habitacional.html
- MINVU, revista REDES N°6 (1.432 campamentos, ~97 mil hogares): https://centrodeestudios.minvu.gob.cl/wp-content/uploads/2025/12/REDES_N_6FINALWEB-39-41.pdf
- Pauta, Contraloría advierte debilidades en gestión de suelos del PEH: https://www.pauta.cl/actualidad/2026/04/16/contraloria-advierte-debilidades-en-gestion-de-suelos-del-plan-habitacional-de-emergencia-pero-no-habla-de-sobreprecios.html
- El Dínamo, 252 hectáreas compradas donde no se necesitaban: https://www.eldinamo.cl/pais/2026/04/15/el-lapidario-informe-de-contraloria-sobre-ejecucion-del-plan-habitacional-de-boric-compra-de-terrenos-con-sobreprecios-y-sin-protocolo/
- Cámara de Diputados, Contralora sobre regiones sin superficie suficiente: https://www.camara.cl/cms/?p=96261
- Pauta, nudos críticos para salir de un campamento: https://www.pauta.cl/ciudad/nudos-criticos-vivienda-casa-propia-campamentos-minvu-dificultades
- El Mostrador, columna de opinión (2023) sobre retraso burocrático en viviendas sociales: https://www.elmostrador.cl/noticias/opinion/columnas/2023/06/14/retraso-burocratico-en-viviendas-sociales/
- DIPRES, indicadores Bienes Nacionales: https://www.dipres.gob.cl/597/articles-321659_doc_pdf.pdf
- SERVIU Antofagasta, Cuenta Pública 2026: https://serviuantofagasta.minvu.gob.cl/wp-content/uploads/2026/08/Informe-Cuenta-Publica-2026.pdf
- MINVU, títulos de dominio en campamentos de Viña del Mar: https://www.minvu.gob.cl/noticia/tras-dos-decadas-minvu-inicia-proceso-de-entrega-de-titulos-de-dominio-a-familias-de-campamentos-historicos-de-vina-del-mar/
- Déficit Cero, Plan Local: https://www.pauta.cl/ciudad/2025/06/24/plataforma-plan-localde-deficit-cero-identifica-mas-de-12-mil-hectareas-disponibles-para-vivienda-en-98-comunas-del-pais.html
- Visor CChC Concepción y UCSC: https://portalinnova.cl/?p=252744
