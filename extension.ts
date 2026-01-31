import * as vscode from "vscode";

interface IsolatedSession {
     originalUri: vscode.Uri;
     range: vscode.Range;
     sourceDoc: vscode.TextDocument;
}

const activeSessions = new Map<string, IsolatedSession>();

export function activate(context: vscode.ExtensionContext) {
     let disposable = vscode.commands.registerCommand("isolate-edit.start", async () => {
          const editor = vscode.window.activeTextEditor;
          if (!editor) {
               return;
          }

          const selection = editor.selection;
          const text = editor.document.getText(selection);
          const language = editor.document.languageId;
          const originalUri = editor.document.uri;

          if (text.length === 0) {
               vscode.window.showWarningMessage("No text selected.");
               return;
          }

          const newDoc = await vscode.workspace.openTextDocument({
               content: text,
               language: language,
          });

          activeSessions.set(newDoc.uri.toString(), {
               originalUri: originalUri,
               range: new vscode.Range(selection.start, selection.end),
               sourceDoc: editor.document,
          });

          await vscode.window.showTextDocument(newDoc, {
               viewColumn: vscode.ViewColumn.Beside,
               preview: false,
          });
     });

     const changeListener = vscode.workspace.onDidChangeTextDocument(async (e) => {
          const session = activeSessions.get(e.document.uri.toString());

          if (session && e.contentChanges.length > 0) {
               const newText = e.document.getText();

               const edit = new vscode.WorkspaceEdit();
               edit.replace(session.originalUri, session.range, newText);

               const success = await vscode.workspace.applyEdit(edit);

               if (success) {
                    const lines = newText.split("\n");
                    const lineCount = lines.length;
                    const lastLineLen = lines[lines.length - 1].length;

                    const newEndLine = session.range.start.line + lineCount - 1;
                    const newEndChar = lineCount === 1 ? session.range.start.character + lastLineLen : lastLineLen;

                    session.range = new vscode.Range(session.range.start, new vscode.Position(newEndLine, newEndChar));
               }
          }
     });

     const closeListener = vscode.workspace.onDidCloseTextDocument((doc) => {
          if (activeSessions.has(doc.uri.toString())) {
               activeSessions.delete(doc.uri.toString());
          }
     });

     context.subscriptions.push(disposable, changeListener, closeListener);
}

export function deactivate() {}
