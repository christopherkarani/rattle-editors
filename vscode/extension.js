// Starts `antt lsp` for .antt files. Highlighting needs none of this: it comes from the grammars.
const vscode = require('vscode');
const { LanguageClient } = require('vscode-languageclient/node');

let client;

async function start(context) {
  const config = vscode.workspace.getConfiguration('rattle.antt');
  if (!config.get('languageServer', true)) return;
  const command = config.get('path', 'antt');
  client = new LanguageClient(
    'antt',
    'AnTT',
    { run: { command, args: ['lsp'] }, debug: { command, args: ['lsp'] } },
    { documentSelector: [{ scheme: 'file', language: 'antt' }] },
  );
  try {
    await client.start();
  } catch (err) {
    client = undefined;
    const build = 'How to build it';
    const pick = await vscode.window.showWarningMessage(
      `Couldn't start \`${command} lsp\`. Highlighting still works; set rattle.antt.path for types on hover and goals.`,
      build,
    );
    if (pick === build) {
      vscode.env.openExternal(vscode.Uri.parse('https://github.com/christopherkarani/rattle-editors#antt-language-server'));
    }
  }
}

async function stop() {
  if (client) {
    const c = client;
    client = undefined;
    await c.stop();
  }
}

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('rattle.antt.restart', async () => {
      await stop();
      await start(context);
    }),
    vscode.workspace.onDidChangeConfiguration(async (e) => {
      if (e.affectsConfiguration('rattle.antt')) {
        await stop();
        await start(context);
      }
    }),
  );
  const isAntt = (d) => d.languageId === 'antt';
  if (vscode.workspace.textDocuments.some(isAntt)) {
    start(context);
  } else {
    const once = vscode.workspace.onDidOpenTextDocument((d) => {
      if (isAntt(d)) {
        once.dispose();
        start(context);
      }
    });
    context.subscriptions.push(once);
  }
}

function deactivate() {
  return stop();
}

module.exports = { activate, deactivate };
