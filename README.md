# Hack Infra Futuro 2026 · The Code Cookers

Nombre del producto: Urbee. El prefijo `hif` se mantiene en código y recursos.

Proyecto de The Code Cookers para Hack Infra Futuro 2026, track 01, Sociedad, Ciudades y Territorio.

**Sitio:** https://d26z0c9nj2ro3a.cloudfront.net

## Qué es

Una herramienta para el encargado de suelo del SERVIU o del municipio. Para cada campamento indica si las familias pueden quedarse (radicar) o hay que trasladarlas, qué terreno fiscal concreto puede recibirlas y cuántos hogares cubre. En Viña del Mar, el suelo fiscal elegible alcanza para 573 de 8.070 hogares en campamentos: faltan 7.497.

Para el terreno elegido, un agente arma el expediente: revisa la capa legal, recorre la ruta de trámites y dice qué está listo, qué falta y a quién pedirlo. Al subir un documento (por ejemplo, un certificado de informaciones previas), lo identifica, lo cruza punto por punto con los datos del terreno y actualiza el paso de la ruta en segundos, citando la fuente.

## Cómo probar la demo

1. Abrir el sitio y buscar **Miraflores Granadillas 6 y 5**.
2. Tocar **Abrir expediente**. Se abre el **Asistente**, con el avance de la ruta y lo que falta.
3. Tocar **¿Qué me falta?**: responde con fuentes de la ficha.
4. Subir un documento con el clip o arrastrándolo al chat. El asistente dice qué es, a qué paso va, si cumple y cómo queda el paso. En **Trámites** se ve la ruta actualizada; en **Documentos**, el veredicto y las observaciones de cada documento, con su historial.
5. Un paso se puede confirmar o rechazar por una persona, con registro y hash. Un paso fijado por riesgo natural no se puede confirmar.

## Qué decide el código y qué hace el modelo

- **El código decide:** el veredicto de cada documento, el estado de cada paso, los cruces con el terreno (rol, zona, uso residencial, densidad, superficie) y la regla de riesgo. Toda afirmación debe tener una fuente con extracto; si no, no se publica.
- **El modelo:** investiga la capa legal, clasifica los documentos que el código no reconoce, redacta borradores y responde preguntas. Sus citas se validan en código contra las fuentes de la ficha.
- **La persona:** confirma pasos, firma borradores y registra la decisión.

## Arquitectura

- Frontend React + Vite + MapLibre, servido desde S3 con CloudFront.
- API y workers en AWS Lambda con Serverless Framework; colas SQS con DLQ.
- Fichas, documentos y actas en DynamoDB y S3 versionado, cifrados con KMS.
- Infraestructura en Terraform (`infra/`), con alarmas y presupuesto.
- Pipeline offline en TypeScript (`backend/pipeline/`) que cruza capas y calcula cobertura.
- Capa legal (leyes, dictámenes, jurisprudencia) consultada con la API de Croma.
- Modelos de Anthropic para el agente, la clasificación y las respuestas.

## Fuentes de datos

- Catastro Nacional de Campamentos MINVU 2022, con propiedad y estrategia del catastro 2026.
- Inmuebles fiscales de Bienes Nacionales y avalúos del SII.
- Plan Regulador Comunal de Viña del Mar y su ordenanza.
- Riesgos: incendio (SERVIU), remoción en masa (SERNAGEOMIN) y tsunami (SENAPRED).
- Normas: Ley Chile, OGUC y LGUC.

## Límites

- Solo Viña del Mar está cargada; las fuentes son nacionales.
- Cercanía a servicios y situación legal del terreno aún no tienen dato y no suman en el puntaje.
- Los terrenos privados están fuera de alcance: no se infiere propiedad privada.
- Los documentos de la demo son ficticios y están marcados como tales.

## Documentación

- `docs/PLAN.md`: problema, solución, arquitectura y alcance.
- `docs/CONTRACTS/`: contratos de datos y de la API.
- `docs/TASKS.md`: tareas y responsables.
- `knowledge/`: decisiones, fuentes de datos y contexto del problema.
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
backend/               Lambdas api, report-worker y document-extractor
backend/pipeline/      pipeline offline y motor de reglas (TypeScript)
shared/contracts/      tipos generados desde docs/CONTRACTS, usados por frontend y backend
config/                reglas, pesos, plantillas de trámites y checklists de documentos
data/raw/              datos descargados
data/cache/            respuestas de Croma
data/processed/        salidas del pipeline
docs/                  plan, contratos, tareas y traspasos
infra/                 Terraform
```
