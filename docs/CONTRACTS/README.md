# Contratos

Fuente única de verdad de cómo se hablan el pipeline, el motor de reglas, el endpoint de ficha y el frontend. Si un cambio toca un contrato, se acuerda con el orquestador antes de implementarlo.

## Convenciones

- Nombres de campos en inglés, `snake_case`. Textos para el usuario en español.
- Geometrías en GeoJSON, EPSG:4326. Los cálculos internos de áreas y distancias se hacen en un sistema métrico (EPSG:32719) y se guardan en metros.
- Fechas en ISO 8601 con zona horaria.
- Todo dato que venga de una fuente externa referencia un `source_id` de `source.schema.json`.
- Valores desconocidos se expresan como `unknown` o `null`, nunca se infieren.

## Archivos

| Archivo | Entidad | Lo produce | Lo consume |
|---|---|---|---|
| `source.schema.json` | Fuente consultada | Pipeline, capa legal | Todos |
| `settlement.schema.json` | Campamento | Pipeline | Motor, endpoint, frontend |
| `land.schema.json` | Terreno fiscal | Pipeline | Motor, endpoint, frontend |
| `evaluation.schema.json` | Evaluación de un campamento | Motor de reglas | Endpoint, frontend |
| `report.schema.json` | Ficha de decisión | Endpoint de ficha | Frontend |
| `decision.schema.json` | Acta de decisión con pesos usados (bonus) | Frontend | Descarga o S3 |

## Archivos de datos generados

| Ruta | Contenido |
|---|---|
| `data/processed/settlements.geojson` | FeatureCollection de campamentos, `properties` según `settlement.schema.json` |
| `data/processed/lands.geojson` | FeatureCollection de terrenos, `properties` según `land.schema.json` |
| `data/processed/evaluations.json` | Arreglo de evaluaciones |
| `data/processed/sources.json` | Arreglo de fuentes |
| `data/processed/reports/<settlement_id>.json` | Fichas pre-generadas |
