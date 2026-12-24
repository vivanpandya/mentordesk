'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Socket } from 'socket.io-client';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  RefreshCw,
  Maximize2,
  Minimize2,
  PhoneOff,
  User,
} from 'lucide-react';
import { RoomParticipant, UserRole } from '@/lib/types';
import { cn } from '@/lib/utils';

interface VideoCallPaneProps {
  sessionId: string;
  socket: Socket | null;
  currentUserId: string;
  currentUserRole: UserRole;
  participants: RoomParticipant[];
  isEnded: boolean;
}

/**
 * Parses STUN/TURN ICE server configuration from `NEXT_PUBLIC_ICE_SERVERS`
 * with fallback to public Google STUN servers for standard peer discovery.
 */
function getIceServers(): RTCIceServer[] {
  const raw = process.env.NEXT_PUBLIC_ICE_SERVERS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // Malformed ICE JSON falls back to default STUN configuration.
    }
  }
  return [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
}

function ActiveVideoCall({
  sessionId,
  socket,
  currentUserId,
  currentUserRole,
  participants,
}: Omit<VideoCallPaneProps, 'isEnded'>) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const makingOfferRef = useRef(false);
  const ignoreOfferRef = useRef(false);

  const [audioEnabled, setAudioEnabled] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [connectionState, setConnectionState] = useState<string>('idle');
  const [deviceNotice, setDeviceNotice] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const peer = participants.find((p) => p.userId !== currentUserId) ?? null;
  // Deterministic Perfect Negotiation role: Mentor initiates (impolite), Student yields on offer glare (polite).
  const polite = currentUserRole === 'STUDENT';

  const closePeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.onnegotiationneeded = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    pendingCandidatesRef.current = [];
    setHasRemoteStream(false);
    setConnectionState('idle');
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
  }, []);

  const emitMediaState = useCallback(
    (nextAudio: boolean, nextVideo: boolean) => {
      if (!socket || !socket.connected) return;
      socket.emit('webrtc:media-state', {
        sessionId,
        audioEnabled: nextAudio,
        videoEnabled: nextVideo,
      });
    },
    [socket, sessionId]
  );

  const ensurePeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection({ iceServers: getIceServers() });
    pcRef.current = pc;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        if (localStreamRef.current) {
          pc.addTrack(track, localStreamRef.current);
        }
      });
    } else {
      pc.addTransceiver('video', { direction: 'recvonly' });
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('webrtc:ice-candidate', {
          sessionId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream && remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;
        setHasRemoteStream(true);
      }
    };

    pc.onconnectionstatechange = () => {
      setConnectionState(pc.connectionState);
      if (pc.connectionState === 'failed') {
        pc.restartIce();
      }
    };

    return pc;
  }, [socket, sessionId]);

  const initiateCallOffer = useCallback(async () => {
    if (!socket) return;
    const pc = ensurePeerConnection();
    try {
      makingOfferRef.current = true;
      setConnectionState('connecting');
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('webrtc:offer', {
        sessionId,
        sdp: pc.localDescription,
      });
    } catch (err) {
      console.error('WebRTC offer creation failed:', err);
    } finally {
      makingOfferRef.current = false;
    }
  }, [socket, sessionId, ensurePeerConnection]);

  const initLocalDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setDeviceNotice('Camera/mic API unavailable in this browser context (receive-only mode).');
      return;
    }

    // Release previously acquired hardware tracks before requesting updated capabilities.
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setAudioEnabled(true);
      setVideoEnabled(true);
      setDeviceNotice(null);
      emitMediaState(true, true);
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
        localStreamRef.current = audioOnly;
        setAudioEnabled(true);
        setVideoEnabled(false);
        setDeviceNotice('Camera not found — joined with microphone audio.');
        emitMediaState(true, false);
      } catch {
        setAudioEnabled(false);
        setVideoEnabled(false);
        setDeviceNotice('Mic/camera blocked — receive-only');
        emitMediaState(false, false);
      }
    }
  }, [emitMediaState]);

  useEffect(() => {
    let active = true;
    const start = async () => {
      await initLocalDevices();
      if (!active) {
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((t) => t.stop());
          localStreamRef.current = null;
        }
        return;
      }
      if (socket) {
        socket.emit('webrtc:ready', { sessionId });
      }
    };
    void start();

    return () => {
      active = false;
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
    };
  }, [initLocalDevices, socket, sessionId]);

  useEffect(() => {
    if (!socket) return;

    const handlePeerReady = () => {
      if (currentUserRole === 'MENTOR') {
        void initiateCallOffer();
      }
    };

    const handleOffer = async (payload: {
      fromUserId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      if (payload.fromUserId === currentUserId) return;
      const pc = ensurePeerConnection();

      const offerCollision =
        makingOfferRef.current || pc.signalingState !== 'stable';

      ignoreOfferRef.current = !polite && offerCollision;
      if (ignoreOfferRef.current) return;

      try {
        if (offerCollision) {
          await pc.setLocalDescription({ type: 'rollback' });
        }
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));

        for (const candidate of pendingCandidatesRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        }
        pendingCandidatesRef.current = [];

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc:answer', {
          sessionId,
          sdp: pc.localDescription,
        });
      } catch (err) {
        console.error('Failed handling WebRTC offer:', err);
      }
    };

    const handleAnswer = async (payload: {
      fromUserId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      if (payload.fromUserId === currentUserId || !pcRef.current) return;
      try {
        if (pcRef.current.signalingState === 'have-local-offer') {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          for (const candidate of pendingCandidatesRef.current) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
          }
          pendingCandidatesRef.current = [];
        }
      } catch (err) {
        console.error('Failed handling WebRTC answer:', err);
      }
    };

    const handleIceCandidate = async (payload: {
      fromUserId: string;
      candidate: RTCIceCandidateInit;
    }) => {
      if (payload.fromUserId === currentUserId || !payload.candidate) return;
      const pc = pcRef.current;
      if (!pc || !pc.remoteDescription) {
        pendingCandidatesRef.current.push(payload.candidate);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
      } catch {
        // Ignore stale candidates after reconnect
      }
    };

    const handlePeerLeft = () => {
      closePeerConnection();
    };

    socket.on('webrtc:peer-ready', handlePeerReady);
    socket.on('webrtc:offer', handleOffer);
    socket.on('webrtc:answer', handleAnswer);
    socket.on('webrtc:ice-candidate', handleIceCandidate);
    socket.on('peer:left', handlePeerLeft);

    return () => {
      socket.off('webrtc:peer-ready', handlePeerReady);
      socket.off('webrtc:offer', handleOffer);
      socket.off('webrtc:answer', handleAnswer);
      socket.off('webrtc:ice-candidate', handleIceCandidate);
      socket.off('peer:left', handlePeerLeft);
    };
  }, [
    socket,
    sessionId,
    currentUserId,
    currentUserRole,
    polite,
    ensurePeerConnection,
    initiateCallOffer,
    closePeerConnection,
  ]);

  useEffect(() => {
    if (peer && currentUserRole === 'MENTOR' && !pcRef.current && socket?.connected) {
      void initiateCallOffer();
    }
  }, [peer, currentUserRole, socket, initiateCallOffer]);

  const toggleAudio = () => {
    if (!localStreamRef.current) {
      void initLocalDevices();
      return;
    }
    const next = !audioEnabled;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = next;
    });
    setAudioEnabled(next);
    emitMediaState(next, videoEnabled);
  };

  const toggleVideo = () => {
    if (!localStreamRef.current) {
      void initLocalDevices();
      return;
    }
    const videoTracks = localStreamRef.current.getVideoTracks();
    if (videoTracks.length === 0) {
      void initLocalDevices();
      return;
    }
    const next = !videoEnabled;
    videoTracks.forEach((track) => {
      track.enabled = next;
    });
    setVideoEnabled(next);
    emitMediaState(audioEnabled, next);
  };

  const handleReconnectCall = () => {
    closePeerConnection();
    if (socket) {
      socket.emit('webrtc:ready', { sessionId });
      if (currentUserRole === 'MENTOR' || peer) {
        void initiateCallOffer();
      }
    }
  };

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
        <span
          title={deviceNotice ?? undefined}
          className="truncate text-[11px] text-slate-400"
        >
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
