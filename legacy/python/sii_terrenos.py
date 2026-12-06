#!/usr/bin/env python3
"""Consulta SII Mapas (vía Croma) para los inmuebles fiscales urbanos cercanos a campamentos.

Orden: primero los más cercanos a los campamentos grandes de Viña del Mar, luego el resto de
Viña y después Valparaíso, hasta el tope de consultas nuevas (--max). Lo que ya está en caché
no gasta cupo. Resultado: data/processed/terrenos_sii.json

Uso: python3 scripts/sii_terrenos.py --max 70 [--solo-lista]
"""
import argparse
import json
import math
import re
import struct
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import croma  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
RAW = RAIZ / "data" / "raw"
SALIDA = RAIZ / "data" / "processed" / "terrenos_sii.json"
PRIORITARIOS = ["Manuel Bustos", "Felipe Camiroaga", "Reñaca Alto"]
COMUNAS = {"VINA DEL MAR": ("Viña del Mar", "VIÑA DEL MAR"), "VALPARAÍSO": ("Valparaíso", "VALPARAISO")}
K = math.cos(math.radians(33.03))  # corrección de escala de Web Mercator a la latitud de Viña


def campamentos():
    """Lee el shapefile del catastro 2022 (Web Mercator) sin dependencias: nombre, comuna, hogares, centro."""
    with zipfile.ZipFile(RAW / "campamentos_cnc2022_shp.zip") as z:
        dbf = z.read("SHP CNC2022/CNC2022.dbf")
        shp = z.read("SHP CNC2022/CNC2022.shp")
    n, hl, rl = struct.unpack("<IHH", dbf[4:12])
    campos, i = [], 32
    while dbf[i] != 0x0D:
        campos.append((dbf[i:i + 11].split(b"\0")[0].decode(), dbf[i + 16]))
        i += 32
    filas, p = [], hl
    for _ in range(n):
        r, o, d = dbf[p + 1:p + rl], 0, {}
        p += rl
        for nombre, largo in campos:
            d[nombre] = r[o:o + largo].decode("utf-8", "replace").strip()
            o += largo
        filas.append(d)
    p, centros = 100, []
    while p < len(shp):
        _, largo = struct.unpack(">ii", shp[p:p + 8])
        c = shp[p + 8:p + 8 + largo * 2]
        p += 8 + largo * 2
        if struct.unpack("<i", c[:4])[0] == 0:
            centros.append(None)
            continue
        x0, y0, x1, y1 = struct.unpack("<4d", c[4:36])
        centros.append(((x0 + x1) / 2, (y0 + y1) / 2))
    return [
        {"nombre": f["NOMBRE"], "comuna": f["COMUNA"], "hogares": int(float(f["N_HOG"] or 0)), "centro": c}
        for f, c in zip(filas, centros) if c
    ]


def centro(geom):
    pts = []

    def recorrer(a):
        if a and isinstance(a[0], (int, float)):
            pts.append(a)
        else:
            for b in a:
                recorrer(b)

    recorrer(geom["coordinates"])
    xs, ys = [a[0] for a in pts], [a[1] for a in pts]
    return ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2) if pts else None


def terrenos():
    feats = json.loads((RAW / "fiscal_valparaiso.geojson").read_text())["features"]
    out = []
    for f in feats:
        pr = f["properties"]
        if pr["comuna"] not in COMUNAS or pr["condicion"] == "RURAL" or not pr.get("geom_3857"):
            continue
        m = re.fullmatch(r"\s*(\d+)-(\d+)\s*", pr["rol"] or "")
        c = centro(pr["geom_3857"])
        if not m or not c:
            continue
        out.append({"iduc": pr["iduc"], "rol": pr["rol"], "comuna_bn": pr["comuna"],
                    "manzana": int(m[1]), "predio": int(m[2]), "centro": c})
    return out


def priorizar(ts, cs):
    grandes = [c for c in cs if c["nombre"] in PRIORITARIOS and c["comuna"] == "Viña del Mar"]
    for t in ts:
        mismos = [c for c in cs if c["comuna"] == COMUNAS[t["comuna_bn"]][0]] or cs
        cerca = min(mismos, key=lambda c: math.dist(c["centro"], t["centro"]))
        t["campamento_mas_cercano"] = cerca["nombre"]
        t["distancia_m"] = round(math.dist(cerca["centro"], t["centro"]) * K)
        t["dist_prioritario_m"] = round(min(math.dist(c["centro"], t["centro"]) for c in grandes) * K)
    # Viña primero (por distancia a los 3 grandes), después Valparaíso (por distancia a su campamento más cercano)
    return sorted(ts, key=lambda t: (t["comuna_bn"] != "VINA DEL MAR",
                                     t["dist_prioritario_m"] if t["comuna_bn"] == "VINA DEL MAR" else t["distancia_m"]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max", type=int, default=70, help="tope de consultas NUEVAS a SII Mapas")
    ap.add_argument("--solo-lista", action="store_true")
    a = ap.parse_args()
    lista = priorizar(terrenos(), campamentos())
    if a.solo_lista:
        for t in lista:
            print(t["comuna_bn"], t["rol"], t["campamento_mas_cercano"], t["distancia_m"], t["dist_prioritario_m"])
        return
    nuevas, salida = 0, []
    for t in lista:
        cuerpo = {"comuna": COMUNAS[t["comuna_bn"]][1], "block": t["manzana"], "lot": t["predio"]}
        en_cache = croma.esta_en_cache("/cl/sii-mapas/property/v1", cuerpo)
        if not en_cache and nuevas >= a.max:
            t["sii"] = None
            salida.append(t)
            continue
        r = croma.consultar("/cl/sii-mapas/property/v1", cuerpo)
        nuevas += 0 if en_cache else 1
        d = (r["cuerpo"] or {}).get("data") or {}
        p = d.get("property") or {}
        t["sii"] = {"status": r["status"], "encontrado": d.get("found"), "destino": p.get("land_use"),
                    "direccion": p.get("address"), "avaluo": p.get("appraisal_total"),
                    "lat": p.get("latitude"), "lon": p.get("longitude"), "consultado": d.get("checked_at"),
                    "error": (r["cuerpo"] or {}).get("error")}
        salida.append(t)
        print(f"{t['rol']:>12} {str(p.get('land_use')):<28} {t['campamento_mas_cercano'][:25]:<25} {t['distancia_m']:>5} m"
              f"  restantes={r.get('restantes')}", flush=True)
        if r["status"] == 429:
            print("Límite alcanzado; se detiene.")
            break
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(json.dumps(salida, ensure_ascii=False, indent=1))
    print(f"Consultas nuevas: {nuevas}. Guardado en {SALIDA}")


if __name__ == "__main__":
    main()
