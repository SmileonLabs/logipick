import { Request, Response, NextFunction } from "express";

declare module "express" {
  interface Request {
    sessionUserId?: number;
    sessionCompanyId?: number;
  }
}

const SESSION_COOKIE = "logipick_session";

export function setSession(res: Response, userId: number, companyId: number) {
  const payload = Buffer.from(JSON.stringify({ userId, companyId })).toString("base64");
  res.cookie(SESSION_COOKIE, payload, {
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: "lax",
  });
}

export function clearSession(res: Response) {
  res.clearCookie(SESSION_COOKIE);
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const cookie = req.cookies?.[SESSION_COOKIE];
  if (!cookie) {
    res.status(401).json({ error: "인증이 필요합니다" });
    return;
  }
  try {
    const { userId, companyId } = JSON.parse(Buffer.from(cookie, "base64").toString());
    req.sessionUserId = userId;
    req.sessionCompanyId = companyId;
    next();
  } catch {
    res.status(401).json({ error: "세션이 유효하지 않습니다" });
  }
}
