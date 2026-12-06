---
type: decision
title: "Documentos del caso que sube el encargado"
description: "El encargado sube PDF, Word o texto; se extrae y limpia el texto, y el agente lo lee y lo cita en la ficha."
tags: [agente, documentos, api, datos-personales]
status: stable
generated:
  by: "claude-code"
  at: "2026-12-06T04:50:00-03:00"
---

# Documentos del caso que sube el encargado

- Decisión: la ficha acepta documentos del caso (PDF con texto o escaneado, Word `.docx`, texto y Markdown). Se suben directo a S3 con una URL firmada, la extracción corre al llegar el archivo y el agente los lee al volver a ejecutar la ficha.
- Fecha: 2026-12-06, decidida por el orquestador con el usuario.
- Motivo: cierra el ciclo del expediente. La ficha dice qué documento falta; el encargado lo sube; el agente lo lee, lo cita y el paso cambia de estado. Sin esto, casi toda la ruta queda sin información.
- Datos personales: el original queda cifrado; el modelo de extracción solo se usa para PDF escaneados, con instrucción de reemplazar nombres por su rol; al agente y a los logs llega solo el texto limpio.
- Demo: se prueba con documentos ficticios con el formato real del trámite (por ejemplo, un certificado de informaciones previas según el art. 1.4.4 de la OGUC), marcados como ficticios. Uno en PDF con texto, uno en Word y uno escaneado.
- Contrato: `api.schema.json` (`document_upload_request`, `document_upload_ticket`, `case_document`, `case_document_list`) y sección "Documentos del caso" del README de contratos.

## Relaciones

- Extiende [decisions/case-file-agent](case-file-agent.md).
