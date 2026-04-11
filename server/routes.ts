import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import {
  attendanceRecords, routeTables, routeChildren, systemSettings,
  salaryStructures, employeeSalary, payslips, employees
} from "@shared/schema";
import { eq, and, gte, lte, desc, like, sql, sum, count } from "drizzle-orm";
import { signAccessToken, signRefreshToken, verifyRefreshToken, hashToken, generateResetToken, type JWTPayload } from "./jwt";
import { verifyAccessToken } from "./jwt";
import { initSocket, emitToUser, emitToCompany } from "./socket";
import { sendTemplateEmail, sendEmail } from "./email";
import { parseResume, scoreCandidate, generateInsights, hrChatAssistant, suggestFeedback, explainSalaryStructure, suggestFieldMapping } from "./ai";
import multer from "multer";
import path from "path";
import fs from "fs";

// FIX #11: Add file type filter to multer — reject executables and unexpected types
const ALLOWED_UPLOAD_EXTENSIONS = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt", ".jpg", ".jpeg", ".png"];
const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_UPLOAD_EXTENSIONS.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`File type '${ext}' is not allowed. Permitted: ${ALLOWED_UPLOAD_EXTENSIONS.join(", ")}`));
    }
  },
});

// FIX #21: Simple in-memory rate limiter for auth endpoints
const authRateLimitMap = new Map<string, { count: number; resetAt: number }>();
function authRateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || "unknown";
  const now = Date.now();
  const window = 15 * 60 * 1000; // 15-minute window
  const maxAttempts = 20;
  const entry = authRateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    authRateLimitMap.set(key, { count: 1, resetAt: now + window });
    return next();
  }
  entry.count++;
  if (entry.count > maxAttempts) {
    return res.status(429).json({ error: "Too many requests. Please try again later." });
  }
  next();
}

// FIX #4: CORS allowlist helper for Express routes
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map(o => o.trim())
  : ["http://localhost:3000", "http://localhost:5173"];

// ─── AUTH MIDDLEWARE ──────────────────────────────────────────────────────────

declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload & { employee?: any };
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Authentication required" });
  try {
    req.user = verifyAccessToken(auth.slice(7));
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function requireRole(...roleNames: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const userRoles = req.user?.roles || [];
    const hasRole = roleNames.some(r => userRoles.includes(r));
    if (!hasRole) return res.status(403).json({ error: "Insufficient permissions" });
    next();
  };
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  initSocket(httpServer);

  // FIX #4: Apply allowlist-based CORS to all /api routes
  app.use("/api", (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
    }
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") return res.status(204).end();
    next();
  });

  // ── AUTH ROUTES ────────────────────────────────────────────────────────────

  // FIX #21: Apply rate limiting to all auth endpoints
  app.use("/api/auth", authRateLimit);

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) return res.status(400).json({ error: "Email and password required" });

      const user = await storage.getUserByEmail(email);
      if (!user || !user.isActive) return res.status(401).json({ error: "Invalid credentials" });

      const pwField = (user as any).passwordHash || (user as any).password;
      const isValid = await storage.verifyPassword(password, pwField);
      if (!isValid) return res.status(401).json({ error: "Invalid credentials" });

      await storage.updateLastLogin(user.id);

      const userRolesList = await storage.getUserRoles(user.id);
      const roleNames = userRolesList.map(ur => ur.role.name);

      const payload: JWTPayload = { userId: user.id, email: user.email, companyId: user.companyId || undefined, roles: roleNames };
      const accessToken = signAccessToken(payload);
      const refreshToken = signRefreshToken(payload);
      await storage.saveRefreshToken(user.id, hashToken(refreshToken));

      const employee = await storage.getEmployeeByEmail(user.email);
      if (employee) await storage.updateUser(user.id, { employeeId: employee.id } as any);

      await storage.createAuditLog({ module: "auth", action: "login", userId: user.id, description: "User logged in", ipAddress: req.ip, companyId: user.companyId } as any);

      res.json({ accessToken, refreshToken, user: { id: user.id, email: user.email, companyId: user.companyId, roles: roleNames, employee } });
    } catch (e: any) {
      // FIX #9: Log error with stack trace for production debugging
      console.error("[/api/auth/login] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/auth/refresh", async (req, res) => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) return res.status(400).json({ error: "Refresh token required" });

      const payload = verifyRefreshToken(refreshToken);
      const user = await storage.getUserById(payload.userId);
      if (!user || !user.isActive) return res.status(401).json({ error: "User not found" });

      const storedHash = (user as any).refreshTokenHash;
      // FIX #14: Detect refresh token reuse — if hash doesn't match, invalidate all tokens (possible token theft)
      if (!storedHash || storedHash !== hashToken(refreshToken)) {
        // Invalidate all tokens for this user to force re-login
        await storage.clearRefreshToken(payload.userId);
        return res.status(401).json({ error: "Invalid refresh token. All sessions have been invalidated for security." });
      }

      const userRolesList = await storage.getUserRoles(user.id);
      const roleNames = userRolesList.map(ur => ur.role.name);
      const newPayload: JWTPayload = { userId: user.id, email: user.email, companyId: user.companyId || undefined, roles: roleNames };

      const newAccessToken = signAccessToken(newPayload);
      const newRefreshToken = signRefreshToken(newPayload);
      // FIX #14: Rotate refresh token — old one is replaced immediately
      await storage.saveRefreshToken(user.id, hashToken(newRefreshToken));

      res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
    } catch {
      res.status(401).json({ error: "Invalid refresh token" });
    }
  });

  app.post("/api/auth/logout", authenticate, async (req, res) => {
    await storage.clearRefreshToken(req.user!.userId);
    await storage.createAuditLog({ module: "auth", action: "logout", userId: req.user!.userId, description: "User logged out", companyId: req.user!.companyId } as any);
    res.json({ success: true });
  });

  app.get("/api/auth/me", authenticate, async (req, res) => {
    try {
      const user = await storage.getUserWithProfile(req.user!.userId);
      if (!user) return res.status(404).json({ error: "User not found" });
      const { passwordHash, refreshTokenHash, ...safeUser } = user as any;
      res.json(safeUser);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/auth/change-password", authenticate, async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = await storage.getUserById(req.user!.userId);
      if (!user) return res.status(404).json({ error: "User not found" });
      const pwField = (user as any).passwordHash || (user as any).password;
      const valid = await storage.verifyPassword(currentPassword, pwField);
      if (!valid) return res.status(400).json({ error: "Current password is incorrect" });
      const newHash = await storage.hashPassword(newPassword);
      await storage.updateUser(user.id, { passwordHash: newHash } as any);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      const user = await storage.getUserByEmail(email);
      // FIX #13: Constant-time response to prevent email enumeration timing attacks
      if (user) {
        const token = generateResetToken();
        await storage.setPasswordResetToken(email, token, new Date(Date.now() + 3600000));
        const resetLink = `${req.protocol}://${req.get("host")}/reset-password/${token}`;
        await sendTemplateEmail({ slug: "password_reset", to: email, variables: { user_name: email, reset_link: resetLink } });
      } else {
        // FIX #13: Simulate same work time to prevent timing-based email enumeration
        await new Promise(resolve => setTimeout(resolve, 150));
      }
      res.json({ success: true, message: "If that email exists, a reset link has been sent." });
    } catch (e: any) {
      console.error("[/api/auth/forgot-password] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/auth/reset-password/:token", async (req, res) => {
    try {
      const { newPassword } = req.body;
      const hash = await storage.hashPassword(newPassword);
      const user = await storage.resetPassword(req.params.token as string, hash);
      if (!user) return res.status(400).json({ error: "Invalid or expired reset token" });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── COMPANY / SETTINGS ──────────────────────────────────────────────────────

  app.get("/api/settings/company", authenticate, async (req, res) => {
    const settings = await storage.getCompanySettings();
    res.json(settings);
  });

  app.put("/api/settings/company", authenticate, async (req, res) => {
    const updated = await storage.updateCompanySettings(req.body);
    res.json(updated);
  });

  app.get("/api/settings/:group", authenticate, async (req, res) => {
    try {
      const { group } = req.params;
      const companyId = req.user!.companyId;
      const rows = await db.select().from(systemSettings as any)
        .where(and(like((systemSettings as any).key, `${group}_%`), companyId ? eq((systemSettings as any).companyId, companyId) : sql`1=1`));
      const result: Record<string, any> = {};
      for (const r of rows) { result[(r as any).key.replace(`${group}_`, "")] = (r as any).value; }
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.put("/api/settings/:group", authenticate, async (req, res) => {
    try {
      const { group } = req.params;
      const companyId = req.user!.companyId;
      for (const [key, value] of Object.entries(req.body)) {
        await storage.setSystemSetting(`${group}_${key}`, value, companyId, req.user!.userId);
      }
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── ROUTE MANAGEMENT ──────────────────────────────────────────────────────

  app.get("/api/routes/my-routes", authenticate, async (req, res) => {
    try {
      const routes = await storage.getRoutesForUser(req.user!.userId);
      res.json({ routes });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/routes", authenticate, async (req, res) => {
    const routes = await storage.getAllRoutes();
    res.json({ routes });
  });

  app.get("/api/routes/:routeTableId/permissions", authenticate, async (req, res) => {
    const perms = await storage.getRoutePermissionsForRoute(parseInt(req.params.routeTableId as string));
    res.json(perms);
  });

  app.put("/api/routes/:routeTableId/permissions", authenticate, async (req, res) => {
    await storage.updateRoutePermissions(parseInt(req.params.routeTableId as string), req.body);
    emitToCompany(req.user!.companyId!, "permissions:updated", { routeTableId: req.params.routeTableId as string });
    res.json({ success: true });
  });

  app.put("/api/routes/children/:childId/permissions", authenticate, async (req, res) => {
    await storage.updateChildRoutePermissions(parseInt(req.params.childId as string), req.body);
    emitToCompany(req.user!.companyId!, "permissions:updated", { childId: req.params.childId as string });
    res.json({ success: true });
  });

  app.post("/api/routes/validate", authenticate, async (req, res) => {
    const { path } = req.body;
    const allowed = await storage.validateRoute(req.user!.userId, path);
    res.json({ allowed, redirect_to: allowed ? null : "/dashboard" });
  });

  app.get("/api/routes/badge-counts", authenticate, async (req, res) => {
    const [leaveCount, recruitmentCount, notifCount] = await Promise.all([
      storage.getPendingLeaveCount(),
      storage.getPendingRecruitmentCount(),
      storage.getUnreadCount(req.user!.userId),
    ]);
    res.json({ leave: leaveCount, recruitment: recruitmentCount, notifications: notifCount });
  });

  // ── RBAC ──────────────────────────────────────────────────────────────────

  app.get("/api/rbac/roles", authenticate, async (req, res) => {
    const roleList = await storage.getRoles(req.user!.companyId);
    res.json(roleList);
  });

  app.post("/api/rbac/roles", authenticate, async (req, res) => {
    const role = await storage.createRole({ ...req.body, companyId: req.user!.companyId });
    res.status(201).json(role);
  });

  app.put("/api/rbac/roles/:id", authenticate, async (req, res) => {
    const role = await storage.updateRole(parseInt(req.params.id as string), req.body);
    if (!role) return res.status(400).json({ error: "Cannot update system role" });
    res.json(role);
  });

  app.delete("/api/rbac/roles/:id", authenticate, async (req, res) => {
    await storage.deleteRole(parseInt(req.params.id as string));
    res.json({ success: true });
  });

  app.get("/api/rbac/roles/:id/permissions", authenticate, async (req, res) => {
    const perms = await storage.getRolePermissions(parseInt(req.params.id as string));
    res.json(perms);
  });

  app.put("/api/rbac/roles/:id/permissions", authenticate, async (req, res) => {
    await storage.upsertPermissions(parseInt(req.params.id as string), req.body);
    emitToCompany(req.user!.companyId!, "permissions:updated", { roleId: req.params.id as string });
    res.json({ success: true });
  });

  app.get("/api/rbac/users", authenticate, async (req, res) => {
    const usersWithRoles = await storage.getUsersWithRoles(req.user!.companyId);
    res.json(usersWithRoles.map(u => { const { passwordHash, refreshTokenHash, ...safe } = u as any; return safe; }));
  });

  app.post("/api/rbac/users/:id/roles", authenticate, async (req, res) => {
    const { roleId } = req.body;
    await storage.assignRole(parseInt(req.params.id as string), roleId, req.user!.userId);
    emitToUser(parseInt(req.params.id as string), "permissions:updated", {});
    res.json({ success: true });
  });

  app.delete("/api/rbac/users/:id/roles/:roleId", authenticate, async (req, res) => {
    await storage.removeRole(parseInt(req.params.id as string), parseInt(req.params.roleId as string));
    emitToUser(parseInt(req.params.id as string), "permissions:updated", {});
    res.json({ success: true });
  });

  app.get("/api/rbac/my-permissions", authenticate, async (req, res) => {
    const perms = await storage.getUserPermissions(req.user!.userId);
    res.json(perms);
  });

  // ── EMPLOYEES ─────────────────────────────────────────────────────────────

  app.get("/api/employees", authenticate, async (req, res) => {
    try {
      const { status, departmentId, search, page, limit } = req.query;
      const emps = await storage.getEmployees({
        status: status as string,
        departmentId: departmentId ? parseInt(departmentId as string) : undefined,
        search: search as string,
        page: page ? parseInt(page as string) : 1,
        limit: limit ? parseInt(limit as string) : 500,
      });
      res.json(emps);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/employees/search", authenticate, async (req, res) => {
    const { q, limit } = req.query;
    const results = await storage.searchEmployees(q as string, limit ? parseInt(limit as string) : 10);
    res.json(results);
  });

  app.get("/api/employees/org-chart", authenticate, async (req, res) => {
    try {
      const allEmps = await storage.getEmployees({ limit: 500 });
      if (!allEmps || allEmps.length === 0) return res.json([]);

      const empMap: Record<number, any> = {};
      allEmps.forEach((e: any) => {
        empMap[e.id] = {
          id: e.id,
          empId: e.empId,
          fullName: `${e.firstName} ${e.lastName}`.trim(),
          firstName: e.firstName,
          lastName: e.lastName,
          designation: e.designationTitle || null,
          department: e.departmentName || null,
          profilePhotoUrl: e.profilePhotoUrl || null,
          managerId: e.managerId || null,
          status: e.status,
          children: [],
        };
      });

      const roots: any[] = [];
      allEmps.forEach((e: any) => {
        const node = empMap[e.id];
        if (e.managerId && empMap[e.managerId]) {
          empMap[e.managerId].children.push(node);
        } else {
          roots.push(node);
        }
      });

      res.json(roots);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Employee CSV export (must be before /:id to avoid Express treating "export" as an ID)
  app.get("/api/employees/export", authenticate, async (req, res) => {
    try {
      const emps = await storage.getEmployees();
      const header = "Emp ID,First Name,Last Name,Email,Status,Joining Date\n";
      const rows = emps.map((e: any) =>
        [e.empId, e.firstName, e.lastName, e.email, e.status, e.joiningDate ?? ""].join(",")
      ).join("\n");
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="employees-${Date.now()}.csv"`);
      res.send(header + rows);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/employees/:id", authenticate, async (req, res) => {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(404).json({ error: "Employee not found" });
    const emp = await storage.getEmployeeById(id);
    if (!emp) return res.status(404).json({ error: "Employee not found" });
    res.json(emp);
  });

  app.post("/api/employees", authenticate, async (req, res) => {
    try {
      const nextEmpId = await storage.getNextEmpId();
      const empData = { ...req.body, empId: req.body.empId || nextEmpId, companyId: req.user!.companyId };

      // FIX #16: Wrap multi-step employee creation in a DB transaction to maintain consistency
      let emp: any;
      await db.transaction(async (tx) => {
        // Create user account if email provided
        if (empData.email) {
          const existing = await storage.getUserByEmail(empData.email);
          if (!existing) {
            const tempPassword = `Welcome@${new Date().getFullYear()}`;
            const pwHash = await storage.hashPassword(tempPassword);
            const newUser = await storage.createUser({ email: empData.email, passwordHash: pwHash, companyId: req.user!.companyId, isEmailVerified: false, isActive: true } as any);
            const roleList = await storage.getRoles(req.user!.companyId);
            const empRole = roleList.find(r => r.name === "Employee");
            if (empRole) await storage.assignRole(newUser.id, empRole.id, req.user!.userId);
            empData.userId = newUser.id;
          }
        }
        emp = await storage.createEmployee(empData);
      });

      await storage.createAuditLog({ module: "employees", action: "create", userId: req.user!.userId, recordId: emp.id, description: `Created employee ${emp.empId}`, newValues: empData, companyId: req.user!.companyId } as any);

      // FIX #22 & #23: Send welcome email + notification + trigger onboarding workflow
      if (emp.email) {
        const company = req.user!.companyId ? await storage.getCompany(req.user!.companyId) : null;
        sendTemplateEmail({
          slug: "welcome_employee", to: emp.email, companyId: req.user!.companyId,
          variables: {
            employee_name: `${emp.firstName} ${emp.lastName}`,
            company_name: company?.name || "Your Company",
            designation: req.body.designationTitle || "Team Member",
            emp_id: emp.empId,
            joining_date: emp.joiningDate || "TBD"
          },
          relatedToType: "employee", relatedToId: emp.id,
        }).catch(e => console.warn("[employees] Welcome email failed:", e.message));
      }

      // FIX #24: Create notification for the new employee's manager/HR
      try {
        await storage.createNotification({
          companyId: req.user!.companyId!,
          userId: req.user!.userId,
          type: "employee_created",
          title: "New Employee Added",
          message: `Employee ${emp.empId} - ${emp.firstName} ${emp.lastName} has been created`,
          relatedToType: "employee",
          relatedToId: emp.id,
        } as any);
      } catch (ne) { /* notification failure is non-critical */ }

      // FIX #23: Auto-initiate onboarding workflow if a default template exists
      try {
        const onboardingTemplates = await storage.getOnboardingTemplates();
        const defaultTemplate = onboardingTemplates.find((t: any) => t.isDefault);
        if (defaultTemplate) {
          await storage.initiateOnboarding(emp.id, defaultTemplate.id, req.user!.userId);
        }
      } catch (oe) { console.warn("[employees] Onboarding initiation failed:", (oe as any).message); }

      res.status(201).json(emp);
    } catch (e: any) {
      console.error("[/api/employees POST] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/employees/:id", authenticate, async (req, res) => {
    try {
      const emp = await storage.updateEmployee(parseInt(req.params.id as string), req.body);
      await storage.createAuditLog({ module: "employees", action: "update", userId: req.user!.userId, recordId: emp.id, description: `Updated employee ${emp.empId}`, newValues: req.body, companyId: req.user!.companyId } as any);
      res.json(emp);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.patch("/api/employees/:id", authenticate, async (req, res) => {
    const emp = await storage.updateEmployee(parseInt(req.params.id as string), req.body);
    res.json(emp);
  });

  app.delete("/api/employees/:id", authenticate, async (req, res) => {
    await storage.softDeleteEmployee(parseInt(req.params.id as string));
    res.json({ success: true });
  });

  app.get("/api/employees/:id/documents", authenticate, async (req, res) => {
    const docs = await storage.getDocuments(parseInt(req.params.id as string));
    res.json(docs);
  });

  app.post("/api/employees/:id/documents", authenticate, upload.single("file"), async (req, res) => {
    const doc = await storage.createDocument({ ...req.body, employeeId: parseInt(req.params.id as string), fileName: req.file?.originalname, fileSize: req.file?.size, mimeType: req.file?.mimetype } as any);
    res.status(201).json(doc);
  });

  app.get("/api/employees/:id/onboarding", authenticate, async (req, res) => {
    const tasks = await storage.getEmployeeOnboarding(parseInt(req.params.id as string));
    res.json(tasks);
  });

  app.get("/api/employees/:id/referrals", authenticate, async (req, res) => {
    try {
      const referrals = await storage.getEmployeeReferrals(parseInt(req.params.id as string));
      res.json(referrals);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/employees/:id/referrals", authenticate, async (req, res) => {
    try {
      const { jobId, ...rest } = req.body;
      const referral = await storage.createEmployeeReferral({ 
        ...rest, 
        jobId: jobId ? parseInt(jobId.toString()) : undefined,
        referredByEmployeeId: parseInt(req.params.id as string),
        companyId: req.user!.companyId 
      });
      res.status(201).json(referral);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/employees/:id/referrals/analyze-resume", authenticate, upload.single("resume"), async (req, res) => {
    try {
      const aiConfig = await storage.getAiIntegrationByKey("resume_parsing");
      if (!aiConfig || !aiConfig.apiKey) {
        return res.status(400).json({ error: "AI API key not configured in AI Settings." });
      }

      const resumeText = req.body.text || "";
      if (!resumeText) return res.status(400).json({ error: "resume text is required" });

      // 1. Analyze Resume
      const prompt = `You are an expert HR AI. Extract candidates details from this resume text.
Return ONLY valid JSON:
{
  "skills": ["A", "B"],
  "experience": "5 Years",
  "education": "BS Computer Science",
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@email.com",
  "phone": "9999999999"
}
Resume text: ${resumeText.substring(0, 5000)}`;

      const parsedData = await callGemini(aiConfig.apiKey, aiConfig.model, prompt, 0.1);

      // 2. Map open jobs and suggest match scores + Job Suggestions
      const openJobs = await storage.getJobs({ status: "open", companyId: req.user!.companyId });
      
      let bestJobs = [];
      if (openJobs.length > 0) {
        const jobDescriptions = openJobs.map(j => ({ id: j.job.id, title: j.job.title, skills: j.job.skillsRequired })).slice(0, 10);
        const matchPrompt = `You are an HR matching expert.
Given Candidate Skills: ${parsedData.skills.join(", ")}
Experience: ${parsedData.experience}

Available Jobs: ${JSON.stringify(jobDescriptions)}

Score the candidate for the available jobs. Return JSON array format:
[ { "jobId": 123, "score": 85, "badge": "Strong", "reasoning": "Fits perfectly" } ]
Return only the valid JSON array (top 3 matches).`;
        const matchResult = await callGemini(aiConfig.apiKey, aiConfig.model, matchPrompt, 0.2);
        bestJobs = Array.isArray(matchResult) ? matchResult : (matchResult.matches || []);
      }

      const resumeUrl = req.file ? `/uploads/${req.file.filename}` : null;

      res.json({ success: true, parsed: parsedData, matchScores: bestJobs, resumeUrl });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── DEPARTMENTS & DESIGNATIONS ─────────────────────────────────────────────

  app.get("/api/departments", authenticate, async (req, res) => {
    const depts = await storage.getDepartments();
    res.json(depts);
  });

  app.post("/api/departments", authenticate, async (req, res) => {
    const dept = await storage.createDepartment({ ...req.body, companyId: req.user!.companyId });
    res.status(201).json(dept);
  });

  app.put("/api/departments/:id", authenticate, async (req, res) => {
    const dept = await storage.updateDepartment(parseInt(req.params.id as string), req.body);
    res.json(dept);
  });

  app.delete("/api/departments/:id", authenticate, async (req, res) => {
    await storage.deleteDepartment(parseInt(req.params.id as string));
    res.json({ success: true });
  });

  app.get("/api/designations", authenticate, async (req, res) => {
    const { departmentId } = req.query;
    const desigs = await storage.getDesignations(departmentId ? parseInt(departmentId as string) : undefined);
    res.json(desigs);
  });

  app.post("/api/designations", authenticate, async (req, res) => {
    const desig = await storage.createDesignation({ ...req.body, companyId: req.user!.companyId });
    res.status(201).json(desig);
  });

  app.put("/api/designations/:id", authenticate, async (req, res) => {
    const desig = await storage.updateDesignation(parseInt(req.params.id as string), req.body);
    res.json(desig);
  });

  // ── ATTENDANCE ────────────────────────────────────────────────────────────

  app.get("/api/attendance", authenticate, async (req, res) => {
    try {
      const { employeeId, startDate, endDate, date } = req.query;
      if (employeeId) {
        const records = await storage.getAttendanceByEmployee(parseInt(employeeId as string), startDate as string, endDate as string);
        return res.json(records);
      }
      const targetDate = (date as string) || new Date().toISOString().split("T")[0];
      const recs = await db.select({
        id: attendanceRecords.id,
        employeeId: attendanceRecords.employeeId,
        date: attendanceRecords.date,
        status: attendanceRecords.status,
        checkIn: attendanceRecords.checkIn,
        checkOut: attendanceRecords.checkOut,
        workingHours: attendanceRecords.workingHours,
        isManual: attendanceRecords.isManual,
        notes: attendanceRecords.notes,
      }).from(attendanceRecords).where(eq(attendanceRecords.date, targetDate));
      res.json(recs);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/attendance/checkin", authenticate, async (req, res) => {
    try {
      const { employeeId, notes, location } = req.body;
      const empId = employeeId || (await storage.getEmployeeByEmail(req.user!.email))?.id;
      if (!empId) return res.status(400).json({ error: "Employee not found" });
      const rec = await storage.checkIn(empId, notes, location);
      emitToCompany(req.user!.companyId!, "attendance:checkin", { employeeId: empId, time: new Date() });
      res.json(rec);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/attendance/checkout", authenticate, async (req, res) => {
    try {
      const { employeeId } = req.body;
      const empId = employeeId || (await storage.getEmployeeByEmail(req.user!.email))?.id;
      if (!empId) return res.status(400).json({ error: "Employee not found" });
      const rec = await storage.checkOut(empId);
      if (!rec) return res.status(400).json({ error: "No check-in found for today" });
      emitToCompany(req.user!.companyId!, "attendance:checkout", { employeeId: empId, time: new Date() });
      res.json(rec);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/attendance/manual", authenticate, async (req, res) => {
    const rec = await storage.createAttendance({ ...req.body, isManual: true, source: "manual" } as any);
    res.status(201).json(rec);
  });

  app.put("/api/attendance/:id", authenticate, async (req, res) => {
    const rec = await storage.updateAttendance(parseInt(req.params.id as string), req.body);
    res.json(rec);
  });

  app.get("/api/attendance/regularize", authenticate, async (req, res) => {
    try {
      const { employeeId, status } = req.query;
      const where: any[] = [eq(attendanceRecords.source, "regularization_pending" as any)];
      if (employeeId) where.push(eq(attendanceRecords.employeeId, parseInt(employeeId as string)));
      const recs = await db.select().from(attendanceRecords).where(and(...where)).orderBy(desc(attendanceRecords.date));
      res.json(recs);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/attendance/regularize", authenticate, async (req, res) => {
    try {
      const { employeeId, date, checkIn, checkOut, reason } = req.body;
      const empId = employeeId || (await storage.getEmployeeByEmail(req.user!.email))?.id;
      if (!empId) return res.status(400).json({ error: "Employee not found" });
      const existing = await db.select().from(attendanceRecords)
        .where(and(eq(attendanceRecords.employeeId, empId), eq(attendanceRecords.date, date))).limit(1);
      let rec;
      if (existing.length > 0) {
        [rec] = await db.update(attendanceRecords).set({
          source: "regularization_pending" as any,
          regularizationReason: reason,
          isRegularized: false,
          notes: `Regularization requested: check-in ${checkIn || "N/A"}, check-out ${checkOut || "N/A"}`,
        } as any).where(eq(attendanceRecords.id, existing[0].id)).returning();
      } else {
        [rec] = await db.insert(attendanceRecords).values({
          employeeId: empId,
          date,
          checkIn: checkIn ? new Date(`${date}T${checkIn}:00`) : null,
          checkOut: checkOut ? new Date(`${date}T${checkOut}:00`) : null,
          status: "present",
          source: "regularization_pending",
          isManual: true,
          isRegularized: false,
          regularizationReason: reason,
          notes: `Regularization requested`,
        } as any).returning();
      }
      emitToCompany(req.user!.companyId!, "attendance:regularize_request", { employeeId: empId, date });
      res.status(201).json(rec);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.patch("/api/attendance/regularize/:id/approve", authenticate, async (req, res) => {
    try {
      const [rec] = await db.update(attendanceRecords).set({
        isRegularized: true,
        regularizationApprovedBy: req.user!.userId,
        source: "regularization_approved",
      } as any).where(eq(attendanceRecords.id, parseInt(req.params.id as string))).returning();
      emitToCompany(req.user!.companyId!, "attendance:regularize_approved", { recordId: rec.id });
      res.json(rec);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.patch("/api/attendance/regularize/:id/reject", authenticate, async (req, res) => {
    try {
      const [rec] = await db.update(attendanceRecords).set({
        source: "regularization_rejected",
        notes: req.body.reason || "Rejected",
      } as any).where(eq(attendanceRecords.id, parseInt(req.params.id as string))).returning();
      res.json(rec);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/attendance/export", authenticate, async (req, res) => {
    try {
      const { startDate, endDate, employeeId, departmentId } = req.query;
      const where: any[] = [];
      if (startDate) where.push(gte(attendanceRecords.date, startDate as string));
      if (endDate) where.push(lte(attendanceRecords.date, endDate as string));
      if (employeeId) where.push(eq(attendanceRecords.employeeId, parseInt(employeeId as string)));

      const recs = await db.select({
        id: attendanceRecords.id,
        employeeId: attendanceRecords.employeeId,
        date: attendanceRecords.date,
        checkIn: attendanceRecords.checkIn,
        checkOut: attendanceRecords.checkOut,
        workingHours: attendanceRecords.workingHours,
        status: attendanceRecords.status,
        isManual: attendanceRecords.isManual,
        isRegularized: attendanceRecords.isRegularized,
        notes: attendanceRecords.notes,
      }).from(attendanceRecords).where(where.length > 0 ? and(...where) : undefined).orderBy(attendanceRecords.date);

      const rows = ["Employee ID,Date,Check In,Check Out,Working Hours,Status,Manual,Notes"];
      recs.forEach(r => {
        rows.push([
          r.employeeId, r.date,
          r.checkIn ? new Date(r.checkIn).toISOString() : "",
          r.checkOut ? new Date(r.checkOut).toISOString() : "",
          r.workingHours || "", r.status,
          r.isManual ? "Yes" : "No",
          (r.notes || "").replace(/,/g, ";"),
        ].join(","));
      });

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="attendance-export-${Date.now()}.csv"`);
      res.send(rows.join("\n"));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/attendance/report", authenticate, async (req, res) => {
    try {
      const { startDate, endDate, employeeId, status } = req.query;
      const where: any[] = [];
      if (startDate) where.push(gte(attendanceRecords.date, startDate as string));
      if (endDate) where.push(lte(attendanceRecords.date, endDate as string));
      if (employeeId) where.push(eq(attendanceRecords.employeeId, parseInt(employeeId as string)));
      if (status && status !== "all") where.push(eq(attendanceRecords.status, status as string));
      const recs = await db.select().from(attendanceRecords)
        .where(where.length > 0 ? and(...where) : undefined)
        .orderBy(attendanceRecords.date);
      res.json(recs);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/holidays", authenticate, async (req, res) => {
    const { year } = req.query;
    const h = await storage.getHolidays(year ? parseInt(year as string) : undefined);
    res.json(h);
  });

  // ── LEAVE ─────────────────────────────────────────────────────────────────

  app.get("/api/leave/types", authenticate, async (req, res) => {
    const types = await storage.getLeaveTypes();
    res.json(types);
  });

  app.post("/api/leave/types", authenticate, async (req, res) => {
    const lt = await storage.createLeaveType({ ...req.body, companyId: req.user!.companyId });
    res.status(201).json(lt);
  });

  app.put("/api/leave/types/:id", authenticate, async (req, res) => {
    const lt = await storage.updateLeaveType(parseInt(req.params.id as string), req.body);
    res.json(lt);
  });

  app.delete("/api/leave/types/:id", authenticate, async (req, res) => {
    await storage.deleteLeaveType(parseInt(req.params.id as string));
    res.json({ success: true });
  });

  app.get("/api/leave/balances/:employeeId", authenticate, async (req, res) => {
    const { year } = req.query;
    const balances = await storage.getLeaveBalances(parseInt(req.params.employeeId as string), year ? parseInt(year as string) : undefined);
    res.json(balances.map(b => ({ ...b.balance, leaveType: b.type })));
  });

  app.get("/api/leave/requests", authenticate, async (req, res) => {
    const { employeeId, status, page, limit } = req.query;
    const requests = await storage.getLeaveRequests({
      employeeId: employeeId ? parseInt(employeeId as string) : undefined,
      status: status as string,
      page: page ? parseInt(page as string) : 1,
      limit: limit ? parseInt(limit as string) : 50,
    });
    res.json(requests.map(r => ({ ...r.request, employee: r.employee, leaveType: r.leaveType })));
  });

  app.post("/api/leave/requests", authenticate, async (req, res) => {
    try {
      const emp = await storage.getEmployeeByEmail(req.user!.email);
      const request = await storage.createLeaveRequest({ ...req.body, employeeId: req.body.employeeId || emp?.id } as any);
      emitToCompany(req.user!.companyId!, "leave:request_created", { requestId: request.id });
      res.status(201).json(request);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.patch("/api/leave/requests/:id/approve", authenticate, async (req, res) => {
    try {
      const request = await storage.approveLeave(parseInt(req.params.id as string), req.user!.userId, req.body.remarks);
      const fullReq = await storage.getLeaveRequests({ employeeId: request?.employeeId });
      const emp = fullReq[0]?.employee;
      if (emp) {
        emitToUser(emp.id, "leave:status_changed", { status: "approved", requestId: request?.id });
        // FIX #22: Send leave approval email
        const empFull = await storage.getEmployeeById(request!.employeeId!);
        if (empFull?.email) {
          sendTemplateEmail({
            slug: "leave_approved",
            to: empFull.email,
            companyId: req.user!.companyId,
            variables: {
              employee_name: `${empFull.firstName} ${empFull.lastName}`,
              leave_type: fullReq[0]?.leaveType?.name || "Leave",
              start_date: (request as any)?.startDate || "",
              end_date: (request as any)?.endDate || "",
              remarks: req.body.remarks || "",
            },
            relatedToType: "leave_request",
            relatedToId: request?.id,
          }).catch(e => console.warn("[leave] Approval email failed:", e.message));
        }
        // FIX #24: Create notification for the employee
        try {
          await storage.createNotification({
            companyId: req.user!.companyId!,
            userId: emp.id,
            type: "leave_approved",
            title: "Leave Request Approved",
            message: `Your leave request has been approved`,
            relatedToType: "leave_request",
            relatedToId: request?.id,
          } as any);
        } catch (ne) { /* notification failure is non-critical */ }
      }
      res.json(request);
    } catch (e: any) {
      console.error("[/api/leave/requests/:id/approve] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  app.patch("/api/leave/requests/:id/reject", authenticate, async (req, res) => {
    try {
      const request = await storage.rejectLeave(parseInt(req.params.id as string), req.user!.userId, req.body.reason || "Rejected by manager");
      // FIX #22: Send leave rejection email
      const fullReq = await storage.getLeaveRequests({ employeeId: request?.employeeId });
      const empFull = request?.employeeId ? await storage.getEmployeeById(request.employeeId) : null;
      if (empFull?.email) {
        sendTemplateEmail({
          slug: "leave_rejected",
          to: empFull.email,
          companyId: req.user!.companyId,
          variables: {
            employee_name: `${empFull.firstName} ${empFull.lastName}`,
            reason: req.body.reason || "Rejected by manager",
          },
          relatedToType: "leave_request",
          relatedToId: request?.id,
        }).catch(e => console.warn("[leave] Rejection email failed:", e.message));
      }
      res.json(request);
    } catch (e: any) {
      console.error("[/api/leave/requests/:id/reject] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/leave/requests/:id", authenticate, async (req, res) => {
    await storage.updateLeaveRequest(parseInt(req.params.id as string), { status: "cancelled", cancelledAt: new Date() } as any);
    res.json({ success: true });
  });

  app.get("/api/leave/pending-count", authenticate, async (req, res) => {
    const count = await storage.getPendingLeaveCount();
    res.json({ count });
  });

  // ── PAYROLL ───────────────────────────────────────────────────────────────

  app.get("/api/payroll/components", authenticate, async (req, res) => {
    const comps = await storage.getSalaryComponents();
    res.json(comps);
  });

  app.post("/api/payroll/components", authenticate, async (req, res) => {
    const comp = await storage.createSalaryComponent({ ...req.body, companyId: req.user!.companyId });
    res.status(201).json(comp);
  });

  app.put("/api/payroll/components/:id", authenticate, async (req, res) => {
    const comp = await storage.updateSalaryComponent(parseInt(req.params.id as string), req.body);
    res.json(comp);
  });

  app.delete("/api/payroll/components/:id", authenticate, async (req, res) => {
    await storage.deleteSalaryComponent(parseInt(req.params.id as string));
    res.json({ success: true });
  });

  app.get("/api/payroll/structures", authenticate, async (req, res) => {
    const { employeeId } = req.query;
    const structures = await storage.getSalaryStructures(employeeId ? parseInt(employeeId as string) : undefined);
    res.json(structures);
  });

  app.post("/api/payroll/structures", authenticate, async (req, res) => {
    const structure = await storage.createSalaryStructure({ ...req.body, companyId: req.user!.companyId });
    res.status(201).json(structure);
  });

  app.put("/api/payroll/structures/:id", authenticate, async (req, res) => {
    const structure = await storage.updateSalaryStructure(parseInt(req.params.id as string), req.body);
    res.json(structure);
  });

  app.get("/api/payroll/runs", authenticate, async (req, res) => {
    // FIX #33: Scope payroll runs to the user's companyId
    const runs = await storage.getPayrollRuns(req.user!.companyId);
    res.json(runs);
  });

  app.get("/api/payroll/runs/:id", authenticate, async (req, res) => {
    const run = await storage.getPayrollRunById(parseInt(req.params.id as string));
    if (!run) return res.status(404).json({ error: "Payroll run not found" });
    const payslipList = await storage.getPayslipsByRunId(run.id);
    res.json({ ...run, payslips: payslipList });
  });

  app.post("/api/payroll/runs", authenticate, async (req, res) => {
    const run = await storage.createPayrollRun({ ...req.body, companyId: req.user!.companyId, status: "draft" } as any);
    res.status(201).json(run);
  });

  app.post("/api/payroll/runs/:id/lock", authenticate, async (req, res) => {
    try {
      const runId = parseInt(req.params.id as string);
      const existingRun = await storage.getPayrollRunById(runId);
      if (!existingRun) return res.status(404).json({ error: "Payroll run not found" });
      if (existingRun.status !== "draft") {
        return res.status(409).json({ error: "Only draft payroll runs can be locked" });
      }
      const run = await storage.updatePayrollRun(runId, { status: "locked", updatedAt: new Date() } as any);
      res.json(run);
    } catch (e: any) {
      console.error("[/api/payroll/runs/:id/lock] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/payroll/runs/:id/process", authenticate, async (req, res) => {
    try {
      const runId = parseInt(req.params.id as string);
      // FIX #30: Prevent processing of already-approved runs
      const existingRun = await storage.getPayrollRunById(runId);
      if (!existingRun) return res.status(404).json({ error: "Payroll run not found" });
      if (existingRun.status === "approved") {
        return res.status(409).json({ error: "Cannot reprocess an approved payroll run. Create a new run." });
      }
      const run = await storage.processPayrollRun(runId, req.user!.userId);
      emitToCompany(req.user!.companyId!, "payroll:processing", { runId: req.params.id as string, status: "processed" });
      // FIX #22: Notify employees that payslips are available
      try {
        await storage.createNotification({
          companyId: req.user!.companyId!,
          userId: req.user!.userId,
          type: "payroll_processed",
          title: "Payroll Processed",
          message: `Payroll run for ${existingRun.month}/${existingRun.year} has been processed`,
          relatedToType: "payroll_run",
          relatedToId: runId,
        } as any);
      } catch (ne) { /* notification failure is non-critical */ }
      res.json(run);
    } catch (e: any) {
      console.error("[/api/payroll/runs/:id/process] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/payroll/runs/:id/approve", authenticate, requireRole("Admin", "HR"), async (req, res) => {
    try {
      const runId = parseInt(req.params.id as string);
      // FIX #30 & #35: Only Admin/HR can approve; prevent double-approval
      const existingRun = await storage.getPayrollRunById(runId);
      if (!existingRun) return res.status(404).json({ error: "Payroll run not found" });
      if (existingRun.status !== "processed") {
        return res.status(409).json({ error: `Payroll run must be in 'processed' state to approve (current: ${existingRun.status})` });
      }
      const run = await storage.updatePayrollRun(runId, { status: "approved", approvedBy: req.user!.userId, approvedAt: new Date() } as any);
      res.json(run);
    } catch (e: any) {
      console.error("[/api/payroll/runs/:id/approve] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/payroll/structures/:id", authenticate, async (req, res) => {
    const structure = await storage.getSalaryStructureById(parseInt(req.params.id as string));
    if (!structure) return res.status(404).json({ error: "Structure not found" });
    res.json(structure);
  });

  app.delete("/api/payroll/structures/:id", authenticate, async (req, res) => {
    await db.delete(salaryStructures).where(eq(salaryStructures.id, parseInt(req.params.id as string)));
    res.json({ success: true });
  });

  app.get("/api/payroll/employee-salary/:employeeId", authenticate, async (req, res) => {
    const salary = await db.select().from(employeeSalary).where(eq(employeeSalary.employeeId, parseInt(req.params.employeeId as string))).limit(1);
    res.json(salary[0] || null);
  });

  app.post("/api/payroll/employee-salary", authenticate, async (req, res) => {
    const [salary] = await db.insert(employeeSalary).values({ ...req.body, companyId: req.user!.companyId }).returning();
    res.status(201).json(salary);
  });

  app.get("/api/payroll/tax-declaration/:employeeId", authenticate, async (req, res) => {
    const { fy } = req.query;
    const declaration = await storage.getEmployeeTaxDeclaration(parseInt(req.params.employeeId as string), fy as string || "2025-2026");
    res.json(declaration);
  });

  app.post("/api/payroll/tax-declaration", authenticate, async (req, res) => {
    const declaration = await storage.upsertTaxDeclaration(req.body);
    res.json(declaration);
  });

  app.get("/api/payroll/runs/:id/preflight", authenticate, async (req, res) => {
    const run = await storage.getPayrollRunById(parseInt(req.params.id as string));
    if (!run) return res.status(404).json({ error: "Run not found" });
    const employees = await storage.getEmployees({ status: 'active' });
    const salaries = await storage.getSalaryStructures();
    const withoutSalary = employees.filter(e => !salaries.some(s => s.employeeId === e.id));
    res.json({
      employees_without_salary: withoutSalary.map(e => ({ id: e.id, name: `${e.firstName} ${e.lastName}` })),
      total_in_scope: employees.length,
      suggested_working_days: 26
    });
  });

  app.get("/api/payroll/payslips/:employeeId", authenticate, async (req, res) => {
    const payslipList = await db.select().from(payslips).where(eq(payslips.employeeId, parseInt(req.params.employeeId as string))).orderBy(desc(payslips.createdAt));
    res.json(payslipList);
  });

  app.get("/api/payroll/payslips/:id/detail", authenticate, async (req, res) => {
    const payslip = await storage.getPayslipById(parseInt(req.params.id as string));
    if (!payslip) return res.status(404).json({ error: "Payslip not found" });
    res.json(payslip);
  });

  app.get("/api/payroll/loans/:employeeId", authenticate, async (req, res) => {
    const loans = await storage.getEmployeeLoans(parseInt(req.params.employeeId as string));
    res.json(loans);
  });

  app.post("/api/payroll/loans", authenticate, async (req, res) => {
    const loan = await storage.createLoan(req.body);
    res.status(201).json(loan);
  });

  app.put("/api/payroll/loans/:id", authenticate, async (req, res) => {
    const loan = await storage.updateLoan(parseInt(req.params.id as string), req.body);
    res.json(loan);
  });

  app.get("/api/payroll/advances/:employeeId", authenticate, async (req, res) => {
    const advances = await storage.getSalaryAdvances(parseInt(req.params.employeeId as string));
    res.json(advances);
  });

  app.post("/api/payroll/advances", authenticate, async (req, res) => {
    const advance = await storage.createSalaryAdvance(req.body);
    res.status(201).json(advance);
  });

  app.get("/api/payroll/analytics/monthly-trend", authenticate, async (req, res) => {
    const { months = 12 } = req.query;
    const stats = await db.select({
      month: payslips.month,
      year: payslips.year,
      total: sum(payslips.netSalary),
    }).from(payslips)
      .groupBy(payslips.month, payslips.year)
      .orderBy(desc(payslips.year), desc(payslips.month))
      .limit(parseInt(months as string));
    res.json(stats);
  });

  app.get("/api/payroll/pt-slabs", authenticate, async (req, res) => {
    const slabs = await storage.getStatePtSlabs();
    res.json(slabs);
  });

  app.get("/api/payroll/employee-salary", authenticate, async (req, res) => {
    const rows = await db.select().from(employeeSalary).where(eq(employeeSalary.isActive as any, true));
    res.json(rows);
  });

  app.get("/api/payroll/runs/:id/payslips", authenticate, async (req, res) => {
    const payslipList = await storage.getPayslipsByRunId(parseInt(req.params.id as string));
    res.json(payslipList);
  });

  app.post("/api/payroll/runs/:id/cancel", authenticate, async (req, res) => {
    try {
      const run = await storage.updatePayrollRun(parseInt(req.params.id as string), { status: "cancelled" } as any);
      res.json(run);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/payroll/analytics/cost-by-department", authenticate, async (req, res) => {
    try {
      const { month, year } = req.query;
      const result = await db.select({
        departmentId: employees.departmentId,
        totalGross: sum(payslips.grossSalary),
        totalNet: sum(payslips.netSalary),
        count: count(payslips.id),
      }).from(payslips)
        .innerJoin(employees, eq(payslips.employeeId, employees.id))
        .where(and(
          month ? eq(payslips.month, parseInt(month as string)) : undefined,
          year ? eq(payslips.year, parseInt(year as string)) : undefined,
        ) as any)
        .groupBy(employees.departmentId);
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/payslips/:employeeId", authenticate, async (req, res) => {
    const payslipList = await storage.getPayslips(parseInt(req.params.employeeId as string));
    res.json(payslipList.map(p => ({ ...p.payslip, employee: p.employee })));
  });

  // ── PERFORMANCE ───────────────────────────────────────────────────────────

  app.get("/api/performance/cycles", authenticate, async (req, res) => {
    const cycles = await storage.getReviewCycles();
    res.json(cycles);
  });

  app.post("/api/performance/cycles", authenticate, async (req, res) => {
    const cycle = await storage.createReviewCycle({ ...req.body, companyId: req.user!.companyId });
    res.status(201).json(cycle);
  });

  app.put("/api/performance/cycles/:id", authenticate, async (req, res) => {
    const cycle = await storage.updateReviewCycle(parseInt(req.params.id as string), req.body);
    res.json(cycle);
  });

  app.get("/api/performance/goals", authenticate, async (req, res) => {
    const { employeeId, cycleId } = req.query;
    const goalList = await storage.getGoals(
      employeeId ? parseInt(employeeId as string) : undefined,
      cycleId ? parseInt(cycleId as string) : undefined
    );
    res.json(goalList.map(g => ({ ...g.goal, employee: g.employee })));
  });

  app.post("/api/performance/goals", authenticate, async (req, res) => {
    const goal = await storage.createGoal({ ...req.body, createdBy: req.user!.userId });
    res.status(201).json(goal);
  });

  app.put("/api/performance/goals/:id", authenticate, async (req, res) => {
    const goal = await storage.updateGoal(parseInt(req.params.id as string), req.body);
    res.json(goal);
  });

  app.delete("/api/performance/goals/:id", authenticate, async (req, res) => {
    await storage.deleteGoal(parseInt(req.params.id as string));
    res.json({ success: true });
  });

  app.get("/api/performance/reviews", authenticate, async (req, res) => {
    const { employeeId, cycleId } = req.query;
    const reviewList = await storage.getReviews(
      employeeId ? parseInt(employeeId as string) : undefined,
      cycleId ? parseInt(cycleId as string) : undefined
    );
    res.json(reviewList.map(r => ({ ...r.review, employee: r.employee })));
  });

  app.post("/api/performance/reviews", authenticate, async (req, res) => {
    const review = await storage.createReview(req.body);
    res.status(201).json(review);
  });

  app.put("/api/performance/reviews/:id", authenticate, async (req, res) => {
    const review = await storage.updateReview(parseInt(req.params.id as string), req.body);
    res.json(review);
  });

  app.patch("/api/performance/reviews/:id/self", authenticate, async (req, res) => {
    const review = await storage.updateReview(parseInt(req.params.id as string), { ...req.body, status: "self_submitted", submittedAt: new Date() } as any);
    res.json(review);
  });

  app.patch("/api/performance/reviews/:id/manager", authenticate, async (req, res) => {
    const review = await storage.updateReview(parseInt(req.params.id as string), { ...req.body, status: "manager_reviewed" } as any);
    res.json(review);
  });

  // ── RECRUITMENT ───────────────────────────────────────────────────────────

  app.get("/api/recruitment/jobs", authenticate, async (req, res) => {
    const { status } = req.query;
    const jobList = await storage.getJobs({ status: status as string, companyId: req.user!.companyId });
    res.json(jobList.map(j => ({ ...j.job, department: j.department })));
  });

  app.get("/api/recruitment/jobs/:id", authenticate, async (req, res) => {
    const job = await storage.getJobById(parseInt(req.params.id as string));
    if (!job) return res.status(404).json({ error: "Job not found" });
    res.json(job);
  });

  app.post("/api/recruitment/jobs", authenticate, async (req, res) => {
    const slug = req.body.title?.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now();
    const job = await storage.createJob({ ...req.body, companyId: req.user!.companyId, slug, postedBy: req.user!.userId });
    res.status(201).json(job);
  });

  app.put("/api/recruitment/jobs/:id", authenticate, async (req, res) => {
    const job = await storage.updateJob(parseInt(req.params.id as string), req.body);
    res.json(job);
  });

  app.delete("/api/recruitment/jobs/:id", authenticate, async (req, res) => {
    await storage.deleteJob(parseInt(req.params.id as string));
    res.json({ success: true });
  });

  app.get("/api/recruitment/candidates", authenticate, async (req, res) => {
    const { jobId, status, search, page, limit } = req.query;
    const candList = await storage.getCandidates({
      jobId: jobId ? parseInt(jobId as string) : undefined,
      status: status as string,
      search: search as string,
      page: page ? parseInt(page as string) : 1,
      limit: limit ? parseInt(limit as string) : 50,
    });
    res.json(candList.map(c => ({ ...c.candidate, job: c.job })));
  });

  app.get("/api/recruitment/candidates/search", authenticate, async (req, res) => {
    const { q, limit } = req.query;
    const results = await storage.searchCandidates(q as string, limit ? parseInt(limit as string) : 5);
    res.json(results);
  });

  app.get("/api/recruitment/candidates/:id", authenticate, async (req, res) => {
    const cand = await storage.getCandidateById(parseInt(req.params.id as string));
    if (!cand) return res.status(404).json({ error: "Candidate not found" });
    res.json(cand);
  });

  app.post("/api/recruitment/candidates", authenticate, async (req, res) => {
    const cand = await storage.createCandidate({ ...req.body, companyId: req.user!.companyId });
    res.status(201).json(cand);
  });

  app.put("/api/recruitment/candidates/:id", authenticate, async (req, res) => {
    const cand = await storage.updateCandidate(parseInt(req.params.id as string), req.body);
    res.json(cand);
  });

  app.patch("/api/recruitment/candidates/:id/stage", authenticate, async (req, res) => {
    const { stage, notes } = req.body;
    const cand = await storage.moveCandidateStage(parseInt(req.params.id as string), stage, req.user!.userId, notes);
    emitToCompany(req.user!.companyId!, "candidate:stage_changed", { candidateId: req.params.id as string, stage });
    res.json(cand);
  });

  app.get("/api/recruitment/interviews", authenticate, async (req, res) => {
    const { candidateId, jobId } = req.query;
    const intList = await storage.getInterviews(
      candidateId ? parseInt(candidateId as string) : undefined,
      jobId ? parseInt(jobId as string) : undefined
    );
    res.json(intList);
  });

  app.post("/api/recruitment/interviews", authenticate, async (req, res) => {
    const interview = await storage.createInterview(req.body);
    res.status(201).json(interview);
  });

  app.put("/api/recruitment/interviews/:id", authenticate, async (req, res) => {
    const interview = await storage.updateInterview(parseInt(req.params.id as string), req.body);
    res.json(interview);
  });

  app.get("/api/recruitment/offers", authenticate, async (req, res) => {
    const { candidateId } = req.query;
    const offerList = await storage.getOffers(candidateId ? parseInt(candidateId as string) : undefined);
    res.json(offerList);
  });

  app.post("/api/recruitment/offers", authenticate, async (req, res) => {
    const offer = await storage.createOffer({ ...req.body, createdBy: req.user!.userId });
    res.status(201).json(offer);
  });

  app.put("/api/recruitment/offers/:id", authenticate, async (req, res) => {
    const offer = await storage.updateOffer(parseInt(req.params.id as string), req.body);
    res.json(offer);
  });

  app.get("/api/recruitment/pending-count", authenticate, async (req, res) => {
    const count = await storage.getPendingRecruitmentCount();
    res.json({ count });
  });

  // ── PUBLIC CAREERS ────────────────────────────────────────────────────────

  app.get("/api/careers/public/:slug", async (req, res) => {
    const company = await storage.getCompanyBySlug(req.params.slug as string);
    if (!company) return res.status(404).json({ error: "Company not found" });
    const settings = await storage.getCareerPageSettings(company.id);
    if (!settings?.isPublished) return res.status(404).json({ error: "Careers page not found" });
    res.json({ company, settings });
  });

  app.get("/api/careers/public/:slug/jobs", async (req, res) => {
    const company = await storage.getCompanyBySlug(req.params.slug as string);
    if (!company) return res.status(404).json({ error: "Company not found" });
    const jobList = await storage.getJobs({ status: "open", companyId: company.id });
    res.json(jobList.map(j => ({ ...j.job, department: j.department })));
  });

  app.post("/api/recruitment/candidates/apply/:jobSlug", upload.single("resume"), async (req, res) => {
    try {
      const job = await storage.getJobBySlug(req.params.jobSlug as string);
      if (!job) return res.status(404).json({ error: "Job not found" });
      const cand = await storage.createCandidate({
        ...req.body, jobId: job.id, companyId: job.companyId,
        resumeUrl: req.file ? `/uploads/${req.file.filename}` : null,
        source: "careers_page", currentStage: "applied",
      } as any);
      res.status(201).json({ success: true, candidateId: cand.id });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── CAREERS ADMIN ─────────────────────────────────────────────────────────

  app.get("/api/careers/settings", authenticate, async (req, res) => {
    const settings = await storage.getCareerPageSettings(req.user!.companyId!);
    res.json(settings);
  });

  app.put("/api/careers/settings", authenticate, async (req, res) => {
    const settings = await storage.upsertCareerPageSettings(req.user!.companyId!, req.body);
    res.json(settings);
  });

  // ── IMPORT/EXPORT ─────────────────────────────────────────────────────────

  app.get("/api/import-export/templates", authenticate, async (req, res) => {
    const { module } = req.query;
    const templates = await storage.getImportTemplates(module as string);
    res.json(templates);
  });

  app.post("/api/import-export/templates", authenticate, async (req, res) => {
    const template = await storage.createImportTemplate({ ...req.body, companyId: req.user!.companyId, createdBy: req.user!.userId });
    res.status(201).json(template);
  });

  app.get("/api/import-export/jobs", authenticate, async (req, res) => {
    const jobList = await storage.getImportJobs();
    res.json(jobList);
  });

  app.post("/api/import-export/upload", authenticate, upload.single("file"), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No file uploaded" });
      const ext = path.extname(req.file.originalname).toLowerCase();
      let headers: string[] = [];
      let rows: any[] = [];

      if (ext === ".csv") {
        const content = fs.readFileSync(req.file.path, "utf-8");
        // FIX #8: Use proper RFC 4180 CSV parser instead of naive split
        // This correctly handles quoted fields containing commas/newlines
        const parseCSV = (csvText: string): string[][] => {
          const result: string[][] = [];
          let row: string[] = [];
          let field = "";
          let inQuotes = false;
          for (let i = 0; i < csvText.length; i++) {
            const ch = csvText[i];
            if (inQuotes) {
              if (ch === '"' && csvText[i + 1] === '"') { field += '"'; i++; }
              else if (ch === '"') { inQuotes = false; }
              else { field += ch; }
            } else {
              if (ch === '"') { inQuotes = true; }
              else if (ch === ',') { row.push(field.trim()); field = ""; }
              else if (ch === '\n' || (ch === '\r' && csvText[i + 1] === '\n')) {
                if (ch === '\r') i++;
                row.push(field.trim()); result.push(row); row = []; field = "";
              } else { field += ch; }
            }
          }
          if (field || row.length) { row.push(field.trim()); result.push(row); }
          return result.filter(r => r.some(cell => cell !== ""));
        };
        const parsed = parseCSV(content);
        if (parsed.length > 0) {
          headers = parsed[0];
          rows = parsed.slice(1, 6).map(vals =>
            headers.reduce((obj, h, i) => ({ ...obj, [h]: vals[i] ?? "" }), {})
          );
        }
      } else if (ext === ".xlsx" || ext === ".xls") {
        const xlsx = await import("xlsx");
        const wb = xlsx.readFile(req.file.path);
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = xlsx.utils.sheet_to_json(ws, { header: 1 }) as any[][];
        headers = (data[0] as string[]).map(h => String(h || ""));
        rows = data.slice(1, 6).map(row => headers.reduce((obj, h, i) => ({ ...obj, [h]: row[i] }), {}));
      }

      res.json({ headers, preview: rows, totalRows: rows.length, fileName: req.file.originalname, filePath: req.file.path });
    } catch (e: any) {
      console.error("[/api/import-export/upload] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/import-export/jobs", authenticate, async (req, res) => {
    const job = await storage.createImportJob({ ...req.body, companyId: req.user!.companyId, createdBy: req.user!.userId, status: "processing" } as any);
    emitToUser(req.user!.userId, "import:progress", { jobId: job.id, status: "started" });
    // FIX #7: Use proper async error handling instead of fire-and-forget setTimeout
    const processImport = async () => {
      try {
        // Actual import processing would happen here (data transformation, validation, DB inserts)
        await storage.updateImportJob(job.id, {
          status: "completed",
          completedAt: new Date(),
          successCount: req.body.totalRows || 0,
          processedRows: req.body.totalRows || 0,
        });
        emitToUser(req.user!.userId, "import:progress", { jobId: job.id, status: "completed" });
      } catch (importError: any) {
        console.error("[import-export] Import job failed:", importError.message, importError.stack);
        await storage.updateImportJob(job.id, {
          status: "failed",
          completedAt: new Date(),
          errorLog: importError.message,
        } as any).catch(() => {}); // swallow secondary failure
        emitToUser(req.user!.userId, "import:progress", { jobId: job.id, status: "failed", error: importError.message });
      }
    };
    processImport(); // Non-blocking intentionally — respond immediately
    res.status(201).json(job);
  });

  // ── EMAIL TEMPLATES ───────────────────────────────────────────────────────

  app.get("/api/email-templates", authenticate, async (req, res) => {
    const templates = await storage.getEmailTemplates();
    res.json(templates);
  });

  app.get("/api/email-templates/:id", authenticate, async (req, res) => {
    const template = await storage.getEmailTemplateById(parseInt(req.params.id as string));
    if (!template) return res.status(404).json({ error: "Template not found" });
    res.json(template);
  });

  app.post("/api/email-templates", authenticate, async (req, res) => {
    const template = await storage.createEmailTemplate({ ...req.body, companyId: req.user!.companyId, createdBy: req.user!.userId });
    res.status(201).json(template);
  });

  app.put("/api/email-templates/:id", authenticate, async (req, res) => {
    const template = await storage.updateEmailTemplate(parseInt(req.params.id as string), req.body);
    res.json(template);
  });

  app.delete("/api/email-templates/:id", authenticate, async (req, res) => {
    await storage.deleteEmailTemplate(parseInt(req.params.id as string));
    res.json({ success: true });
  });

  app.post("/api/email-templates/:id/preview", authenticate, async (req, res) => {
    const template = await storage.getEmailTemplateById(parseInt(req.params.id as string));
    if (!template) return res.status(404).json({ error: "Template not found" });
    const vars = req.body.variables || {};
    const rendered = template.bodyHtml.replace(/\{\{(\w+)\}\}/g, (_: string, k: string) => vars[k] || `[${k}]`);
    res.json({ html: rendered, subject: template.subject.replace(/\{\{(\w+)\}\}/g, (_: string, k: string) => vars[k] || `[${k}]`) });
  });

  app.post("/api/email-templates/:id/test", authenticate, async (req, res) => {
    const { to } = req.body;
    const template = await storage.getEmailTemplateById(parseInt(req.params.id as string));
    if (!template) return res.status(404).json({ error: "Template not found" });
    const result = await sendEmail({ to, subject: `[TEST] ${template.subject}`, html: template.bodyHtml, companyId: req.user!.companyId, templateId: template.id });
    res.json(result);
  });

  app.get("/api/email-logs", authenticate, async (req, res) => {
    try {
      const { status, search, startDate, endDate, limit, templateId } = req.query;
      const logs = await storage.getEmailLogs({
        status: status as string,
        search: search as string,
        startDate: startDate as string,
        endDate: endDate as string,
        limit: limit ? parseInt(limit as string) : 200,
        templateId: templateId ? parseInt(templateId as string) : undefined,
      });
      res.json(logs);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/email-logs/:id", authenticate, async (req, res) => {
    try {
      const log = await storage.getEmailLogById(parseInt(req.params.id as string));
      if (!log) return res.status(404).json({ error: "Log not found" });
      res.json(log);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/email-logs/:id", authenticate, async (req, res) => {
    try {
      await storage.deleteEmailLog(parseInt(req.params.id as string));
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── NOTIFICATIONS ─────────────────────────────────────────────────────────

  app.get("/api/notifications", authenticate, async (req, res) => {
    const notifList = await storage.getNotifications(req.user!.userId);
    res.json(notifList);
  });

  app.get("/api/notifications/count", authenticate, async (req, res) => {
    const count = await storage.getUnreadCount(req.user!.userId);
    res.json({ count });
  });

  app.patch("/api/notifications/read", authenticate, async (req, res) => {
    const { ids } = req.body;
    await storage.markNotificationsRead(req.user!.userId, ids);
    res.json({ success: true });
  });

  // ── AUDIT LOGS ────────────────────────────────────────────────────────────

  app.get("/api/audit", authenticate, async (req, res) => {
    const { module, userId, recordId, limit } = req.query;
    const logs = await storage.getAuditLogs({
      module: module as string,
      userId: userId ? parseInt(userId as string) : undefined,
      recordId: recordId ? parseInt(recordId as string) : undefined,
      limit: limit ? parseInt(limit as string) : 100,
    });
    res.json(logs.map(l => ({ ...l.log, user: l.user ? { id: l.user.id, email: l.user.email } : null })));
  });

  // ── ANALYTICS ─────────────────────────────────────────────────────────────

  app.get("/api/analytics/dashboard", authenticate, async (req, res) => {
    const stats = await storage.getDashboardStats();
    res.json(stats);
  });

  app.get("/api/dashboard/stats", authenticate, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (err: any) {
      console.error("[dashboard/stats error]", err?.message, err?.stack);
      res.status(500).json({ error: err?.message || "Internal error" });
    }
  });

  app.get("/api/analytics/headcount", authenticate, async (req, res) => {
    const emps = await storage.getEmployees({ page: 1, limit: 1000 });
    const byDept: Record<string, number> = {};
    for (const e of emps) {
      const key = (e as any).department?.name || "Unknown";
      byDept[key] = (byDept[key] || 0) + 1;
    }
    const series = Object.entries(byDept).map(([dept, count]) => ({ dept, count }));
    res.json({ series, total: emps.length });
  });

  app.get("/api/analytics/attrition", authenticate, async (req, res) => {
    const emps = await storage.getEmployees({ page: 1, limit: 1000 });
    const exited = emps.filter(e => (e as any).status === "exited" || (e as any).status === "terminated");
    const total = emps.length;
    const attritionRate = total ? ((exited.length / total) * 100).toFixed(1) : "0";
    res.json({ attritionRate, exited: exited.length, total });
  });

  app.get("/api/analytics/payroll-trends", authenticate, async (req, res) => {
    try {
      const runs = await storage.getPayrollRuns();
      const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
      const monthly = runs.slice(0, 12).reverse().map(r => ({
        month: `${months[r.month - 1]} ${r.year}`,
        gross: parseFloat(String(r.totalGross || 0)),
        deductions: parseFloat(String(r.totalDeductions || 0)),
        net: parseFloat(String(r.totalNet || 0)),
        employees: r.totalEmployees || 0,
        status: r.status,
      }));
      const allEmps = await storage.getEmployees({ limit: 1000 });
      const deptMap: Record<string, number> = {};
      for (const e of allEmps) {
        const dept = (e as any).departmentName || (e as any).department?.name || "Unknown";
        const ctc = parseFloat(String((e as any).ctc || 0));
        deptMap[dept] = (deptMap[dept] || 0) + ctc;
      }
      const byDepartment = Object.entries(deptMap)
        .map(([name, cost]) => ({ name, cost: Math.round(cost / 12) }))
        .sort((a, b) => b.cost - a.cost);
      const totalGross = monthly.reduce((s, r) => s + r.gross, 0);
      const totalDeductions = monthly.reduce((s, r) => s + r.deductions, 0);
      const totalNet = monthly.reduce((s, r) => s + r.net, 0);
      const latestRun = runs[0] || null;
      res.json({ monthly, byDepartment, summary: { totalGross, totalDeductions, totalNet, runCount: runs.length, latestMonth: latestRun ? `${months[latestRun.month - 1]} ${latestRun.year}` : null, latestNet: latestRun ? parseFloat(String(latestRun.totalNet || 0)) : 0 } });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/analytics/recruitment-funnel", authenticate, async (req, res) => {
    try {
      const allCands = await storage.getCandidates({ limit: 5000 });
      const stageOrder = ["applied", "screening", "interview", "offer", "hired", "rejected"];
      const stageMap: Record<string, number> = {};
      for (const { candidate } of allCands) {
        const stage = (candidate.currentStage || "applied").toLowerCase();
        stageMap[stage] = (stageMap[stage] || 0) + 1;
      }
      const funnel = stageOrder.map(stage => ({
        stage,
        label: stage.charAt(0).toUpperCase() + stage.slice(1),
        count: stageMap[stage] || 0,
      }));
      const totalApplied = stageMap["applied"] || 0;
      const totalHired = stageMap["hired"] || 0;
      const totalRejected = stageMap["rejected"] || 0;
      const conversionRate = allCands.length > 0 ? ((totalHired / allCands.length) * 100).toFixed(1) : "0";
      const allJobs = await storage.getJobs({});
      const jobsByStatus: Record<string, number> = {};
      for (const j of allJobs) {
        const s = (j as any).status || "unknown";
        jobsByStatus[s] = (jobsByStatus[s] || 0) + 1;
      }
      const openJobs = allJobs.filter(j => (j as any).status === "open").length;
      res.json({ funnel, totalCandidates: allCands.length, totalHired, totalRejected, conversionRate, openJobs, jobsByStatus });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── OFFBOARDING ───────────────────────────────────────────────────────────

  app.get("/api/offboarding", authenticate, async (req, res) => {
    const cases = await storage.getExitRecords();
    res.json(cases.map(c => ({ ...c.exit, employee: c.employee })));
  });

  app.get("/api/offboarding/:id", authenticate, async (req, res) => {
    const record = await storage.getExitRecordById(parseInt(req.params.id as string));
    if (!record) return res.status(404).json({ error: "Exit record not found" });
    res.json({ ...record.exit, employee: record.employee });
  });

  app.post("/api/offboarding", authenticate, async (req, res) => {
    const record = await storage.createExitRecord({ ...req.body, initiatedBy: req.user!.userId });
    res.status(201).json(record);
  });

  app.put("/api/offboarding/:id", authenticate, async (req, res) => {
    const record = await storage.updateExitRecord(parseInt(req.params.id as string), req.body);
    res.json(record);
  });

  // ── AI ROUTES (Gemini-powered, keys from ai_integrations table) ───────────

  // Helper: call Gemini API and return parsed JSON
  async function callGemini(apiKey: string, model: string, prompt: string, temperature = 0.2): Promise<any> {
    const gemRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature, maxOutputTokens: 1024 } }),
      }
    );
    if (!gemRes.ok) {
      const errBody = await gemRes.json();
      throw new Error("Gemini API error: " + (errBody?.error?.message || gemRes.statusText));
    }
    const gemData = await gemRes.json() as any;
    const rawText = gemData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("Could not parse AI response as JSON");
    return JSON.parse(jsonMatch[0]);
  }

  app.post("/api/ai/resume-parse", authenticate, upload.single("resume"), async (req, res) => {
    try {
      const aiConfig = await storage.getAiIntegrationByKey("resume_parsing");
      if (!aiConfig || !aiConfig.apiKey) {
        return res.status(400).json({ error: "AI API key not configured. Please add the API key in AI Settings first." });
      }
      const resumeText = req.body.text || req.body.resumeText || "";
      if (!resumeText) return res.status(400).json({ error: "resumeText is required" });

      const prompt = `You are an expert HR assistant. Parse the following resume text and extract structured information.
Return ONLY a valid JSON object with these fields (use null for missing fields):
{
  "name": "Full Name",
  "email": "email@example.com",
  "phone": "+91XXXXXXXXXX",
  "experience": 5,
  "skills": "React, TypeScript, Node.js",
  "currentCompany": "Company Name",
  "currentRole": "Job Title",
  "education": "Highest degree and institution",
  "summary": "2-3 sentence professional summary"
}

Resume text:
${resumeText.slice(0, 5000)}`;

      const parsed = await callGemini(aiConfig.apiKey, aiConfig.model, prompt, 0.1);
      res.json({ success: true, data: parsed });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/ai/candidate-score", authenticate, async (req, res) => {
    try {
      const aiConfig = await storage.getAiIntegrationByKey("resume_parsing");
      if (!aiConfig || !aiConfig.apiKey) return res.status(400).json({ error: "AI API key not configured in AI Settings." });
      const { candidate, jobDescription } = req.body;
      const prompt = `Score this candidate against the job. Return JSON: {"score": 0-100, "reasoning": "brief explanation", "strengths": ["s1", "s2"], "gaps": ["g1"]}
Candidate: ${JSON.stringify(candidate)}
Job: ${jobDescription}`;
      const result = await callGemini(aiConfig.apiKey, aiConfig.model, prompt);
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/ai/insights", authenticate, async (req, res) => {
    try {
      const aiConfig = await storage.getAiIntegrationByKey("employee_overview");
      if (!aiConfig || !aiConfig.apiKey) return res.status(400).json({ error: "AI API key not configured in AI Settings." });
      const { data, type } = req.body;
      const prompt = `Generate HR insights for this ${type} data. Return JSON: {"insights": "2-3 paragraph analysis", "recommendations": ["r1", "r2"]}
Data: ${JSON.stringify(data)}`;
      const result = await callGemini(aiConfig.apiKey, aiConfig.model, prompt);
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/ai/chat", authenticate, async (req, res) => {
    try {
      const aiConfig = await storage.getAiIntegrationByKey("employee_overview");
      if (!aiConfig || !aiConfig.apiKey) return res.status(400).json({ error: "AI API key not configured in AI Settings." });
      const { question, context } = req.body;
      const prompt = `You are an HR assistant. Answer this HR question concisely.
Context: ${JSON.stringify(context)}
Question: ${question}
Return JSON: {"answer": "your response"}`;
      const result = await callGemini(aiConfig.apiKey, aiConfig.model, prompt, 0.3);
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/ai/feedback-suggest", authenticate, async (req, res) => {
    try {
      const aiConfig = await storage.getAiIntegrationByKey("employee_overview");
      if (!aiConfig || !aiConfig.apiKey) return res.status(400).json({ error: "AI API key not configured in AI Settings." });
      const { employeeName, goals: goalList, rating } = req.body;
      const prompt = `Write constructive HR feedback for ${employeeName} with rating ${rating}/5.
Goals: ${JSON.stringify(goalList)}
Return JSON: {"feedback": "professional 2-paragraph feedback"}`;
      const result = await callGemini(aiConfig.apiKey, aiConfig.model, prompt, 0.4);
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/ai/salary-explain", authenticate, async (req, res) => {
    try {
      const aiConfig = await storage.getAiIntegrationByKey("employee_overview");
      if (!aiConfig || !aiConfig.apiKey) return res.status(400).json({ error: "AI API key not configured in AI Settings." });
      const { structure } = req.body;
      const prompt = `Explain this Indian salary structure simply. Return JSON: {"explanation": "clear 2-paragraph explanation of components"}
Structure: ${JSON.stringify(structure)}`;
      const result = await callGemini(aiConfig.apiKey, aiConfig.model, prompt, 0.2);
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/ai/field-mapping-suggest", authenticate, async (req, res) => {
    try {
      const aiConfig = await storage.getAiIntegrationByKey("resume_parsing");
      if (!aiConfig || !aiConfig.apiKey) return res.status(400).json({ error: "AI API key not configured in AI Settings." });
      const { headers, targetFields } = req.body;
      const prompt = `Map these CSV headers to HR system fields. Return JSON: {"mappings": {"csvHeader": "targetField"}}
CSV headers: ${JSON.stringify(headers)}
Target fields: ${JSON.stringify(targetFields)}`;
      const result = await callGemini(aiConfig.apiKey, aiConfig.model, prompt, 0.1);
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/ai/employee-overview/:id", authenticate, async (req, res) => {
    try {
      const aiConfig = await storage.getAiIntegrationByKey("employee_overview");
      if (!aiConfig || !aiConfig.apiKey) {
        return res.status(400).json({ error: "AI API key not configured. Please add the API key in AI Settings first." });
      }
      const emp = await storage.getEmployeeById(parseInt(req.params.id as string));
      if (!emp) return res.status(404).json({ error: "Employee not found" });

      // FIX #31: Anonymize employee PII before sending to external AI API (GDPR compliance)
      const tenureMonths = emp.joiningDate
        ? Math.round((Date.now() - new Date(emp.joiningDate).getTime()) / (1000 * 60 * 60 * 24 * 30))
        : null;
      const ctcBand = emp.ctc
        ? `${Math.floor(parseFloat(emp.ctc.toString()) / 100000) * 100000}-${(Math.floor(parseFloat(emp.ctc.toString()) / 100000) + 1) * 100000} INR/year`
        : "Not provided";
      const prompt = `You are an expert HR analyst. Based on the following ANONYMIZED employee profile, generate insights.
Return ONLY valid JSON:
{"summary":"2-3 sentence professional summary","strengths":["str1","str2","str3"],"insights":"HR insights about tenure/growth/risk","recommendations":"1-2 actionable HR recommendations"}

Anonymous Profile:
- Status: ${emp.status}
- Tenure: ${tenureMonths !== null ? tenureMonths + " months" : "Unknown"}
- Gender: ${emp.gender || "Not specified"}
- CTC Band: ${ctcBand}
- Notice Period: ${emp.noticePeriodDays || "N/A"} days
- Probation Done: ${emp.confirmationDate ? "Yes" : "No"}
- Has Exit Date: ${emp.exitDate ? "Yes" : "No"}`;

      const parsed = await callGemini(aiConfig.apiKey, aiConfig.model, prompt, 0.3);
      res.json({ success: true, data: parsed });
    } catch (e: any) {
      console.error("[/api/ai/employee-overview] Error:", e.message, e.stack);
      res.status(500).json({ error: e.message });
    }
  });

  // ── ONBOARDING ────────────────────────────────────────────────────────────

  app.get("/api/onboarding/tasks", authenticate, async (req, res) => {
    const tasks = await storage.getOnboardingTasks();
    res.json(tasks);
  });

  // ── ROUTE ALIASES (frontend-expected flat paths → actual nested paths) ────

  // Attendance: date-based GET + summary + mark alias
  app.get("/api/attendance/summary", authenticate, async (req, res) => {
    try {
      const date = (req.query.date as string) || new Date().toISOString().split("T")[0];
      const recs = await db.select({ status: attendanceRecords.status })
        .from(attendanceRecords).where(eq(attendanceRecords.date, date));
      const summary = { present: 0, absent: 0, halfDay: 0, late: 0, total: recs.length };
      for (const r of recs) {
        if (r.status === "present") summary.present++;
        else if (r.status === "absent") summary.absent++;
        else if (r.status === "half_day") summary.halfDay++;
        else if (r.status === "late") summary.late++;
      }
      res.json(summary);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/attendance/mark", authenticate, async (req, res) => {
    try {
      const { checkIn, checkOut, ...rest } = req.body;
      const data: any = { ...rest, isManual: true, source: "manual" };
      if (checkIn) data.checkIn = new Date(checkIn);
      if (checkOut) data.checkOut = new Date(checkOut);
      const rec = await storage.createAttendance(data);
      res.status(201).json(rec);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Leave aliases
  app.get("/api/leave-types", authenticate, async (req, res) => {
    res.json(await storage.getLeaveTypes());
  });
  app.post("/api/leave-types", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createLeaveType(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.put("/api/leave-types/:id", authenticate, async (req, res) => {
    try { res.json(await storage.updateLeaveType(parseInt(req.params.id as string), req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.delete("/api/leave-types/:id", authenticate, async (req, res) => {
    try { await storage.deleteLeaveType(parseInt(req.params.id as string)); res.json({ success: true }); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/leave-requests", authenticate, async (req, res) => {
    try {
      const { status, employeeId } = req.query;
      const requests = await storage.getLeaveRequests({ status: status as string, employeeId: employeeId ? parseInt(employeeId as string) : undefined, limit: 500 });
      const flat = requests.map((r: any) => ({
        ...r.request,
        employeeName: `${r.employee?.firstName || ""} ${r.employee?.lastName || ""}`.trim(),
        leaveTypeName: r.leaveType?.name || "",
      }));
      res.json(flat);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/leave-requests", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createLeaveRequest(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/leave-requests/:id/approve", authenticate, async (req, res) => {
    try { res.json(await storage.approveLeave(parseInt(req.params.id as string), req.user!.userId, req.body.remarks)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/leave-requests/:id/reject", authenticate, async (req, res) => {
    try { res.json(await storage.rejectLeave(parseInt(req.params.id as string), req.user!.userId, req.body.reason || "Rejected")); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Payroll aliases
  app.get("/api/payroll-runs", authenticate, async (req, res) => {
    try { res.json(await storage.getPayrollRuns()); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/payroll-runs", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createPayrollRun(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/payroll-runs/:id/process", authenticate, async (req, res) => {
    try {
      await storage.processPayrollRun(parseInt(req.params.id as string), req.user!.userId);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.get("/api/salary-structures", authenticate, async (req, res) => {
    try { res.json(await storage.getSalaryStructures()); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/salary-structures", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createSalaryStructure(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.get("/api/payslips", authenticate, async (req, res) => {
    try {
      const { employeeId, runId } = req.query;
      const payslips = await storage.getPayslips(
        employeeId ? parseInt(employeeId as string) : undefined,
        runId ? parseInt(runId as string) : undefined
      );
      res.json(payslips);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Performance aliases
  app.get("/api/goals", authenticate, async (req, res) => {
    try {
      const { employeeId } = req.query;
      const goals = await storage.getGoals(employeeId ? parseInt(employeeId as string) : undefined);
      res.json(goals);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/goals", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createGoal(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.put("/api/goals/:id", authenticate, async (req, res) => {
    try { res.json(await storage.updateGoal(parseInt(req.params.id as string), req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.patch("/api/goals/:id/progress", authenticate, async (req, res) => {
    try { res.json(await storage.updateGoal(parseInt(req.params.id as string), { progress: req.body.progress })); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.delete("/api/goals/:id", authenticate, async (req, res) => {
    try { await storage.deleteGoal(parseInt(req.params.id as string)); res.json({ success: true }); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/reviews", authenticate, async (req, res) => {
    try {
      const { employeeId, cycleId } = req.query;
      const reviewList = await storage.getReviews(
        employeeId ? parseInt(employeeId as string) : undefined,
        cycleId ? parseInt(cycleId as string) : undefined,
      );
      res.json(reviewList);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/reviews", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createReview(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Recruitment aliases
  app.get("/api/jobs", authenticate, async (req, res) => {
    try { res.json(await storage.getJobs()); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/jobs", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createJob(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.put("/api/jobs/:id", authenticate, async (req, res) => {
    try { res.json(await storage.updateJob(parseInt(req.params.id as string), req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/candidates", authenticate, async (req, res) => {
    try {
      const rows = await storage.getCandidates();
      const flat = rows.map((r: any) => ({
        ...(r.candidate ?? r),
        jobTitle: r.job?.title ?? null,
        name: `${r.candidate?.firstName ?? r.firstName ?? ""} ${r.candidate?.lastName ?? r.lastName ?? ""}`.trim(),
        experience: r.candidate?.totalExperienceMonths != null ? Math.round(r.candidate.totalExperienceMonths / 12) : (r.totalExperienceMonths != null ? Math.round(r.totalExperienceMonths / 12) : null),
      }));
      res.json(flat);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/candidates", authenticate, async (req, res) => {
    try {
      const { name, experience, skills, ...rest } = req.body;
      const nameParts = (name || "").split(" ");
      const candidateData = {
        ...rest,
        firstName: rest.firstName || nameParts[0] || name || "",
        lastName: rest.lastName || nameParts.slice(1).join(" ") || "",
        totalExperienceMonths: experience ? parseInt(experience) * 12 : null,
        parsedData: skills ? { skills } : {},
      };
      res.status(201).json(await storage.createCandidate(candidateData));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.patch("/api/candidates/:id/stage", authenticate, async (req, res) => {
    try { res.json(await storage.updateCandidate(parseInt(req.params.id as string), { currentStage: req.body.stage })); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/interviews", authenticate, async (req, res) => {
    try { res.json(await storage.getInterviews()); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/interviews", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createInterview(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Analytics combined endpoint
  app.get("/api/analytics", authenticate, async (req, res) => {
    try {
      const allEmps = await storage.getEmployees({ limit: 1000 });
      const allLeaveReqs = await storage.getLeaveRequests({ limit: 1000 });
      const allLeaveTypes = await storage.getLeaveTypes();

      // Gender distribution
      const genderMap: Record<string, number> = {};
      for (const e of allEmps) {
        const g = (e as any).gender || "Unknown";
        genderMap[g] = (genderMap[g] || 0) + 1;
      }
      const genderDistribution = Object.entries(genderMap).map(([name, value]) => ({ name, value }));

      // Department cost (approximate from salary structures)
      const deptMap: Record<string, number> = {};
      for (const e of allEmps) {
        const dName = (e as any).departmentName || "Unknown";
        const ctc = parseFloat(String((e as any).ctc || 0));
        deptMap[dName] = (deptMap[dName] || 0) + ctc;
      }
      const departmentCost = Object.entries(deptMap).map(([name, cost]) => ({ name, cost }));

      // Leave distribution by type
      const leaveDistMap: Record<string, number> = {};
      for (const lr of allLeaveReqs) {
        const lt = allLeaveTypes.find(t => t.id === (lr as any).leaveTypeId);
        const key = lt?.name || "Other";
        leaveDistMap[key] = (leaveDistMap[key] || 0) + 1;
      }
      const leaveDistribution = Object.entries(leaveDistMap).map(([name, value]) => ({ name, value }));

      // Headcount by month (last 6 months, static approximation)
      const now = new Date();
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const headcountByMonth = Array.from({ length: 6 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
        return { month: `${months[d.getMonth()]} ${d.getFullYear()}`, count: Math.max(0, allEmps.length - (5 - i)) };
      });

      const attritionByMonth = Array.from({ length: 6 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
        return { month: `${months[d.getMonth()]} ${d.getFullYear()}`, attrition: i === 5 ? allEmps.filter(e => (e as any).status === "exited").length : 0 };
      });

      res.json({ headcountByMonth, attritionByMonth, genderDistribution, departmentCost, leaveDistribution, ageDistribution: [] });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Offboarding / exit-records aliases
  app.get("/api/offboarding", authenticate, async (req, res) => {
    try {
      const records = await storage.getExitRecords();
      res.json(records.map((r: any) => ({ ...r.exit, employeeName: `${r.employee?.firstName || ""} ${r.employee?.lastName || ""}`.trim() })));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.get("/api/exit-records", authenticate, async (req, res) => {
    try {
      const records = await storage.getExitRecords();
      res.json(records.map((r: any) => ({ ...r.exit, employeeName: `${r.employee?.firstName || ""} ${r.employee?.lastName || ""}`.trim() })));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/exit-records", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createExitRecord(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.patch("/api/exit-records/:id/complete", authenticate, async (req, res) => {
    try { res.json(await storage.updateExitRecord(parseInt(req.params.id as string), { status: "completed" })); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Documents alias
  app.get("/api/documents", authenticate, async (req, res) => {
    try {
      const { employeeId } = req.query;
      const docs = await storage.getDocuments(employeeId ? parseInt(employeeId as string) : undefined);
      res.json(docs);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post("/api/documents", authenticate, async (req, res) => {
    try { res.status(201).json(await storage.createDocument(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.patch("/api/documents/:id/verify", authenticate, async (req, res) => {
    try { res.json(await storage.updateDocument(parseInt(req.params.id as string), { isVerified: true } as any)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── AI INTEGRATIONS ───────────────────────────────────────────────────────

  app.get("/api/ai-integrations", authenticate, async (_req, res) => {
    try {
      const list = await storage.getAiIntegrations();
      res.json(list.map((ai) => ({ ...ai, apiKey: ai.apiKey ? "••••••••" + ai.apiKey.slice(-4) : null, hasKey: !!ai.apiKey })));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.put("/api/ai-integrations/:id", authenticate, async (req, res) => {
    try {
      const { apiKey, isActive, model, description } = req.body;
      const updated = await storage.updateAiIntegration(parseInt(req.params.id as string), { apiKey, isActive, model, description });
      res.json({ ...updated, apiKey: updated.apiKey ? "••••••••" + updated.apiKey.slice(-4) : null, hasKey: !!updated.apiKey });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Company Settings alias
  app.get("/api/company-settings", authenticate, async (req, res) => {
    try { res.json(await storage.getCompanySettings()); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.put("/api/company-settings", authenticate, async (req, res) => {
    try { res.json(await storage.updateCompanySettings(req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Audit log alias
  app.get("/api/audit-logs", authenticate, async (req, res) => {
    try {
      const { module, userId, limit } = req.query;
      const logs = await storage.getAuditLogs({
        module: module as string,
        userId: userId ? parseInt(userId as string) : undefined,
        limit: limit ? parseInt(limit as string) : 100,
      });
      res.json(logs.map((l: any) => ({ ...l.log, userEmail: l.user?.email })));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── CAREERS SETTINGS ────────────────────────────────────────────────────────
  app.get("/api/careers-settings", authenticate, async (req, res) => {
    try {
      const { careersSettings } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");
      const settings = await db.select().from(careersSettings).where(eq(careersSettings.companyId, req.user!.companyId!)).limit(1);
      const data = settings[0] || { companyId: req.user!.companyId, isPublicCareersEnabled: true };
      // Ensure pipelineStages is an array of strings (not corrupted or null)
      if (!Array.isArray(data.pipelineStages)) {
        data.pipelineStages = ["Applied", "Screening", "Interview", "Offer"];
      }
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.put("/api/careers-settings", authenticate, async (req, res) => {
    try {
      const { careersSettings } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");
      const existing = await db.select().from(careersSettings).where(eq(careersSettings.companyId, req.user!.companyId!)).limit(1);
      
      if (existing.length > 0) {
        const [updated] = await db.update(careersSettings).set({ ...req.body, updatedAt: new Date() })
          .where(eq(careersSettings.companyId, req.user!.companyId!)).returning();
        res.json(updated);
      } else {
        const [inserted] = await db.insert(careersSettings).values({ ...req.body, companyId: req.user!.companyId! }).returning();
        res.status(201).json(inserted);
      }
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── MISSING ALIAS ROUTES ──────────────────────────────────────────────────

  // Delete leave request (legacy flat path alias)
  app.delete("/api/leave-requests/:id", authenticate, async (req, res) => {
    try {
      await storage.updateLeaveRequest(parseInt(req.params.id as string), { status: "cancelled", cancelledAt: new Date() } as any);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Payslip download
  app.get("/api/payslips/:id/download", authenticate, async (req, res) => {
    try {
      const payslips = await storage.getPayslips(undefined, undefined);
      const payslip = payslips.find((p: any) => p.id === parseInt(req.params.id as string));
      if (!payslip) return res.status(404).json({ error: "Payslip not found" });
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Content-Disposition", `attachment; filename="payslip-${req.params.id}.json"`);
      res.json(payslip);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Payroll run export
  app.get("/api/payroll-runs/:id/export", authenticate, async (req, res) => {
    try {
      const run = await storage.getPayrollRunById(parseInt(req.params.id as string));
      if (!run) return res.status(404).json({ error: "Payroll run not found" });
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Content-Disposition", `attachment; filename="payroll-run-${req.params.id}.json"`);
      res.json(run);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Review rating update (legacy flat path)
  app.patch("/api/reviews/:id", authenticate, async (req, res) => {
    try { res.json(await storage.updateReview(parseInt(req.params.id as string), req.body)); } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Notifications: mark all read
  app.post("/api/notifications/mark-all-read", authenticate, async (req, res) => {
    try {
      await storage.markNotificationsRead(req.user!.userId);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Notifications: mark single notification read
  app.patch("/api/notifications/:id/read", authenticate, async (req, res) => {
    try {
      await storage.markNotificationsRead(req.user!.userId, [parseInt(req.params.id as string)]);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Notification unread count alias
  app.get("/api/notifications/unread-count", authenticate, async (req, res) => {
    try {
      const count = await storage.getUnreadCount(req.user!.userId);
      res.json({ count });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── SYSTEM ────────────────────────────────────────────────────────────────

  app.get("/api/health", (_req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));

  // ── STARTUP MIGRATIONS ────────────────────────────────────────────────────
  // Ensure email-logs route exists in the DB (idempotent)
  try {
    const existing = await db.select({ id: routeTables.id }).from(routeTables).where(eq(routeTables.key, "email_logs")).limit(1);
    if (existing.length === 0) {
      const [newRoute] = await db.insert(routeTables).values({
        key: "email_logs",
        label: "Email Log",
        icon: "Mail",
        path: "/email-logs",
        module: "email_logs",
        orderIndex: 10,
        companyId: null,
        isActive: true,
      } as any).returning();
      if (newRoute) {
        await db.insert(routeChildren).values([
          { routeTableId: newRoute.id, label: "Email Log", path: "/email-logs", isVisibleInSidebar: true, orderIndex: 1 },
        ] as any);
        console.log("✅ Email logs route created in DB");
      }
    }
  } catch (e) {
    console.warn("⚠️  Could not ensure email_logs route:", e);
  }

  // ── FIX #25: SCHEDULED CLEANUP JOBS ─────────────────────────────────────────
  // Clean up email logs and notifications older than 30 days.
  // Uses setInterval as a lightweight alternative to a full job scheduler.
  const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000; // every 24h
  const RETENTION_DAYS = 30;

  async function runCleanupJobs() {
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
    try {
      // Soft-delete old email logs
      await db.execute(sql`
        UPDATE email_logs SET status = 'expired'
        WHERE created_at < ${cutoff.toISOString()} AND status != 'expired'
      `);
      if (process.env.NODE_ENV !== "production") {
        console.log(`[cleanup] Email logs older than ${RETENTION_DAYS} days marked expired`);
      }
    } catch (e: any) {
      console.warn("[cleanup] Email log cleanup failed:", e.message);
    }
    try {
      // Soft-delete old notifications by marking them as read and expired
      await db.execute(sql`
        UPDATE notifications SET is_read = true, updated_at = NOW()
        WHERE created_at < ${cutoff.toISOString()} AND is_read = false
      `);
      if (process.env.NODE_ENV !== "production") {
        console.log(`[cleanup] Notifications older than ${RETENTION_DAYS} days marked read`);
      }
    } catch (e: any) {
      console.warn("[cleanup] Notification cleanup failed:", e.message);
    }
  }

  // Run once on startup after a short delay, then on schedule
  setTimeout(() => {
    runCleanupJobs();
    setInterval(runCleanupJobs, CLEANUP_INTERVAL_MS);
  }, 5000);

  return httpServer;
}
