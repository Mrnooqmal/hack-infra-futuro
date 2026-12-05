# legacy/python

Scripts originales de Alonso. Se mantienen solo hasta que el port a TypeScript (T02) regenere `data/processed/terrenos_sii.json` con los mismos resultados y cero consultas nuevas. Después se eliminan.

| Archivo | Qué hace |
|---|---|
| `croma.py` | Cliente de Croma con caché en `data/cache/`. Lee `CROMA_API_KEY` del `.env` de la raíz |
| `sii_terrenos.py` | Consulta SII Mapas para los inmuebles fiscales urbanos de Viña y Valparaíso, ordenados por cercanía a campamentos, y escribe `data/processed/terrenos_sii.json` |

Uso desde la raíz del repo (requiere `data/raw/` con las capas descargadas):

```bash
python3 legacy/python/croma.py /cl/sii-mapas/property/v1 '{"comuna":"VIÑA DEL MAR","block":2223,"lot":21}'
python3 legacy/python/sii_terrenos.py --solo-lista
python3 legacy/python/sii_terrenos.py --max 20
```

`data/cache/` tiene las 81 respuestas de SII Mapas ya consultadas. Lo que está en caché no gasta consultas.
