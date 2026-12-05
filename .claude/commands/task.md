---
description: Ejecuta una tarea de docs/TASKS.md de principio a fin
argument-hint: <ID de tarea, por ejemplo T05>
---

Vas a trabajar la tarea $ARGUMENTS.

1. Lee CLAUDE.md, docs/PLAN.md, docs/CONTRACTS/ y la fila de $ARGUMENTS en docs/TASKS.md. Si existe un issue de GitHub para $ARGUMENTS, léelo con `gh issue list --search "$ARGUMENTS"` y `gh issue view`.
2. Lee la última nota en docs/HANDOFF/ relacionada con esta área.
3. Confirma que estás en una rama propia para esta tarea (`feat/<area>-<tarea>`). Si estás en `main`, crea la rama antes de tocar nada.
4. Presenta un plan corto: archivos que vas a crear o cambiar y cómo vas a probar el criterio de terminado. Espera mi confirmación.
5. Implementa solo lo que pide la tarea. Si encuentras algo fuera de alcance, anótalo en la sección de hallazgos de docs/TASKS.md y sigue.
6. Prueba el criterio de terminado de la tarea. Si toca datos o tipos compartidos, usa el subagente contract-guardian.
7. Usa el subagente reviewer sobre tus cambios y corrige los bloqueantes.
8. Haz commits en inglés con estilo convencional, sin Co-Authored-By ni firmas.
9. Actualiza docs/HANDOFF/<persona>.md y avísame que está listo para /pr.
