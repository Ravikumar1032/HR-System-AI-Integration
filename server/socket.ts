import { Server as SocketIOServer } from "socket.io";
import type { Server as HTTPServer } from "http";
import { verifyAccessToken } from "./jwt";

// FIX #4: CORS should use an allowlist, not wildcard, when credentials are involved.
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map(o => o.trim())
  : ["http://localhost:3000", "http://localhost:3001", "http://localhost:5173"];

let io: SocketIOServer | null = null;

export function initSocket(httpServer: HTTPServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    // FIX #4: Use allowlist-based CORS
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`CORS: origin '${origin}' is not allowed`));
        }
      },
      methods: ["GET", "POST"],
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  // FIX #15: Reject connections without a valid token (was silently passing them)
  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace("Bearer ", "");
    if (!token) {
      return next(new Error("Authentication required: no token provided"));
    }
    try {
      const payload = verifyAccessToken(token);
      (socket as any).user = payload;
      next();
    } catch (e) {
      next(new Error("Authentication required: invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    const user = (socket as any).user;
    if (user?.userId) {
      socket.join(`user:${user.userId}`);
      if (user.companyId) socket.join(`company:${user.companyId}`);
    }
    socket.on("disconnect", () => { });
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
