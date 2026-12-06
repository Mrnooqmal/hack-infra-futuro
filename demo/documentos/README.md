# Documentos para la demo (todos ficticios)

Campamento: Miraflores Granadillas 6 y 5 (`cnc2022-510994`), terreno rol 2223-21. Validados con el código de revisión del backend contra ese terreno.

| Archivo | Tipo | Paso | Resultado esperado |
|---|---|---|---|
| `cip-ficticio.pdf` | CIP | 3 | Cumple → paso 3 cumplido |
| `factibilidad-sanitaria-miraflores.pdf` | Factibilidad sanitaria | 4 | Cumple → paso 4 cumplido |
| `dominio-vigente-ficticio.pdf` | Dominio vigente | 1 | Cumple (el paso 1 ya está cumplido) |
| `bienes-nacionales-ficticio.pdf` | Calificación de Bienes Nacionales | 1 | Cumple (el paso 1 ya está cumplido) |
| `cip-sin-densidad-miraflores.pdf` | CIP | 3 | Cumple con observaciones: no informa la densidad → paso 3 en riesgo si no hay otro CIP |
| `permiso-edificacion-miraflores.pdf` | Permiso de edificación | 5 | Cumple, pero el paso 5 sigue en riesgo: lo fija la regla de riesgo (incendio y remoción) |
| `cip-otro-rol-ficticio.pdf` | CIP | 3 | No cumple: el rol es 2184-21 y el terreno es 2223-21 |
| `informe-visita-ficticio.pdf` | — | — | No corresponde a ningún trámite (no identificado) |

Orden sugerido para la demo: `cip-sin-densidad` (observación) → `cip-ficticio` (cumple) → `cip-otro-rol` (no cumple) → `permiso-edificacion` (el riesgo manda) → `informe-visita` (no corresponde). Reiniciar Miraflores antes de presentar.
