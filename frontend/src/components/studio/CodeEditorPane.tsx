'use client';

import React, { useEffect, useRef, useState } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import type { editor as MonacoEditorNS } from 'monaco-editor';
import {
  Camera,
  Code,
  Loader2,
  Moon,
  Play,
  Send,
  Sun,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { runJsTsInSandbox, SandboxLogEntry } from '@/lib/sandbox';
import { RemoteCursorState } from '@/lib/types';
import { cn, LANGUAGE_OPTIONS } from '@/lib/utils';

interface CodeEditorPaneProps {
  code: string;
  language: string;
  isReadOnly: boolean;
  remoteCursor: RemoteCursorState | null;
  onLocalCodeChange: (newCode: string) => void;
  onLanguageChange: (newLang: string) => void;
  onCursorChange: (
    position: { lineNumber: number; column: number },
    selection?: {
      startLineNumber: number;
      startColumn: number;
      endLineNumber: number;
      endColumn: number;
    }
  ) => void;
  onSaveSnapshot: (label: string) => Promise<void>;
  onShareSelectionToChat: (snippet: string, language: string) => void;
}

export function CodeEditorPane({
  code,
  language,
  isReadOnly,
  remoteCursor,
  onLocalCodeChange,
  onLanguageChange,
  onCursorChange,
  onSaveSnapshot,
  onShareSelectionToChat,
}: CodeEditorPaneProps) {
  const editorRef = useRef<MonacoEditorNS.IStandaloneCodeEditor | null>(null);
  const decorationsRef = useRef<MonacoEditorNS.IEditorDecorationsCollection | null>(null);
  const isApplyingRemoteRef = useRef(false);

  const [theme, setTheme] = useState<'vs-dark' | 'light'>('vs-dark');
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [savingSnapshot, setSavingSnapshot] = useState(false);

  const [consoleOpen, setConsoleOpen] = useState(false);
  const [runningCode, setRunningCode] = useState(false);
  const [logs, setLogs] = useState<SandboxLogEntry[]>([]);
  const [lastDurationMs, setLastDurationMs] = useState<number | null>(null);

  const isRunnable = language === 'typescript' || language === 'javascript';

  // Apply external code updates cleanly without infinite emit loops
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const currentValue = editor.getValue();
    if (currentValue === code) return;

    const prevSelection = editor.getSelection();
    isApplyingRemoteRef.current = true;
    try {
      const model = editor.getModel();
      if (model) {
        model.setValue(code);
      } else {
        editor.setValue(code);
      }
      if (prevSelection) {
        editor.setSelection(prevSelection);
      }
    } finally {
      isApplyingRemoteRef.current = false;
    }
  }, [code]);

  // Render remote peer cursor & highlight decoration inside Monaco
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !decorationsRef.current) return;

    if (!remoteCursor) {
      decorationsRef.current.clear();
      return;
    }

    const isMentor = remoteCursor.role === 'MENTOR';
    const lineClass = isMentor ? 'remote-cursor-line-mentor' : 'remote-cursor-line-student';
    const caretClass = isMentor ? 'remote-cursor-caret-mentor' : 'remote-cursor-caret-student';

    const decos: MonacoEditorNS.IModelDeltaDecoration[] = [
      {
        range: {
          startLineNumber: remoteCursor.position.lineNumber,
          startColumn: 1,
          endLineNumber: remoteCursor.position.lineNumber,
          endColumn: 1,
        },
        options: {
          isWholeLine: true,
          className: lineClass,
        },
      },
      {
        range: {
          startLineNumber: remoteCursor.position.lineNumber,
          startColumn: remoteCursor.position.column,
          endLineNumber: remoteCursor.position.lineNumber,
          endColumn: remoteCursor.position.column + 1,
        },
        options: {
          className: caretClass,
          hoverMessage: { value: `${remoteCursor.fullName} (${remoteCursor.role})` },
        },
      },
    ];

    if (
      remoteCursor.selection &&
      (remoteCursor.selection.startLineNumber !== remoteCursor.selection.endLineNumber ||
        remoteCursor.selection.startColumn !== remoteCursor.selection.endColumn)
    ) {
      decos.push({
        range: remoteCursor.selection,
        options: {
          className: lineClass,
        },
      });
    }

    decorationsRef.current.set(decos);
  }, [remoteCursor]);

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor;
    decorationsRef.current = editor.createDecorationsCollection([]);

    if (editor.getValue() !== code) {
      isApplyingRemoteRef.current = true;
      editor.setValue(code);
      isApplyingRemoteRef.current = false;
    }

    editor.onDidChangeCursorPosition((e) => {
      const sel = editor.getSelection();
      onCursorChange(
        { lineNumber: e.position.lineNumber, column: e.position.column },
        sel
          ? {
              startLineNumber: sel.startLineNumber,
              startColumn: sel.startColumn,
              endLineNumber: sel.endLineNumber,
              endColumn: sel.endColumn,
            }
          : undefined
      );
    });
  };

  const handleRunCode = async () => {
    const activeCode = editorRef.current?.getValue() ?? code;
    setConsoleOpen(true);
    setRunningCode(true);
    setLogs([]);
    setLastDurationMs(null);

    const res = await runJsTsInSandbox(activeCode, language, (entry) => {
      setLogs((prev) => [...prev, entry]);
    });

    setLastDurationMs(res.durationMs);
    setRunningCode(false);
  };

  const handleShareToChat = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const selection = editor.getSelection();
    const model = editor.getModel();
    let snippet = '';
    if (selection && model && !selection.isEmpty()) {
      snippet = model.getValueInRange(selection);
    } else if (model) {
      const pos = editor.getPosition();
      const line = pos?.lineNumber ?? 1;
      const start = Math.max(1, line - 2);
      const end = Math.min(model.getLineCount(), line + 4);
      snippet = model.getValueInRange({
        startLineNumber: start,
        startColumn: 1,
        endLineNumber: end,
        endColumn: model.getLineMaxColumn(end),
      });
    }
    if (snippet.trim()) {
      onShareSelectionToChat(snippet.trim(), language);
    }
  };

  const handleSaveSnapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshotLabel.trim()) return;
    setSavingSnapshot(true);
    try {
      await onSaveSnapshot(snapshotLabel.trim());
      setSnapshotLabel('');
      setSnapshotOpen(false);
    } finally {
      setSavingSnapshot(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#111318]">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#181B22] px-3 py-2">
        <div className="flex items-center gap-2">
          <Code className="h-4 w-4 text-teal-400" />
          <select
            id="editor-language-select"
            aria-label="Editor Language"
            disabled={isReadOnly}
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-200 focus:border-teal-500 focus:outline-none disabled:opacity-60"
          >
            {LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'vs-dark' ? 'light' : 'vs-dark'))}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800"
            title="Toggle editor theme"
          >
            {theme === 'vs-dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {isReadOnly && (
            <span className="rounded-md border border-amber-700/60 bg-amber-950/60 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
              Read-Only Review
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {remoteCursor && (
            <span
              className={cn(
                'hidden xl:inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium',
                remoteCursor.role === 'MENTOR'
                  ? 'border-blue-700/60 bg-blue-950/60 text-blue-300'
                  : 'border-teal-700/60 bg-teal-950/60 text-teal-300'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  remoteCursor.role === 'MENTOR' ? 'bg-blue-400' : 'bg-teal-400'
                )}
              />
              {remoteCursor.fullName} · Ln {remoteCursor.position.lineNumber}
            </span>
          )}

          <button
            id="share-selection-chat-btn"
            type="button"
            onClick={handleShareToChat}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
            title="Send selected code (or cursor block) to session chat"
          >
            <Send className="h-3.5 w-3.5 text-teal-400" />
            <span className="hidden sm:inline">Share to Chat</span>
          </button>

          {!isReadOnly && (
            <button
              id="open-snapshot-btn"
              type="button"
              onClick={() => setSnapshotOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Camera className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">Save Snapshot</span>
            </button>
          )}

          <button
            id="run-code-btn"
            type="button"
            disabled={!isRunnable || runningCode}
            onClick={() => void handleRunCode()}
            title={
              isRunnable
                ? 'Execute JS/TS safely in browser Web Worker sandbox'
                : 'Browser execution supports JavaScript & TypeScript'
            }
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors',
              isRunnable
                ? 'bg-teal-600 text-white hover:bg-teal-500 disabled:opacity-60'
                : 'border border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
            )}
          >
            {runningCode ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Run {isRunnable ? (language === 'typescript' ? 'TS' : 'JS') : ''}
          </button>

          <button
            type="button"
            onClick={() => setConsoleOpen((o) => !o)}
            className={cn(
              'rounded-lg border p-1.5 transition-colors',
              consoleOpen
                ? 'border-teal-600/60 bg-teal-950/60 text-teal-300'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
            )}
            title="Toggle console output"
          >
            <Terminal className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Snapshot Save Strip */}
      {snapshotOpen && (
        <form
          onSubmit={handleSaveSnapSubmit}
          className="flex items-center gap-2 border-b border-slate-800 bg-[#1B2029] px-3 py-2"
        >
          <input
            id="snapshot-label-input"
            type="text"
            required
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
            placeholder="Checkpoint name (e.g. Before async refactor)"
            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-teal-500 focus:outline-none"
          />
          <button
            id="confirm-save-snapshot-btn"
            type="submit"
            disabled={savingSnapshot}
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {savingSnapshot ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => setSnapshotOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </form>
      )}

      {/* Monaco Editor Container */}
      <div className="relative flex-1 min-h-[260px]">
        <Editor
          height="100%"
          language={language}
          theme={theme}
          defaultValue={code}
          onMount={handleMount}
          onChange={(val) => {
            if (isApplyingRemoteRef.current || isReadOnly) return;
            onLocalCodeChange(val ?? '');
          }}
          loading={
            <div className="flex h-full items-center justify-center bg-[#111318] text-xs text-slate-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-400" />
              Loading Monaco Editor...
            </div>
          }
          options={{
            readOnly: isReadOnly,
            minimap: { enabled: false },
            fontSize: 13.5,
            fontFamily: 'var(--font-jetbrains), monospace',
            lineHeight: 22,
            tabSize: 2,
            automaticLayout: true,
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            cursorBlinking: 'smooth',
            padding: { top: 14, bottom: 14 },
          }}
        />
      </div>

      {/* Collapsible Sandbox Console Output */}
      {consoleOpen && (
        <div className="flex h-44 flex-col border-t border-slate-800 bg-[#0D1015]">
          <div className="flex items-center justify-between border-b border-slate-800/80 px-3 py-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <Terminal className="h-3.5 w-3.5 text-teal-400" />
              <span>Browser Sandbox Console</span>
              {lastDurationMs !== null && (
                <span className="font-mono text-[11px] font-normal text-slate-500">
                  ({lastDurationMs}ms)
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLogs([])}
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
              <button
                type="button"
                onClick={() => setConsoleOpen(false)}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="studio-scroll flex-1 overflow-y-auto p-3 font-mono text-xs space-y-1.5">
            {runningCode && logs.length === 0 ? (
              <p className="text-slate-400">Running in isolated Web Worker...</p>
            ) : logs.length === 0 ? (
              <p className="text-slate-500">
                Click &ldquo;Run {language === 'typescript' ? 'TS' : 'JS'}&rdquo; to execute the
                editor code safely in a sandboxed worker.
              </p>
            ) : (
              logs.map((entry, idx) => (
                <div
                  key={`${entry.timestamp}-${idx}`}
                  className={cn(
                    'whitespace-pre-wrap break-words leading-5',
                    entry.level === 'error' && 'text-rose-400',
                    entry.level === 'warn' && 'text-amber-300',
                    entry.level === 'info' && 'text-teal-300',
                    entry.level === 'log' && 'text-slate-200'
                  )}
                >
                  {entry.text}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
