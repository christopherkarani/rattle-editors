# rattle-editors

Editor support for [Rattle](https://github.com/anthropics/rattle), the verified, Rust-like language, and for AnTT, the proof assistant its contracts are written in.

Rattle files look like Rust, so Rust highlighting almost works. But every `requires`, `ensures`, `ghost` field and `prove!` holds AnTT, and Rust colors that text as if it were Rust. This repository gives you:

- **A tree-sitter grammar for Rattle** (`.rt`) that parses **99.6% of the 8,002 `.rt` files** in the Rattle repository with no errors, and hands the AnTT inside contracts to AnTT's own grammar.
- **A VS Code extension** with highlighting for `.rt` and `.antt`, contract snippets, and a client for AnTT's language server (`antt lsp`): types on hover, go to definition, diagnostics and formatting in proof files.
- **Neovim and Helix setups**, tested in Neovim 0.11.

![Before and after: Rust highlighting versus Rattle highlighting with AnTT inside contracts](assets/before-after.png)

> Rattle is a research preview from Anthropic and is not maintained or accepting contributions. This is an unofficial community project.

## VS Code

Download `rattle-lang-*.vsix` from the [latest release](https://github.com/christopherkarani/rattle-editors/releases/latest) and install it:

```sh
code --install-extension rattle-lang-0.1.0.vsix
```

Or build it yourself:

```sh
cd vscode
npm install
npx vsce package
code --install-extension rattle-lang-0.1.0.vsix
```

You get:

- Rattle's own words (`requires`, `ensures`, `panics_only_if`, `total_if`, `ghost`, `logic`, `level`, `do … finally`, `&pin mut`, `asm fn`, `impl … as Name`) colored on top of VS Code's Rust grammar.
- AnTT inside every contract, ghost item and `prove!`, with braces matched however deep they nest.
- Snippets: `fnc` (a total function with a contract), `req`, `ens`, `ghostf`, `ghostu`, `model`, `prove`, `dofin`.
- `.antt` files colored with AnTT's grammar from the Rattle repository.

### AnTT language server

The extension starts `antt lsp` for `.antt` files when it can find the binary. AnTT builds with Cargo on its own, without the hours-long Rattle bootstrap (about 15 minutes on 4 cores):

```sh
git clone --depth 1 https://github.com/anthropics/rattle.git
cd rattle/antt
cargo build --release -p antt
```

Then put `target/release/antt` on your `PATH`, or set `rattle.antt.path` to it. Turn the server off with `rattle.antt.languageServer: false`.

AnTT checks a file only as part of a library, so the server needs an `antt-project.json` in the file's folder or above it. For a scratch file, name it `Lib.antt` and put `{"name": "scratch", "src": "."}` beside it. The server tells you this in its diagnostics when the file is missing.

## Neovim

Needs a C compiler and the [`tree-sitter` CLI](https://github.com/tree-sitter/tree-sitter/tree/master/cli) 0.25 or later.

```sh
git clone https://github.com/christopherkarani/rattle-editors.git
rattle-editors/editors/neovim/install.sh
```

This builds both parsers into `~/.local/share/nvim/site/parser`, copies the queries, and adds file type detection that starts tree-sitter highlighting for `.rt` and `.antt`. AnTT inside contracts needs Neovim 0.11 or later, since AnTT's parser uses ABI 15. To use `antt lsp` too:

```lua
vim.lsp.config('antt', { cmd = { 'antt', 'lsp' }, filetypes = { 'antt' }, root_markers = { 'MODULE.bazel', '.git' } })
vim.lsp.enable('antt')
```

## Helix

Copy [`editors/helix/languages.toml`](editors/helix/languages.toml) into `~/.config/helix/languages.toml`, then:

```sh
hx --grammar fetch && hx --grammar build
mkdir -p ~/.config/helix/runtime/queries/{rattle,antt}
cp tree-sitter-rattle/queries/*.scm ~/.config/helix/runtime/queries/rattle/
cp tree-sitter-antt/queries/*.scm ~/.config/helix/runtime/queries/antt/
```

## What the grammar covers

`tree-sitter-rattle` extends [tree-sitter-rust](https://github.com/tree-sitter/tree-sitter-rust) with the forms that Rattle's parser (`rattle/compiler/syntax`) adds:

| Rattle | Node |
|---|---|
| `requires { P }`, `ensures name { Q }`, `ensures* { … }`, `panics_only_if`, `total_if`, `always`, `canceled`, `spec` | `contract_clause` |
| `ghost n: { … }` parameters and `for "x86-64-v3" { … }` on `asm fn` | `contract_clause` |
| `ghost { from A use b };` | `ghost_use` |
| `ghost Value = { ℕ };`, `ghost gives: { T } = { v };` | `ghost_item` |
| `ghost even: { n % 2 ≡ 0 }` in a struct | `ghost_field` |
| `prove! { P }` | `macro_invocation` with an `antt_block` |
| `<level l>`, `logic l`, `where n >= m + 1` | `level_parameter`, `logic_predicate`, `level_bound` |
| `&pin mut T`, `&pin const T`, `pin self`, `let pin mut x`, `pin` fields | `pin_specifier`, `pinned_self` |
| `do { … } finally { … }` | `do_finally_expression` |
| `asm fn`, `safe fn`, `final fn`, `unsafe extern "C" { … }` | `asm_fn`, `safe_fn`, `function_modifiers` |
| `impl Ord for Point as ByX` | `impl_item` with `impl_name` |
| `Fn<0>(&T) -> U` | `function_type` with `type_arguments` |

AnTT text is one `antt` node, read by an external scanner that balances braces and skips AnTT's strings and comments. `queries/injections.scm` injects the `antt` grammar there.

Of the 32 files that still have an error, 9 are in Rattle's own tests of syntax errors. The rest use rarer forms: `macro_rules!` with Rattle's `derive()` arms, `pin` before a plain parameter name, negative const generic arguments and function pointer types as `where` bounds.

### From Go

```go
import tree_sitter_rattle "github.com/christopherkarani/rattle-editors/tree-sitter-rattle/bindings/go"

language := tree_sitter.NewLanguage(tree_sitter_rattle.Language())
```

## Checking it yourself

```sh
cd tree-sitter-rattle && npm install && npx tree-sitter test   # the grammar's own tests
cd .. && PATH="$PWD/tree-sitter-rattle/node_modules/.bin:$PATH" tools/check-corpus.sh   # every .rt file in anthropics/rattle
```

`tools/gen-textmate.py` writes the VS Code grammars, and `tools/tm-check.js` tokenizes a list of files with them and reports any file that ends with a scope still open. All 8,002 files close cleanly except one, which is a test of unterminated text.

## Layout

| Folder | Contents |
|---|---|
| `tree-sitter-rattle/` | The Rattle grammar, its queries and tests |
| `tree-sitter-antt/` | AnTT's grammar, copied from `antt/editors/tree-sitter` in the Rattle repository |
| `vscode/` | The VS Code extension |
| `editors/` | Neovim and Helix setup |
| `tools/` | Generators and the corpus checks |

## License

MIT, except for the parts copied from [anthropics/rattle](https://github.com/anthropics/rattle): `tree-sitter-antt/` and `vscode/syntaxes/antt.tmLanguage.json` are Copyright 2026 Anthropic PBC under the Apache License 2.0, whose text is in `tree-sitter-antt/LICENSE`. The Rattle grammar builds on [tree-sitter-rust](https://github.com/tree-sitter/tree-sitter-rust) (MIT).
