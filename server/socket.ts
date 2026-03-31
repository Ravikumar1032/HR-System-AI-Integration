import { Server as SocketIOServer } from "socket.io";
import type { Server as HTTPServer } from "http";
import { verifyAccessToken } from "./jwt";

let io: SocketIOServer | null = null;

export function initSocket(httpServer: HTTPServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
    transports: ["websocket", "polling"],
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace("Bearer ", "");
    if (!token) return next();
    try {
      const payload = verifyAccessToken(token);
      (socket as any).user = payload;
      next();
    } catch {
      next();
    }
  });

  io.on("connection", (socket) => {
    const user = (socket as any).user;
    if (user?.userId) {
      socket.join(`user:${user.userId}`);
      if (user.companyId) socket.join(`company:${user.companyId}`);
    }
    socket.on("disconnect", () => {});
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitToUser(userId: number, event: string, data: unknown) {
  io?.to(`user:${userId}`).emit(event, data);
}

export function emitToCompany(companyId: number, event: string, data: unknown) {
  io?.to(`company:${companyId}`).emit(event, data);
}

export function emitAll(event: string, data: unknown) {
  io?.emit(event, data);
}
