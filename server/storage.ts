import { db } from "./db";
import { eq, desc, and, gte, lte, sql, like, or, count, sum, isNull, ne, inArray } from "drizzle-orm";
import bcrypt from "bcrypt";
import { processEmployeePayroll } from "./services/payroll-engine";
import {
  users, employees, departments, designations, attendanceRecords, holidays,
  leaveTypes, leaveBalances, leaveRequests, salaryStructures, payrollRuns,
  payslips, goals, reviews, jobs, candidates, interviews, documents,
  notifications, auditLogs, companySettings, companies, roles, permissions,
  userRoles, routeTables, routeChildren, roleRoutePermissions, roleChildRoutePermissions,
  salaryComponents, salaryStructureComponents, employeeSalary, reviewCycles, peerFeedback, pipelineStages, candidateStageHistory,
  offers, careerPageSettings, importTemplates, importJobs, importRowErrors,
  emailTemplates, emailLogs, systemSettings, onboardingTasks, employeeOnboarding,
  exitRecords, salaryRevisionHistory, employeeTaxDeclarations, employeeLoans, salaryAdvances,
  statePtSlabs, payrollComplianceReports, aiIntegrations, employeeReferrals
} from "../shared/schema";
import type {
  InsertUser, InsertEmployee, InsertDepartment, InsertDesignation,
  InsertAttendance, InsertLeaveType, InsertLeaveBalance, InsertLeaveRequest,
  InsertSalaryStructure, InsertPayrollRun, InsertPayslip, InsertGoal,
  InsertReview, InsertJob, InsertCandidate, InsertInterview, InsertDocument,
  InsertNotification, InsertAuditLog, InsertCompanySettings, InsertRole,
  InsertPermission, InsertEmailTemplate, InsertEmailLog, InsertImportTemplate,
  InsertImportJob, InsertSalaryComponent, InsertReviewCycle, InsertPeerFeedback,
  InsertOffer, InsertExitRecord, SalaryRevision, TaxDeclaration,
  EmployeeLoan, SalaryAdvance, StatePtSlab, ComplianceReport,
  InsertEmployeeReferral
} from "../shared/schema";

