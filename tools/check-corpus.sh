#!/usr/bin/env bash
# Parses every .rt file in a checkout of anthropics/rattle and prints how many parse with no errors.
# Usage: tools/check-corpus.sh [path-to-rattle-checkout]
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
rattle="${1:-$root/.rattle}"
if [ ! -d "$rattle" ]; then
  git clone --depth 1 https://github.com/anthropics/rattle.git "$rattle"
fi
list="$(mktemp)"
find "$(cd "$rattle" && pwd)" -name '*.rt' > "$list"
cd "$root/tree-sitter-rattle"
tree-sitter parse --paths "$list" -q -s | tail -1
