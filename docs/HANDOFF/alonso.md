# Handoff: alonso

## Última actualización
2026-12-06 04:15

## Herramienta y cuenta en uso
Claude Code, cuenta de Alonso

## Qué hice
- T02: port a TypeScript en `backend/pipeline/` del cliente de Croma y de `sii_terrenos.py`.
- La caché es compatible con la de Python: el nombre de archivo reproduce `json.dumps(sort_keys=True)` con `ensure_ascii` (prueba en `test/cache-key.test.ts`).
- `npm run fetch-raw` descarga los datos crudos a `data/raw/` desde `config/data-sources.json` (campamentos MINVU 2022, Bienes Nacionales región 5, PRC de Viña).
- `npm run sii-lands` regenera `data/processed/terrenos_sii.json`.
- T03: `npm run settlements` genera `data/processed/settlements.geojson` (171 campamentos de Viña del Mar y Valparaíso, validados contra `settlement.schema.json`) y agrega sus fuentes a `data/processed/sources.json` sin borrar las de otros.
- Capa de tsunami de SENAPRED agregada a `config/data-sources.json`.
- Reglas de cruce registradas en `knowledge/decisions/settlement-layer-rules.md`.
- T04: `npm run lands` genera `data/processed/lands.geojson` (94 terrenos únicos, validados contra `land.schema.json`). Reglas en `knowledge/decisions/land-layer-rules.md`.
- T16: las 20 consultas SII pendientes hechas con la llave nueva. 96 de 96 consultados; ninguno nuevo es eriazo. La caché tiene 101 archivos.
- Personas por hogar (2,8) en `config/rules.json` con su fuente. Densidad por zona en `config/prc-density.json`, vacía hasta T12.

## Qué falta
- T12: V7 lista en `config/prc-density.json` (Tabla 2 del D.A. 10.949/2002, según superficie del predio). Capacidad de los 4 eriazos V7 de Viña: 368, 69, 68 y 68 hogares (573 en total). Falta REP-2 (plan seccional, rol 05109-1050-122) y la revisión del agente de Adrean.
- `policy_status` va en `unknown` y `eviction_rulings` vacío: dependen de V02, V06 y T13.

## Qué está roto o a medias
- Nada conocido.

## Cómo probarlo
```
cd backend/pipeline
npm install
npm run fetch-raw
npm test
npm run sii-lands -- --max 0
npm run settlements
npm run lands
```
Con `--max 0` no hace consultas nuevas: todo sale de `data/cache/` (81 archivos antes y después).

## Rama y último commit
feat/data-port-scripts / ver git log

