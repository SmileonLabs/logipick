import { Router } from "express";
import { db, usersTable, companiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { setSession, clearSession, requireAuth } from "../lib/session";
import { LoginBody } from "@workspace/api-zod";

const router = Router();

router.post("/auth/login", async (req, res) => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 요청입니다" });
    return;
  }
  const { email, password } = parsed.data;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);

  if (!user || user.passwordHash !== password) {
    res.status(401).json({ error: "이메일 또는 비밀번호가 올바르지 않습니다" });
    return;
  }

  const [company] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.id, user.companyId))
    .limit(1);

  if (!company) {
    res.status(500).json({ error: "회사 정보를 찾을 수 없습니다" });
    return;
  }

  setSession(res, user.id, user.companyId);

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      company: {
        id: company.id,
        name: company.name,
        businessNumber: company.businessNumber,
        representativeName: company.representativeName,
        contactEmail: company.contactEmail,
        creditLimit: parseFloat(company.creditLimit),
        availableCredit: parseFloat(company.availableCredit),
      },
    },
  });
});

router.get("/auth/me", requireAuth, async (req, res) => {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.sessionUserId!))
    .limit(1);

  if (!user) {
    res.status(401).json({ error: "사용자를 찾을 수 없습니다" });
    return;
  }

  const [company] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.id, user.companyId))
    .limit(1);

  if (!company) {
    res.status(500).json({ error: "회사 정보를 찾을 수 없습니다" });
    return;
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    company: {
      id: company.id,
      name: company.name,
      businessNumber: company.businessNumber,
      representativeName: company.representativeName,
      contactEmail: company.contactEmail,
      creditLimit: parseFloat(company.creditLimit),
      availableCredit: parseFloat(company.availableCredit),
    },
  });
});

router.post("/auth/logout", (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

export default router;
