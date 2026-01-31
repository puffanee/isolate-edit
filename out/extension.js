"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = require("vscode");
const activeSessions = new Map();
function activate(context) {
    let disposable = vscode.commands.registerCommand("isolate-edit.start", () => __awaiter(this, void 0, void 0, function* () {
        const editor = vscode.window.activeTextEditor;
        if (!editor)
            return;
        const selection = editor.selection;
        const text = editor.document.getText(selection);
        const language = editor.document.languageId;
        const originalUri = editor.document.uri;
        if (text.trim().length === 0) {
            vscode.window.showWarningMessage("Please select some code first.");
            return;
        }
        const decorationType = vscode.window.createTextEditorDecorationType({
            backgroundColor: new vscode.ThemeColor("editor.wordHighlightBackground"),
            border: "1px dashed #777",
            borderRadius: "2px",
        });
        editor.setDecorations(decorationType, [selection]);
        const newDoc = yield vscode.workspace.openTextDocument({
            content: text,
            language: language,
        });
        activeSessions.set(newDoc.uri.toString(), {
            originalUri: originalUri,
            range: new vscode.Range(selection.start, selection.end),
            decoration: decorationType,
        });
        yield vscode.window.showTextDocument(newDoc, {
            viewColumn: vscode.ViewColumn.Beside,
            preview: false,
        });
    }));
    const changeListener = vscode.workspace.onDidChangeTextDocument((e) => __awaiter(this, void 0, void 0, function* () {
        const session = activeSessions.get(e.document.uri.toString());
        if (session && e.contentChanges.length > 0) {
            const newText = e.document.getText();
            const edit = new vscode.WorkspaceEdit();
            edit.replace(session.originalUri, session.range, newText);
            const success = yield vscode.workspace.applyEdit(edit);
            if (success) {
                const lines = newText.split("\n");
                const lineCount = lines.length;
                const lastLineLen = lines[lines.length - 1].length;
                const newEndLine = session.range.start.line + lineCount - 1;
                const newEndChar = lineCount === 1 ? session.range.start.character + lastLineLen : lastLineLen;
                session.range = new vscode.Range(session.range.start, new vscode.Position(newEndLine, newEndChar));
                const originalEditor = vscode.window.visibleTextEditors.find((ed) => ed.document.uri.toString() === session.originalUri.toString());
                if (originalEditor) {
                    originalEditor.setDecorations(session.decoration, [session.range]);
                }
            }
        }
    }));
    const closeListener = vscode.workspace.onDidCloseTextDocument((doc) => {
        const session = activeSessions.get(doc.uri.toString());
        if (session) {
            const originalEditor = vscode.window.visibleTextEditors.find((ed) => ed.document.uri.toString() === session.originalUri.toString());
            if (originalEditor) {
                session.decoration.dispose();
            }
            activeSessions.delete(doc.uri.toString());
        }
    });
    context.subscriptions.push(disposable, changeListener, closeListener);
}
function deactivate() { }
//# sourceMappingURL=extension.js.map