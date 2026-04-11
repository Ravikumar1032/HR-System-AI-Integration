import { sql } from "drizzle-orm";
import {
  pgTable, text, varchar, integer, boolean, timestamp,
  date, decimal, jsonb, serial, smallint,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ─── COMPANIES ───────────────────────────────────────────────────────────────

export const companies = pgTable("companies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").default("#3b82f6"),
  address: text("address"),
  cin: text("cin"),
  gstin: text("gstin"),
  pan: text("pan"),
  financialYearStart: integer("financial_year_start").default(4),
  payrollCycleStart: integer("payroll_cycle_start").default(1),
  workingDays: jsonb("working_days").default(["Monday","Tuesday","Wednesday","Thursday","Friday"]),
  timezone: text("timezone").default("Asia/Kolkata"),
  phone: text("phone"),
  email: text("email"),
  website: text("website"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertCompanySchema = createInsertSchema(companies).omit({ id: true, createdAt: true });
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type Company = typeof companies.$inferSelect;

// ─── USERS & AUTH ────────────────────────────────────────────────────────────

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  employeeId: integer("employee_id"),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  isEmailVerified: boolean("is_email_verified").notNull().default(false),
  lastLoginAt: timestamp("last_login_at"),
  refreshTokenHash: text("refresh_token_hash"),
  passwordResetToken: text("password_reset_token"),
  passwordResetExpires: timestamp("password_reset_expires"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// ─── ROLES & RBAC ────────────────────────────────────────────────────────────

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  name: text("name").notNull(),
  description: text("description"),
  isSystemRole: boolean("is_system_role").notNull().default(false),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertRoleSchema = createInsertSchema(roles).omit({ id: true, createdAt: true });
export type InsertRole = z.infer<typeof insertRoleSchema>;
export type Role = typeof roles.$inferSelect;

export const permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  roleId: integer("role_id").notNull(),
  module: text("module").notNull(),
  subModule: text("sub_module"),
  canRead: boolean("can_read").notNull().default(false),
  canWrite: boolean("can_write").notNull().default(false),
  canUpdate: boolean("can_update").notNull().default(false),
  canDelete: boolean("can_delete").notNull().default(false),
  canExport: boolean("can_export").notNull().default(false),
  canImport: boolean("can_import").notNull().default(false),
  fieldRestrictions: jsonb("field_restrictions").default({}),
});
export const insertPermissionSchema = createInsertSchema(permissions).omit({ id: true });
export type InsertPermission = z.infer<typeof insertPermissionSchema>;
export type Permission = typeof permissions.$inferSelect;

export const userRoles = pgTable("user_roles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  roleId: integer("role_id").notNull(),
  assignedAt: timestamp("assigned_at").notNull().default(sql`now()`),
  assignedBy: integer("assigned_by"),
});
export const insertUserRoleSchema = createInsertSchema(userRoles).omit({ id: true, assignedAt: true });
export type InsertUserRole = z.infer<typeof insertUserRoleSchema>;
export type UserRole = typeof userRoles.$inferSelect;

// ─── ROUTE TABLES (Dynamic Navigation) ──────────────────────────────────────

