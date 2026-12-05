#!/usr/bin/env bash
set -euo pipefail

TASKS_FILE="${1:-docs/TASKS.md}"

grep -E '^\| (T|V)[0-9]+ \|' "$TASKS_FILE" | while IFS='|' read -r _ id task owner state done_when _rest; do
  id="$(echo "$id" | xargs)"
  task="$(echo "$task" | sed 's/^ *//;s/ *$//')"
  owner="$(echo "$owner" | xargs)"
  done_when="$(echo "${done_when:-}" | sed 's/^ *//;s/ *$//')"
  if gh issue list --state all --search "\"$id:\" in:title" --json number --jq 'length' | grep -qv '^0$'; then
    echo "skip $id"
    continue
  fi
  body="Responsable: ${owner}"$'\n\n'"Terminado cuando: ${done_when:-ver docs/TASKS.md}"$'\n\n'"Fuente: docs/TASKS.md"
  gh issue create --title "$id: $task" --body "$body" >/dev/null
  echo "created $id"
done
