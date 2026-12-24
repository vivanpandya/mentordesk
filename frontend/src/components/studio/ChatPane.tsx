'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Code2, Copy, MessageSquare, Send, ArrowDownToLine } from 'lucide-react';
import { SessionMessage } from '@/lib/types';
import { cn, formatRelativeTime } from '@/lib/utils';

interface ChatPaneProps {
  messages: SessionMessage[];
  currentUserId: string;
  currentLanguage: string;
  isReadOnly: boolean;
  peerTypingName: string | null;
  composerInput: string;
  composerMode: 'TEXT' | 'CODE_SNIPPET';
  onComposerInputChange: (val: string) => void;
  onComposerModeChange: (mode: 'TEXT' | 'CODE_SNIPPET') => void;
  onSendMessage: (
    content: string,
    type: 'TEXT' | 'CODE_SNIPPET',
    language?: string
  ) => Promise<void>;
  onTyping: (isTyping: boolean) => void;
  onInsertSnippetToEditor: (code: string) => void;
  onCopyText: (text: string) => void;
}

export function ChatPane({
  messages,
  currentUserId,
  currentLanguage,
  isReadOnly,
  peerTypingName,
  composerInput,
  composerMode,
  onComposerInputChange,
  onComposerModeChange,
  onSendMessage,
  onTyping,
  onInsertSnippetToEditor,
  onCopyText,
}: ChatPaneProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleInputChange = (val: string) => {
    onComposerInputChange(val);
    onTyping(val.trim().length > 0);
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      onTyping(false);
    }, 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = composerInput.trim();
    if (!trimmed || sending || isReadOnly) return;

    setSending(true);
    try {
      await onSendMessage(
        trimmed,
        composerMode,
        composerMode === 'CODE_SNIPPET' ? currentLanguage : undefined
      );
      onComposerInputChange('');
      onComposerModeChange('TEXT');
      onTyping(false);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit(e as unknown as React.FormEvent);
    }
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-[#151820]">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-3 py-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <MessageSquare className="h-3.5 w-3.5 text-teal-400" />
          <span>Session Chat</span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            {messages.length}
          </span>
        </div>
        {peerTypingName && (
          <span className="text-[11px] text-teal-400">{peerTypingName} is typing...</span>
        )}
      </div>

      {/* Messages Feed */}
      <div className="studio-scroll flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
            Messages and shared code snippets for this session appear here.
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.type === 'SYSTEM') {
              return (
                <div key={msg.id} className="flex items-center justify-center py-1">
                  <span className="rounded-full border border-slate-800 bg-[#1B1F28] px-3 py-1 text-[11px] text-slate-400 text-center">
                    {msg.content} · {formatRelativeTime(msg.createdAt)}
                  </span>
                </div>
              );
            }

            const isOwn = msg.senderId === currentUserId;
            const senderName = msg.sender?.profile?.fullName || msg.sender?.email || 'Participant';
            const senderRole = msg.sender?.role;

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.22 }}
                className={cn('flex flex-col gap-1', isOwn ? 'items-end' : 'items-start')}
              >
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 px-1">
                  <span className="font-semibold text-slate-300">
                    {isOwn ? 'You' : senderName}
                  </span>
                  {senderRole && (
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.2 text-[9px] font-bold uppercase',
                        senderRole === 'MENTOR'
                          ? 'bg-blue-950 text-blue-300'
                          : 'bg-teal-950 text-teal-300'
                      )}
                    >
                      {senderRole}
                    </span>
                  )}
                  <span>{formatRelativeTime(msg.createdAt)}</span>
                </div>

                {msg.type === 'CODE_SNIPPET' ? (
                  <div className="w-full max-w-[95%] overflow-hidden rounded-xl border border-slate-700/80 bg-[#0D1015]">
                    <div className="flex items-center justify-between border-b border-slate-800 bg-[#181C24] px-2.5 py-1">
                      <span className="font-mono text-[10px] text-teal-300">
                        {msg.language || 'code'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCopyText(msg.content)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800"
                        >
                          <Copy className="h-3 w-3" />
                          Copy
                        </button>
                        {!isReadOnly && (
                          <button
                            type="button"
                            onClick={() => onInsertSnippetToEditor(msg.content)}
                            className="inline-flex items-center gap-1 rounded bg-teal-900/70 px-1.5 py-0.5 text-[10px] text-teal-200 hover:bg-teal-800"
                          >
                            <ArrowDownToLine className="h-3 w-3" />
                            Load
                          </button>
                        )}
                      </div>
                    </div>
                    <pre className="overflow-x-auto p-2.5 font-mono text-[11.5px] text-slate-200 leading-5">
                      {msg.content}
                    </pre>
                  </div>
                ) : (
                  <div
                    className={cn(
                      'max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words',
                      isOwn
                        ? 'bg-teal-600 text-white'
                        : 'border border-slate-800 bg-[#1E222B] text-slate-100'
                    )}
                  >
                    {msg.content}
                  </div>
                )}
              </motion.div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      {isReadOnly ? (
        <div className="border-t border-slate-800 bg-[#181B22] px-3 py-2.5 text-center text-xs text-slate-400">
          Chat is archived because this session has ended.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="border-t border-slate-800 bg-[#181B22] p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => onComposerModeChange('TEXT')}
                className={cn(
                  'rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors',
                  composerMode === 'TEXT'
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Message
              </button>
              <button
                id="chat-snippet-mode-btn"
                type="button"
                onClick={() => onComposerModeChange('CODE_SNIPPET')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors',
                  composerMode === 'CODE_SNIPPET'
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                )}
              >
                <Code2 className="h-3 w-3" />
                Snippet
              </button>
            </div>
            <span className="text-[10px] text-slate-500">Enter to send · Shift+Enter newline</span>
          </div>

          <div className="flex items-end gap-2">
            <textarea
              id="chat-message-input"
              rows={composerMode === 'CODE_SNIPPET' ? 3 : 2}
              value={composerInput}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                composerMode === 'CODE_SNIPPET'
                  ? `Paste ${currentLanguage} snippet...`
                  : 'Message your peer...'
              }
              className={cn(
                'flex-1 resize-none rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none',
                composerMode === 'CODE_SNIPPET' && 'font-mono'
              )}
            />
            <button
              id="chat-send-btn"
              type="submit"
              disabled={!composerInput.trim() || sending}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white hover:bg-teal-500 disabled:opacity-40 transition-colors"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
