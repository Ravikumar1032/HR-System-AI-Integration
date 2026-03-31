import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "crypto";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "hrnexus_access_secret_change_in_prod";
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "hrnexus_refresh_secret_change_in_prod";

export interface JWTPayload {
  userId: number;
  email: string;
  companyId?: number;
  roles: string[];
}

export function signAccessToken(payload: JWTPayload): string {
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: "15m" });
}

export function signRefreshToken(payload: JWTPayload): string {
  return jwt.sign(payload, REFRESH_SECRET, { expiresIn: "7d" });
}

export function verifyAccessToken(token: string): JWTPayload {
  return jwt.verify(token, ACCESS_SECRET) as JWTPayload;
}

export function verifyRefreshToken(token: string): JWTPayload {
  return jwt.verify(token, REFRESH_SECRET) as JWTPayload;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateResetToken(): string {
  return randomBytes(32).toString("hex");
}
