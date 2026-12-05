---
description: Abre un pull request de la rama actual hacia main
argument-hint: <ID de tarea>
---

1. Verifica que no haya cambios sin commit y que la rama esté al día con `main` (`git fetch` y `git merge origin/main`). Si hay conflictos, resuélvelos y vuelve a probar.
2. Haz push de la rama.
3. Abre el PR con `gh pr create --base main` y este cuerpo, en español:

   - Título: `$ARGUMENTS: <resumen en una línea>`
   - Qué cambia: lista breve.
   - Cómo probarlo: comandos exactos.
   - Criterio de terminado: copiado de docs/TASKS.md y marcado como cumplido.
   - Pendientes o riesgos.
   - `Closes #<issue>` si existe el issue de la tarea.

4. Sin Co-Authored-By, sin enlaces de sesión, sin firmas ni emojis.
5. Devuélveme la URL del PR.