export const routeTables = pgTable("route_tables", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  key: text("key").notNull().unique(),
  label: text("label").notNull(),
  description: text("description"),
  icon: text("icon"),
  path: text("path").notNull(),
  module: text("module"),
  parentId: integer("parent_id"),
  orderIndex: integer("order_index").notNull().default(0),
  isVisibleInSidebar: boolean("is_visible_in_sidebar").notNull().default(true),
  isPublic: boolean("is_public").notNull().default(false),
  badgeType: text("badge_type"),
  badgeSource: text("badge_source"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertRouteTableSchema = createInsertSchema(routeTables).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertRouteTable = z.infer<typeof insertRouteTableSchema>;
export type RouteTable = typeof routeTables.$inferSelect;

export const routeChildren = pgTable("route_children", {
  id: serial("id").primaryKey(),
  routeTableId: integer("route_table_id").notNull(),
  label: text("label").notNull(),
  path: text("path").notNull(),
  pathPattern: text("path_pattern"),
  icon: text("icon"),
  description: text("description"),
  isVisibleInSidebar: boolean("is_visible_in_sidebar").notNull().default(true),
  orderIndex: integer("order_index").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertRouteChildSchema = createInsertSchema(routeChildren).omit({ id: true, createdAt: true });
export type InsertRouteChild = z.infer<typeof insertRouteChildSchema>;
export type RouteChild = typeof routeChildren.$inferSelect;

export const roleRoutePermissions = pgTable("role_route_permissions", {
  id: serial("id").primaryKey(),
  roleId: integer("role_id").notNull(),
  routeTableId: integer("route_table_id").notNull(),
  canAccess: boolean("can_access").notNull().default(false),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});

export const roleChildRoutePermissions = pgTable("role_child_route_permissions", {
  id: serial("id").primaryKey(),
  roleId: integer("role_id").notNull(),
  routeChildId: integer("route_child_id").notNull(),
  canAccess: boolean("can_access").notNull().default(false),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});

// ─── DEPARTMENTS ─────────────────────────────────────────────────────────────

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  name: text("name").notNull(),
  code: text("code"),
  headId: integer("head_id"),
  parentDeptId: integer("parent_dept_id"),
  costCenter: text("cost_center"),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertDepartmentSchema = createInsertSchema(departments).omit({ id: true, createdAt: true });
export type InsertDepartment = z.infer<typeof insertDepartmentSchema>;
export type Department = typeof departments.$inferSelect;

// ─── DESIGNATIONS ────────────────────────────────────────────────────────────

export const designations = pgTable("designations", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  title: text("title").notNull(),
  code: text("code"),
  departmentId: integer("department_id"),
  level: integer("level").default(1),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertDesignationSchema = createInsertSchema(designations).omit({ id: true, createdAt: true });
export type InsertDesignation = z.infer<typeof insertDesignationSchema>;
export type Designation = typeof designations.$inferSelect;

// ─── EMPLOYEES ───────────────────────────────────────────────────────────────

export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  empId: text("emp_id").notNull().unique(),
  userId: integer("user_id"),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  personalEmail: text("personal_email"),
  phone: text("phone"),
  altPhone: text("alt_phone"),
  dob: date("dob"),
  gender: text("gender"),
  bloodGroup: text("blood_group"),
  maritalStatus: text("marital_status"),
  nationality: text("nationality").default("Indian"),
  currentAddress: jsonb("current_address"),
  permanentAddress: jsonb("permanent_address"),
  emergencyContact: jsonb("emergency_contact"),
  departmentId: integer("department_id"),
  designationId: integer("designation_id"),
  managerId: integer("manager_id"),
  employmentType: text("employment_type").default("full_time"),
  workLocation: text("work_location").default("office"),
  status: text("status").notNull().default("active"),
  joiningDate: date("joining_date"),
  confirmationDate: date("confirmation_date"),
  noticePeriodDays: integer("notice_period_days").default(30),
  exitDate: date("exit_date"),
  exitReason: text("exit_reason"),
  panNumber: text("pan_number"),
  aadhaarNumber: text("aadhaar_number"),
  uanNumber: text("uan_number"),
  esicNumber: text("esic_number"),
  bankName: text("bank_name"),
  bankAccount: text("bank_account"),
  bankIfsc: text("bank_ifsc"),
  profilePhotoUrl: text("profile_photo_url"),
  onboardingCompletedAt: timestamp("onboarding_completed_at"),
  metadata: jsonb("metadata").default({}),
  ctc: decimal("ctc", { precision: 12, scale: 2 }),
  city: text("city"),
  state: text("state"),
  // Referral Fields
  referralSource: text("referral_source"),
  referredBy: integer("referred_by"),
  referralBonusAmount: decimal("referral_bonus_amount", { precision: 12, scale: 2 }),
  referralBonusPaid: boolean("referral_bonus_paid").default(false),
  referralDate: date("referral_date"),
  referralAgency: text("referral_agency"),
  referralNotes: text("referral_notes"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
  deletedAt: timestamp("deleted_at"),
});
export const insertEmployeeSchema = createInsertSchema(employees).omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true });
export type InsertEmployee = z.infer<typeof insertEmployeeSchema>;
export type Employee = typeof employees.$inferSelect;

// ─── ONBOARDING ──────────────────────────────────────────────────────────────

export const onboardingTasks = pgTable("onboarding_tasks", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  title: text("title").notNull(),
  description: text("description"),
  responsible: text("responsible").default("hr"),
  orderIndex: integer("order_index").notNull().default(0),
  isMandatory: boolean("is_mandatory").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertOnboardingTaskSchema = createInsertSchema(onboardingTasks).omit({ id: true, createdAt: true });
export type InsertOnboardingTask = z.infer<typeof insertOnboardingTaskSchema>;
export type OnboardingTask = typeof onboardingTasks.$inferSelect;

export const employeeOnboarding = pgTable("employee_onboarding", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  taskId: integer("task_id").notNull(),
  status: text("status").notNull().default("pending"),
  completedAt: timestamp("completed_at"),
  completedBy: integer("completed_by"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertEmployeeOnboardingSchema = createInsertSchema(employeeOnboarding).omit({ id: true, createdAt: true });
export type InsertEmployeeOnboarding = z.infer<typeof insertEmployeeOnboardingSchema>;
export type EmployeeOnboarding = typeof employeeOnboarding.$inferSelect;

// ─── DOCUMENTS ───────────────────────────────────────────────────────────────

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  docType: text("doc_type").notNull().default("other"),
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  mimeType: text("mime_type"),
  status: text("status").notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  expiryDate: date("expiry_date"),
  verifiedBy: integer("verified_by"),
  verifiedAt: timestamp("verified_at"),
  uploadedAt: timestamp("uploaded_at").notNull().default(sql`now()`),
});
export const insertDocumentSchema = createInsertSchema(documents).omit({ id: true, uploadedAt: true, verifiedAt: true });
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documents.$inferSelect;

// ─── ATTENDANCE ──────────────────────────────────────────────────────────────

export const shifts = pgTable("shifts", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  name: text("name").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  breakMinutes: integer("break_minutes").default(60),
  graceMinutes: integer("grace_minutes").default(15),
  overtimeAfterMinutes: integer("overtime_after_minutes").default(30),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertShiftSchema = createInsertSchema(shifts).omit({ id: true, createdAt: true });
export type InsertShift = z.infer<typeof insertShiftSchema>;
export type Shift = typeof shifts.$inferSelect;

export const employeeShifts = pgTable("employee_shifts", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  shiftId: integer("shift_id").notNull(),
  effectiveFrom: date("effective_from").notNull(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertEmployeeShiftSchema = createInsertSchema(employeeShifts).omit({ id: true, createdAt: true });
export type InsertEmployeeShift = z.infer<typeof insertEmployeeShiftSchema>;
export type EmployeeShift = typeof employeeShifts.$inferSelect;

export const attendanceRecords = pgTable("attendance_records", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  date: date("date").notNull(),
  checkIn: timestamp("check_in"),
  checkOut: timestamp("check_out"),
  workingHours: decimal("working_hours", { precision: 4, scale: 2 }),
  overtimeHours: decimal("overtime_hours", { precision: 4, scale: 2 }),
  status: text("status").notNull().default("present"),
  isManual: boolean("is_manual").notNull().default(false),
  isRegularized: boolean("is_regularized").notNull().default(false),
  regularizationReason: text("regularization_reason"),
  regularizationApprovedBy: integer("regularization_approved_by"),
  source: text("source").default("manual"),
  location: jsonb("location"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertAttendanceSchema = createInsertSchema(attendanceRecords).omit({ id: true, createdAt: true });
export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;
export type AttendanceRecord = typeof attendanceRecords.$inferSelect;

export const holidays = pgTable("holidays", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  name: text("name").notNull(),
  date: date("date").notNull(),
  type: text("type").notNull().default("national"),
  isOptional: boolean("is_optional").notNull().default(false),
  applicableLocations: jsonb("applicable_locations"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertHolidaySchema = createInsertSchema(holidays).omit({ id: true, createdAt: true });
export type InsertHoliday = z.infer<typeof insertHolidaySchema>;
export type Holiday = typeof holidays.$inferSelect;

// ─── LEAVE ───────────────────────────────────────────────────────────────────

export const leaveTypes = pgTable("leave_types", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  name: text("name").notNull(),
  code: text("code").notNull(),
  color: text("color").default("#3b82f6"),
  daysAllowedPerYear: decimal("days_allowed_per_year", { precision: 5, scale: 2 }).default("0"),
  carryForwardLimit: integer("carry_forward_limit").default(0),
  encashable: boolean("encashable").notNull().default(false),
  encashLimit: integer("encash_limit").default(0),
  requiresApproval: boolean("requires_approval").notNull().default(true),
  minDays: decimal("min_days", { precision: 3, scale: 1 }).default("0.5"),
  maxDays: integer("max_days").default(365),
  requiresDocument: boolean("requires_document").notNull().default(false),
  applicableGender: text("applicable_gender").default("all"),
  accrualType: text("accrual_type").default("upfront"),
  noticeDaysRequired: integer("notice_days_required").default(0),
  isPaid: boolean("is_paid").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertLeaveTypeSchema = createInsertSchema(leaveTypes).omit({ id: true, createdAt: true });
export type InsertLeaveType = z.infer<typeof insertLeaveTypeSchema>;
export type LeaveType = typeof leaveTypes.$inferSelect;

export const leaveBalances = pgTable("leave_balances", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  leaveTypeId: integer("leave_type_id").notNull(),
  year: integer("year").notNull(),
  openingBalance: decimal("opening_balance", { precision: 5, scale: 2 }).default("0"),
  accrued: decimal("accrued", { precision: 5, scale: 2 }).default("0"),
  used: decimal("used", { precision: 5, scale: 2 }).default("0"),
  pendingApproval: decimal("pending_approval", { precision: 5, scale: 2 }).default("0"),
  carriedForward: decimal("carried_forward", { precision: 5, scale: 2 }).default("0"),
  lapsed: decimal("lapsed", { precision: 5, scale: 2 }).default("0"),
  total: decimal("total", { precision: 5, scale: 2 }).default("0"),
  pending: decimal("pending", { precision: 5, scale: 2 }).default("0"),
  carryForward: decimal("carry_forward", { precision: 5, scale: 2 }).default("0"),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertLeaveBalanceSchema = createInsertSchema(leaveBalances).omit({ id: true, updatedAt: true });
export type InsertLeaveBalance = z.infer<typeof insertLeaveBalanceSchema>;
export type LeaveBalance = typeof leaveBalances.$inferSelect;

export const leaveRequests = pgTable("leave_requests", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  leaveTypeId: integer("leave_type_id").notNull(),
  fromDate: date("from_date").notNull(),
  toDate: date("to_date").notNull(),
  totalDays: decimal("total_days", { precision: 4, scale: 1 }).default("1"),
  reason: text("reason"),
  supportingDocUrl: text("supporting_doc_url"),
  status: text("status").notNull().default("pending"),
  level1ApproverId: integer("level1_approver_id"),
  level1Status: text("level1_status"),
  level1At: timestamp("level1_at"),
  level1Remarks: text("level1_remarks"),
  level2ApproverId: integer("level2_approver_id"),
  level2Status: text("level2_status"),
  level2At: timestamp("level2_at"),
  level2Remarks: text("level2_remarks"),
  cancelledAt: timestamp("cancelled_at"),
  cancellationReason: text("cancellation_reason"),
  approvedAt: timestamp("approved_at"),
  rejectedAt: timestamp("rejected_at"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertLeaveRequestSchema = createInsertSchema(leaveRequests).omit({ id: true, createdAt: true, updatedAt: true, approvedAt: true, rejectedAt: true });
export type InsertLeaveRequest = z.infer<typeof insertLeaveRequestSchema>;
export type LeaveRequest = typeof leaveRequests.$inferSelect;

// ─── PAYROLL ENGINE ──────────────────────────────────────────────────────────

export const salaryComponents = pgTable("salary_components", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  name: text("name").notNull(),
  code: text("code").notNull(),
  type: text("type").notNull().default("earning"),
  calcType: text("calc_type").notNull().default("flat"),
  formula: text("formula"),
  defaultValue: decimal("default_value", { precision: 12, scale: 2 }).default("0"),
  isProrated: boolean("is_prorated").notNull().default(true),
  isEsiApplicable: boolean("is_esi_applicable").notNull().default(false),
  isTaxable: boolean("is_taxable").notNull().default(true),
  isPfApplicable: boolean("is_pf_applicable").notNull().default(false),
  isMandatory: boolean("is_mandatory").notNull().default(false),
  isSystem: boolean("is_system").notNull().default(false),
  displayOrder: integer("display_order").default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertSalaryComponentSchema = createInsertSchema(salaryComponents).omit({ id: true, createdAt: true });
export type InsertSalaryComponent = z.infer<typeof insertSalaryComponentSchema>;
export type SalaryComponent = typeof salaryComponents.$inferSelect;

export const salaryStructures = pgTable("salary_structures", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  employeeId: integer("employee_id"),
  name: text("name"),
  description: text("description"),
  basic: decimal("basic", { precision: 12, scale: 2 }).notNull().default("0"),
  hra: decimal("hra", { precision: 12, scale: 2 }).notNull().default("0"),
  ta: decimal("ta", { precision: 12, scale: 2 }).notNull().default("0"),
  specialAllowance: decimal("special_allowance", { precision: 12, scale: 2 }).notNull().default("0"),
  medicalAllowance: decimal("medical_allowance", { precision: 12, scale: 2 }).default("0"),
  pfEmployee: decimal("pf_employee", { precision: 12, scale: 2 }).default("0"),
  pfEmployer: decimal("pf_employer", { precision: 12, scale: 2 }).default("0"),
  esiEmployee: decimal("esi_employee", { precision: 12, scale: 2 }).default("0"),
  esiEmployer: decimal("esi_employer", { precision: 12, scale: 2 }).default("0"),
  professionalTax: decimal("professional_tax", { precision: 12, scale: 2 }).default("0"),
  tds: decimal("tds", { precision: 12, scale: 2 }).default("0"),
  grossSalary: decimal("gross_salary", { precision: 12, scale: 2 }).notNull().default("0"),
  netSalary: decimal("net_salary", { precision: 12, scale: 2 }).notNull().default("0"),
  effectiveFrom: date("effective_from").notNull().default("2024-01-01"),
  isDefault: boolean("is_default").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertSalaryStructureSchema = createInsertSchema(salaryStructures).omit({ id: true, createdAt: true });
export type InsertSalaryStructure = z.infer<typeof insertSalaryStructureSchema>;
export type SalaryStructure = typeof salaryStructures.$inferSelect;

export const salaryStructureComponents = pgTable("salary_structure_components", {
  id: serial("id").primaryKey(),
  structureId: integer("structure_id").notNull(),
  componentId: integer("component_id").notNull(),
  value: decimal("value", { precision: 12, scale: 2 }),
  formulaOverride: text("formula_override"),
  orderIndex: integer("order_index").notNull().default(0),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertSalaryStructureComponentSchema = createInsertSchema(salaryStructureComponents).omit({ id: true, createdAt: true });
export type InsertSalaryStructureComponent = z.infer<typeof insertSalaryStructureComponentSchema>;
export type SalaryStructureComponent = typeof salaryStructureComponents.$inferSelect;

export const employeeSalary = pgTable("employee_salary", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  structureId: integer("structure_id"),
  ctcAnnual: decimal("ctc_annual", { precision: 12, scale: 2 }).notNull(),
  basic: decimal("basic", { precision: 12, scale: 2 }).notNull(),
  effectiveFrom: date("effective_from").notNull(),
  effectiveTo: date("effective_to"),
  incrementReason: text("increment_reason"),
  approvedBy: integer("approved_by"),
  revisionHistory: jsonb("revision_history").default([]),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertEmployeeSalarySchema = createInsertSchema(employeeSalary).omit({ id: true, createdAt: true });
export type InsertEmployeeSalary = z.infer<typeof insertEmployeeSalarySchema>;
export type EmployeeSalary = typeof employeeSalary.$inferSelect;

export const payrollRuns = pgTable("payroll_runs", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  month: smallint("month").notNull(),
  year: smallint("year").notNull(),
  status: text("status").notNull().default("draft"),
  totalEmployees: integer("total_employees").default(0),
  workingDays: integer("working_days"),
  cutoffDate: date("cutoff_date"),
  totalGross: decimal("total_gross", { precision: 14, scale: 2 }).default("0"),
  totalDeductions: decimal("total_deductions", { precision: 14, scale: 2 }).default("0"),
  totalNet: decimal("total_net", { precision: 14, scale: 2 }).default("0"),
  totalTds: decimal("total_tds", { precision: 14, scale: 2 }).default("0"),
  totalEmployerPf: decimal("total_employer_pf", { precision: 14, scale: 2 }).default("0"),
  totalEmployerEsi: decimal("total_employer_esi", { precision: 14, scale: 2 }).default("0"),
  totalEmployerContributions: decimal("total_employer_contributions", { precision: 14, scale: 2 }).default("0"),
  totalCostToCompany: decimal("total_cost_to_company", { precision: 14, scale: 2 }).default("0"),
  processedAt: timestamp("processed_at"),
  processedBy: integer("processed_by"),
  approvedBy: integer("approved_by"),
  approvedAt: timestamp("approved_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertPayrollRunSchema = createInsertSchema(payrollRuns).omit({ id: true, createdAt: true, processedAt: true });
export type InsertPayrollRun = z.infer<typeof insertPayrollRunSchema>;
export type PayrollRun = typeof payrollRuns.$inferSelect;

export const payslips = pgTable("payslips", {
  id: serial("id").primaryKey(),
  payrollRunId: integer("payroll_run_id").notNull(),
  employeeId: integer("employee_id").notNull(),
  month: smallint("month"),
  year: smallint("year"),
  workingDays: integer("working_days").default(26),
  presentDays: decimal("present_days", { precision: 4, scale: 1 }).default("0"),
  lopDays: decimal("lop_days", { precision: 4, scale: 1 }).default("0"),
  paidDays: decimal("paid_days", { precision: 4, scale: 1 }).default("0"),
  taxRegime: text("tax_regime").default("new"),
  annualTaxableIncome: decimal("annual_taxable_income", { precision: 14, scale: 2 }).default("0"),
  annualTaxLiability: decimal("annual_tax_liability", { precision: 14, scale: 2 }).default("0"),
  tdsThisMonth: decimal("tds_this_month", { precision: 12, scale: 2 }).default("0"),
  earnings: jsonb("earnings").default({}),
  deductions: jsonb("deductions").default({}),
  employerContributions: jsonb("employer_contributions").default({}),
  arrearAmount: decimal("arrear_amount", { precision: 12, scale: 2 }).default("0"),
  arrearBreakup: jsonb("arrear_breakup").default([]),
  bonusAmount: decimal("bonus_amount", { precision: 12, scale: 2 }).default("0"),
  reimbursementAmount: decimal("reimbursement_amount", { precision: 12, scale: 2 }).default("0"),
  grossSalary: decimal("gross_salary", { precision: 12, scale: 2 }).default("0"),
  totalDeductions: decimal("total_deductions", { precision: 12, scale: 2 }).default("0"),
  netSalary: decimal("net_salary", { precision: 12, scale: 2 }).default("0"),
  totalEmployerCost: decimal("total_employer_cost", { precision: 12, scale: 2 }).default("0"),
  ytdEarnings: decimal("ytd_earnings", { precision: 14, scale: 2 }).default("0"),
  ytdDeductions: decimal("ytd_deductions", { precision: 14, scale: 2 }).default("0"),
  ytdGross: decimal("ytd_gross", { precision: 14, scale: 2 }).default("0"),
  ytdTds: decimal("ytd_tds", { precision: 14, scale: 2 }).default("0"),
  ytdPfEmployee: decimal("ytd_pf_employee", { precision: 14, scale: 2 }).default("0"),
  tdsAmount: decimal("tds_amount", { precision: 12, scale: 2 }).default("0"),
  pdfUrl: text("pdf_url"),
  isEmailed: boolean("is_emailed").notNull().default(false),
  emailedAt: timestamp("emailed_at"),
  status: text("status").notNull().default("draft"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertPayslipSchema = createInsertSchema(payslips).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPayslip = z.infer<typeof insertPayslipSchema>;
export type Payslip = typeof payslips.$inferSelect;

// ─── PAYROLL EXTENSIONS ──────────────────────────────────────────────────────

export const salaryRevisionHistory = pgTable("salary_revision_history", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  oldCtc: decimal("old_ctc", { precision: 12, scale: 2 }),
  newCtc: decimal("new_ctc", { precision: 12, scale: 2 }).notNull(),
  effectiveDate: date("effective_date").notNull(),
  reason: text("reason"),
  approvedBy: integer("approved_by"),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertSalaryRevisionSchema = createInsertSchema(salaryRevisionHistory).omit({ id: true, createdAt: true });
export type SalaryRevision = typeof salaryRevisionHistory.$inferSelect;

export const employeeTaxDeclarations = pgTable("employee_tax_declarations", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  financialYear: text("financial_year").notNull(),
  regime: text("regime").notNull().default("new"),
  // 80C
  section80c_lic: decimal("section_80c_lic", { precision: 12, scale: 2 }).default("0"),
  section80c_ppf: decimal("section_80c_ppf", { precision: 12, scale: 2 }).default("0"),
  section80c_elss: decimal("section_80c_elss", { precision: 12, scale: 2 }).default("0"),
  section80c_fixedDeposit: decimal("section_80c_fd", { precision: 12, scale: 2 }).default("0"),
  section80c_schoolFees: decimal("section_80c_school_fees", { precision: 12, scale: 2 }).default("0"),
  section80c_housingLoanPrincipal: decimal("section_80c_housing_principal", { precision: 12, scale: 2 }).default("0"),
  section80c_other: decimal("section_80c_other", { precision: 12, scale: 2 }).default("0"),
  section80c_total: decimal("section_80c_total", { precision: 12, scale: 2 }).default("0"),
  // 80D
  section80d_medicalSelf: decimal("section_80d_medical_self", { precision: 12, scale: 2 }).default("0"),
  section80d_medicalParents: decimal("section_80d_medical_parents", { precision: 12, scale: 2 }).default("0"),
  section80d_total: decimal("section_80d_total", { precision: 12, scale: 2 }).default("0"),
  // HRA
  hra_rentPaid: decimal("hra_rent_paid", { precision: 12, scale: 2 }).default("0"),
  hra_landlordPan: text("hra_landlord_pan"),
  hra_cityType: text("hra_city_type").default("non_metro"),
  // Other
  otherIncome: decimal("other_income", { precision: 12, scale: 2 }).default("0"),
  interestOnHousingLoan: decimal("interest_on_housing_loan", { precision: 12, scale: 2 }).default("0"),
  professionalTax: decimal("professional_tax", { precision: 12, scale: 2 }).default("0"),
  status: text("status").notNull().default("draft"),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertTaxDeclarationSchema = createInsertSchema(employeeTaxDeclarations).omit({ id: true, updatedAt: true });
export type TaxDeclaration = typeof employeeTaxDeclarations.$inferSelect;

export const employeeLoans = pgTable("employee_loans", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  loanAmount: decimal("loan_amount", { precision: 12, scale: 2 }).notNull(),
  disbursedDate: date("disbursed_date").notNull(),
  interestRate: decimal("interest_rate", { precision: 5, scale: 2 }).default("0"),
  tenureMonths: integer("tenure_months").notNull(),
  emiAmount: decimal("emi_amount", { precision: 12, scale: 2 }).notNull(),
  remainingAmount: decimal("remaining_amount", { precision: 12, scale: 2 }).notNull(),
  status: text("status").notNull().default("active"), // active, closed, paused
  reason: text("reason"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertLoanSchema = createInsertSchema(employeeLoans).omit({ id: true, createdAt: true });
export type EmployeeLoan = typeof employeeLoans.$inferSelect;

export const salaryAdvances = pgTable("salary_advances", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  requestDate: date("request_date").notNull(),
  repaymentMonth: smallint("repayment_month").notNull(),
  repaymentYear: smallint("repayment_year").notNull(),
  status: text("status").notNull().default("pending"),
  reason: text("reason"),
  approvedBy: integer("approved_by"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertSalaryAdvanceSchema = createInsertSchema(salaryAdvances).omit({ id: true, createdAt: true });
export type SalaryAdvance = typeof salaryAdvances.$inferSelect;

export const statePtSlabs = pgTable("state_pt_slabs", {
  id: serial("id").primaryKey(),
  stateCode: text("state_code").notNull(),
  minGross: decimal("min_gross", { precision: 12, scale: 2 }).notNull(),
  maxGross: decimal("max_gross", { precision: 12, scale: 2 }),
  ptAmount: decimal("pt_amount", { precision: 10, scale: 2 }).notNull(),
  effectiveFrom: date("effective_from").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});
export const insertPtSlabSchema = createInsertSchema(statePtSlabs).omit({ id: true });
export type StatePtSlab = typeof statePtSlabs.$inferSelect;

export const payrollComplianceReports = pgTable("payroll_compliance_reports", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  payrollRunId: integer("payroll_run_id"),
  reportType: text("report_type").notNull(), // pf_ecr, esi_challan, pt_return, tds_24q
  financialYear: text("financial_year").notNull(),
  period: text("period").notNull(),
  fileUrl: text("file_url"),
  status: text("status").notNull().default("generated"),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertComplianceReportSchema = createInsertSchema(payrollComplianceReports).omit({ id: true, createdAt: true });
export type ComplianceReport = typeof payrollComplianceReports.$inferSelect;

// ─── PERFORMANCE ─────────────────────────────────────────────────────────────

export const reviewCycles = pgTable("review_cycles", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  name: text("name").notNull(),
  year: integer("year").notNull(),
  frequency: text("frequency").notNull().default("annual"),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  selfReviewDeadline: date("self_review_deadline"),
  managerReviewDeadline: date("manager_review_deadline"),
  status: text("status").notNull().default("upcoming"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertReviewCycleSchema = createInsertSchema(reviewCycles).omit({ id: true, createdAt: true });
export type InsertReviewCycle = z.infer<typeof insertReviewCycleSchema>;
export type ReviewCycle = typeof reviewCycles.$inferSelect;

export const goals = pgTable("goals", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  reviewCycleId: integer("review_cycle_id"),
  title: text("title").notNull(),
  description: text("description"),
  type: text("type").default("individual"),
  keyResults: jsonb("key_results").default([]),
  weightage: decimal("weightage", { precision: 5, scale: 2 }).default("25"),
  dueDate: date("due_date"),
  status: text("status").notNull().default("not_started"),
  progress: decimal("progress", { precision: 5, scale: 2 }).default("0"),
  visibility: text("visibility").default("manager"),
  category: text("category"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertGoalSchema = createInsertSchema(goals).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertGoal = z.infer<typeof insertGoalSchema>;
export type Goal = typeof goals.$inferSelect;

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  reviewerId: integer("reviewer_id"),
  reviewCycleId: integer("review_cycle_id"),
  selfRating: decimal("self_rating", { precision: 3, scale: 1 }),
  selfComments: text("self_comments"),
  managerRating: decimal("manager_rating", { precision: 3, scale: 1 }),
  managerComments: text("manager_comments"),
  finalRating: decimal("final_rating", { precision: 3, scale: 1 }),
  potentialRating: decimal("potential_rating", { precision: 3, scale: 1 }),
  strengths: text("strengths"),
  improvements: text("improvements"),
  pipRequired: boolean("pip_required").notNull().default(false),
  pipDetails: text("pip_details"),
  status: text("status").notNull().default("pending"),
  submittedAt: timestamp("submitted_at"),
  finalizedAt: timestamp("finalized_at"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertReviewSchema = createInsertSchema(reviews).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertReview = z.infer<typeof insertReviewSchema>;
export type Review = typeof reviews.$inferSelect;

export const peerFeedback = pgTable("peer_feedback", {
  id: serial("id").primaryKey(),
  fromId: integer("from_id").notNull(),
  toId: integer("to_id").notNull(),
  reviewCycleId: integer("review_cycle_id"),
  relationship: text("relationship").default("peer"),
  ratings: jsonb("ratings").default({}),
  comments: text("comments"),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  submittedAt: timestamp("submitted_at").notNull().default(sql`now()`),
});
export const insertPeerFeedbackSchema = createInsertSchema(peerFeedback).omit({ id: true, submittedAt: true });
export type InsertPeerFeedback = z.infer<typeof insertPeerFeedbackSchema>;
export type PeerFeedback = typeof peerFeedback.$inferSelect;

// ─── RECRUITMENT / ATS ───────────────────────────────────────────────────────

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  title: text("title").notNull(),
  slug: text("slug"),
  departmentId: integer("department_id"),
  designationId: integer("designation_id"),
  description: text("description"),
  requirements: text("requirements"),
  responsibilities: text("responsibilities"),
  employmentType: text("employment_type").default("full_time"),
  workLocation: text("work_location"),
  location: text("location"),
  minExperience: integer("min_experience"),
  maxExperience: integer("max_experience"),
  minSalary: decimal("min_salary", { precision: 12, scale: 2 }),
  maxSalary: decimal("max_salary", { precision: 12, scale: 2 }),
  currency: text("currency").default("INR"),
  skillsRequired: jsonb("skills_required").default([]),
  jobType: text("job_type").default("full_time"),
  openings: integer("openings").default(1),
  filled: integer("filled").default(0),
  visibility: text("visibility").default("external"),
  status: text("status").notNull().default("draft"),
  postedBy: integer("posted_by"),
  postedAt: timestamp("posted_at"),
  closingDate: date("closing_date"),
  sourceLinks: jsonb("source_links").default({}),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertJobSchema = createInsertSchema(jobs).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertJob = z.infer<typeof insertJobSchema>;
export type Job = typeof jobs.$inferSelect;

export const pipelineStages = pgTable("pipeline_stages", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull(),
  name: text("name").notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  stageType: text("stage_type").notNull().default("applied"),
  slaDays: integer("sla_days").default(7),
  emailTemplateId: integer("email_template_id"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertPipelineStageSchema = createInsertSchema(pipelineStages).omit({ id: true, createdAt: true });
export type InsertPipelineStage = z.infer<typeof insertPipelineStageSchema>;
export type PipelineStage = typeof pipelineStages.$inferSelect;

export const candidates = pgTable("candidates", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  jobId: integer("job_id"),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  currentCompany: text("current_company"),
  currentDesignation: text("current_designation"),
  currentCtc: decimal("current_ctc", { precision: 12, scale: 2 }),
  expectedCtc: decimal("expected_ctc", { precision: 12, scale: 2 }),
  noticePeriodDays: integer("notice_period_days").default(30),
  totalExperienceMonths: integer("total_experience_months"),
  resumeUrl: text("resume_url"),
  parsedData: jsonb("parsed_data").default({}),
  coverLetter: text("cover_letter"),
  portfolioUrl: text("portfolio_url"),
  linkedinUrl: text("linkedin_url"),
  source: text("source").default("direct"),
  referredBy: integer("referred_by"),
  currentStage: text("current_stage").default("applied"),
  aiScore: decimal("ai_score", { precision: 5, scale: 2 }),
  aiScoreBreakdown: jsonb("ai_score_breakdown").default({}),
  isDuplicate: boolean("is_duplicate").notNull().default(false),
  duplicateOf: integer("duplicate_of"),
  status: text("status").notNull().default("active"),
  blacklistReason: text("blacklist_reason"),
  convertedToEmployeeId: integer("converted_to_employee_id"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertCandidateSchema = createInsertSchema(candidates).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCandidate = z.infer<typeof insertCandidateSchema>;
export type Candidate = typeof candidates.$inferSelect;

export const candidateStageHistory = pgTable("candidate_stage_history", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id").notNull(),
  jobId: integer("job_id"),
  fromStage: text("from_stage"),
  toStage: text("to_stage").notNull(),
  movedBy: integer("moved_by"),
  movedAt: timestamp("moved_at").notNull().default(sql`now()`),
  notes: text("notes"),
  rejectionReason: text("rejection_reason"),
});
export const insertCandidateStageHistorySchema = createInsertSchema(candidateStageHistory).omit({ id: true, movedAt: true });
export type InsertCandidateStageHistory = z.infer<typeof insertCandidateStageHistorySchema>;
export type CandidateStageHistory = typeof candidateStageHistory.$inferSelect;

export const interviews = pgTable("interviews", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id").notNull(),
  jobId: integer("job_id").notNull(),
  roundNumber: integer("round_number").default(1),
  roundName: text("round_name"),
  interviewType: text("interview_type").default("hr"),
  scheduledAt: timestamp("scheduled_at").notNull(),
  durationMinutes: integer("duration_minutes").default(60),
  mode: text("mode").default("video"),
  meetLink: text("meet_link"),
  interviewers: jsonb("interviewers").default([]),
  feedback: jsonb("feedback").default({}),
  overallRating: decimal("overall_rating", { precision: 3, scale: 1 }),
  recommendation: text("recommendation"),
  status: text("status").notNull().default("scheduled"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertInterviewSchema = createInsertSchema(interviews).omit({ id: true, createdAt: true });
export type InsertInterview = z.infer<typeof insertInterviewSchema>;
export type Interview = typeof interviews.$inferSelect;

export const offers = pgTable("offers", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id").notNull(),
  jobId: integer("job_id").notNull(),
  ctc: decimal("ctc", { precision: 12, scale: 2 }).notNull(),
  joiningDate: date("joining_date"),
  offerLetterUrl: text("offer_letter_url"),
  status: text("status").notNull().default("draft"),
  validTill: date("valid_till"),
  sentAt: timestamp("sent_at"),
  respondedAt: timestamp("responded_at"),
  rejectionReason: text("rejection_reason"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertOfferSchema = createInsertSchema(offers).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertOffer = z.infer<typeof insertOfferSchema>;
export type Offer = typeof offers.$inferSelect;

// ─── CAREERS PAGE ────────────────────────────────────────────────────────────

export const careerPageSettings = pgTable("career_page_settings", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  headline: text("headline").default("Join Our Team"),
  subHeadline: text("sub_headline"),
  aboutText: text("about_text"),
  cultureText: text("culture_text"),
  perks: jsonb("perks").default([]),
  heroImageUrl: text("hero_image_url"),
  logoUrl: text("logo_url"),
  brandColor: text("brand_color").default("#3b82f6"),
  customDomain: text("custom_domain"),
  isPublished: boolean("is_published").notNull().default(false),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertCareerPageSettingsSchema = createInsertSchema(careerPageSettings).omit({ id: true, updatedAt: true });
export type InsertCareerPageSettings = z.infer<typeof insertCareerPageSettingsSchema>;
export type CareerPageSettings = typeof careerPageSettings.$inferSelect;

// ─── IMPORT / EXPORT ─────────────────────────────────────────────────────────

export const importTemplates = pgTable("import_templates", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  module: text("module").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  fieldMappings: jsonb("field_mappings").default([]),
  validationRules: jsonb("validation_rules").default({}),
  isDefault: boolean("is_default").notNull().default(false),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertImportTemplateSchema = createInsertSchema(importTemplates).omit({ id: true, createdAt: true });
export type InsertImportTemplate = z.infer<typeof insertImportTemplateSchema>;
export type ImportTemplate = typeof importTemplates.$inferSelect;

export const importJobs = pgTable("import_jobs", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  templateId: integer("template_id"),
  module: text("module").notNull(),
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  originalHeaders: jsonb("original_headers").default([]),
  totalRows: integer("total_rows").default(0),
  processedRows: integer("processed_rows").default(0),
  successCount: integer("success_count").default(0),
  failedCount: integer("failed_count").default(0),
  skippedCount: integer("skipped_count").default(0),
  status: text("status").notNull().default("pending"),
  errorReportUrl: text("error_report_url"),
  fieldMappings: jsonb("field_mappings").default([]),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertImportJobSchema = createInsertSchema(importJobs).omit({ id: true, createdAt: true });
export type InsertImportJob = z.infer<typeof insertImportJobSchema>;
export type ImportJob = typeof importJobs.$inferSelect;

export const importRowErrors = pgTable("import_row_errors", {
  id: serial("id").primaryKey(),
  importJobId: integer("import_job_id").notNull(),
  rowNumber: integer("row_number").notNull(),
  rawData: jsonb("raw_data").default({}),
  errors: jsonb("errors").default([]),
  resolutionStatus: text("resolution_status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertImportRowErrorSchema = createInsertSchema(importRowErrors).omit({ id: true, createdAt: true });
export type InsertImportRowError = z.infer<typeof insertImportRowErrorSchema>;
export type ImportRowError = typeof importRowErrors.$inferSelect;

// ─── EMAIL TEMPLATES ─────────────────────────────────────────────────────────

export const emailTemplates = pgTable("email_templates", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  subject: text("subject").notNull(),
  bodyHtml: text("body_html").notNull(),
  bodyText: text("body_text"),
  variables: jsonb("variables").default([]),
  category: text("category").default("general"),
  triggerEvent: text("trigger_event"),
  ccRoles: jsonb("cc_roles").default([]),
  attachments: jsonb("attachments").default([]),
  isActive: boolean("is_active").notNull().default(true),
  isSystemTemplate: boolean("is_system_template").notNull().default(false),
  language: text("language").default("en"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertEmailTemplateSchema = createInsertSchema(emailTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertEmailTemplate = z.infer<typeof insertEmailTemplateSchema>;
export type EmailTemplate = typeof emailTemplates.$inferSelect;

export const emailLogs = pgTable("email_logs", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  templateId: integer("template_id"),
  toEmail: text("to_email").notNull(),
  ccEmails: jsonb("cc_emails").default([]),
  subject: text("subject").notNull(),
  bodyHtml: text("body_html"),
  status: text("status").notNull().default("queued"),
  providerMessageId: text("provider_message_id"),
  errorMessage: text("error_message"),
  openedAt: timestamp("opened_at"),
  relatedToType: text("related_to_type"),
  relatedToId: integer("related_to_id"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertEmailLogSchema = createInsertSchema(emailLogs).omit({ id: true, createdAt: true });
export type InsertEmailLog = z.infer<typeof insertEmailLogSchema>;
export type EmailLog = typeof emailLogs.$inferSelect;

// ─── NOTIFICATIONS ───────────────────────────────────────────────────────────

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  companyId: integer("company_id"),
  type: text("type").notNull().default("info"),
  title: text("title").notNull(),
  message: text("message").notNull(),
  actionUrl: text("action_url"),
  relatedToType: text("related_to_type"),
  relatedToId: integer("related_to_id"),
  isRead: boolean("is_read").notNull().default(false),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true });
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

// ─── AUDIT LOGS ──────────────────────────────────────────────────────────────

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  userId: integer("user_id"),
  module: text("module").notNull(),
  action: text("action").notNull(),
  recordId: integer("record_id"),
  description: text("description"),
  oldValues: jsonb("old_values"),
  newValues: jsonb("new_values"),
  changedFields: jsonb("changed_fields"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  isSensitive: boolean("is_sensitive").notNull().default(false),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});
export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({ id: true, createdAt: true });
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;

// ─── SYSTEM SETTINGS ─────────────────────────────────────────────────────────

export const systemSettings = pgTable("system_settings", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  key: text("key").notNull(),
  value: jsonb("value"),
  description: text("description"),
  updatedBy: integer("updated_by"),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertSystemSettingSchema = createInsertSchema(systemSettings).omit({ id: true, updatedAt: true });
export type InsertSystemSetting = z.infer<typeof insertSystemSettingSchema>;
export type SystemSetting = typeof systemSettings.$inferSelect;

// ─── COMPANY SETTINGS (legacy compat) ────────────────────────────────────────

export const companySettings = pgTable("company_settings", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().default("My Company"),
  logo: text("logo"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  country: text("country").default("India"),
  cin: text("cin"),
  gstin: text("gstin"),
  pan: text("pan"),
  email: text("email"),
  phone: text("phone"),
  website: text("website"),
  financialYearStart: integer("financial_year_start").default(4),
  workingDays: integer("working_days").default(5),
  payrollCycleDay: integer("payroll_cycle_day").default(1),
  probationPeriodDays: integer("probation_period_days").default(90),
  noticePeriodDays: integer("notice_period_days").default(30),
  primaryColor: text("primary_color").default("#3b82f6"),
  timezone: text("timezone").default("Asia/Kolkata"),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertCompanySettingsSchema = createInsertSchema(companySettings).omit({ id: true, updatedAt: true });
export type InsertCompanySettings = z.infer<typeof insertCompanySettingsSchema>;
export type CompanySettings = typeof companySettings.$inferSelect;

// ─── EXIT RECORDS ─────────────────────────────────────────────────────────────

export const exitRecords = pgTable("exit_records", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  resignationDate: date("resignation_date"),
  lastWorkingDate: date("last_working_date"),
  noticePeriodDays: integer("notice_period_days").default(30),
  noticeWaived: boolean("notice_waived").notNull().default(false),
  exitType: text("exit_type").notNull().default("resignation"),
  reasonCategory: text("reason_category"),
  reason: text("reason"),
  exitInterview: jsonb("exit_interview").default({}),
  assetsReturned: jsonb("assets_returned").default([]),
  accountsRevoked: jsonb("accounts_revoked").default([]),
  handoverEmployeeId: integer("handover_employee_id"),
  settlementGross: decimal("settlement_gross", { precision: 12, scale: 2 }),
  settlementDeductions: decimal("settlement_deductions", { precision: 12, scale: 2 }),
  settlementNet: decimal("settlement_net", { precision: 12, scale: 2 }),
  settlementPaidOn: date("settlement_paid_on"),
  experienceLetterUrl: text("experience_letter_url"),
  relievingLetterUrl: text("relieving_letter_url"),
  nocLetterUrl: text("noc_letter_url"),
  fnfStatus: text("fnf_status").default("pending"),
  status: text("status").notNull().default("initiated"),
  initiatedBy: integer("initiated_by"),
  approvedBy: integer("approved_by"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertExitRecordSchema = createInsertSchema(exitRecords).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertExitRecord = z.infer<typeof insertExitRecordSchema>;
export type ExitRecord = typeof exitRecords.$inferSelect;

// ─── EMPLOYEE REFERRALS ──────────────────────────────────────────────────────

export const employeeReferrals = pgTable("employee_referrals", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  referredByEmployeeId: integer("referred_by_employee_id").notNull(),
  candidateFirstName: text("candidate_first_name").notNull(),
  candidateLastName: text("candidate_last_name").notNull(),
  candidateEmail: text("candidate_email").notNull(),
  candidatePhone: text("candidate_phone"),
  jobId: integer("job_id"),
  resumeUrl: text("resume_url"),
  resumeText: text("resume_text"),
  parsedResume: jsonb("parsed_resume").default({}),
  aiMatchScore: decimal("ai_match_score", { precision: 5, scale: 2 }),
  aiMatchBreakdown: jsonb("ai_match_breakdown").default({}),
  aiSuggestedJobs: jsonb("ai_suggested_jobs").default([]),
  matchBadge: text("match_badge"),
  candidateId: integer("candidate_id"),
  status: text("status").notNull().default("submitted"),
  bonusAmount: decimal("bonus_amount", { precision: 12, scale: 2 }),
  bonusPaid: boolean("bonus_paid").default(false),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertEmployeeReferralSchema = createInsertSchema(employeeReferrals).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertEmployeeReferral = z.infer<typeof insertEmployeeReferralSchema>;
export type EmployeeReferral = typeof employeeReferrals.$inferSelect;

// ─── AI INTEGRATIONS ─────────────────────────────────────────────────────────

export const aiIntegrations = pgTable("ai_integrations", {
  id: serial("id").primaryKey(),
  featureName: text("feature_name").notNull(),
  featureKey: text("feature_key").notNull().unique(),
  provider: text("provider").notNull().default("google"),
  model: text("model").notNull().default("gemini-2.0-flash"),
  apiKey: text("api_key"),
  isActive: boolean("is_active").notNull().default(false),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertAiIntegrationSchema = createInsertSchema(aiIntegrations).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiIntegration = z.infer<typeof insertAiIntegrationSchema>;
export type AiIntegration = typeof aiIntegrations.$inferSelect;

// ─── CAREERS SETTINGS ─────────────────────────────────────────────────────────
export const careersSettings = pgTable("careers_settings", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  isPublicCareersEnabled: boolean("is_public_careers_enabled").notNull().default(true),
  isMaintenanceMode: boolean("is_maintenance_mode").notNull().default(false),
  hideAllJobs: boolean("hide_all_jobs").notNull().default(false),
  enableInternalReferral: boolean("enable_internal_referral").notNull().default(true),
  enableInternalJobs: boolean("enable_internal_jobs").notNull().default(true),
  notificationEmail: text("notification_email"),
  enableNotifications: boolean("enable_notifications").notNull().default(true),
  companyLogoUrl: text("company_logo_url"),
  companyAbout: text("company_about"),
  pageHeaderBanner: text("page_header_banner"),
  primaryColor: text("primary_color").default("#3b82f6"),
  secondaryColor: text("secondary_color").default("#f5f5f5"),
  customFields: jsonb("custom_fields").default([]),
  requiredFields: jsonb("required_fields").default(["resume"]),
  customQuestions: jsonb("custom_questions").default([]),
  fileUploadSettings: jsonb("file_upload_settings").default({ maxSize: 5, allowedTypes: ["pdf", "doc", "docx"] }),
  pipelineStages: jsonb("pipeline_stages").default(["Applied", "Screening", "Interview", "Offer"]),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});
export const insertCareersSettingsSchema = createInsertSchema(careersSettings).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCareersSettings = z.infer<typeof insertCareersSettingsSchema>;
export type CareersSettings = typeof careersSettings.$inferSelect;
