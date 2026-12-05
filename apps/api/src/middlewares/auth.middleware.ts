import type { NextFunction, Request, Response } from "express";
import { SessionModel } from "../models/session.model.js";
import type { UserRow } from "../models/user.model.js";
import { hashToken } from "../utils/crypto.js";
import { AppError } from "./error.middleware.js";

export const SESSION_COOKIE_NAME = "santp_session";

declare global {
  namespace Express {
    interface Request {
      user?: UserRow;
      sessionToken?: string;
    }
  }
}

export function extractSessionToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.length > 0) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }

  return null;
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractSessionToken(req);
    if (!token) return next();

    const user = await SessionModel.findUserByValidTokenHash(hashToken(token));
    if (user) {
      req.user = user;
      req.sessionToken = token;
    }
    next();
  } catch (error) {
    next(error);
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractSessionToken(req);
    if (!token) {
      throw new AppError("Authentication required", 401);
    }

    const user = await SessionModel.findUserByValidTokenHash(hashToken(token));
    if (!user) {
      throw new AppError("Invalid or expired session", 401);
    }

    req.user = user;
    req.sessionToken = token;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new AppError("Authentication required", 401));
    return;
  }

  if (req.user.role !== "admin") {
    next(new AppError("Admin access required", 403));
    return;
  }

  next();
}
