---
description: Actualiza la nota de traspaso antes de cambiar de cuenta, herramienta o persona
argument-hint: <nombre de la persona>
---

Actualiza `docs/HANDOFF/$ARGUMENTS.md` usando la plantilla `docs/HANDOFF/_template.md`.

Incluye, en concreto:

- Tarea y rama actual, y último commit (`git log -1 --oneline`).
- Qué quedó hecho, qué falta y qué está roto o a medias.
- Comandos exactos para probar lo que existe.
- Decisiones tomadas que otros deben conocer.
- Herramienta y cuenta en uso.

Haz commit solo de ese archivo con el mensaje `docs: update handoff for $ARGUMENTS` y haz push de la rama.
