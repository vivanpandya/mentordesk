'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  RefreshCw,
  User,
  Video,
  VideoOff,
} from 'lucide-react';
import { useWebRtcCall } from '@/features/studio/useWebRtcCall';
import { cn } from '@/lib/utils';
import { RoomParticipant, UserRole } from '@/types';
import { Socket } from 'socket.io-client';

interface VideoCallPaneProps {
  sessionId: string;
  socket: Socket | null;
  currentUserId: string;
  currentUserRole: UserRole;
  participants: RoomParticipant[];
  isEnded: boolean;
}

function ActiveVideoCall(props: Omit<VideoCallPaneProps, 'isEnded'>) {
  const [expanded, setExpanded] = useState(false);
  const {
    localVideoRef,
    remoteVideoRef,
    peer,
    audioEnabled,
    videoEnabled,
    hasRemoteStream,
    connectionState,
    deviceNotice,
    toggleAudio,
    toggleVideo,
    handleReconnectCall,
  } = useWebRtcCall(props);

  return (
    <div
      className={cn(
        'flex flex-col border-b border-slate-800 bg-[#151820]',
        expanded ? 'h-80' : 'h-60'
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-800/80 px-3 py-1.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Video className="h-3.5 w-3.5 text-teal-400" />
          <span>1-on-1 Video</span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
            {peer ? connectionState : 'standby'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            id="webrtc-reconnect-btn"
            type="button"
            onClick={handleReconnectCall}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            title="Reconnect video call"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            title={expanded ? 'Compact video' : 'Expand video'}
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden bg-[#0E1015] p-2">
        <div className="relative h-full w-full overflow-hidden rounded-xl border border-slate-800 bg-[#14171F]">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className={cn(
              'h-full w-full object-cover',
              (!hasRemoteStream || !peer?.videoEnabled) && 'opacity-0'
            )}
          />

          {(!peer || !hasRemoteStream || !peer.videoEnabled) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-3 pb-10 pr-6 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-slate-300">
                <User className="h-5 w-5" />
              </div>
              <p className="mt-2 text-xs font-semibold text-slate-200">
                {peer ? peer.fullName : 'Waiting for participant'}
              </p>
              <p className="mt-0.5 max-w-[190px] text-[11px] leading-snug text-slate-400">
                {peer
                  ? peer.videoEnabled
                    ? 'Connecting peer video...'
                    : 'Peer camera is off'
                  : 'Share the invite link so your peer can join'}
              </p>
            </div>
          )}

          {peer && (
            <div className="absolute left-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-md bg-slate-950/80 px-2 py-1 text-[11px] text-slate-200 border border-slate-800">
              {peer.audioEnabled ? (
                <>
                  <Mic className="h-3 w-3 text-emerald-400" />
                  <span className="inline-flex items-end gap-0.5 h-2.5">
                    {[0.4, 0.9, 0.6].map((h, i) => (
                      <motion.span
                        key={i}
                        animate={{ scaleY: [h, 1, 0.35, h] }}
                        transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                        className="w-0.5 h-full origin-bottom rounded-full bg-emerald-400"
                      />
                    ))}
                  </span>
                </>
              ) : (
                <MicOff className="h-3 w-3 text-rose-400" />
              )}
              <span>{peer.fullName}</span>
            </div>
          )}

          <div className="absolute right-2.5 bottom-2.5 h-16 w-24 overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-lg">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className={cn('h-full w-full object-cover', !videoEnabled && 'hidden')}
            />
            {!videoEnabled && (
              <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                You (Off)
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 px-3 py-2 bg-[#161922]">
        <span title={deviceNotice ?? undefined} className="truncate text-[11px] text-slate-400">
          {deviceNotice || (audioEnabled || videoEnabled ? 'Media ready' : 'Controls ready')}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            id="toggle-mic-btn"
            type="button"
            onClick={toggleAudio}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors border',
              audioEnabled
                ? 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                : 'border-rose-800/70 bg-rose-950/60 text-rose-300 hover:bg-rose-950'
            )}
            aria-label={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
          >
            {audioEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
          </button>

          <button
            id="toggle-camera-btn"
            type="button"
            onClick={toggleVideo}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors border',
              videoEnabled
                ? 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                : 'border-rose-800/70 bg-rose-950/60 text-rose-300 hover:bg-rose-950'
            )}
            aria-label={videoEnabled ? 'Turn camera off' : 'Turn camera on'}
          >
            {videoEnabled ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}

export function VideoCallPane(props: VideoCallPaneProps) {
  if (props.isEnded) {
    return (
      <div className="flex h-44 flex-col border-b border-slate-800 bg-[#151820]">
        <div className="flex items-center justify-between border-b border-slate-800/80 px-3 py-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Video className="h-3.5 w-3.5 text-slate-400" />
            <span>1-on-1 Video</span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
              ended
            </span>
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center bg-[#0E1015] p-4 text-center">
          <PhoneOff className="h-6 w-6 text-slate-500" />
          <p className="mt-2 text-xs font-medium text-slate-300">Video call closed</p>
          <p className="text-[11px] text-slate-500">Session is in read-only archive mode.</p>
        </div>
      </div>
    );
  }

  return (
    <ActiveVideoCall
      sessionId={props.sessionId}
      socket={props.socket}
      currentUserId={props.currentUserId}
      currentUserRole={props.currentUserRole}
      participants={props.participants}
    />
  );
}
