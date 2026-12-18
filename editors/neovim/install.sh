#!/usr/bin/env bash
# Builds the Rattle and AnTT parsers and installs them, with their queries, where Neovim looks.
# Needs a C compiler and the `tree-sitter` command (0.25 or later). Run it from anywhere.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/../.." && pwd)"
site="${1:-${XDG_DATA_HOME:-$HOME/.local/share}/nvim/site}"

mkdir -p "$site/parser" "$site/queries/rattle" "$site/queries/antt" "$site/ftdetect"

for lang in rattle antt; do
  (cd "$root/tree-sitter-$lang" && tree-sitter build -o "$site/parser/$lang.so")
  cp "$root/tree-sitter-$lang/queries/"*.scm "$site/queries/$lang/"
done
cp "$here/ftdetect/rattle.lua" "$site/ftdetect/rattle.lua"

echo "Installed into $site"
echo "Neovim 0.11 or later is needed for AnTT inside contracts (its parser is ABI 15)."
