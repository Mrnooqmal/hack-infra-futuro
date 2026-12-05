# PLAN del producto (nombre por definir)

El nombre se decide durante el proceso (ver V07 en docs/TASKS.md). Mientras tanto se usa "el producto" y el prefijo `hif` en código y recursos.

Track 01, Sociedad, Ciudades y Territorio (CChC). Hack Infra Futuro, 5 y 6 de diciembre de 2026.
Entrega: domingo 6, 13:00. Evaluación: impacto 35%, creatividad 25%, funcionalidad 25%, complejidad técnica 15%.

## 1. En una frase

El producto le dice al encargado de suelo del SERVIU o del municipio, campamento por campamento, si las familias pueden quedarse donde están o qué terreno fiscal concreto puede recibirlas, con criterios explícitos, respaldo legal y la ruta de trámites para que ese terreno se convierta en vivienda.

## 2. El problema, validado con fuentes

### 2.1 Chile cumplió su meta de vivienda, pero no con los campamentos

- El Plan de Emergencia Habitacional cerró febrero de 2026 con 262.390 viviendas terminadas o entregadas, sobre una meta de 260.000 (MINVU, presentación final del PEH).
- En campamentos el avance es otro: de una meta de 40.599 soluciones, solo 10.986 habían sido entregadas según TECHO-Chile (27%). Déficit Cero reporta un 24% de cumplimiento en la meta para familias en campamentos (10° reporte, mayo 2026).
- En el 41,7% de los campamentos no se ha iniciado intervención del PEH (TECHO, tercer reporte, febrero 2026). Citar desde el PDF de TECHO, verificando la cifra en el documento, no desde la página de etiquetas de La Tercera.
- El MINVU consolidó 1.432 campamentos con alrededor de 97 mil hogares (revista REDES N°6, MINVU).

### 2.2 El cuello de botella es el suelo, pero no por falta de terrenos

- El banco de suelo público llegó a 2.686 hectáreas al cierre de enero de 2026 (MINVU, presentación final del PEH).
- Aun así, la Contraloría (Informe Final N° 421, abril 2026) detectó que no existía un reglamento con requisitos mínimos de localización ni rangos de precios para comprar terrenos. Se compraron 252 hectáreas en regiones donde el plan decía que no era necesario, mientras que en O'Higgins, Maule, Biobío y la Región Metropolitana no se alcanzó la superficie requerida.
- En los campamentos, el problema reportado es la falta de terrenos disponibles y bien ubicados, lo que empuja a los comités hacia la periferia (Pauta, nudos críticos para salir de un campamento).

Conclusión: hay suelo, pero no está donde está la necesidad, y no existen criterios explícitos para decidir qué terreno sirve para qué familias.

### 2.3 Y cuando se encuentra, tramitarlo toma años

- Una columna de opinión de 2023 en El Mostrador estima que un proyecto de vivienda social demora unos 4 años, con más de la mitad en trámites entre el SERVIU y las Direcciones de Obras. Es opinión, no dato oficial: usar solo como referencia y citarla como columna.
- Bienes Nacionales mide el porcentaje de superficie fiscal asignada al SERVIU respecto de la solicitada, con metas de entre 22% y 48% anual (DIPRES, indicadores de desempeño).
- El SERVIU de Antofagasta fija como desafío 2026-2027 desarrollar proyectos en terrenos ya transferidos y superar sus brechas administrativas (Cuenta Pública 2026).

### 2.4 ¿Encontrar o tramitar? Respuesta

Apertura del pitch: la Contraloría dijo que el Estado compraba suelo sin criterios mínimos de localización. El producto entrega esos criterios, explícitos y auditables.

Los dos duelen, pero el dolor más caro está en la decisión: comprar o asignar el terreno equivocado hace que todo el trámite posterior sea en vano, y eso es lo que la Contraloría observó a nivel nacional. Por eso el producto parte por la decisión (qué terreno, para quién, con qué criterio) y entrega, para el terreno elegido, la ruta de trámites que le falta. El trámite no lo ejecutamos: lo hacemos visible y anticipable.

Pendiente de validar en el evento: preguntar a mentores de la CChC y a quien conozca un SERVIU si hoy el cuello está en encontrar el suelo o en tramitarlo. Si la respuesta es "tramitar", el peso del producto se mueve hacia la ruta de trámites y la capa legal.

## 3. Usuario

