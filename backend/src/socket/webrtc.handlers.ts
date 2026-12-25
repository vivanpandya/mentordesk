import { Server as SocketIOServer, Socket } from 'socket.io';
import { MediaStatePayload, SocketUser } from '../types';
import { getPresenceList, updateParticipantMediaState } from './presence.store';

interface WebRtcContext {
  io: SocketIOServer;
  socket: Socket;
  user: SocketUser;
  joinedSessions: Set<string>;
}

/**
 * Registers WebRTC 1-on-1 signaling relays (readiness handshake, SDP offers/answers,
 * ICE candidate trickle, and mic/camera presence synchronization).
 */
export function registerWebRtcHandlers({
  io,
  socket,
  user,
  joinedSessions,
}: WebRtcContext) {
  socket.on('webrtc:ready', (payload: { sessionId: string }) => {
    if (!joinedSessions.has(payload.sessionId)) return;
    socket.to(`session:${payload.sessionId}`).emit('webrtc:peer-ready', {
      userId: user.id,
      role: user.role,
      fullName: user.fullName,
    });
  });

  socket.on('webrtc:offer', (payload: { sessionId: string; sdp: unknown }) => {
    if (!joinedSessions.has(payload.sessionId)) return;
    socket.to(`session:${payload.sessionId}`).emit('webrtc:offer', {
      fromUserId: user.id,
      fromRole: user.role,
      fromName: user.fullName,
      sdp: payload.sdp,
    });
  });

  socket.on('webrtc:answer', (payload: { sessionId: string; sdp: unknown }) => {
    if (!joinedSessions.has(payload.sessionId)) return;
    socket.to(`session:${payload.sessionId}`).emit('webrtc:answer', {
      fromUserId: user.id,
      fromRole: user.role,
      fromName: user.fullName,
      sdp: payload.sdp,
    });
  });

  socket.on('webrtc:ice-candidate', (payload: { sessionId: string; candidate: unknown }) => {
    if (!joinedSessions.has(payload.sessionId)) return;
    socket.to(`session:${payload.sessionId}`).emit('webrtc:ice-candidate', {
      fromUserId: user.id,
      candidate: payload.candidate,
    });
  });

  socket.on('webrtc:media-state', (payload: MediaStatePayload) => {
    if (!joinedSessions.has(payload.sessionId)) return;

    updateParticipantMediaState(
      payload.sessionId,
      socket.id,
      Boolean(payload.audioEnabled),
      Boolean(payload.videoEnabled)
    );

    io.to(`session:${payload.sessionId}`).emit('room:presence', {
      participants: getPresenceList(payload.sessionId),
    });

    socket.to(`session:${payload.sessionId}`).emit('webrtc:media-state', {
      userId: user.id,
      audioEnabled: Boolean(payload.audioEnabled),
      videoEnabled: Boolean(payload.videoEnabled),
    });
  });
}
