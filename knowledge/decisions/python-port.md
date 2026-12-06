---
type: decision
title: "Port de los scripts de Python a TypeScript"
description: "Los scripts de Alonso se portan a TypeScript manteniendo compatible la caché de Croma."
tags: [python, typescript, croma, cache, pipeline]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Port de los scripts de Python a TypeScript

- Decisión: los scripts de Alonso (`croma.py`, `sii_terrenos.py`) se portan a TypeScript. Se guardan en `legacy/python/` hasta que el port pase la prueba de aceptación: regenerar `terrenos_sii.json` con los mismos resultados y cero consultas nuevas a Croma (T02).
- Detalle crítico: la caché usa como nombre de archivo un hash del cuerpo serializado al estilo de Python (`json.dumps(cuerpo, sort_keys=True)`: claves ordenadas, separadores `", "` y `": "`, y caracteres no ASCII escapados, por ejemplo `VIÑA` como `VI\u00d1A`). El cliente TypeScript debe reproducir exactamente esa serialización, o la caché no se reconoce y se gastan consultas de nuevo.
- Fórmula exacta: nombre de archivo = `ruta.strip('/').replace('/', '_') + '_' + sha256(ruta + '|' + cuerpo_serializado).hexdigest()[:16] + '.json'`.
- Resultado: T02 pasó la prueba (cero consultas nuevas, mismos resultados SII en los 96 terrenos) y `legacy/python/` se borró el 2026-12-06.
- Prueba obligatoria: para tres consultas ya cacheadas, el cliente TypeScript debe calcular el mismo nombre de archivo.

## Relaciones

- Es consecuencia de [decisions/typescript-everywhere](typescript-everywhere.md).
- Protege la caché de [data/croma](../data/croma.md) y los resultados de [data/sii-mapas](../data/sii-mapas.md).