- Principal: encargado de gestión de suelo del SERVIU regional o de la municipalidad. Decide qué terreno se usa y para qué demanda.
- Secundario: dirigentes de comités de vivienda y de campamentos, que reciben información (también por voz) sobre su situación y opciones, sin promesas de asignación.
- Interesado: constructoras socias de la CChC, que necesitan saber qué terrenos son viables antes de proponer proyectos.

## 4. Solución

### 4.1 Flujo

1. Seleccionar un campamento.
2. ¿Puede quedarse? Evaluar el suelo del propio campamento: zona del plan regulador, riesgos, propiedad (fiscal, SERVIU, privada) y fallos de desalojo vigentes. Si puede, recomendar radicación. Esto calza con la política actual: en julio de 2026 el MINVU empezó a entregar títulos de dominio a familias de campamentos históricos de Viña del Mar.
3. Si no puede quedarse, buscar terrenos fiscales cercanos, verificados uno a uno: eriazo según SII por rol, uso residencial permitido, fuera de zonas de riesgo, superficie suficiente para el número de hogares y servicios cercanos.
4. Rankear los terrenos con criterios explícitos y ponderados, visibles para el usuario.
5. Generar la ficha de decisión del terreno elegido, con capa legal y ruta de trámites.

### 4.2 La ficha de decisión

- Resumen: recomendación (radicar o trasladar), terreno sugerido y por qué.
- Criterios: cada uno con su valor, peso y fuente.
- Capa legal: dictámenes de Contraloría que afectan al terreno o a su zona, fallos relacionados (por ejemplo de desalojo) y normas de Ley Chile aplicables, con cita.
- Ruta de trámites: plantilla fija por tipo de caso, no generada por la IA. Casos iniciales: fiscal con uso residencial permitido, fiscal sin uso residencial (requiere habilitación normativa), radicación en suelo fiscal, radicación en suelo de propiedad desconocida. Cada paso cita su artículo de la LGUC, la OGUC u otra ley, con el texto obtenido desde Ley Chile vía Croma.
- Lo que no sabemos: datos faltantes declarados explícitamente.

### 4.3 Principios

- El sistema apoya una decisión que toma una persona responsable. No asigna terrenos ni promete nada a las familias.
- Las cuentas (distancias, superficies, intersecciones, puntajes) las hace código determinista. La IA interpreta textos legales, redacta y cita, nunca inventa datos.
- Todo dato mostrado tiene fuente y fecha de consulta.

### 4.4 Módulo de ponderación y acta de decisión (bonus)

Idea conversada con un mentor: que quien decide pueda ajustar la importancia de cada criterio según su realidad, sin perder trazabilidad.

- Pesos ajustables: deslizadores para distancia, capacidad, riesgo, servicios y situación legal. El ranking se recalcula al instante en el navegador, con los puntajes normalizados que ya trae `evaluations.json`. No requiere backend.
- Perfiles predefinidos: criterio base, SERVIU, municipio y comité, en `config/rules.json`. Sirven para mostrar que actores distintos pueden llegar a rankings distintos y discutirlo con datos.
- Restricciones duras no ponderables: riesgo alto, uso no residencial y terreno no eriazo. Ningún peso las compensa.
- Robustez: el navegador simula cientos de variaciones pequeñas de los pesos y muestra qué tan seguido el mejor candidato sigue primero ("estable en el 82% de los escenarios"). Si la recomendación cambia con cualquier ajuste menor, se advierte.
- Acta de decisión: al elegir, se genera un registro con los pesos usados, si se apartan del criterio base, el ranking completo, la robustez, las fuentes, el rol de quien decide (sin nombre) y un hash del contenido. Se descarga como JSON o PDF.

Por qué suma: responde directo al hallazgo de la Contraloría. No basta con tener criterios: hay que poder mostrar después con qué criterios y pesos se decidió. Además evita que los pesos se usen para justificar una decisión ya tomada, porque queda registrado cuándo se apartaron del criterio base y qué tan frágil era el resultado.

Se implementa solo cuando la ficha funcione de punta a punta (hito 2).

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
  4. Si no, muestra los terrenos candidatos rankeados y abre la ficha del mejor, con capa legal y ruta de trámites.
  5. Opcional: un dirigente pregunta por teléfono o voz "¿qué pasa con nuestro campamento?" y recibe una explicación simple.

## 7. Datos (validados el 5 de diciembre)

