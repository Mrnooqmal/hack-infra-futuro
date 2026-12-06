#!/usr/bin/env python3
"""Cliente mínimo de Croma con caché en disco.

Uso: python3 scripts/croma.py /cl/leychile/norms-search/v1 '{"query": "..."}'
Cada respuesta se guarda en data/cache/ y se reutiliza: Croma limita a 100 consultas
por endpoint cada 24 h, así que repetir una consulta no debe gastar cupo.
"""
import hashlib
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
CACHE = RAIZ / "data" / "cache"
BASE = "https://api.croma.run"


def _llave():
    if os.environ.get("CROMA_API_KEY"):
        return os.environ["CROMA_API_KEY"]
    for linea in (RAIZ / ".env").read_text().splitlines():
        if linea.startswith("CROMA_API_KEY="):
            return linea.split("=", 1)[1].strip()
    raise SystemExit("Falta CROMA_API_KEY en .env")


def _archivo(ruta, cuerpo):
    clave = hashlib.sha256(f"{ruta}|{json.dumps(cuerpo, sort_keys=True)}".encode()).hexdigest()[:16]
    return CACHE / f"{ruta.strip('/').replace('/', '_')}_{clave}.json"


def esta_en_cache(ruta, cuerpo):
    return _archivo(ruta, cuerpo).exists()


def consultar(ruta, cuerpo, usar_cache=True):
    archivo = _archivo(ruta, cuerpo)
    if usar_cache and archivo.exists():
        return json.loads(archivo.read_text())
    peticion = urllib.request.Request(
        BASE + ruta,
        data=json.dumps(cuerpo).encode(),
        headers={"Authorization": f"Bearer {_llave()}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(peticion, timeout=120) as r:
            respuesta = {"status": r.status, "cuerpo": json.loads(r.read()),
                         "restantes": r.headers.get("X-RateLimit-Remaining"), "cache": r.headers.get("X-Cache")}
    except urllib.error.HTTPError as e:
        respuesta = {"status": e.code, "cuerpo": json.loads(e.read() or b"{}")}
    if respuesta["status"] == 200:
        CACHE.mkdir(parents=True, exist_ok=True)
        archivo.write_text(json.dumps(respuesta, ensure_ascii=False, indent=1))
    return respuesta


if __name__ == "__main__":
    r = consultar(sys.argv[1], json.loads(sys.argv[2]) if len(sys.argv) > 2 else {})
    print(json.dumps(r, ensure_ascii=False, indent=1))
