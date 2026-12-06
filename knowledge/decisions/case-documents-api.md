---
type: decision
title: "API de documentos del caso"
description: "Cómo se registra y se sube un documento del caso, dónde se guarda y cómo lo lee el worker de la ficha."
tags: [api, documentos, s3, dynamodb, datos-personales]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-06T05:30:00-03:00"
---

# API de documentos del caso

- Decisión: T29. Implementa el flujo de subida de [decisions/case-documents](case-documents.md). Falta la Lambda de extracción, que se dispara con el archivo original.
- Fecha: 2026-12-06. Pendiente del visto bueno del orquestador.

## Metadatos

- Tabla DynamoDB `<nombre>-case-documents`, bajo demanda, cifrada con la llave de datos y con recuperación a un punto en el tiempo. Clave de partición `settlement_id` y de orden `document_id`.
- Cada ítem tiene la forma de `case_document` del contrato. El nombre del archivo es dato personal: se guarda para mostrarlo a quien lo subió, y nunca va a los logs ni al modelo.
- `document_id` es aleatorio (16 caracteres hexadecimales, sin guiones). El slug que lee el agente es `<settlement_id>-<document_id>` y la fuente es `uploaded_document:<settlement_id>-<document_id>`. Como el id no tiene guiones, el slug se separa por el último guion.

## Archivos en S3

- Bucket de artefactos, bajo el prefijo de evidencias: `evidence/case-documents/<settlement_id>/<document_id>/original` y, junto a él, `clean.txt` con el texto limpio. El nombre fijo `original` permite filtrar por sufijo el evento que dispara la extracción.
- El prefijo llega a la API y al worker por Parameter Store (`case-documents-prefix`), igual que el resto de los prefijos.

## Subida

- `POST /api/case-files/{settlementId}/documents` valida en este orden: id del campamento, cuerpo contra el contrato, tamaño contra `DOCUMENT_MAX_BYTES`, campamento de la demo (403 `document_not_allowed`) y tope por campamento (409 `document_limit_reached`). Los errores 400 salen antes que el 403.
- Registra el documento como `pending_upload` con una escritura condicional y responde 201 con una URL firmada de S3 para un `PUT`. La firma cubre tipo de contenido, largo exacto y cifrado con la llave de datos, por lo que S3 rechaza otro tamaño, otro tipo o un `PUT` sin cifrado. Los encabezados que el navegador debe enviar vienen en `upload_headers`; `content-length` lo pone el navegador.
- `GET .../documents` lista los documentos del campamento. Un documento que sigue en `pending_upload` pasado `DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS` se presenta como `failed` con `upload_expired`, sin escribir.
- CORS del bucket de artefactos: solo `PUT`, desde los orígenes del sitio y `extra_allowed_origins`, con los tres encabezados de `upload_headers` y `ETag` expuesto.

## Lectura del worker

- `documents` de la ficha son los documentos generales (ordenanza, LGUC, OGUC y DL 1.939) más los `ready` del campamento. Los títulos son neutros (`Documento del caso (PDF) subido el 2026-12-06`): el nombre del archivo nunca llega al agente.
- El lector resuelve cada slug: si es general, lo lee del bucket web como antes; si no, busca el documento en la tabla, exige que esté `ready` y lee `clean.txt` del bucket de artefactos. Como un texto subido no tiene artículos ni zonas, el lector de documentos del caso también devuelve las secciones sin ubicación, con el pasaje que mejor calza con la consulta.

## Límites conocidos

- La API no usa llave de idempotencia: repetir el `POST` crea otro documento y cuenta para el tope.
- El tope por campamento se cuenta antes de escribir, sin transacción; dos solicitudes simultáneas pueden pasar el tope por uno.
- El lector del worker no sabe a qué campamento pertenece la ficha en curso: un slug de otro campamento sería legible si el modelo lo adivinara. Se acepta para la demo, porque el slug incluye un id aleatorio y solo se ofrecen al agente los de su campamento.

## Relaciones

- Extiende [decisions/case-documents](case-documents.md) y [decisions/live-report-worker](live-report-worker.md).
