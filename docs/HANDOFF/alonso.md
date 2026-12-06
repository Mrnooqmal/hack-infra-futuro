# Handoff: alonso

## Última actualización
2026-12-05 23:15

## Herramienta y cuenta en uso
Claude Code, cuenta de Alonso

## Qué hice
- T02: port a TypeScript en `packages/pipeline/` del cliente de Croma y de `sii_terrenos.py`.
- La caché es compatible con la de Python: el nombre de archivo reproduce `json.dumps(sort_keys=True)` con `ensure_ascii` (prueba en `test/cache-key.test.ts`).
- `npm run fetch-raw` descarga los datos crudos a `data/raw/` desde `config/data-sources.json` (campamentos MINVU 2022, Bienes Nacionales región 5, PRC de Viña).
- `npm run sii-lands` regenera `data/processed/terrenos_sii.json`.
- T03: `npm run settlements` genera `data/processed/settlements.geojson` (171 campamentos de Viña del Mar y Valparaíso, validados contra `settlement.schema.json`) y agrega sus fuentes a `data/processed/sources.json` sin borrar las de otros.
- Capa de tsunami de SENAPRED agregada a `config/data-sources.json`.
- Reglas de cruce registradas en `knowledge/decisions/settlement-layer-rules.md`.

## Qué falta
- T04 `lands.geojson`.
- `policy_status` va en `unknown` y `eviction_rulings` vacío: dependen de V02, V06 y T13.
- T16: las 20 consultas SII pendientes de Valparaíso (`npm run sii-lands -- --max 20`).
- Borrar `legacy/python/` cuando se mergeen este PR y el #35.

## Qué está roto o a medias
- Nada conocido.

## Cómo probarlo
```
cd packages/pipeline
npm install
npm run fetch-raw
npm test
npm run sii-lands -- --max 0
npm run settlements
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
