---
type: decision
title: "Lambda de extracción de documentos del caso"
description: "Cómo la llegada del original a S3 dispara la extracción, guarda el texto limpio y deja el documento en ready o failed."
tags: [documentos, lambda, sqs, s3, datos-personales]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T06:30:00-03:00"
---

# Lambda de extracción de documentos del caso

- Decisión: T29, punto de la extracción. Una Lambda procesa cada original que llega al bucket de artefactos, guarda `clean.txt` junto a él y deja el documento en `ready` o `failed` en la tabla `case-documents`.
- Fecha: 2026-12-06. Pendiente del visto bueno del orquestador.

## Disparo

- Notificación del bucket de artefactos (`s3:ObjectCreated:*`, prefijo `<evidence>/case-documents/`, sufijo `/original`) hacia la cola `<nombre>-case-document-events`, con cola de errores y redrive tras `case_document_queue_max_receive_count` recepciones. Es la única notificación del bucket: el recurso reemplaza la configuración completa, así que cualquier otra debe sumarse en el mismo recurso.
- La cola usa el cifrado administrado de SQS y no la llave de datos, para que S3 publique sin cambiar la política de la llave. Su política solo admite `SendMessage` de S3 desde el bucket de artefactos y la cuenta.
- La visibilidad de la cola es el multiplicador de las colas del proyecto por el tiempo de la Lambda (`case_document_extractor_timeout_seconds`). El tiempo y el máximo de recepciones llegan al backend por Parameter Store, de modo que Terraform es la única fuente.

## Proceso

- Por cada mensaje se lee el evento de S3, se ignoran `s3:TestEvent`, eventos de otro bucket y claves que no calzan con `<prefijo><settlement_id>/<document_id>/original`, y se decodifica la clave.
- Si el documento no existe en la tabla, se descarta con log. Si ya está `ready` o `failed`, no se hace nada.
- Pasa a `processing` con una escritura condicional (acepta `pending_upload` y `processing`). Se verifica el tamaño del objeto contra `DOCUMENT_MAX_BYTES` antes de leerlo, se llama a `extractDocument` y se guarda el texto limpio en UTF-8. El lector de PDF escaneado se crea solo si hace falta.
- Termina en `ready` con `extraction`, `pages` y `updated_at`, o en `failed` con `error` `{code, message, trace_id}`. El `trace_id` es el id del mensaje.

## Errores

- Los errores de `extractDocument` (tamaño, tipo, páginas, sin texto) no son transitorios: el documento queda `failed` con un mensaje en español por código y el mensaje no se reintenta.
- Cualquier otro error (S3, DynamoDB, red, modelo de extracción) devuelve el mensaje como fallo parcial para que SQS lo reintente. En la última recepción (`DOCUMENT_EXTRACTION_MAX_RECEIVES`, igual al redrive) el documento queda `failed` con el código `document_extraction_failed`.
- Los logs llevan ids, tipo de extracción, páginas y tamaño. Nunca el nombre del archivo ni el texto.

## Permisos

- Rol propio con logs, consumo de su cola, `GetItem` y `UpdateItem` sobre la tabla de documentos, lectura y escritura de objetos solo bajo el prefijo de documentos, la llave de datos vía S3 y DynamoDB, y lectura del secreto de Anthropic con descifrado vía SSM.

## Límites conocidos

- Sin `s3:ListBucket`, un objeto inexistente responde acceso denegado en vez de objeto inexistente; se trata como error transitorio y termina en `failed` tras los reintentos.
- La cola de errores de documentos no tiene alarma en el módulo `ops`.
- La Lambda se despliega deshabilitada por defecto (`EXTRACTOR_ENABLED=false`).

## Relaciones

- Extiende [decisions/case-documents-api](case-documents-api.md) y [decisions/case-documents](case-documents.md).

## Ajustes tras la revisión

- La cola de eventos espera dos veces el timeout de la Lambda antes de reintentar (`case_document_queue_visibility_multiplier`), para que un error transitorio no deje el documento en `processing` media hora.
- La cola de errores de la extracción y la Lambda tienen alarma en el módulo `ops`.
- El rol de la Lambda solo puede escribir `clean.txt` bajo el prefijo de documentos del caso, no sobrescribir el original.
- El sufijo `/original` del filtro de la notificación (`case_document_original_suffix`) debe coincidir con `DOCUMENT_ORIGINAL_OBJECT` del backend: si uno cambia y el otro no, el evento deja de dispararse.
