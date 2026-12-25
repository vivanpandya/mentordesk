import { Socket } from 'socket.io';
import { verifyAuthToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { SocketUser } from '../types';

/**
 * Authenticates Socket.io handshakes via `auth.token` or Bearer header before allowing room entry.
 */
export async function authenticateSocketMiddleware(
  socket: Socket,
  next: (err?: Error) => void
) {
  try {
    const authToken =
      (socket.handshake.auth?.token as string | undefined) ||
      (typeof socket.handshake.headers.authorization === 'string' &&
      socket.handshake.headers.authorization.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.slice(7).trim()
        : undefined);

    if (!authToken) {
      next(new Error('Authentication token required'));
      return;
    }

    const payload = verifyAuthToken(authToken);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { profile: true },
    });

    if (!user) {
      next(new Error('User not found'));
      return;
    }

    socket.data.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.profile?.fullName ?? user.email,
    } satisfies SocketUser;

    next();
  } catch {
    next(new Error('Invalid or expired authentication token'));
  }
}
