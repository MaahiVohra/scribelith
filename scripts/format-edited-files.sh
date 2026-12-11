#!/bin/sh
# Post-edit hook for Claude Code (Edit, Write) and Codex (apply_patch).
# Reads the hook JSON on stdin and runs ESLint and Prettier on each edited file in the repo.
root=$(cd "$(dirname "$0")/.." && pwd)
input=$(cat)
cwd=$(printf '%s' "$input" | jq -r '.cwd // empty')

{
  printf '%s' "$input" | jq -r '.tool_input.file_path // empty'
  printf '%s' "$input" | jq -r '.tool_input.command // empty' | sed -nE 's/^\*\*\* (Add File|Update File|Move to): //p'
} | {
  status=0
  while read -r file; do
    case "$file" in /*) ;; *) file="$cwd/$file" ;; esac
    case "$file" in "$root"/*) ;; *) continue ;; esac
    cd "$root" || exit 0
    case "$file" in
      *.ts | *.tsx) npx eslint --fix --no-warn-ignored --max-warnings 0 "$file" >&2 || status=2 ;;
    esac
    case "$file" in
      *.ts | *.tsx | *.css | *.json | *.md | *.mjs | *.html | *.yml) npx prettier --write --log-level warn "$file" >&2 ;;
    esac
  done
  exit "$status"
}
