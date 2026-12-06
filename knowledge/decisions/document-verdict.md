---
type: decision
title: 'Veredicto del documento al terminar la extracción'
description: 'El código calcula el veredicto de cada documento del caso al dejarlo ready y lo guarda como review, sin llamar al modelo.'
tags: [documentos, veredicto, lambda, checklist]
status: draft
generated:
  by: 'claude-code'
  at: '2026-12-06T09:00:00-03:00'
---

# Veredicto del documento al terminar la extracción

- Decisión: B1. La Lambda de extracción calcula el veredicto en el mismo paso en que deja el documento en `ready` y lo guarda como `review` (tipo `document_review` del contrato). No se llama al modelo.
- Fecha: 2026-12-06. Pendiente del visto bueno del orquestador.

## Cálculo

- Reutiliza `reviewCaseDocuments` (el mismo cruce que usa el agente): identifica la checklist por `identify_by`, compara rol y zona con el terreno del caso y comprueba que el documento informe emisor, fecha y número. `build-document-review.ts` solo traduce esos hechos al esquema `document_review`.
- Cada punto de la checklist produce un `document_review_item`. Resultado por punto: `ok` si coincide o está presente; `mismatch` si no coincide con el caso; `missing` si el documento no lo informa; `not_checked` si no hay valor del caso, es solo referencia (riesgos) o el punto no tiene revisión automática. Si un punto reúne varios hechos, gana el peor.
- Veredicto: `does_not_meet` si hay un `mismatch`; `meets` si todos están `ok`; `meets_with_observations` en otro caso; `unidentified` si no hay checklist (con `items` vacío).
- Con la checklist actual del CIP, varios puntos no tienen revisión automática (subdivisión, utilidad pública, urbanización, límite urbano, usos, densidad), así que un CIP real queda en `meets_with_observations`. `meets` solo aparece cuando cada punto de la checklist tiene revisión automática y resulta `ok`.
- `step_ids` queda vacío: `config/document-checklists.json` y `config/procedure-templates.json` no vinculan el tipo de documento con pasos de la ruta, y no se infiere. Falta definir el vínculo (pendiente de decisión).

## Terreno

- Se obtiene el `land_id` del campamento desde `config/case-file-demo.json` y se lee el terreno de los datos publicados (`data/lands.geojson`) en el bucket de datos, igual que el worker. Un caso sin terreno asignado se revisa sin cruce y sus puntos quedan `not_checked`.

## Errores e idempotencia

- Un fallo del veredicto (por ejemplo no poder leer el terreno) no deja el documento en `failed`: queda `ready` con `review` ausente y se registra `document_review_failed` con solo el nombre del error. El texto y el nombre del archivo nunca se loguean.
- `review` se guarda en la misma actualización condicional que pasa a `ready` (`status = processing`), así que un reintento no lo duplica ni lo reescribe.
- `GET /api/case-files/{id}/documents` devuelve `review` tal como está guardado.

## Permisos

- El rol de la Lambda gana `s3:GetObject` solo sobre el prefijo de datos publicados, y la función recibe `PUBLISHED_DATA_BUCKET_NAME` y `PUBLISHED_DATA_PREFIX`.

## Relaciones

- Extiende [decisions/case-document-extractor](case-document-extractor.md) y [decisions/case-documents-api](case-documents-api.md).

## Pasos que respalda cada documento

- Cada checklist de `config/document-checklists.json` declara `step_ids`, los pasos de la ruta que respalda el tipo de documento. El veredicto los copia a `review.step_ids`; si el documento no se identifica, queda vacío.
- CIP: `confirm_residential_use` y `confirm_current_land_use`. Dominio vigente: `confirm_fiscal_ownership` y `title_study`. Bienes Nacionales: `confirm_fiscal_ownership`. Factibilidad sanitaria: `sanitary_feasibility`. Permiso de edificación: `building_permit` y `stay_building_permit`.
- Una plantilla de la ruta contiene solo uno de los pasos de una checklist (por ejemplo, el CIP respalda `confirm_residential_use` en la ruta de radicación y `confirm_current_land_use` en la de uso no residencial), así que quien consume el veredicto debe cruzar `step_ids` con los pasos de la ruta del caso.
- La ficha o calificación de Bienes Nacionales no respalda `request_serviu_transfer`: que el terreno sea apto no significa que la transferencia esté hecha, y un `meets` dejaría ese paso cumplido sin serlo. Respalda el dominio fiscal (punto `inmueble_fiscal`). La calificación sigue siendo lo que se pide para el paso de transferencia. Ajuste aprobado por el usuario el 2026-12-06.
- Una prueba exige que cada id exista en el catálogo de `config/procedure-templates.json`.