## Decisiones que tomé y que otros deben saber
- Distancias geodésicas con turf (convención 8 de los contratos). Difieren hasta 20 m de la aproximación del script de Python, por lo que cambia el orden entre terrenos casi empatados. Los resultados del SII y el campamento más cercano son idénticos en los 96 terrenos.
- `CROMA_BASE_URL` es una variable nueva en `.env.example`. Hay que agregarla al `.env` de cada uno.
- Las URLs de descarga viven en `config/data-sources.json`, no en el código.
- Ningún campamento de Viña cruza un inmueble de Bienes Nacionales: casi todos quedan con `land_ownership: unknown`. En Valparaíso, 3 son fiscales.
- Viña: 70 campamentos en zona que permite vivienda, 25 en zona que no, 2 sin zona. Es una lectura del texto de usos de la capa del PRC, no de la ordenanza.
- Terrenos: 15 eriazos (3,7 ha), 79 con otro destino. El 05101-206-42 (Av. Francia, Valparaíso) está en zona de tsunami. El 05109-2184-21 tiene nota por la dirección "EQUIP DEPORTIVO", aunque su zona (V7) permite vivienda.
- La capacidad usa viviendas por hectárea de la ordenanza, no 2,8 personas por hogar: la ordenanza equivale 1.734 hab/há a 434 viv/há. Hay que alinearlo con el README de contratos (Adrean).
- V05: incendio desde SERVIU Valparaíso (cubre Viña y Valparaíso) y remoción desde SERNAGEOMIN 2005 (cubre Viña, no la ciudad de Valparaíso: ahí queda `unknown`). `npm run fetch-raw` las baja; la de remoción viene en páginas de 2.000. `settlements` tarda unos 4,5 min y `lands` unos 2,5 min por el cruce con 60.000 polígonos de remoción.
- 28 campamentos de Viña con incendio alto, incluidos los tres más grandes. Con las reglas actuales eso bloquea la radicación: decisión pendiente de P3 y del orquestador.
- T12: `npm run documents` genera `data/documents/ordenanza-prc-vina.md` desde la caché de Croma (sin consultas nuevas). Reemplaza nombres de firmantes por su cargo con un patrón, sin guardar los nombres en ninguna parte. La respuesta original de Croma (`data/cache/global_extract_*`) queda fuera del repo por `.gitignore`.
- La herramienta `readDocument` del agente todavía no tiene implementación que lea `data/documents/` (es opcional en `legal-research-port.ts`): la debe conectar P2 o P3.
- T28: cada fuente del pipeline tiene `excerpt` citable. Las capas (tsunami, incendio, remoción) describen la capa y su clasificación en `config/data-sources.json`; el nivel de cada sitio está en sus `risks`. Después de cambiar datos hay que correr, en orden, `npm run settlements`, `npm run lands` y `npm run evaluate`.

## T27: base legal desde la LGUC, la OGUC y el DL 1.939

- Texto: extractor de Croma sobre la vista de impresión de Ley Chile (`/leychile/navegar/imprimir?idNorma=`). La vista normal de la LGUC solo trae los artículos 1 a 6 y 18. idNorma: LGUC 13560, OGUC 8201, DL 1.939 6778. 4 consultas a Croma (una de prueba con la vista normal de la LGUC).
- `config/legal-documents.json` lista los documentos; `npm run documents` (antes `ordinance-document`) escribe `data/documents/<slug>.md` limpios y `npm run documents -- --review` muestra lo que aún parece un nombre. Revisado a mano: solo quedan cargos y nombres de calles o regiones.
- La caché de las extracciones (`data/cache/global_extract_*`) está fuera del repo. Para regenerar los documentos en otro equipo hay que copiar esos archivos o volver a consultar (4 consultas).
- `document_articles` en `config/procedure-templates.json`; `npm run procedure-sources` arma los extractos desde `data/documents` y los agrega a `sources.json`.
- Citas: confirm_fiscal_ownership → DL 1.939 art. 1; confirm_residential_use y confirm_current_land_use → OGUC 1.4.4; check_risk_area → OGUC 2.1.17; sanitary_feasibility → OGUC 1.4.5 y 5.1.6 (fragmento del certificado de factibilidad); approve_subdivision → LGUC 65 y OGUC 3.1.5; building_permit → LGUC 116 y 118.
- Pendiente: `title_study` (sin hipótesis de norma) y los plazos (`legal_term_days`): la LGUC 118 fija 25 días hábiles, pero el campo no distingue hábiles de corridos.
- Catastro MINVU 2026: `fetch-raw` lo baja (sin el campo PROPIETARI). `settlements` cruza por folio: propiedad fiscal y `policy_status` `radicacion_in_progress` según las reglas del README. Fuente `minvu_catastro:cnc2026-<folio>`; si no aparece en 2026, el extracto del catastro 2022 lo dice.
- Ids de zona PRC con sector para los cinco códigos repetidos con usos distintos (AV, RE, V2, VE, ZR). El PRC de Viña ya no se aplica a sitios de Valparaíso.
- Checklist del CIP en `config/document-checklists.json` (formato acordado con P2). Falta que una sesión del agente la conecte. Ojo: `land.risks` viene de SENAPRED, SERVIU y SERNAGEOMIN, no de las áreas de riesgo del PRC que pide el CIP (5 k); el cruce debe tratarlas como referencia, no como igualdad.
