'use client';

import React from 'react';
import { Code2, Loader2, MessageSquare, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStudioSession } from '@/store/studio.store';
import { ChatPane } from './ChatPane';
import { CodeEditorPane } from './CodeEditorPane';
import { SnapshotsDrawer } from './SnapshotsDrawer';
import { StudioHeader } from './StudioHeader';
import { VideoCallPane } from './VideoCallPane';

/**
 * Split-pane 1-on-1 collaboration workspace backed by `useStudioSession`.
 */
export function StudioWorkspace({ sessionId }: { sessionId: string }) {
  const studio = useStudioSession(sessionId);

  if (studio.authLoading || studio.loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#111318] text-slate-300">
        <Loader2 className="h-7 w-7 animate-spin text-teal-400" />
        <p className="mt-3 text-xs font-medium">Loading 1-on-1 collaboration studio...</p>
      </div>
    );
  }

  if (studio.accessError || !studio.session || !studio.user) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#111318] px-4 text-center text-slate-200">
        <div className="max-w-md rounded-2xl border border-slate-800 bg-[#181B22] p-7">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-4 text-lg font-bold text-white">Unable to open studio</h1>
          <p className="mt-2 text-sm text-slate-400">
            {studio.accessError || 'Session not found or access denied.'}
          </p>
          <button
            type="button"
            onClick={() => studio.router.push('/dashboard')}
            className="mt-6 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-500"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#111318] text-slate-100">
      <StudioHeader
        session={studio.session}
        currentUserId={studio.user.id}
        currentUserRole={studio.user.role}
        socketConnected={studio.socketConnected}
        participants={studio.participants}
        snapshotsCount={studio.snapshots.length}
        onCopyInvite={() => void studio.handleCopyInvite()}
        inviteCopied={studio.inviteCopied}
        onStartSession={() => void studio.handleStartSession()}
        onExtendSession={() => void studio.handleExtendSession()}
        onEndSession={() => void studio.handleEndSession()}
        onToggleSnapshots={() => studio.setSnapshotsOpen((o) => !o)}
        actionBusy={studio.actionBusy}
      />

      <div className="flex border-b border-slate-800 bg-[#151820] lg:hidden">
        <button
          type="button"
          onClick={() => studio.setMobileTab('editor')}
          className={cn(
            'flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold border-b-2',
            studio.mobileTab === 'editor'
              ? 'border-teal-500 text-teal-300'
              : 'border-transparent text-slate-400'
          )}
        >
          <Code2 className="h-3.5 w-3.5" />
          Code Editor
        </button>
        <button
          type="button"
          onClick={() => studio.setMobileTab('collab')}
          className={cn(
            'flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold border-b-2',
            studio.mobileTab === 'collab'
              ? 'border-teal-500 text-teal-300'
              : 'border-transparent text-slate-400'
          )}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Video & Chat ({studio.messages.length})
        </button>
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <section
          className={cn(
            'flex-1 min-w-0 min-h-0 flex flex-col border-r border-slate-800',
            studio.mobileTab !== 'editor' && 'hidden lg:flex'
          )}
        >
          <CodeEditorPane
            code={studio.code}
            language={studio.language}
            isReadOnly={studio.isReadOnly}
            remoteCursor={studio.remoteCursor}
            onLocalCodeChange={studio.handleLocalCodeChange}
            onLanguageChange={studio.handleLanguageChange}
            onCursorChange={studio.handleCursorChange}
            onSaveSnapshot={studio.handleSaveSnapshot}
            onShareSelectionToChat={(snippet) => studio.shareSelectionToChat(snippet)}
          />
        </section>

        <aside
          className={cn(
            'w-full lg:w-[370px] xl:w-[400px] shrink-0 min-h-0 flex flex-col',
            studio.mobileTab !== 'collab' && 'hidden lg:flex'
          )}
        >
          <VideoCallPane
            sessionId={studio.session.id}
            socket={studio.socketState}
            currentUserId={studio.user.id}
            currentUserRole={studio.user.role}
            participants={studio.participants}
            isEnded={studio.isReadOnly}
          />
          <ChatPane
            messages={studio.messages}
            currentUserId={studio.user.id}
            currentLanguage={studio.language}
            isReadOnly={studio.isReadOnly}
            peerTypingName={studio.peerTypingName}
            composerInput={studio.composerInput}
            composerMode={studio.composerMode}
            onComposerInputChange={studio.setComposerInput}
            onComposerModeChange={studio.setComposerMode}
            onSendMessage={studio.handleSendMessage}
            onTyping={studio.handleTyping}
            onInsertSnippetToEditor={studio.handleInsertSnippetToEditor}
            onCopyText={(t) => void studio.handleCopyText(t)}
          />
        </aside>
      </div>

      <SnapshotsDrawer
        open={studio.snapshotsOpen}
        snapshots={studio.snapshots}
        isReadOnly={studio.isReadOnly}
        onClose={() => studio.setSnapshotsOpen(false)}
        onRestore={(snap) => void studio.handleRestoreSnapshot(snap)}
        onCopyCode={(c) => void studio.handleCopyText(c)}
      />
    </div>
  );
}