export const storage = {
  // ── AUTH ─────────────────────────────────────────────────────────────────

  async getUserByEmail(email: string) {
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return user;
  },
  async getUserById(id: number) {
    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return user;
  },
  async createUser(data: InsertUser) {
    const [user] = await db.insert(users).values(data as any).returning();
    return user;
  },
  async updateUser(id: number, data: Partial<InsertUser>) {
    const [user] = await db.update(users).set({ ...data as any, updatedAt: new Date() }).where(eq(users.id, id)).returning();
    return user;
  },
  async verifyPassword(plaintext: string, hash: string) {
    return bcrypt.compare(plaintext, hash);
  },
  async hashPassword(password: string) {
    return bcrypt.hash(password, 12);
  },
  async saveRefreshToken(userId: number, tokenHash: string) {
    await db.update(users).set({ refreshTokenHash: tokenHash, updatedAt: new Date() } as any).where(eq(users.id, userId));
  },
  async clearRefreshToken(userId: number) {
    await db.update(users).set({ refreshTokenHash: null, updatedAt: new Date() } as any).where(eq(users.id, userId));
  },
  async updateLastLogin(userId: number) {
    await db.update(users).set({ lastLoginAt: new Date(), updatedAt: new Date() } as any).where(eq(users.id, userId));
  },
  async getUserRoles(userId: number) {
    return db.select({ role: roles }).from(userRoles).innerJoin(roles, eq(userRoles.roleId, roles.id)).where(eq(userRoles.userId, userId));
  },
  async getUserPermissions(userId: number) {
    const userRolesList = await storage.getUserRoles(userId);
    const roleIds = userRolesList.map(ur => ur.role.id);
    if (!roleIds.length) return [];
    return db.select().from(permissions).where(sql`role_id = ANY(${roleIds})`);
  },
  async getUserWithProfile(userId: number) {
    const user = await storage.getUserById(userId);
    if (!user) return null;
    const userRolesList = await storage.getUserRoles(userId);
    const emp = user.employeeId
      ? (await db.select().from(employees).where(eq(employees.id, user.employeeId)).limit(1))[0]
      : null;
    return { ...user, roles: userRolesList.map(ur => ur.role), employee: emp };
  },
  async setPasswordResetToken(email: string, token: string, expires: Date) {
    await db.update(users).set({ passwordResetToken: token, passwordResetExpires: expires } as any).where(eq(users.email, email));
  },
  async resetPassword(token: string, newHash: string) {
    const [user] = await db.select().from(users).where(and(eq(users.passwordResetToken as any, token), gte(users.passwordResetExpires as any, new Date()))).limit(1);
    if (!user) return null;
    await db.update(users).set({ passwordHash: newHash, passwordResetToken: null, passwordResetExpires: null, updatedAt: new Date() } as any).where(eq(users.id, user.id));
    return user;
  },

  // ── COMPANY ───────────────────────────────────────────────────────────────

  async getCompanySettings() {
    const [s] = await db.select().from(companySettings).limit(1);
    return s;
  },
  async updateCompanySettings(data: Partial<InsertCompanySettings>) {
    const existing = await storage.getCompanySettings();
    if (existing) {
      const [s] = await db.update(companySettings).set({ ...data, updatedAt: new Date() }).where(eq(companySettings.id, existing.id)).returning();
      return s;
    }
    const [s] = await db.insert(companySettings).values({ ...data, updatedAt: new Date() } as any).returning();
    return s;
  },
  async getCompany(id: number) {
    const [c] = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
    return c;
  },
  async getCompanyBySlug(slug: string) {
    const [c] = await db.select().from(companies).where(eq(companies.slug, slug)).limit(1);
    return c;
  },

  // ── ROLES & RBAC ─────────────────────────────────────────────────────────

  async getRoles(companyId?: number) {
    if (companyId) return db.select().from(roles).where(or(eq(roles.companyId, companyId), isNull(roles.companyId)));
    return db.select().from(roles);
  },
  async getRoleById(id: number) {
    const [r] = await db.select().from(roles).where(eq(roles.id, id)).limit(1);
    return r;
  },
  async createRole(data: InsertRole) {
    const [r] = await db.insert(roles).values(data).returning();
    return r;
  },
  async updateRole(id: number, data: Partial<InsertRole>) {
    const [r] = await db.update(roles).set(data).where(and(eq(roles.id, id), eq(roles.isSystemRole, false))).returning();
    return r;
  },
  async deleteRole(id: number) {
    await db.delete(roles).where(and(eq(roles.id, id), eq(roles.isSystemRole, false)));
  },
  async getRolePermissions(roleId: number) {
    return db.select().from(permissions).where(eq(permissions.roleId, roleId));
  },
  async upsertPermissions(roleId: number, permsData: Partial<InsertPermission>[]) {
    for (const p of permsData) {
      const existing = await db.select().from(permissions).where(and(eq(permissions.roleId, roleId), eq(permissions.module, p.module!))).limit(1);
      if (existing.length) {
        await db.update(permissions).set(p as any).where(eq(permissions.id, existing[0].id));
      } else {
        await db.insert(permissions).values({ ...p, roleId } as any);
      }
    }
  },
  async getUsersWithRoles(companyId?: number) {
    const usersWithRoles = await db.select().from(users).where(companyId ? eq(users.companyId, companyId) : sql`1=1`);
    const result = [];
    for (const u of usersWithRoles) {
      const userRolesList = await storage.getUserRoles(u.id);
      result.push({ ...u, roles: userRolesList.map(ur => ur.role) });
    }
    return result;
  },
  async assignRole(userId: number, roleId: number, assignedBy?: number) {
    const existing = await db.select().from(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, roleId))).limit(1);
    if (!existing.length) await db.insert(userRoles).values({ userId, roleId, assignedBy: assignedBy || null } as any);
  },
  async removeRole(userId: number, roleId: number) {
    await db.delete(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, roleId)));
  },

  // ── ROUTES ────────────────────────────────────────────────────────────────

  async getAllRoutes() {
    const routes = await db.select().from(routeTables).where(eq(routeTables.isActive, true)).orderBy(routeTables.orderIndex);
    const children = await db.select().from(routeChildren).where(eq(routeChildren.isActive, true)).orderBy(routeChildren.orderIndex);
    return routes.map(r => ({ ...r, children: children.filter(c => c.routeTableId === r.id) }));
  },
  async getRoutesForUser(userId: number) {
    const userRolesList = await storage.getUserRoles(userId);
    const roleIds = userRolesList.map(ur => ur.role.id);
    if (!roleIds.length) return [];

    const allowedRoutePerms = await db.select().from(roleRoutePermissions)
      .where(and(inArray(roleRoutePermissions.roleId, roleIds), eq(roleRoutePermissions.canAccess, true)));
    const allowedRouteIds = Array.from(new Set(allowedRoutePerms.map(p => p.routeTableId).filter(Boolean))) as number[];

    const allowedChildPerms = await db.select().from(roleChildRoutePermissions)
      .where(and(inArray(roleChildRoutePermissions.roleId, roleIds), eq(roleChildRoutePermissions.canAccess, true)));
    const allowedChildIds = Array.from(new Set(allowedChildPerms.map(p => p.routeChildId).filter(Boolean))) as number[];

    if (!allowedRouteIds.length) return [];

    const allRoutes = await db.select().from(routeTables)
      .where(and(eq(routeTables.isActive, true), inArray(routeTables.id, allowedRouteIds)))
      .orderBy(routeTables.orderIndex);

    const allChildren = allowedChildIds.length > 0
      ? await db.select().from(routeChildren)
          .where(and(eq(routeChildren.isActive, true), inArray(routeChildren.id, allowedChildIds)))
          .orderBy(routeChildren.orderIndex)
      : [];

    return allRoutes.map(r => ({
      ...r,
      children: allChildren.filter(c => c.routeTableId === r.id),
    }));
  },
  async getRoutePermissionsForRoute(routeTableId: number) {
    return db.select({ permission: roleRoutePermissions, role: roles })
      .from(roleRoutePermissions)
      .innerJoin(roles, eq(roleRoutePermissions.roleId, roles.id))
      .where(eq(roleRoutePermissions.routeTableId, routeTableId));
  },
  async updateRoutePermissions(routeTableId: number, updates: { roleId: number; canAccess: boolean }[]) {
    for (const upd of updates) {
      const existing = await db.select().from(roleRoutePermissions)
        .where(and(eq(roleRoutePermissions.roleId, upd.roleId), eq(roleRoutePermissions.routeTableId, routeTableId))).limit(1);
      if (existing.length) {
        await db.update(roleRoutePermissions).set({ canAccess: upd.canAccess, updatedAt: new Date() } as any)
          .where(eq(roleRoutePermissions.id, existing[0].id));
      } else {
        await db.insert(roleRoutePermissions).values({ roleId: upd.roleId, routeTableId, canAccess: upd.canAccess } as any);
      }
    }
  },
  async updateChildRoutePermissions(childId: number, updates: { roleId: number; canAccess: boolean }[]) {
    for (const upd of updates) {
      const existing = await db.select().from(roleChildRoutePermissions)
        .where(and(eq(roleChildRoutePermissions.roleId, upd.roleId), eq(roleChildRoutePermissions.routeChildId, childId))).limit(1);
      if (existing.length) {
        await db.update(roleChildRoutePermissions).set({ canAccess: upd.canAccess, updatedAt: new Date() } as any)
          .where(eq(roleChildRoutePermissions.id, existing[0].id));
      } else {
        await db.insert(roleChildRoutePermissions).values({ roleId: upd.roleId, routeChildId: childId, canAccess: upd.canAccess } as any);
      }
    }
  },
  async validateRoute(userId: number, path: string) {
    const userRoutes = await storage.getRoutesForUser(userId);
    for (const route of userRoutes) {
      if (route.path === path) return true;
      for (const child of route.children) {
        if (child.path === path) return true;
        if (child.pathPattern) {
          try {
            if (new RegExp(child.pathPattern).test(path)) return true;
          } catch { }
        }
      }
    }
    return false;
  },

  // ── EMPLOYEES ─────────────────────────────────────────────────────────────

  async getEmployees(filters?: { status?: string; departmentId?: number; search?: string; page?: number; limit?: number }) {
    const page = filters?.page || 1;
    const limit = filters?.limit || 50;
    const offset = (page - 1) * limit;
    let query = db.select({
      employee: employees,
      department: departments,
      designation: designations,
    })
      .from(employees)
      .leftJoin(departments, eq(employees.departmentId, departments.id))
      .leftJoin(designations, eq(employees.designationId, designations.id))
      .where(isNull(employees.deletedAt))
      .orderBy(employees.empId)
      .limit(limit)
      .offset(offset);

    const results = await query;
    return results.map(r => ({
      ...r.employee,
      department: r.department,
      designation: r.designation,
      departmentName: r.department?.name ?? null,
      designationTitle: r.designation?.title ?? null,
    }));
  },
  async getEmployeeCount() {
    const [result] = await db.select({ count: count() }).from(employees).where(isNull(employees.deletedAt));
    return result?.count || 0;
  },
  async getEmployeeById(id: number) {
    const [result] = await db.select({
      employee: employees,
      department: departments,
      designation: designations,
    })
      .from(employees)
      .leftJoin(departments, eq(employees.departmentId, departments.id))
      .leftJoin(designations, eq(employees.designationId, designations.id))
      .where(and(eq(employees.id, id), isNull(employees.deletedAt)))
      .limit(1);
    if (!result) return null;
    const manager = result.employee.managerId
      ? (await db.select().from(employees).where(eq(employees.id, result.employee.managerId)).limit(1))[0]
      : null;
    return {
      ...result.employee,
      department: result.department,
      designation: result.designation,
      manager,
      departmentName: result.department?.name ?? null,
      designationTitle: result.designation?.title ?? null,
      managerName: manager ? `${manager.firstName} ${manager.lastName}` : null,
    };
  },
  async getEmployeeByEmail(email: string) {
    const [emp] = await db.select().from(employees).where(eq(employees.email, email)).limit(1);
    return emp;
  },
  async searchEmployees(q: string, limit = 10) {
    return db.select({
      id: employees.id, empId: employees.empId,
      firstName: employees.firstName, lastName: employees.lastName,
      email: employees.email,
      department: departments.name,
      designation: designations.title,
    })
      .from(employees)
      .leftJoin(departments, eq(employees.departmentId, departments.id))
      .leftJoin(designations, eq(employees.designationId, designations.id))
      .where(and(
        isNull(employees.deletedAt),
        or(
          like(employees.firstName, `%${q}%`),
          like(employees.lastName, `%${q}%`),
          like(employees.email, `%${q}%`),
          like(employees.empId, `%${q}%`),
        )
      ))
      .limit(limit);
  },
  async createEmployee(data: InsertEmployee) {
    const [emp] = await db.insert(employees).values(data as any).returning();
    return emp;
  },
  async updateEmployee(id: number, data: Partial<InsertEmployee>) {
    const [emp] = await db.update(employees).set({ ...data as any, updatedAt: new Date() }).where(eq(employees.id, id)).returning();
    return emp;
  },
  async softDeleteEmployee(id: number) {
    const [emp] = await db.update(employees).set({ deletedAt: new Date(), status: "exited", updatedAt: new Date() }).where(eq(employees.id, id)).returning();
    return emp;
  },
  async getNextEmpId() {
    const [result] = await db.select({ empId: employees.empId }).from(employees).orderBy(desc(employees.id)).limit(1);
    if (!result) return "EMP-0001";
    const num = parseInt(result.empId.replace("EMP-", "")) + 1;
    return `EMP-${String(num).padStart(4, "0")}`;
  },

  // ── DEPARTMENTS ───────────────────────────────────────────────────────────

  async getDepartments() {
    return db.select().from(departments).where(eq(departments.isActive, true)).orderBy(departments.name);
  },
  async getDepartmentById(id: number) {
    const [d] = await db.select().from(departments).where(eq(departments.id, id)).limit(1);
    return d;
  },
  async createDepartment(data: InsertDepartment) {
    const [d] = await db.insert(departments).values(data as any).returning();
    return d;
  },
  async updateDepartment(id: number, data: Partial<InsertDepartment>) {
    const [d] = await db.update(departments).set(data as any).where(eq(departments.id, id)).returning();
    return d;
  },
  async deleteDepartment(id: number) {
    await db.update(departments).set({ isActive: false }).where(eq(departments.id, id));
  },

  // ── DESIGNATIONS ──────────────────────────────────────────────────────────

  async getDesignations(departmentId?: number) {
    if (departmentId) return db.select().from(designations).where(and(eq(designations.departmentId, departmentId), eq(designations.isActive, true)));
    return db.select().from(designations).where(eq(designations.isActive, true)).orderBy(designations.title);
  },
  async createDesignation(data: InsertDesignation) {
    const [d] = await db.insert(designations).values(data as any).returning();
    return d;
  },
  async updateDesignation(id: number, data: Partial<InsertDesignation>) {
    const [d] = await db.update(designations).set(data as any).where(eq(designations.id, id)).returning();
    return d;
  },

  // ── ATTENDANCE ────────────────────────────────────────────────────────────

  async getTodayAttendance(companyId?: number) {
    const today = new Date().toISOString().split("T")[0];
    return db.select({
      attendance: attendanceRecords,
      employee: { id: employees.id, firstName: employees.firstName, lastName: employees.lastName, empId: employees.empId, departmentId: employees.departmentId },
    })
      .from(attendanceRecords)
      .innerJoin(employees, eq(attendanceRecords.employeeId, employees.id))
      .where(eq(attendanceRecords.date, today))
      .orderBy(desc(attendanceRecords.checkIn));
  },
  async getAttendanceByEmployee(employeeId: number, startDate?: string, endDate?: string) {
    const conditions = [eq(attendanceRecords.employeeId, employeeId)];
    if (startDate) conditions.push(gte(attendanceRecords.date, startDate));
    if (endDate) conditions.push(lte(attendanceRecords.date, endDate));
    return db.select().from(attendanceRecords).where(and(...conditions)).orderBy(desc(attendanceRecords.date));
  },
  async checkIn(employeeId: number, notes?: string, location?: object) {
    const today = new Date().toISOString().split("T")[0];
    const existing = await db.select().from(attendanceRecords).where(and(eq(attendanceRecords.employeeId, employeeId), eq(attendanceRecords.date, today))).limit(1);
    if (existing.length) {
      const [updated] = await db.update(attendanceRecords).set({ checkIn: new Date(), status: "present", notes: notes || null, location: location as any || null }).where(eq(attendanceRecords.id, existing[0].id)).returning();
      return updated;
    }
    const [rec] = await db.insert(attendanceRecords).values({ employeeId, date: today, checkIn: new Date(), status: "present", notes: notes || null, location: location as any || null, isManual: false, source: "app" } as any).returning();
    return rec;
  },
  async checkOut(employeeId: number) {
    const today = new Date().toISOString().split("T")[0];
    const [rec] = await db.select().from(attendanceRecords).where(and(eq(attendanceRecords.employeeId, employeeId), eq(attendanceRecords.date, today))).limit(1);
    // FIX #6: Explicit null guard before arithmetic — rec.checkIn type is optional
    if (!rec || !rec.checkIn) return null;
    const checkOut = new Date();
    const checkInDate = new Date(rec.checkIn); // FIX #6: coerce to Date to handle string/Date union
    const hours = (checkOut.getTime() - checkInDate.getTime()) / 3600000;
    const [updated] = await db.update(attendanceRecords).set({ checkOut, workingHours: hours.toFixed(2) as any }).where(eq(attendanceRecords.id, rec.id)).returning();
    return updated;
  },
  async createAttendance(data: InsertAttendance) {
    const [rec] = await db.insert(attendanceRecords).values(data as any).returning();
    return rec;
  },
  async updateAttendance(id: number, data: Partial<InsertAttendance>) {
    const [rec] = await db.update(attendanceRecords).set(data as any).where(eq(attendanceRecords.id, id)).returning();
    return rec;
  },
  async getHolidays(year?: number) {
    const currentYear = year || new Date().getFullYear();
    const startDate = `${currentYear}-01-01`;
    const endDate = `${currentYear}-12-31`;
    return db.select().from(holidays).where(and(gte(holidays.date, startDate), lte(holidays.date, endDate))).orderBy(holidays.date);
  },

  // ── LEAVE ─────────────────────────────────────────────────────────────────

  async getLeaveTypes() {
    return db.select().from(leaveTypes).where(eq(leaveTypes.isActive, true)).orderBy(leaveTypes.name);
  },
  async getLeaveTypeById(id: number) {
    const [lt] = await db.select().from(leaveTypes).where(eq(leaveTypes.id, id)).limit(1);
    return lt;
  },
  async createLeaveType(data: InsertLeaveType) {
    const [lt] = await db.insert(leaveTypes).values(data as any).returning();
    return lt;
  },
  async updateLeaveType(id: number, data: Partial<InsertLeaveType>) {
    const [lt] = await db.update(leaveTypes).set(data as any).where(eq(leaveTypes.id, id)).returning();
    return lt;
  },
  async deleteLeaveType(id: number) {
    await db.update(leaveTypes).set({ isActive: false }).where(eq(leaveTypes.id, id));
  },
  async getLeaveBalances(employeeId: number, year?: number) {
    const currentYear = year || new Date().getFullYear();
    return db.select({
      balance: leaveBalances,
      type: leaveTypes,
    })
      .from(leaveBalances)
      .innerJoin(leaveTypes, eq(leaveBalances.leaveTypeId, leaveTypes.id))
      .where(and(eq(leaveBalances.employeeId, employeeId), eq(leaveBalances.year, currentYear)));
  },
  async getLeaveRequests(filters?: { employeeId?: number; status?: string; page?: number; limit?: number }) {
    const page = filters?.page || 1;
    const lim = filters?.limit || 50;
    const offset = (page - 1) * lim;
    const conditions: any[] = [];
    if (filters?.employeeId) conditions.push(eq(leaveRequests.employeeId, filters.employeeId));
    if (filters?.status) conditions.push(eq(leaveRequests.status, filters.status));

    return db.select({
      request: leaveRequests,
      employee: { id: employees.id, firstName: employees.firstName, lastName: employees.lastName, empId: employees.empId },
      leaveType: leaveTypes,
    })
      .from(leaveRequests)
      .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
      .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
      .where(conditions.length ? and(...conditions) : sql`1=1`)
      .orderBy(desc(leaveRequests.createdAt))
      .limit(lim)
      .offset(offset);
  },
  async getPendingLeaveCount() {
    const [result] = await db.select({ count: count() }).from(leaveRequests).where(eq(leaveRequests.status, "pending"));
    return result?.count || 0;
  },
  async createLeaveRequest(data: InsertLeaveRequest) {
    const [req] = await db.insert(leaveRequests).values(data as any).returning();
    return req;
  },
  async updateLeaveRequest(id: number, data: Partial<InsertLeaveRequest>) {
    const [req] = await db.update(leaveRequests).set({ ...data as any, updatedAt: new Date() }).where(eq(leaveRequests.id, id)).returning();
    return req;
  },
  async approveLeave(id: number, approverId: number, remarks?: string) {
    return storage.updateLeaveRequest(id, { status: "approved", approvedAt: new Date(), level1ApproverId: approverId, level1Status: "approved", level1At: new Date(), level1Remarks: remarks } as any);
  },
  async rejectLeave(id: number, approverId: number, reason: string) {
    return storage.updateLeaveRequest(id, { status: "rejected", rejectedAt: new Date(), rejectionReason: reason, level1ApproverId: approverId, level1Status: "rejected", level1At: new Date(), level1Remarks: reason } as any);
  },

  // ── SALARY COMPONENTS ─────────────────────────────────────────────────────

  async getSalaryComponents() {
    return db.select().from(salaryComponents).where(eq(salaryComponents.isActive, true)).orderBy(salaryComponents.displayOrder);
  },
  async createSalaryComponent(data: InsertSalaryComponent) {
    const [sc] = await db.insert(salaryComponents).values(data as any).returning();
    return sc;
  },
  async updateSalaryComponent(id: number, data: Partial<InsertSalaryComponent>) {
    const [sc] = await db.update(salaryComponents).set(data as any).where(eq(salaryComponents.id, id)).returning();
    return sc;
  },
  async deleteSalaryComponent(id: number) {
    await db.update(salaryComponents).set({ isActive: false }).where(eq(salaryComponents.id, id));
  },

  // ── SALARY STRUCTURES ─────────────────────────────────────────────────────

  async getSalaryStructures(employeeId?: number) {
    if (employeeId) return db.select().from(salaryStructures).where(eq(salaryStructures.employeeId, employeeId));
    return db.select().from(salaryStructures).where(eq(salaryStructures.isActive, true));
  },
  async getSalaryStructureById(id: number) {
    const [s] = await db.select().from(salaryStructures).where(eq(salaryStructures.id, id)).limit(1);
    return s;
  },
  async createSalaryStructure(data: InsertSalaryStructure) {
    const [s] = await db.insert(salaryStructures).values(data as any).returning();
    return s;
  },
  async updateSalaryStructure(id: number, data: Partial<InsertSalaryStructure>) {
    const [s] = await db.update(salaryStructures).set(data as any).where(eq(salaryStructures.id, id)).returning();
    return s;
  },

  // ── PAYROLL ───────────────────────────────────────────────────────────────

  // FIX #33: Filter payroll runs by companyId to prevent cross-company data leakage
  async getPayrollRuns(companyId?: number) {
    if (companyId) {
      return db.select().from(payrollRuns)
        .where(eq(payrollRuns.companyId, companyId))
        .orderBy(desc(payrollRuns.year), desc(payrollRuns.month));
    }
    return db.select().from(payrollRuns).orderBy(desc(payrollRuns.year), desc(payrollRuns.month));
  },
  async getPayrollRunById(id: number) {
    const [run] = await db.select().from(payrollRuns).where(eq(payrollRuns.id, id)).limit(1);
    return run;
  },
  async createPayrollRun(data: InsertPayrollRun) {
    const [run] = await db.insert(payrollRuns).values(data as any).returning();
    return run;
  },
  async updatePayrollRun(id: number, data: Partial<InsertPayrollRun>) {
    const [run] = await db.update(payrollRuns).set(data as any).where(eq(payrollRuns.id, id)).returning();
    return run;
  },
  async getPayslips(employeeId?: number, payrollRunId?: number) {
    const conditions: any[] = [];
    if (employeeId) conditions.push(eq(payslips.employeeId, employeeId));
    if (payrollRunId) conditions.push(eq(payslips.payrollRunId, payrollRunId));
    return db.select({ payslip: payslips, employee: employees })
      .from(payslips)
      .innerJoin(employees, eq(payslips.employeeId, employees.id))
      .where(conditions.length ? and(...conditions) : sql`1=1`)
      .orderBy(desc(payslips.createdAt));
  },
  async createPayslip(data: InsertPayslip) {
    const [p] = await db.insert(payslips).values(data as any).returning();
    return p;
  },
  async processPayrollRun(runId: number, processedBy: number) {
    const run = await storage.getPayrollRunById(runId);
    if (!run) return null;

    const allEmployees = await storage.getEmployees({ status: "active" });
    const allComponents = await storage.getSalaryComponents();
    const ptSlabs = await storage.getStatePtSlabs();

    let totalGross = 0, totalDeductions = 0, totalNet = 0, totalEmployerPf = 0, totalEmployerEsi = 0, totalTds = 0;
    const processedPayslips: any[] = [];
    const errors: { employeeId: number; error: string }[] = [];

    // Get all structure components in one query
    const allStructureComponents = await db.select({
      structureComponent: salaryStructureComponents,
      component: salaryComponents,
    }).from(salaryStructureComponents).innerJoin(salaryComponents, eq(salaryStructureComponents.componentId, salaryComponents.id));

    // Get all active employee salary assignments
    const allEmployeeSalaries = await db.select().from(employeeSalary).where(eq(employeeSalary.isActive as any, true));

    for (const emp of allEmployees) {
      try {
        // Get this employee's active salary assignment
        const empSalary = allEmployeeSalaries.find(es => es.employeeId === emp.id);
        if (!empSalary) {
          errors.push({ employeeId: emp.id, error: "PAY_002: No active salary structure assigned" });
          continue;
        }

        const ctcAnnual = parseFloat(empSalary.ctcAnnual?.toString() || "0");
        if (ctcAnnual === 0) {
          errors.push({ employeeId: emp.id, error: "PAY_003: CTC is zero" });
          continue;
        }

        // Build components array for this employee's structure
        const structComps = allStructureComponents
          .filter(sc => sc.structureComponent.structureId === empSalary.structureId)
          .sort((a, b) => (a.structureComponent.orderIndex || 0) - (b.structureComponent.orderIndex || 0))
          .map(sc => ({
            ...sc.component,
            value: sc.structureComponent.value || sc.component.defaultValue,
            formulaOverride: sc.structureComponent.formulaOverride,
          }));

        // Fall back to all active earning components if no structure components found
        const components = structComps.length > 0
          ? structComps
          : allComponents.filter(c => c.isActive && c.type === "earning").map(c => ({ ...c, value: c.defaultValue }));

        const declaration = await storage.getEmployeeTaxDeclaration(emp.id, `${run.year}-${run.year! + 1 <= 26 ? run.year! + 1 : run.year}`);
        const ytdData = await storage.getEmployeeYTD(emp.id, run.year!, run.month!);

        const payslip = await processEmployeePayroll({
          employee: { ...emp, ctc: ctcAnnual.toString() },
          salaryStructure: { ...empSalary, ctcAnnual },
          components,
          month: run.month!,
          year: run.year!,
          workingDays: run.workingDays || 26,
          lopDays: 0,
          ytdData,
          taxDeclaration: declaration,
          ptSlabs,
        });

        totalGross += payslip.grossSalary;
        totalDeductions += payslip.totalDeductions;
        totalNet += payslip.netSalary;
        totalEmployerPf += payslip.employerContributions.PF?.amount || 0;
        totalEmployerEsi += payslip.employerContributions.ESI?.amount || 0;
        totalTds += payslip.tdsAmount;

        processedPayslips.push({
          employeeId: emp.id,
          payrollRunId: runId,
          month: run.month,
          year: run.year,
          workingDays: run.workingDays || 26,
          paidDays: payslip.paidDays.toString(),
          lopDays: "0",
          presentDays: payslip.paidDays.toString(),
          grossSalary: payslip.grossSalary.toFixed(2),
          totalDeductions: payslip.totalDeductions.toFixed(2),
          netSalary: payslip.netSalary.toFixed(2),
          totalEmployerCost: payslip.totalEmployerCost.toFixed(2),
          tdsAmount: payslip.tdsAmount.toFixed(2),
          tdsThisMonth: payslip.tdsAmount.toFixed(2),
          taxRegime: payslip.taxRegime,
          annualTaxableIncome: payslip.annualTaxableIncome?.toFixed(2) || "0",
          annualTaxLiability: payslip.annualTaxLiability?.toFixed(2) || "0",
          arrearAmount: "0",
          bonusAmount: "0",
          reimbursementAmount: "0",
          ytdGross: ytdData.gross,
          ytdTds: ytdData.tds,
          ytdPfEmployee: ytdData.pfEmployee,
          earnings: payslip.earnings,
          deductions: payslip.deductions,
          employerContributions: payslip.employerContributions,
          status: "finalized",
        });
      } catch (err: any) {
        errors.push({ employeeId: emp.id, error: err.message });
      }
    }

    if (processedPayslips.length) {
      // FIX #5: Wrap delete+insert in a DB transaction to prevent race condition / data loss
      await db.transaction(async (tx) => {
        await tx.delete(payslips).where(eq(payslips.payrollRunId, runId));
        await tx.insert(payslips).values(processedPayslips as any);
      });
    }

    return storage.updatePayrollRun(runId, {
      status: errors.length > 0 && processedPayslips.length === 0 ? "processed" : "processed",
      processedAt: new Date() as any,
      processedBy,
      totalEmployees: processedPayslips.length,
      totalGross: totalGross.toFixed(2) as any,
      totalDeductions: totalDeductions.toFixed(2) as any,
      totalNet: totalNet.toFixed(2) as any,
      totalTds: totalTds.toFixed(2) as any,
      totalEmployerPf: totalEmployerPf.toFixed(2) as any,
      totalEmployerEsi: totalEmployerEsi.toFixed(2) as any,
      totalCostToCompany: (totalGross + totalEmployerPf + totalEmployerEsi).toFixed(2) as any,
      totalEmployerContributions: (totalEmployerPf + totalEmployerEsi).toFixed(2) as any,
      notes: errors.length > 0 ? `Processed with ${errors.length} errors` : undefined,
    } as any);
  },

  async getEmployeeYTD(employeeId: number, year: number, month: number) {
    const financialYearStart = month >= 4 ? year : year - 1;
    const result = await db.select({
      gross: sum(payslips.grossSalary),
      tds: sum(payslips.tdsAmount),
      pfEmployee: sql`sum((deductions->'PF'->>'amount')::decimal)`,
      pt: sql`sum((deductions->'PT'->>'amount')::decimal)`,
    }).from(payslips)
      .where(and(
        eq(payslips.employeeId, employeeId),
        eq(payslips.status, 'approved'),
        or(
          and(eq(payslips.year, financialYearStart), gte(payslips.month, 4)),
          and(eq(payslips.year, financialYearStart + 1), lte(payslips.month, 3))
        )
      ));

    const row = result[0];
    return {
      gross: row?.gross || "0",
      tds: row?.tds || "0",
      pfEmployee: row?.pfEmployee || "0",
      pt: row?.pt || "0"
    };
  },

  // ── PERFORMANCE ───────────────────────────────────────────────────────────

  // FIX #33: Filter review cycles by companyId to prevent cross-company data leakage
  async getReviewCycles(companyId?: number) {
    if (companyId) {
      return db.select().from(reviewCycles)
        .where(eq(reviewCycles.companyId, companyId))
        .orderBy(desc(reviewCycles.year));
    }
    return db.select().from(reviewCycles).orderBy(desc(reviewCycles.year));
  },
  async createReviewCycle(data: InsertReviewCycle) {
    const [rc] = await db.insert(reviewCycles).values(data as any).returning();
    return rc;
  },
  async updateReviewCycle(id: number, data: Partial<InsertReviewCycle>) {
    const [rc] = await db.update(reviewCycles).set(data as any).where(eq(reviewCycles.id, id)).returning();
    return rc;
  },
  async getGoals(employeeId?: number, cycleId?: number) {
    const conditions: any[] = [];
    if (employeeId) conditions.push(eq(goals.employeeId, employeeId));
    if (cycleId) conditions.push(eq(goals.reviewCycleId, cycleId));
    return db.select({ goal: goals, employee: employees })
      .from(goals)
      .innerJoin(employees, eq(goals.employeeId, employees.id))
      .where(conditions.length ? and(...conditions) : sql`1=1`)
      .orderBy(desc(goals.createdAt));
  },
  async createGoal(data: InsertGoal) {
    const [g] = await db.insert(goals).values(data as any).returning();
    return g;
  },
  async updateGoal(id: number, data: Partial<InsertGoal>) {
    const [g] = await db.update(goals).set({ ...data as any, updatedAt: new Date() }).where(eq(goals.id, id)).returning();
    return g;
  },
  async deleteGoal(id: number) {
    await db.delete(goals).where(eq(goals.id, id));
  },
  async getReviews(employeeId?: number, cycleId?: number) {
    const conditions: any[] = [];
    if (employeeId) conditions.push(eq(reviews.employeeId, employeeId));
    if (cycleId) conditions.push(eq(reviews.reviewCycleId, cycleId));
    return db.select({ review: reviews, employee: employees })
      .from(reviews)
      .innerJoin(employees, eq(reviews.employeeId, employees.id))
      .where(conditions.length ? and(...conditions) : sql`1=1`)
      .orderBy(desc(reviews.createdAt));
  },
  async createReview(data: InsertReview) {
    const [r] = await db.insert(reviews).values(data as any).returning();
    return r;
  },
  async updateReview(id: number, data: Partial<InsertReview>) {
    const [r] = await db.update(reviews).set({ ...data as any, updatedAt: new Date() }).where(eq(reviews.id, id)).returning();
    return r;
  },

  // ── RECRUITMENT ───────────────────────────────────────────────────────────

  async getJobs(filters?: { status?: string; companyId?: number }) {
    const conditions: any[] = [];
    if (filters?.status) conditions.push(eq(jobs.status, filters.status));
    if (filters?.companyId) conditions.push(eq(jobs.companyId, filters.companyId));
    return db.select({ job: jobs, department: departments })
      .from(jobs)
      .leftJoin(departments, eq(jobs.departmentId, departments.id))
      .where(conditions.length ? and(...conditions) : sql`1=1`)
      .orderBy(desc(jobs.createdAt));
  },
  async getJobById(id: number) {
    const [result] = await db.select({ job: jobs, department: departments, designation: designations })
      .from(jobs)
      .leftJoin(departments, eq(jobs.departmentId, departments.id))
      .leftJoin(designations, eq(jobs.designationId, designations.id))
      .where(eq(jobs.id, id)).limit(1);
    return result ? { ...result.job, department: result.department, designation: result.designation } : null;
  },
  async getJobBySlug(slug: string) {
    const [result] = await db.select({ job: jobs, department: departments })
      .from(jobs).leftJoin(departments, eq(jobs.departmentId, departments.id))
      .where(and(eq(jobs.slug as any, slug), eq(jobs.status, "open"))).limit(1);
    return result ? { ...result.job, department: result.department } : null;
  },
  async createJob(data: InsertJob) {
    const [j] = await db.insert(jobs).values(data as any).returning();
    return j;
  },
  async updateJob(id: number, data: Partial<InsertJob>) {
    const [j] = await db.update(jobs).set({ ...data as any, updatedAt: new Date() }).where(eq(jobs.id, id)).returning();
    return j;
  },
  async deleteJob(id: number) {
    await db.delete(jobs).where(eq(jobs.id, id));
  },
  async getCandidates(filters?: { jobId?: number; status?: string; search?: string; page?: number; limit?: number }) {
    const page = filters?.page || 1;
    const lim = filters?.limit || 50;
    const offset = (page - 1) * lim;
    const conditions: any[] = [];
    if (filters?.jobId) conditions.push(eq(candidates.jobId, filters.jobId));
    if (filters?.status) conditions.push(eq(candidates.status, filters.status));
    if (filters?.search) conditions.push(or(like(candidates.firstName, `%${filters.search}%`), like(candidates.lastName, `%${filters.search}%`), like(candidates.email, `%${filters.search}%`)));
    return db.select({ candidate: candidates, job: jobs })
      .from(candidates)
      .leftJoin(jobs, eq(candidates.jobId, jobs.id))
      .where(conditions.length ? and(...conditions) : sql`1=1`)
      .orderBy(desc(candidates.createdAt))
      .limit(lim).offset(offset);
  },
  async searchCandidates(q: string, limit = 5) {
    return db.select({ id: candidates.id, firstName: candidates.firstName, lastName: candidates.lastName, email: candidates.email, currentStage: candidates.currentStage, jobTitle: jobs.title })
      .from(candidates)
      .leftJoin(jobs, eq(candidates.jobId, jobs.id))
      .where(or(like(candidates.firstName, `%${q}%`), like(candidates.lastName, `%${q}%`), like(candidates.email, `%${q}%`)))
      .limit(limit);
  },
  async getCandidateById(id: number) {
    const [result] = await db.select({ candidate: candidates, job: jobs })
      .from(candidates).leftJoin(jobs, eq(candidates.jobId, jobs.id))
      .where(eq(candidates.id, id)).limit(1);
    return result ? { ...result.candidate, job: result.job } : null;
  },
  async createCandidate(data: InsertCandidate) {
    const [c] = await db.insert(candidates).values(data as any).returning();
    return c;
  },
  async updateCandidate(id: number, data: Partial<InsertCandidate>) {
    const [c] = await db.update(candidates).set({ ...data as any, updatedAt: new Date() }).where(eq(candidates.id, id)).returning();
    return c;
  },
  async moveCandidateStage(candidateId: number, toStage: string, movedBy?: number, notes?: string) {
    const [cand] = await db.select().from(candidates).where(eq(candidates.id, candidateId)).limit(1);
    if (!cand) return null;
    await db.insert(candidateStageHistory).values({ candidateId, jobId: cand.jobId, fromStage: cand.currentStage, toStage, movedBy: movedBy || null, notes: notes || null } as any);
    return storage.updateCandidate(candidateId, { currentStage: toStage } as any);
  },
  async getPendingRecruitmentCount() {
    const [result] = await db.select({ count: count() }).from(candidates).where(and(eq(candidates.status, "active"), ne(candidates.currentStage, "hired"), ne(candidates.currentStage, "rejected")));
    return result?.count || 0;
  },
  async getInterviews(candidateId?: number, jobId?: number) {
    const conditions: any[] = [];
    if (candidateId) conditions.push(eq(interviews.candidateId, candidateId));
    if (jobId) conditions.push(eq(interviews.jobId, jobId));
    return db.select().from(interviews).where(conditions.length ? and(...conditions) : sql`1=1`).orderBy(desc(interviews.scheduledAt));
  },
  async createInterview(data: InsertInterview) {
    const [i] = await db.insert(interviews).values(data as any).returning();
    return i;
  },
  async updateInterview(id: number, data: Partial<InsertInterview>) {
    const [i] = await db.update(interviews).set(data as any).where(eq(interviews.id, id)).returning();
    return i;
  },
  async getOffers(candidateId?: number) {
    const conditions = candidateId ? [eq(offers.candidateId, candidateId)] : [];
    return db.select().from(offers).where(conditions.length ? and(...conditions) : sql`1=1`).orderBy(desc(offers.createdAt));
  },
  async createOffer(data: InsertOffer) {
    const [o] = await db.insert(offers).values(data as any).returning();
    return o;
  },
  async updateOffer(id: number, data: Partial<InsertOffer>) {
    const [o] = await db.update(offers).set({ ...data as any, updatedAt: new Date() }).where(eq(offers.id, id)).returning();
    return o;
  },

  // ── CAREERS ───────────────────────────────────────────────────────────────

  async getCareerPageSettings(companyId: number) {
    const [s] = await db.select().from(careerPageSettings).where(eq(careerPageSettings.companyId, companyId)).limit(1);
    return s;
  },
  async upsertCareerPageSettings(companyId: number, data: any) {
    const existing = await storage.getCareerPageSettings(companyId);
    if (existing) {
      const [s] = await db.update(careerPageSettings).set({ ...data, updatedAt: new Date() }).where(eq(careerPageSettings.id, existing.id)).returning();
      return s;
    }
    const [s] = await db.insert(careerPageSettings).values({ companyId, ...data } as any).returning();
    return s;
  },

  // ── IMPORT/EXPORT ─────────────────────────────────────────────────────────

  async getImportTemplates(module?: string) {
    if (module) return db.select().from(importTemplates).where(eq(importTemplates.module, module));
    return db.select().from(importTemplates).orderBy(importTemplates.name);
  },
  async createImportTemplate(data: InsertImportTemplate) {
    const [t] = await db.insert(importTemplates).values(data as any).returning();
    return t;
  },
  async getImportJobs() {
    return db.select().from(importJobs).orderBy(desc(importJobs.createdAt)).limit(100);
  },
  async createImportJob(data: InsertImportJob) {
    const [j] = await db.insert(importJobs).values(data as any).returning();
    return j;
  },
  async updateImportJob(id: number, data: any) {
    const [j] = await db.update(importJobs).set(data).where(eq(importJobs.id, id)).returning();
    return j;
  },

  // ── EMAIL TEMPLATES ───────────────────────────────────────────────────────

  async getEmailTemplates() {
    return db.select().from(emailTemplates).where(eq(emailTemplates.isActive, true)).orderBy(emailTemplates.name);
  },
  async getEmailTemplateById(id: number) {
    const [t] = await db.select().from(emailTemplates).where(eq(emailTemplates.id, id)).limit(1);
    return t;
  },
  async getEmailTemplateBySlug(slug: string) {
    const [t] = await db.select().from(emailTemplates).where(eq(emailTemplates.slug, slug)).limit(1);
    return t;
  },
  async createEmailTemplate(data: InsertEmailTemplate) {
    const [t] = await db.insert(emailTemplates).values(data as any).returning();
    return t;
  },
  async updateEmailTemplate(id: number, data: Partial<InsertEmailTemplate>) {
    const [t] = await db.update(emailTemplates).set({ ...data as any, updatedAt: new Date() }).where(eq(emailTemplates.id, id)).returning();
    return t;
  },
  async deleteEmailTemplate(id: number) {
    await db.update(emailTemplates).set({ isActive: false }).where(and(eq(emailTemplates.id, id), eq(emailTemplates.isSystemTemplate, false)));
  },
  async getEmailLogs(opts: { status?: string; search?: string; startDate?: string; endDate?: string; limit?: number; templateId?: number } = {}) {
    const conditions: any[] = [];
    if (opts.status && opts.status !== "all") conditions.push(eq(emailLogs.status, opts.status));
    if (opts.templateId) conditions.push(eq(emailLogs.templateId, opts.templateId));
    if (opts.startDate) conditions.push(gte(emailLogs.createdAt, new Date(opts.startDate)));
    if (opts.endDate) {
      const end = new Date(opts.endDate);
      end.setHours(23, 59, 59, 999);
      conditions.push(lte(emailLogs.createdAt, end));
    }
    if (opts.search) {
      conditions.push(
        or(
          like(emailLogs.toEmail, `%${opts.search}%`),
          like(emailLogs.subject, `%${opts.search}%`)
        )
      );
    }
    const query = db.select().from(emailLogs);
    const results = conditions.length > 0
      ? await query.where(and(...conditions)).orderBy(desc(emailLogs.createdAt)).limit(opts.limit ?? 200)
      : await query.orderBy(desc(emailLogs.createdAt)).limit(opts.limit ?? 200);
    return results;
  },
  async getEmailLogById(id: number) {
    const [log] = await db.select().from(emailLogs).where(eq(emailLogs.id, id)).limit(1);
    return log;
  },
  async deleteEmailLog(id: number) {
    await db.delete(emailLogs).where(eq(emailLogs.id, id));
  },

  // ── DOCUMENTS ────────────────────────────────────────────────────────────

  async getDocuments(employeeId?: number) {
    if (employeeId) return db.select().from(documents).where(eq(documents.employeeId, employeeId)).orderBy(desc(documents.uploadedAt));
    return db.select().from(documents).orderBy(desc(documents.uploadedAt));
  },
  async createDocument(data: InsertDocument) {
    const [d] = await db.insert(documents).values(data as any).returning();
    return d;
  },
  async updateDocument(id: number, data: Partial<InsertDocument>) {
    const [d] = await db.update(documents).set(data as any).where(eq(documents.id, id)).returning();
    return d;
  },

  // ── NOTIFICATIONS ─────────────────────────────────────────────────────────

  async getNotifications(userId: number, limit = 20) {
    return db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(limit);
  },
  async getUnreadCount(userId: number) {
    const [result] = await db.select({ count: count() }).from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return result?.count || 0;
  },
  async markNotificationsRead(userId: number, ids?: number[]) {
    if (ids?.length) {
      await db.update(notifications).set({ isRead: true, readAt: new Date() } as any).where(and(eq(notifications.userId, userId), inArray(notifications.id, ids)));
    } else {
      await db.update(notifications).set({ isRead: true, readAt: new Date() } as any).where(eq(notifications.userId, userId));
    }
  },
  async createNotification(data: InsertNotification) {
    const [n] = await db.insert(notifications).values(data as any).returning();
    return n;
  },

  // ── AUDIT LOGS ────────────────────────────────────────────────────────────

  async getAuditLogs(filters?: { module?: string; userId?: number; recordId?: number; limit?: number }) {
    const conditions: any[] = [];
    if (filters?.module) conditions.push(eq(auditLogs.module, filters.module));
    if (filters?.userId) conditions.push(eq(auditLogs.userId, filters.userId));
    if (filters?.recordId) conditions.push(eq(auditLogs.recordId, filters.recordId));
    return db.select({ log: auditLogs, user: users })
      .from(auditLogs).leftJoin(users, eq(auditLogs.userId, users.id))
      .where(conditions.length ? and(...conditions) : sql`1=1`)
      .orderBy(desc(auditLogs.createdAt))
      .limit(filters?.limit || 100);
  },
  async createAuditLog(data: InsertAuditLog) {
    const [log] = await db.insert(auditLogs).values(data as any).returning();
    return log;
  },

  // ── ANALYTICS ─────────────────────────────────────────────────────────────

  async getDashboardStats() {
    const today = new Date().toISOString().split("T")[0];
    const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0];

    const [empCount] = await db.select({ count: count() }).from(employees).where(and(isNull(employees.deletedAt), ne(employees.status, "exited")));
    const [activeCount] = await db.select({ count: count() }).from(employees).where(and(isNull(employees.deletedAt), eq(employees.status, "active")));
    const [pendingLeave] = await db.select({ count: count() }).from(leaveRequests).where(eq(leaveRequests.status, "pending"));
    const [openJobs] = await db.select({ count: count() }).from(jobs).where(eq(jobs.status, "open"));
    const [totalCandidates] = await db.select({ count: count() }).from(candidates).where(eq(candidates.status, "active"));
    const [todayPresent] = await db.select({ count: count() }).from(attendanceRecords).where(and(eq(attendanceRecords.date, today), eq(attendanceRecords.status, "present")));
    const [onLeaveToday] = await db.select({ count: count() }).from(attendanceRecords).where(and(eq(attendanceRecords.date, today), eq(attendanceRecords.status, "on_leave")));
    const [latestPayroll] = await db.select({ totalNet: payrollRuns.totalNet, month: payrollRuns.month, year: payrollRuns.year }).from(payrollRuns).orderBy(desc(payrollRuns.year), desc(payrollRuns.month)).limit(1);
    const [pendingReviews] = await db.select({ count: count() }).from(reviews).where(eq(reviews.status, "pending"));
    const [exitedThisMonth] = await db.select({ count: count() }).from(employees).where(and(isNull(employees.deletedAt), eq(employees.status, "exited"), gte(employees.exitDate as any, firstOfMonth)));

    // Department headcount
    const deptHeadcount = await db.select({
      name: departments.name,
      count: count(employees.id),
    }).from(employees)
      .innerJoin(departments, eq(employees.departmentId, departments.id))
      .where(and(isNull(employees.deletedAt), ne(employees.status, "exited")))
      .groupBy(departments.name);

    // Recent employees
    const recentEmps = await db.select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      joiningDate: employees.joiningDate,
      status: employees.status,
      designation: designations.title,
      department: departments.name,
    }).from(employees)
      .leftJoin(designations, eq(employees.designationId, designations.id))
      .leftJoin(departments, eq(employees.departmentId, departments.id))
      .where(isNull(employees.deletedAt))
      .orderBy(desc(employees.joiningDate))
      .limit(8);

    // Monthly payroll (last 6 months)
    const payrollHistory = await db.select({
      month: payrollRuns.month,
      year: payrollRuns.year,
      totalNet: payrollRuns.totalNet,
    }).from(payrollRuns).orderBy(desc(payrollRuns.year), desc(payrollRuns.month)).limit(6);

    const monthlyPayroll = payrollHistory.reverse().map(p => ({
      month: `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][(p.month as number) - 1]} ${p.year}`,
      amount: parseFloat(String(p.totalNet || 0)),
    }));

    // Recruitment funnel
    const stageData = await db.select({
      stage: candidates.currentStage,
      count: count(),
    }).from(candidates).where(eq(candidates.status, "active")).groupBy(candidates.currentStage);

    const stageOrder = ["applied", "screening", "interview", "offer", "hired"];
    const recruitmentFunnel = stageOrder
      .map(stage => ({ stage, count: stageData.find(s => s.stage === stage)?.count || 0 }))
      .filter(s => s.count > 0);

    return {
      totalEmployees: empCount?.count || 0,
      activeEmployees: activeCount?.count || 0,
      onLeaveToday: onLeaveToday?.count || 0,
      exitedThisMonth: exitedThisMonth?.count || 0,
      pendingLeaveRequests: pendingLeave?.count || 0,
      openJobs: openJobs?.count || 0,
      totalCandidates: totalCandidates?.count || 0,
      todayPresent: todayPresent?.count || 0,
      attendanceRate: empCount?.count ? Math.round(((todayPresent?.count || 0) / (empCount.count || 1)) * 100) : 0,
      payrollThisMonth: parseFloat(String(latestPayroll?.totalNet || 0)),
      pendingReviews: pendingReviews?.count || 0,
      departmentHeadcount: deptHeadcount.map(d => ({ name: d.name, count: d.count })),
      recentEmployees: recentEmps.map(e => ({
        id: e.id,
        firstName: e.firstName || "",
        lastName: e.lastName || "",
        designation: e.designation || "—",
        department: e.department || "—",
        joiningDate: e.joiningDate || "",
        status: e.status || "active",
      })),
      monthlyPayroll,
      leaveUtilization: [],
      recruitmentFunnel,
      lastPayroll: latestPayroll || null,
    };
  },

  // ── ONBOARDING ────────────────────────────────────────────────────────────

  async getOnboardingTasks() {
    return db.select().from(onboardingTasks).where(eq(onboardingTasks.isActive, true)).orderBy(onboardingTasks.orderIndex);
  },
  async getEmployeeOnboarding(employeeId: number) {
    return db.select({ onboarding: employeeOnboarding, task: onboardingTasks })
      .from(employeeOnboarding).innerJoin(onboardingTasks, eq(employeeOnboarding.taskId, onboardingTasks.id))
      .where(eq(employeeOnboarding.employeeId, employeeId));
  },

  // ── OFFBOARDING ───────────────────────────────────────────────────────────

  async getExitRecords() {
    return db.select({ exit: exitRecords, employee: employees })
      .from(exitRecords).innerJoin(employees, eq(exitRecords.employeeId, employees.id))
      .orderBy(desc(exitRecords.createdAt));
  },
  async getExitRecordById(id: number) {
    const [result] = await db.select({ exit: exitRecords, employee: employees })
      .from(exitRecords).innerJoin(employees, eq(exitRecords.employeeId, employees.id))
      .where(eq(exitRecords.id, id)).limit(1);
    return result;
  },
  async createExitRecord(data: InsertExitRecord) {
    const [r] = await db.insert(exitRecords).values(data as any).returning();
    return r;
  },
  async updateExitRecord(id: number, data: Partial<InsertExitRecord>) {
    const [r] = await db.update(exitRecords).set({ ...data as any, updatedAt: new Date() }).where(eq(exitRecords.id, id)).returning();
    return r;
  },

  // ── SYSTEM SETTINGS ───────────────────────────────────────────────────────

  async getSystemSetting(key: string, companyId?: number) {
    const conditions: any[] = [eq(systemSettings.key, key)];
    if (companyId) conditions.push(eq(systemSettings.companyId, companyId));
    const [s] = await db.select().from(systemSettings).where(and(...conditions)).limit(1);
    return s;
  },
  async setSystemSetting(key: string, value: any, companyId?: number, updatedBy?: number) {
    const existing = await storage.getSystemSetting(key, companyId);
    if (existing) {
      await db.update(systemSettings).set({ value, updatedBy: updatedBy || null, updatedAt: new Date() }).where(eq(systemSettings.id, existing.id));
    } else {
      await db.insert(systemSettings).values({ key, value, companyId: companyId || null, updatedBy: updatedBy || null } as any);
    }
  },

  // ── AI INTEGRATIONS ───────────────────────────────────────────────────────

  async getAiIntegrations() {
    return db.select().from(aiIntegrations).orderBy(aiIntegrations.id);
  },
  async getAiIntegrationByKey(featureKey: string) {
    const [ai] = await db.select().from(aiIntegrations).where(eq(aiIntegrations.featureKey, featureKey)).limit(1);
    return ai;
  },
  async updateAiIntegration(id: number, data: Partial<{ apiKey: string; isActive: boolean; model: string; description: string }>) {
    const [ai] = await db.update(aiIntegrations).set({ ...data, updatedAt: new Date() } as any).where(eq(aiIntegrations.id, id)).returning();
    return ai;
  },

  // ── PAYROLL EXTENSIONS ────────────────────────────────────────────────────

  async getEmployeeTaxDeclaration(employeeId: number, financialYear: string) {
    const [d] = await db.select().from(employeeTaxDeclarations)
      .where(and(eq(employeeTaxDeclarations.employeeId, employeeId), eq(employeeTaxDeclarations.financialYear, financialYear)))
      .limit(1);
    return d;
  },
  async upsertTaxDeclaration(data: any) {
    const existing = await storage.getEmployeeTaxDeclaration(data.employeeId, data.financialYear);
    if (existing) {
      const [d] = await db.update(employeeTaxDeclarations).set({ ...data, updatedAt: new Date() }).where(eq(employeeTaxDeclarations.id, existing.id)).returning();
      return d;
    }
    const [d] = await db.insert(employeeTaxDeclarations).values(data).returning();
    return d;
  },
  async getEmployeeLoans(employeeId: number) {
    return db.select().from(employeeLoans).where(eq(employeeLoans.employeeId, employeeId)).orderBy(desc(employeeLoans.createdAt));
  },
  async createLoan(data: any) {
    const [l] = await db.insert(employeeLoans).values(data).returning();
    return l;
  },
  async updateLoan(id: number, data: any) {
    const [l] = await db.update(employeeLoans).set(data).where(eq(employeeLoans.id, id)).returning();
    return l;
  },
  async getSalaryAdvances(employeeId: number) {
    return db.select().from(salaryAdvances).where(eq(salaryAdvances.employeeId, employeeId)).orderBy(desc(salaryAdvances.createdAt));
  },
  async createSalaryAdvance(data: any) {
    const [a] = await db.insert(salaryAdvances).values(data).returning();
    return a;
  },
  async getStatePtSlabs(stateCode?: string) {
    if (stateCode) return db.select().from(statePtSlabs).where(and(eq(statePtSlabs.stateCode, stateCode), eq(statePtSlabs.isActive, true)));
    return db.select().from(statePtSlabs).where(eq(statePtSlabs.isActive, true));
  },
  async getSalaryRevisionHistory(employeeId: number) {
    return db.select().from(salaryRevisionHistory).where(eq(salaryRevisionHistory.employeeId, employeeId)).orderBy(desc(salaryRevisionHistory.effectiveDate));
  },
  async createSalaryRevision(data: any) {
    const [r] = await db.insert(salaryRevisionHistory).values(data).returning();
    return r;
  },
  async getComplianceReports(companyId: number, type?: string) {
    const conditions = [eq(payrollComplianceReports.companyId, companyId)];
    if (type) conditions.push(eq(payrollComplianceReports.reportType, type));
    return db.select().from(payrollComplianceReports).where(and(...conditions)).orderBy(desc(payrollComplianceReports.createdAt));
  },
  async createComplianceReport(data: any) {
    const [r] = await db.insert(payrollComplianceReports).values(data).returning();
    return r;
  },
  async getPayslipById(id: number) {
    const [p] = await db.select().from(payslips).where(eq(payslips.id, id)).limit(1);
    return p;
  },
  async getPayslipsByRunId(runId: number) {
    return db.select().from(payslips).where(eq(payslips.payrollRunId, runId));
  },
  async upsertPayslip(data: any) {
    const existing = await db.select().from(payslips)
      .where(and(eq(payslips.payrollRunId, data.payrollRunId), eq(payslips.employeeId, data.employeeId)))
      .limit(1);
    if (existing.length) {
      const [p] = await db.update(payslips).set({ ...data, updatedAt: new Date() }).where(eq(payslips.id, existing[0].id)).returning();
      return p;
    }
    const [p] = await db.insert(payslips).values(data).returning();
    return p;
  },

  // ── EMPLOYEE REFERRALS ────────────────────────────────────────────────────
  async getEmployeeReferrals(employeeId: number) {
    return db.select().from(employeeReferrals).where(eq(employeeReferrals.referredByEmployeeId, employeeId)).orderBy(desc(employeeReferrals.createdAt));
  },
  async getEmployeeReferralById(id: number) {
    const [referral] = await db.select().from(employeeReferrals).where(eq(employeeReferrals.id, id)).limit(1);
    return referral;
  },
  async createEmployeeReferral(data: InsertEmployeeReferral) {
    const [referral] = await db.insert(employeeReferrals).values(data as any).returning();
    return referral;
  },
  async updateEmployeeReferral(id: number, data: Partial<InsertEmployeeReferral>) {
    const [referral] = await db.update(employeeReferrals).set({ ...data, updatedAt: new Date() } as any).where(eq(employeeReferrals.id, id)).returning();
    return referral;
  },

  // ── ONBOARDING TEMPLATES ──────────────────────────────────────────────────
  // FIX #23: Implement missing onboarding template methods

  async getOnboardingTemplates() {
    // onboardingTasks table serves as template repository
    return db.select().from(onboardingTasks).orderBy(onboardingTasks.createdAt);
  },
  async initiateOnboarding(employeeId: number, templateId: number, initiatedBy: number) {
    // Create employee onboarding record linking to default tasks
    const tasks = await db.select().from(onboardingTasks).where(eq(onboardingTasks.id, templateId)).limit(1);
    if (!tasks.length) return null;
    const [record] = await db.insert(employeeOnboarding).values({
      employeeId,
      taskId: templateId,
      status: "pending",
      assignedTo: initiatedBy,
    } as any).returning();
    return record;
  },
};
