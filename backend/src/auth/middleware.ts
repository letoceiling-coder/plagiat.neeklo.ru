import type { NextFunction, Request, Response } from "express";
import prisma from "../lib/prisma";
import { env } from "../config/env";
import { verifyToken, type JwtPayload } from "./jwt";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

let cachedGuest: JwtPayload | null = null;

async function guestUser(): Promise<JwtPayload> {
  if (cachedGuest) return cachedGuest;
  const admin = await prisma.user.findFirst({
    where: { role: "admin" },
    orderBy: { createdAt: "asc" },
  });
  cachedGuest = admin
    ? { sub: admin.id, email: admin.email, role: admin.role, name: admin.name }
    : { sub: "guest", email: "guest@local", role: "admin", name: "Guest" };
  return cachedGuest;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (env.authDisabled) {
    req.user = await guestUser();
    return next();
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Требуется авторизация" });
  }
  const token = header.slice("Bearer ".length);
  try {
    req.user = verifyToken(token);
    return next();
  } catch {
    return res.status(401).json({ error: "Недействительный токен" });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Доступ только для администратора" });
  }
  return next();
}
