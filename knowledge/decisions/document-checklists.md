---
type: decision
title: "Checklists de documentos del expediente"
description: "Cinco checklists en config/document-checklists.json (CIP, Bienes Nacionales, dominio vigente, factibilidad sanitaria y permiso de edificación); cada punto cita su norma o explica por qué no la tiene."
tags: [documentos, checklists, cumplimiento, d1]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T09:20:00-03:00"
---

# Checklists de documentos del expediente

- Fecha: 2026-12-06, D1 (etapa "del documento al trámite cumplido"). Pendiente de revisión del orquestador de la etapa.
- Checklists, con el formato del CIP: `cip` (OGUC 1.4.4), `bienes_nacionales` (Ley 21.450 art. 14 y D.L. 1.939 art. 1), `dominio_vigente` (sin norma cargada), `factibilidad_sanitaria` (OGUC 1.4.5 y 5.1.6) y `permiso_edificacion` (LGUC 116 y 118, OGUC 1.4.17, 5.1.6 y 2.1.17).
- Puntos sin norma: `source_id` es opcional en los puntos y en `validity`, pero entonces `note` es obligatorio y dice por qué no hay fuente. El loader del backend lo valida y la prueba del pipeline también. Todo el certificado de dominio vigente va así, porque el Reglamento del Registro Conservatorio de Bienes Raíces no está en data/documents. Algunos datos que sirven para el cruce (rol, comuna, superficie) tampoco los exige una norma cargada y van con nota.
- Nueva fuente: OGUC art. 1.4.17 (caducidad del permiso a los tres años) en `document_articles` de `config/procedure-templates.json`, generada con `npm run procedure-sources` desde la copia limpia, sin consultas nuevas.
- Cruces: solo campos del contrato de terrenos. Desde D4 el código compara todos los declarados salvo `land.risks`, que sigue como referencia:
  - `land.rol`, `land.prc_zone.code` y `land.commune`: texto normalizado (sin tildes, mayúsculas ni espacios repetidos).
  - `land.prc_zone.residential_allowed`: verdadero si los usos permitidos (antes de "usos prohibidos") o el destino de la edificación mencionan residencial o vivienda.
  - `land.area_m2` y `land.prc_zone.max_density_hab_ha`: número con punto de miles y coma decimal, con tolerancia de 1 % (el área viene de un polígono). Se ignora la superficie de subdivisión mínima. La densidad se busca por el número seguido de "hab/ha", porque el PDF corta la línea y deja el número sin su etiqueta.
  - `land.estimated_capacity_households`: coincide si la factibilidad cubre al menos esa cantidad de viviendas; cubrir más no es un problema.
  - Un valor del terreno vacío o nulo (comuna en blanco, superficie 0, uso residencial o densidad sin dato) da `no_case_value`, no `mismatch`.
- No hay cruce de propiedad: el contrato de terrenos no tiene un campo de dueño, así que "inscrito a nombre del Fisco" es un punto sin cruce.
- Identificación: con varias checklists, un permiso que menciona su CIP se identificaba como CIP, porque ganaba la primera checklist del archivo. Ahora gana la checklist cuyo término de `identify_by` aparece primero en el texto, que suele ser el título del documento. Los términos se eligieron para no chocar entre sí (por ejemplo, "factibilidad sanitaria" sola no identifica un certificado).
- El id `emisor_fecha_numero` activa la búsqueda de emisor DOM o SEREMI de Vivienda; solo lo usan el CIP y el permiso. Las demás checklists usan otro id para no marcar como faltante un emisor que no es la DOM.
- Prompt del agente: un punto sin `source_id` se explica con su `note` y no se le atribuye norma; la vigencia se revisa con la regla de `validity` de cada checklist, no con la del CIP.

## Relaciones

- Usa las fuentes de [decisions/legal-base-documents](legal-base-documents.md).
- La revisión la usa el agente de [decisions/case-file-agent](case-file-agent.md) sobre los documentos de [decisions/case-documents](case-documents.md).
