'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';
import { getIceServers } from '@/lib/ice';
import { RoomParticipant, UserRole } from '@/types';

interface UseWebRtcCallParams {
  sessionId: string;
  socket: Socket | null;
  currentUserId: string;
  currentUserRole: UserRole;
  participants: RoomParticipant[];
}

/**
 * Manages a 1-on-1 WebRTC peer connection using deterministic Perfect Negotiation
 * (mentor initiates / student is polite), trickle ICE queuing, and local media tracks.
 */
export function useWebRtcCall({
  sessionId,
  socket,
  currentUserId,
  currentUserRole,
  participants,
}: UseWebRtcCallParams) {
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

  const peer = participants.find((p) => p.userId !== currentUserId) ?? null;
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

    const handleOffer = async (payload: { fromUserId: string; sdp: RTCSessionDescriptionInit }) => {
      if (payload.fromUserId === currentUserId) return;
      const pc = ensurePeerConnection();

      const offerCollision = makingOfferRef.current || pc.signalingState !== 'stable';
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

    const handleAnswer = async (payload: { fromUserId: string; sdp: RTCSessionDescriptionInit }) => {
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
        // Ignore stale ICE candidates after renegotiation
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

  return {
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
  };
}
