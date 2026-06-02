import { Request, Response, NextFunction } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const SESSION_COOKIE = "logipick_session";

const SESSION_SECRET = process.env["SESSION_SECRET"];
if (!SESSION_SECRET) {
  throw new Error("SESSION_SECRET environment variable is required but was not provided.");
}

interface SessionPayload {
  userId: number;
  companyId: number;
}

function sign(payload: string): string {
  return createHmac("sha256", SESSION_SECRET as string).update(payload).digest("base64url");
}

function verify(payload: string, signature: string): boolean {
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function setSession(res: Response, userId: number, companyId: number) {
  const payload = Buffer.from(JSON.stringify({ userId, companyId })).toString("base64url");
  const value = `${payload}.${sign(payload)}`;
  res.cookie(SESSION_COOKIE, value, {
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: "lax",
  });
}

export function clearSession(res: Response) {
  res.clearCookie(SESSION_COOKIE);
}

function parseSession(cookie: unknown): SessionPayload | null {
  if (typeof cookie !== "string" || !cookie.includes(".")) return null;
  const [payload, signature] = cookie.split(".");
  if (!payload || !signature || !verify(payload, signature)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data?.userId !== "number" || typeof data?.companyId !== "number") return null;
    return { userId: data.userId, companyId: data.companyId };
  } catch {
    return null;
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const session = parseSession(req.cookies?.[SESSION_COOKIE]);
  if (!session) {
    res.status(401).json({ error: "인증이 필요합니다" });
    return;
  }

  try {
    const [user] = await db
      .select({ id: usersTable.id, companyId: usersTable.companyId })
      .from(usersTable)
      .where(eq(usersTable.id, session.userId))
      .limit(1);

    if (!user) {
      res.status(401).json({ error: "인증이 필요합니다" });
      return;
    }

    req.sessionUserId = user.id;
    req.sessionCompanyId = user.companyId;
    next();
  } catch (err) {
    next(err);
  }
}

// 구매팀장(ADMIN) 또는 로지픽 운영자(SUPER_ADMIN)만 통과. 이상 지출 보류 주문 검수에 사용.
export async function requireCompanyManager(req: Request, res: Response, next: NextFunction) {
  const session = parseSession(req.cookies?.[SESSION_COOKIE]);
  if (!session) {
    res.status(401).json({ error: "인증이 필요합니다" });
    return;
  }

  try {
    const [user] = await db
      .select({ id: usersTable.id, companyId: usersTable.companyId, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, session.userId))
      .limit(1);

    if (!user) {
      res.status(401).json({ error: "인증이 필요합니다" });
      return;
    }

    if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      res.status(403).json({ error: "검수 권한이 필요합니다 (구매팀장/관리자 전용)" });
      return;
    }

    req.sessionUserId = user.id;
    req.sessionCompanyId = user.companyId;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  const session = parseSession(req.cookies?.[SESSION_COOKIE]);
  if (!session) {
    res.status(401).json({ error: "인증이 필요합니다" });
    return;
  }

  try {
    const [user] = await db
      .select({ id: usersTable.id, companyId: usersTable.companyId, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, session.userId))
      .limit(1);

    if (!user) {
      res.status(401).json({ error: "인증이 필요합니다" });
      return;
    }

    if (user.role !== "SUPER_ADMIN") {
      res.status(403).json({ error: "관리자 권한이 필요합니다" });
      return;
    }

    req.sessionUserId = user.id;
    req.sessionCompanyId = user.companyId;
    next();
  } catch (err) {
    next(err);
  }
}
