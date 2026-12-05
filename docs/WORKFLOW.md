# Cómo trabajamos con agentes

## Roles

- Orquestador (Adrean): su sesión principal de Claude Code en el repo planifica, revisa PRs y hace merge. No programa tareas.
- Cada integrante: 1 a 3 sesiones de Claude Code, una por tarea, cada una en su propio worktree.
- Chat de estrategia (claude.ai): validación del problema, documentos, pitch y decisiones de producto.

## Preparación (una vez por persona)

1. Instalar Claude Code e iniciar sesión con tu cuenta.
2. Clonar el repo y crear el `.env`:

   ```bash
   git clone git@github.com:Mrnooqmal/hack-infra-futuro.git
   cd hack-infra-futuro
   cp .env.example .env
   ```

   Las llaves se piden por interno. Nunca por el repo ni por el grupo.
3. Correr `claude` una vez en la raíz del repo y aceptar la confianza del directorio. Es necesario para que después funcione `--worktree`.
4. Instalar y autenticar GitHub CLI (`gh auth login`).

## Trabajar una tarea

1. Abrir una sesión aislada para la tarea:

   ```bash
   claude --worktree t05-motor
   ```

   Claude Code crea `.claude/worktrees/t05-motor/` en una rama propia y copia el `.env` gracias a `.worktreeinclude`.
2. Dentro de la sesión:

   ```
   /task T05
   ```

   El agente lee el contexto, propone un plan y espera tu confirmación antes de implementar.
3. Cuando termine:

   ```
   /pr T05
   ```
4. Otro integrante revisa el PR (puede pedir `usa el subagente reviewer sobre el PR <n>`) y cualquiera hace el merge.

## Límites de uso y cambio de cuenta

- Antes de que se acabe tu sesión o tu cuota, o al cambiar de cuenta o herramienta: `/handoff <tu-nombre>`.
- Quien retome, con otra cuenta o con Antigravity, parte leyendo `docs/HANDOFF/<nombre>.md`. Antigravity lee `AGENTS.md`, que apunta a `CLAUDE.md`.

## Reglas rápidas

- Una tarea, una rama, un worktree. Nunca dos sesiones en los mismos archivos.
- Si cambias un contrato de `docs/CONTRACTS/`, primero se acuerda con el orquestador.
- Los agentes no leen el `.env` (está bloqueado en `.claude/settings.json`). Los scripts lo leen solos.
- `terraform apply`, `terraform destroy`, `terraform state`, `npm run deploy`, `npm run remove`, `s3 sync`, `gh pr merge`, `rebase` y `reset` siempre piden confirmación. Force push está prohibido.
- Subagentes disponibles: `reviewer`, `contract-guardian` e `infra`.