| Pieza | Fuente | Estado |
|---|---|---|
| Campamentos | MINVU, catastro 2022 (shapefile) | Descargado. 255 en la región de Valparaíso. El catastro 2026 está en un visor, por confirmar descarga |
| Terrenos fiscales | Bienes Nacionales (WFS) | Descargado. 461 en la región, 377 urbanos, con rol y polígono. Hay filas duplicadas (el rol 3110-5 aparece tres veces): el pipeline deduplica por rol |
| Eriazo por rol | Croma, SII Mapas | 76 de 96 inmuebles fiscales urbanos de Viña y Valparaíso consultados, todos encontrados en SII. 15 eriazos cerca de campamentos: 5 en Viña y 10 en Valparaíso. Los 20 restantes (los más lejanos de Valparaíso) se consultan el domingo. Resultados en `data/processed/terrenos_sii.json` y caché en `data/cache/` |
| Usos del plan regulador | Viña del Mar (ArcGIS Hub) | Descargado. 2.531 zonas con usos permitidos y prohibidos, sin altura, densidad ni constructibilidad. La densidad de las 3 a 5 zonas donde caen los terrenos candidatos se extrae a mano o con Extract desde la ordenanza en PDF (persona 1) |
| Riesgo tsunami | SENAPRED (ArcGIS) | Disponible |
| Riesgo incendio y remoción | Por buscar | Si no aparece, se declara como dato faltante |
| Dictámenes | Croma, Contraloría | Funciona, con filtro por fecha y texto completo |
| Fallos | Croma, Corte Suprema y Apelaciones | Funciona. Hay fallos de desalojo en Viña y Marga Marga |
| Normas | Croma, Ley Chile | Funciona (OGUC y artículos) |
| Colegios y consultorios | MINEDUC y MINSAL datos abiertos | Por descargar |
| Superficie del terreno | Calculada desde el polígono | SII trae 0 para fiscales |

## 8. Arquitectura

### 8.1 Objetivo y respaldo

El objetivo es la arquitectura completa de esta sección. La versión mínima (8.8) queda solo como plan de respaldo si a la hora de corte algo crítico no funciona.

Principios:
- Lo geográfico se calcula offline, una vez, y se publica. La nube sirve, genera fichas y registra decisiones.
- Un solo lenguaje: TypeScript en frontend, API, workers y pipeline. Los tipos se generan desde los JSON Schema de `docs/CONTRACTS/`.
- Toda la infraestructura con Terraform, con ubicación de los archivos `.tf` definida por Benja. Nada creado a mano en la consola.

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
- Ficha en vivo: `POST /api/reports` crea el registro en DynamoDB (`pending`) y encola el trabajo. El worker lo toma, arma las evidencias desde S3, llama al LLM, valida, guarda la ficha en S3, marca `done` y el frontend la muestra.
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
| Infraestructura | Terraform |
| Despliegue | `terraform apply` desde un equipo con credenciales. GitHub Actions con OIDC solo si sobra tiempo |

Estructura del repo:

```
frontend/              React + Vite
backend/               Lambdas api y report-worker
backend/pipeline/      pipeline offline y motor de reglas
shared/contracts/      tipos generados desde docs/CONTRACTS, usados por frontend y backend
config/                rules.json
data/                  raw, cache y processed
legacy/python/         scripts de Alonso, solo hasta validar el port a TypeScript
docs/
```

Los archivos de Terraform van donde los defina Benja.

### 8.7 Migración de los scripts de Python

Los scripts de Alonso (`croma.py`, `sii_terrenos.py`) se portan a TypeScript. Se guardan en `legacy/python/` hasta que el port pase la prueba de aceptación: regenerar `terrenos_sii.json` con los mismos resultados y cero consultas nuevas a Croma.

Detalle crítico: la caché usa como nombre de archivo un hash del cuerpo serializado al estilo de Python (`json.dumps(cuerpo, sort_keys=True)`: claves ordenadas, separadores `", "` y `": "`, y caracteres no ASCII escapados, por ejemplo `VIÑA` como `VI\u00d1A`). El cliente TypeScript debe reproducir exactamente esa serialización, o la caché no se reconoce y se gastan consultas de nuevo.

Fórmula exacta: nombre de archivo = `ruta.strip('/').replace('/', '_') + '_' + sha256(ruta + '|' + cuerpo_serializado).hexdigest()[:16] + '.json'`. Prueba obligatoria: para tres consultas ya cacheadas, el cliente TypeScript debe calcular el mismo nombre de archivo.

### 8.8 Respaldo: versión mínima

Si a la hora de corte la arquitectura completa no funciona de punta a punta: frontend y datos estáticos en S3 + CloudFront, una sola Lambda con Function URL detrás de CloudFront que genera la ficha de forma síncrona, fichas de la demo pre-generadas y acta solo descargable. Se decide a más tardar el domingo a las 08:00.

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
