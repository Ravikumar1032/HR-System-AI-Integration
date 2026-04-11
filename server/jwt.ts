import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "crypto";

// FIX #3: Fail fast if JWT secrets are not configured in environment.
// Hardcoded fallbacks are a critical security vulnerability.
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

if (!ACCESS_SECRET || !REFRESH_SECRET) {
  // Allow dev/test to run without secrets but emit a loud warning
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "FATAL: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET environment variables must be set in production. " +
      "Running without them is a critical security vulnerability."
    );
  }
  // In dev: warn loudly but continue with insecure defaults
  console.warn(
    "\u26a0\ufe0f  [jwt.ts] WARNING: JWT_ACCESS_SECRET / JWT_REFRESH_SECRET not set. " +
    "Using insecure defaults. Set these env vars immediately before deploying to production."
  );
}

const _accessSecret = ACCESS_SECRET || "hrnexus_access_secret_DEV_ONLY_NOT_FOR_PRODUCTION";
const _refreshSecret = REFRESH_SECRET || "hrnexus_refresh_secret_DEV_ONLY_NOT_FOR_PRODUCTION";

export interface JWTPayload {
  userId: number;
  email: string;
  companyId?: number;
  roles: string[];
}

export function signAccessToken(payload: JWTPayload): string {
  return jwt.sign(payload, _accessSecret, { expiresIn: "15m" });
}

export function signRefreshToken(payload: JWTPayload): string {
  return jwt.sign(payload, _refreshSecret, { expiresIn: "7d" });
}

export function verifyAccessToken(token: string): JWTPayload {
  return jwt.verify(token, _accessSecret) as JWTPayload;
}

export function verifyRefreshToken(token: string): JWTPayload {
  return jwt.verify(token, _refreshSecret) as JWTPayload;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateResetToken(): string {
  return randomBytes(32).toString("hex");
}
