// Tokenizes .rt files with the VS Code grammars and reports files that end with a scope left open.
// Usage: RUST_TMLANGUAGE=rust.tmLanguage.json node tools/tm-check.js vscode/syntaxes list FILE_LIST
//        RUST_TMLANGUAGE=rust.tmLanguage.json node tools/tm-check.js vscode/syntaxes show FILE.rt
const fs = require('fs'), path = require('path');
const vsctm = require('vscode-textmate'), oniguruma = require('vscode-oniguruma');
const syn = process.argv[2];
const wasm = fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm')).buffer;
const lib = oniguruma.loadWASM(wasm).then(() => ({
  createOnigScanner: p => new oniguruma.OnigScanner(p), createOnigString: s => new oniguruma.OnigString(s) }));
const files = { 'source.rattle': syn + '/rattle.tmLanguage.json', 'source.antt': syn + '/antt.tmLanguage.json',
  'source.rust': process.env.RUST_TMLANGUAGE, 'rattle.contracts.injection': syn + '/injection.rattle.tmLanguage.json' };
const registry = new vsctm.Registry({ onigLib: lib,
  loadGrammar: async s => files[s] ? vsctm.parseRawGrammar(fs.readFileSync(files[s], 'utf8'), files[s]) : null,
  getInjections: s => s === 'source.rattle' ? ['rattle.contracts.injection'] : [] });
(async () => {
  const g = await registry.loadGrammar('source.rattle');
  const mode = process.argv[3];
  const list = mode === 'show' ? [process.argv[4]] : fs.readFileSync(process.argv[4], 'utf8').trim().split('\n');
  let bad = 0, embeddedLines = 0;
  for (const f of list) {
    let stack = vsctm.INITIAL; const lines = fs.readFileSync(f, 'utf8').split('\n');
    for (const line of lines) {
      const r = g.tokenizeLine(line, stack);
      if (mode === 'show') {
        console.log(line);
        for (const t of r.tokens) { const txt = line.slice(t.startIndex, t.endIndex); if (txt.trim()) console.log('   ', JSON.stringify(txt), t.scopes.slice(1).filter(s=>!s.startsWith('source.rust')).join(' ')); }
      }
      if (r.tokens.some(t => t.scopes.includes('meta.embedded.block.antt'))) embeddedLines++;
      stack = r.ruleStack;
    }
    // A file should end back at the top: nothing left open.
    if (stack.depth > 1) { bad++; if (bad <= 15) console.log('OPEN AT END:', f, stack.depth); }
  }
  if (mode !== 'show') console.log(`files ${list.length}, ending with an open scope ${bad}, lines with AnTT ${embeddedLines}`);
})();
