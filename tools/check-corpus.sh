#!/usr/bin/env bash
# Parses every .rt file in a checkout of anthropics/rattle and prints how many parse with no errors.
# Usage: tools/check-corpus.sh [path-to-rattle-checkout]
# Fails if fewer than MIN_PERCENT (default 99.5) of them parse. A few files are Rattle's own
# tests of syntax errors, so 100% is not the goal.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
rattle="${1:-$root/.rattle}"
if [ ! -d "$rattle" ]; then
  git clone --depth 1 https://github.com/anthropics/rattle.git "$rattle"
fi
list="$(mktemp)"
find "$(cd "$rattle" && pwd)" -name '*.rt' > "$list"
cd "$root/tree-sitter-rattle"
# `tree-sitter parse` exits with 1 when any file has an error, so read its summary instead.
summary="$(tree-sitter parse --paths "$list" -q -s | grep "Total parses" || true)"
echo "$summary"
percent="$(sed -n 's/.*success percentage: \([0-9.]*\)%.*/\1/p' <<< "$summary")"
awk -v p="$percent" -v min="${MIN_PERCENT:-99.5}" 'BEGIN { exit !(p != "" && p >= min) }'
