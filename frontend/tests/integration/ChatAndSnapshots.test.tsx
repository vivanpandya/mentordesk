import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChatPane } from '@/features/studio/ChatPane';
import { SnapshotsDrawer } from '@/features/studio/SnapshotsDrawer';
import { CodeSnapshot, SessionMessage } from '@/types';

describe('Studio ChatPane & SnapshotsDrawer (Integration)', () => {
  const sampleMessages: SessionMessage[] = [
    {
      id: 'm1',
      sessionId: 'sess-1',
      senderId: null,
      type: 'SYSTEM',
      content: 'Session started.',
      language: null,
      createdAt: '2026-12-25T10:00:00Z',
      sender: null,
    },
    {
      id: 'm2',
      sessionId: 'sess-1',
      senderId: 'peer-1',
      type: 'CODE_SNIPPET',
      content: 'console.log("hello");',
      language: 'typescript',
      createdAt: '2026-12-25T10:02:00Z',
      sender: {
        id: 'peer-1',
        email: 'mentor@mentordesk.dev',
        role: 'MENTOR',
        profile: { fullName: 'Ada Mentor', headline: 'Mentor' },
      },
    },
  ];

  const sampleSnapshot: CodeSnapshot = {
    id: 'snap-1',
    sessionId: 'sess-1',
    authorId: 'peer-1',
    label: 'Working Baseline',
    language: 'typescript',
    code: 'export const x = 1;',
    createdAt: '2026-12-25T10:05:00Z',
    author: {
      id: 'peer-1',
      email: 'mentor@mentordesk.dev',
      role: 'MENTOR',
      profile: { fullName: 'Ada Mentor', headline: 'Mentor' },
    },
  };

  it('sends code snippet messages and loads snippets from peer chat into editor', async () => {
    const onSendMessage = vi.fn().mockResolvedValue(undefined);
    const onInsertSnippetToEditor = vi.fn();
    const onComposerModeChange = vi.fn();
    const onComposerInputChange = vi.fn();

    render(
      <ChatPane
        messages={sampleMessages}
        currentUserId="student-1"
        currentLanguage="typescript"
        isReadOnly={false}
        peerTypingName="Ada Mentor"
        composerInput="const sum = (a: number, b: number) => a + b;"
        composerMode="CODE_SNIPPET"
        onComposerInputChange={onComposerInputChange}
        onComposerModeChange={onComposerModeChange}
        onSendMessage={onSendMessage}
        onTyping={vi.fn()}
        onInsertSnippetToEditor={onInsertSnippetToEditor}
        onCopyText={vi.fn()}
      />
    );

    expect(screen.getByText('Ada Mentor is typing...')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /load/i }));
    expect(onInsertSnippetToEditor).toHaveBeenCalledWith('console.log("hello");');

    fireEvent.click(screen.getByRole('button', { name: /send message/i }));
    await waitFor(() => {
      expect(onSendMessage).toHaveBeenCalledWith(
        'const sum = (a: number, b: number) => a + b;',
        'CODE_SNIPPET',
        'typescript'
      );
    });
  });

  it('locks chat and hides snapshot restore button when session is read-only', () => {
    const onRestore = vi.fn();
    render(
      <>
        <ChatPane
          messages={sampleMessages}
          currentUserId="student-1"
          currentLanguage="typescript"
          isReadOnly
          peerTypingName={null}
          composerInput=""
          composerMode="TEXT"
          onComposerInputChange={vi.fn()}
          onComposerModeChange={vi.fn()}
          onSendMessage={vi.fn()}
          onTyping={vi.fn()}
          onInsertSnippetToEditor={vi.fn()}
          onCopyText={vi.fn()}
        />
        <SnapshotsDrawer
          open
          snapshots={[sampleSnapshot]}
          isReadOnly
          onClose={vi.fn()}
          onRestore={onRestore}
          onCopyCode={vi.fn()}
        />
      </>
    );

    expect(screen.getByText(/chat is archived because this session has ended/i)).toBeInTheDocument();
    expect(screen.getByText('Working Baseline')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /restore/i })).not.toBeInTheDocument();
  });
});
