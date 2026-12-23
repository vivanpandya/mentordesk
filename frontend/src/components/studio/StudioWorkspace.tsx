'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Socket } from 'socket.io-client';
import { Code2, Loader2, MessageSquare, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { sessionApi } from '@/lib/api';
import { createSessionSocket } from '@/lib/socket';
import {
  CodeSnapshot,
  RemoteCursorState,
  RoomParticipant,
  SessionMessage,
  SessionRecord,
} from '@/lib/types';
import { buildInviteUrl, cn } from '@/lib/utils';
import { StudioHeader } from './StudioHeader';
import { CodeEditorPane } from './CodeEditorPane';
import { VideoCallPane } from './VideoCallPane';
import { ChatPane } from './ChatPane';
import { SnapshotsDrawer } from './SnapshotsDrawer';

export function StudioWorkspace({ sessionId }: { sessionId: string }) {
  const { user, token, loading: authLoading } = useAuth();
  const { pushToast } = useToast();
  const router = useRouter();

  const socketRef = useRef<Socket | null>(null);
  const codeThrottleRef = useRef<{ timer: number | null; pendingCode: string | null }>({
    timer: null,
    pendingCode: null,
  });
  const cursorThrottleRef = useRef<number>(0);

  const [session, setSession] = useState<SessionRecord | null>(null);
  const [code, setCode] = useState<string>('');
  const [language, setLanguage] = useState<string>('typescript');
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [snapshots, setSnapshots] = useState<CodeSnapshot[]>([]);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [remoteCursor, setRemoteCursor] = useState<RemoteCursorState | null>(null);
  const [peerTypingName, setPeerTypingName] = useState<string | null>(null);

  const [socketState, setSocketState] = useState<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [mobileTab, setMobileTab] = useState<'editor' | 'collab'>('editor');
  const [composerInput, setComposerInput] = useState('');
  const [composerMode, setComposerMode] = useState<'TEXT' | 'CODE_SNIPPET'>('TEXT');

  const isReadOnly =
    session?.status === 'ENDED' || session?.status === 'EXPIRED';

  // Initial load of session, messages, and snapshots
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace(`/login?redirect=${encodeURIComponent(`/session/${sessionId}`)}`);
      return;
    }

    let cancelled = false;
    async function loadStudioData() {
      try {
        const res = await sessionApi.get(sessionId);
        if (cancelled) return;

        if (!res.isMember && res.canJoin) {
          router.replace(`/join/${res.session.inviteCode}`);
          return;
        }

        setSession(res.session);
        setCode(res.session.currentCode);
        setLanguage(res.session.language);

        const [msgRes, snapRes] = await Promise.all([
          sessionApi.getMessages(res.session.id),
          sessionApi.getSnapshots(res.session.id),
        ]);
        if (cancelled) return;
        setMessages(msgRes.messages);
        setSnapshots(snapRes.snapshots);
      } catch (err) {
        if (cancelled) return;
        setAccessError(err instanceof Error ? err.message : 'Unable to open this session');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadStudioData();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, sessionId, router]);

  // Authenticated Socket.io connection & real-time event wiring
  useEffect(() => {
    if (!session || !user || !token) return;

    const socket = createSessionSocket(token);
    socketRef.current = socket;

    const joinRoom = () => {
      socket.emit('session:join', { sessionId: session.id }, (ack: { ok: boolean; error?: string }) => {
        if (!ack?.ok && ack?.error) {
          pushToast({
            title: 'Room sync warning',
            description: ack.error,
            variant: 'error',
          });
        }
      });
    };

    socket.on('connect', () => {
      setSocketState(socket);
      setSocketConnected(true);
      joinRoom();
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on(
      'session:state',
      (payload: {
        session: SessionRecord;
        currentCode: string;
        language: string;
        participants: RoomParticipant[];
      }) => {
        setSession(payload.session);
        setCode(payload.currentCode);
        setLanguage(payload.language);
        setParticipants(payload.participants);
      }
    );

    socket.on('session:updated', (payload: { session: SessionRecord }) => {
      setSession(payload.session);
    });

    socket.on('session:ended', (payload: { session: SessionRecord }) => {
      setSession(payload.session);
      pushToast({
        title: 'Session ended',
        description: 'Editing and calling are closed; read-only review preserved.',
        variant: 'info',
      });
    });

    socket.on('session:timeout', (payload: { session: SessionRecord }) => {
      setSession(payload.session);
      pushToast({
        title: 'Session time limit reached',
        description: 'Workspace switched to read-only review mode.',
        variant: 'info',
      });
    });

    socket.on('room:presence', (payload: { participants: RoomParticipant[] }) => {
      setParticipants(payload.participants);
    });

    socket.on('peer:left', (payload: { userId: string; fullName: string }) => {
      setRemoteCursor((prev) => (prev?.userId === payload.userId ? null : prev));
      setPeerTypingName(null);
      pushToast({
        title: `${payload.fullName} disconnected`,
        description: 'Session state remains saved if they reconnect.',
        variant: 'info',
      });
    });

    socket.on('peer:joined', (payload: { fullName: string }) => {
      pushToast({
        title: `${payload.fullName} joined the studio`,
        variant: 'success',
      });
    });

    socket.on('code:sync', (payload: { code: string; language?: string }) => {
      setCode(payload.code);
      if (payload.language) {
        setLanguage(payload.language);
      }
    });

    socket.on('language:sync', (payload: { language: string }) => {
      setLanguage(payload.language);
    });

    socket.on('cursor:sync', (payload: RemoteCursorState) => {
      if (payload.userId !== user.id) {
        setRemoteCursor(payload);
      }
    });

    socket.on('chat:new', (payload: { message: SessionMessage }) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === payload.message.id)) return prev;
        return [...prev, payload.message];
      });
    });

    socket.on('chat:typing', (payload: { userId: string; fullName: string; isTyping: boolean }) => {
      if (payload.userId === user.id) return;
      setPeerTypingName(payload.isTyping ? payload.fullName : null);
    });

    socket.on('snapshot:created', (payload: { snapshot: CodeSnapshot }) => {
      setSnapshots((prev) => {
        if (prev.some((s) => s.id === payload.snapshot.id)) return prev;
        return [payload.snapshot, ...prev];
      });
    });

    const throttleState = codeThrottleRef.current;

    return () => {
      if (throttleState.timer) {
        window.clearTimeout(throttleState.timer);
      }
      socket.emit('session:leave', { sessionId: session.id });
      socket.disconnect();
      socketRef.current = null;
      setSocketState(null);
      setSocketConnected(false);
    };
    // Intentionally mount socket per session.id + user.id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, user?.id, token]);

  const handleLocalCodeChange = useCallback(
    (newCode: string) => {
      setCode(newCode);
      if (!socketRef.current || !session || isReadOnly) return;

      codeThrottleRef.current.pendingCode = newCode;
      if (codeThrottleRef.current.timer === null) {
        codeThrottleRef.current.timer = window.setTimeout(() => {
          const latest = codeThrottleRef.current.pendingCode;
          codeThrottleRef.current.timer = null;
          codeThrottleRef.current.pendingCode = null;
          if (latest !== null && socketRef.current?.connected) {
            socketRef.current.emit('code:change', {
              sessionId: session.id,
              code: latest,
              language,
              version: Date.now(),
            });
          }
        }, 150);
      }
    },
    [session, isReadOnly, language]
  );

  const handleLanguageChange = useCallback(
    (newLang: string) => {
      setLanguage(newLang);
      if (socketRef.current?.connected && session && !isReadOnly) {
        socketRef.current.emit('language:change', {
          sessionId: session.id,
          language: newLang,
        });
      }
    },
    [session, isReadOnly]
  );

  const handleCursorChange = useCallback(
    (
      position: { lineNumber: number; column: number },
      selection?: {
        startLineNumber: number;
        startColumn: number;
        endLineNumber: number;
        endColumn: number;
      }
    ) => {
      if (!socketRef.current?.connected || !session) return;
      const now = Date.now();
      if (now - cursorThrottleRef.current < 80) return;
      cursorThrottleRef.current = now;
      socketRef.current.emit('cursor:change', {
        sessionId: session.id,
        position,
        selection,
      });
    },
    [session]
  );

  const handleSendMessage = useCallback(
    async (content: string, type: 'TEXT' | 'CODE_SNIPPET', msgLanguage?: string) => {
      if (!socketRef.current || !session) return;
      await new Promise<void>((resolve, reject) => {
        socketRef.current!.emit(
          'chat:send',
          { sessionId: session.id, content, type, language: msgLanguage },
          (ack: { ok: boolean; error?: string }) => {
            if (ack?.ok) resolve();
            else reject(new Error(ack?.error || 'Failed to send message'));
          }
        );
      }).catch((err) => {
        pushToast({
          title: 'Message failed',
          description: err instanceof Error ? err.message : 'Check your connection.',
          variant: 'error',
        });
      });
    },
    [session, pushToast]
  );

  const handleTyping = useCallback(
    (isTyping: boolean) => {
      if (!socketRef.current?.connected || !session) return;
      socketRef.current.emit('chat:typing', { sessionId: session.id, isTyping });
    },
    [session]
  );

  const handleCopyInvite = async () => {
    if (!session) return;
    const url = buildInviteUrl(session.inviteCode);
    try {
      await navigator.clipboard.writeText(url);
      setInviteCopied(true);
      pushToast({ title: 'Invite link copied', description: url, variant: 'success' });
      window.setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      pushToast({ title: 'Invite link', description: url, variant: 'info' });
    }
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ title: 'Copied to clipboard', variant: 'success' });
    } catch {
      pushToast({ title: 'Copy failed', variant: 'error' });
    }
  };

  const handleSaveSnapshot = async (label: string) => {
    if (!session) return;
    try {
      const res = await sessionApi.createSnapshot(session.id, {
        label,
        language,
        code,
      });
      setSnapshots((prev) => {
        if (prev.some((s) => s.id === res.snapshot.id)) return prev;
        return [res.snapshot, ...prev];
      });
      pushToast({ title: 'Snapshot saved', description: label, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Snapshot failed',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
    }
  };

  const handleRestoreSnapshot = async (snapshot: CodeSnapshot) => {
    if (!session) return;
    try {
      const res = await sessionApi.restoreSnapshot(session.id, snapshot.id);
      setCode(res.code);
      setLanguage(res.language);
      setSnapshotsOpen(false);
      pushToast({
        title: 'Snapshot restored',
        description: `Loaded "${snapshot.label}" into shared editor.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Restore failed',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
    }
  };

  const handleInsertSnippetToEditor = (snippet: string) => {
    if (isReadOnly) return;
    const nextCode = code.trimEnd() ? `${code.trimEnd()}\n\n${snippet}\n` : `${snippet}\n`;
    handleLocalCodeChange(nextCode);
    pushToast({ title: 'Inserted snippet into shared editor', variant: 'info' });
  };

  const handleStartSession = async () => {
    if (!session) return;
    setActionBusy(true);
    try {
      const res = await sessionApi.start(session.id);
      setSession(res.session);
      pushToast({ title: 'Session started', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not start session',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleExtendSession = async () => {
    if (!session) return;
    setActionBusy(true);
    try {
      const res = await sessionApi.extend(session.id, 15);
      setSession(res.session);
      pushToast({ title: 'Extended session by +15 minutes', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not extend session',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleEndSession = async () => {
    if (!session) return;
    setActionBusy(true);
    try {
      const res = await sessionApi.end(session.id);
      setSession(res.session);
      pushToast({
        title: 'Session ended',
        description: 'Final code snapshot saved.',
        variant: 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Could not end session',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
    } finally {
      setActionBusy(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#111318] text-slate-300">
        <Loader2 className="h-7 w-7 animate-spin text-teal-400" />
        <p className="mt-3 text-xs font-medium">Loading 1-on-1 collaboration studio...</p>
      </div>
    );
  }

  if (accessError || !session || !user) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#111318] px-4 text-center text-slate-200">
        <div className="max-w-md rounded-2xl border border-slate-800 bg-[#181B22] p-7">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-4 text-lg font-bold text-white">Unable to open studio</h1>
          <p className="mt-2 text-sm text-slate-400">
            {accessError || 'Session not found or access denied.'}
          </p>
          <button
            type="button"
            onClick={() => router.push('/dashboard')}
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
        session={session}
        currentUserId={user.id}
        currentUserRole={user.role}
        socketConnected={socketConnected}
        participants={participants}
        snapshotsCount={snapshots.length}
        onCopyInvite={() => void handleCopyInvite()}
        inviteCopied={inviteCopied}
        onStartSession={() => void handleStartSession()}
        onExtendSession={() => void handleExtendSession()}
        onEndSession={() => void handleEndSession()}
        onToggleSnapshots={() => setSnapshotsOpen((o) => !o)}
        actionBusy={actionBusy}
      />

      {/* Mobile Tab Switcher */}
      <div className="flex border-b border-slate-800 bg-[#151820] lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('editor')}
          className={cn(
            'flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold border-b-2',
            mobileTab === 'editor'
              ? 'border-teal-500 text-teal-300'
              : 'border-transparent text-slate-400'
          )}
        >
          <Code2 className="h-3.5 w-3.5" />
          Code Editor
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('collab')}
          className={cn(
            'flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold border-b-2',
            mobileTab === 'collab'
              ? 'border-teal-500 text-teal-300'
              : 'border-transparent text-slate-400'
          )}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Video & Chat ({messages.length})
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <section
          className={cn(
            'flex-1 min-w-0 min-h-0 flex flex-col border-r border-slate-800',
            mobileTab !== 'editor' && 'hidden lg:flex'
          )}
        >
          <CodeEditorPane
            code={code}
            language={language}
            isReadOnly={Boolean(isReadOnly)}
            remoteCursor={remoteCursor}
            onLocalCodeChange={handleLocalCodeChange}
            onLanguageChange={handleLanguageChange}
            onCursorChange={handleCursorChange}
            onSaveSnapshot={handleSaveSnapshot}
            onShareSelectionToChat={(snippet) => {
              setComposerMode('CODE_SNIPPET');
              setComposerInput(snippet);
              setMobileTab('collab');
            }}
          />
        </section>

        <aside
          className={cn(
            'w-full lg:w-[370px] xl:w-[400px] shrink-0 min-h-0 flex flex-col',
            mobileTab !== 'collab' && 'hidden lg:flex'
          )}
        >
          <VideoCallPane
            sessionId={session.id}
            socket={socketState}
            currentUserId={user.id}
            currentUserRole={user.role}
            participants={participants}
            isEnded={Boolean(isReadOnly)}
          />
          <ChatPane
            messages={messages}
            currentUserId={user.id}
            currentLanguage={language}
            isReadOnly={Boolean(isReadOnly)}
            peerTypingName={peerTypingName}
            composerInput={composerInput}
            composerMode={composerMode}
            onComposerInputChange={setComposerInput}
            onComposerModeChange={setComposerMode}
            onSendMessage={handleSendMessage}
            onTyping={handleTyping}
            onInsertSnippetToEditor={handleInsertSnippetToEditor}
            onCopyText={(t) => void handleCopyText(t)}
          />
        </aside>
      </div>

      <SnapshotsDrawer
        open={snapshotsOpen}
        snapshots={snapshots}
        isReadOnly={Boolean(isReadOnly)}
        onClose={() => setSnapshotsOpen(false)}
        onRestore={(snap) => void handleRestoreSnapshot(snap)}
        onCopyCode={(c) => void handleCopyText(c)}
      />
    </div>
  );
}
