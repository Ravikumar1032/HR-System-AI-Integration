import { db } from "../server/db";
import bcrypt from "bcrypt";
import {
  companies, users, roles, permissions, userRoles,
  departments, designations, employees, leaveTypes, leaveBalances,
  leaveRequests, salaryComponents, salaryStructures, payrollRuns, payslips,
  goals, reviews, jobs, candidates, interviews, notifications, auditLogs,
  companySettings, attendanceRecords, holidays, routeTables, routeChildren,
  roleRoutePermissions, roleChildRoutePermissions, emailTemplates, reviewCycles,
  careerPageSettings, onboardingTasks, statePtSlabs, employeeTaxDeclarations,
  employeeSalary
} from "../shared/schema";
import { sql } from "drizzle-orm";

async function seed() {
  console.log("🌱 Seeding HRNexus database...");

  await db.execute(sql`TRUNCATE TABLE role_child_route_permissions, role_route_permissions,
    route_children, route_tables, user_roles, permissions, email_templates,
    notifications, audit_logs, payslips, payroll_runs, salary_components,
    salary_structures, reviews, review_cycles, goals,
    candidate_stage_history, interviews, offers, candidates, pipeline_stages, jobs,
    leave_requests, leave_balances, leave_types, attendance_records, holidays,
    employee_onboarding, onboarding_tasks, documents, exit_records, employees,
    designations, departments, career_page_settings, system_settings,
    company_settings, companies, roles, users RESTART IDENTITY CASCADE`);

  // ── Company ───────────────────────────────────────────────────────────────
  const [company] = await db.insert(companies).values({
    name: "TechCorp India Pvt Ltd",
    slug: "techcorp",
    primaryColor: "#3b82f6",
    address: "Plot 42, HITEC City, Hyderabad, Telangana 500081",
    cin: "U72900TG2019PTC134567",
    gstin: "36AABCT1234A1ZB",
    pan: "AABCT1234A",
    financialYearStart: 4,
    payrollCycleStart: 1,
    timezone: "Asia/Kolkata",
    phone: "+91-40-12345678",
    email: "hr@techcorp.in",
    website: "https://techcorp.in",
  }).returning();

  await db.insert(companySettings).values({
    name: "TechCorp India Pvt Ltd",
    address: "Plot 42, HITEC City, Hyderabad",
    city: "Hyderabad",
    state: "Telangana",
    country: "India",
    cin: "U72900TG2019PTC134567",
    gstin: "36AABCT1234A1ZB",
    pan: "AABCT1234A",
    email: "hr@techcorp.in",
    phone: "+91-40-12345678",
    website: "https://techcorp.in",
    financialYearStart: 4,
    workingDays: 5,
    payrollCycleDay: 1,
    probationPeriodDays: 90,
    noticePeriodDays: 30,
    primaryColor: "#3b82f6",
    timezone: "Asia/Kolkata",
  });
  console.log("✅ Company created");

  // ── Roles ─────────────────────────────────────────────────────────────────
  const roleData = [
    { name: "Super Admin", description: "Full access to everything", isSystemRole: true, companyId: company.id },
    { name: "HR Admin", description: "Full HR access except RBAC and audit", isSystemRole: true, companyId: company.id },
    { name: "Manager", description: "Team management access", isSystemRole: true, companyId: company.id },
    { name: "Employee", description: "Self-service access", isSystemRole: true, companyId: company.id },
    { name: "Recruiter", description: "Recruitment module access", isSystemRole: true, companyId: company.id },
    { name: "Payroll Manager", description: "Payroll processing access", isSystemRole: true, companyId: company.id },
  ];
  const insertedRoles = await db.insert(roles).values(roleData).returning();
  const [superAdminRole, hrAdminRole, managerRole, employeeRole, recruiterRole, payrollRole] = insertedRoles;
  console.log("✅ Roles created");

  const pwHash = await bcrypt.hash("Demo@1234", 12);
  const adminPwHash = await bcrypt.hash("admin123", 12);

  const usersData = [
    { email: "admin@hrnexus.com", password: adminPwHash, passwordHash: adminPwHash, companyId: company.id, isEmailVerified: true, isActive: true },
    { email: "hradmin@techcorp.in", password: pwHash, passwordHash: pwHash, companyId: company.id, isEmailVerified: true, isActive: true },
    { email: "manager@techcorp.in", password: pwHash, passwordHash: pwHash, companyId: company.id, isEmailVerified: true, isActive: true },
    { email: "employee@techcorp.in", password: pwHash, passwordHash: pwHash, companyId: company.id, isEmailVerified: true, isActive: true },
    { email: "recruiter@techcorp.in", password: pwHash, passwordHash: pwHash, companyId: company.id, isEmailVerified: true, isActive: true },
    { email: "payroll@techcorp.in", password: pwHash, passwordHash: pwHash, companyId: company.id, isEmailVerified: true, isActive: true },
    { email: "priya.sharma@techcorp.in", password: pwHash, passwordHash: pwHash, companyId: company.id, isEmailVerified: true, isActive: true },
    { email: "rahul.kumar@techcorp.in", password: pwHash, passwordHash: pwHash, companyId: company.id, isEmailVerified: true, isActive: true },
    { email: "deepa.nair@techcorp.in", password: pwHash, passwordHash: pwHash, companyId: company.id, isEmailVerified: true, isActive: true },
  ];
  const insertedUsers = await db.insert(users).values(usersData as any).returning();
  const [adminUser, hrUser, managerUser, empUser, recruiterUser, payrollUser, priyaUser, rahulUser, deepaUser] = insertedUsers;
  console.log("✅ Users created");

  await db.insert(userRoles).values([
    { userId: adminUser.id, roleId: superAdminRole.id },
    { userId: hrUser.id, roleId: hrAdminRole.id },
    { userId: managerUser.id, roleId: managerRole.id },
    { userId: empUser.id, roleId: employeeRole.id },
    { userId: recruiterUser.id, roleId: recruiterRole.id },
    { userId: payrollUser.id, roleId: payrollRole.id },
    { userId: priyaUser.id, roleId: employeeRole.id },
    { userId: rahulUser.id, roleId: employeeRole.id },
    { userId: deepaUser.id, roleId: employeeRole.id },
  ] as any);
  console.log("✅ User roles assigned");

  // ── Departments ───────────────────────────────────────────────────────────
  const deptData = [
    { name: "Engineering", code: "ENG", companyId: company.id },
    { name: "Human Resources", code: "HR", companyId: company.id },
    { name: "Finance", code: "FIN", companyId: company.id },
    { name: "Product Management", code: "PM", companyId: company.id },
    { name: "Sales & Marketing", code: "SMK", companyId: company.id },
    { name: "Design", code: "DES", companyId: company.id },
  ];
  const insertedDepts = await db.insert(departments).values(deptData as any).returning();
  const [engDept, hrDept, finDept, pmDept, saleDept, desDept] = insertedDepts;

  const desigData = [
    { title: "Software Engineer", code: "SE", departmentId: engDept.id, level: 2, companyId: company.id },
    { title: "Senior Software Engineer", code: "SSE", departmentId: engDept.id, level: 3, companyId: company.id },
    { title: "Tech Lead", code: "TL", departmentId: engDept.id, level: 4, companyId: company.id },
    { title: "HR Manager", code: "HRM", departmentId: hrDept.id, level: 4, companyId: company.id },
    { title: "HR Executive", code: "HRE", departmentId: hrDept.id, level: 2, companyId: company.id },
    { title: "Finance Manager", code: "FM", departmentId: finDept.id, level: 4, companyId: company.id },
    { title: "Accountant", code: "ACC", departmentId: finDept.id, level: 2, companyId: company.id },
    { title: "Product Manager", code: "PMG", departmentId: pmDept.id, level: 4, companyId: company.id },
    { title: "Sales Executive", code: "SEX", departmentId: saleDept.id, level: 2, companyId: company.id },
    { title: "UI/UX Designer", code: "UXD", departmentId: desDept.id, level: 3, companyId: company.id },
  ];
  const insertedDesigs = await db.insert(designations).values(desigData as any).returning();
  const [seDesig, sseDesig, tlDesig, hrmDesig, hreDesig, fmDesig, accDesig, pmDesig, salesDesig, uxDesig] = insertedDesigs;
  console.log("✅ Depts & designations created");

  // ── Employees ─────────────────────────────────────────────────────────────
  const empRows = [
    { empId: "EMP-0001", firstName: "Arjun", lastName: "Mehta", email: "admin@hrnexus.com", userId: adminUser.id, departmentId: engDept.id, designationId: tlDesig.id, status: "active", joiningDate: "2021-01-15", gender: "male", phone: "+91-9876543210", companyId: company.id, ctc: "1800000" },
    { empId: "EMP-0002", firstName: "Shruti", lastName: "Gupta", email: "hradmin@techcorp.in", userId: hrUser.id, departmentId: hrDept.id, designationId: hrmDesig.id, status: "active", joiningDate: "2021-03-01", gender: "female", phone: "+91-9876543211", companyId: company.id, ctc: "1200000" },
    { empId: "EMP-0003", firstName: "Vikram", lastName: "Singh", email: "manager@techcorp.in", userId: managerUser.id, departmentId: engDept.id, designationId: tlDesig.id, status: "active", joiningDate: "2020-06-15", gender: "male", phone: "+91-9876543212", companyId: company.id, ctc: "2000000" },
    { empId: "EMP-0004", firstName: "Ananya", lastName: "Krishnan", email: "employee@techcorp.in", userId: empUser.id, departmentId: engDept.id, designationId: seDesig.id, status: "active", joiningDate: "2022-08-01", gender: "female", phone: "+91-9876543213", companyId: company.id, ctc: "800000" },
    { empId: "EMP-0005", firstName: "Rohan", lastName: "Joshi", email: "recruiter@techcorp.in", userId: recruiterUser.id, departmentId: hrDept.id, designationId: hreDesig.id, status: "active", joiningDate: "2022-01-10", gender: "male", phone: "+91-9876543214", companyId: company.id, ctc: "700000" },
    { empId: "EMP-0006", firstName: "Kavitha", lastName: "Reddy", email: "payroll@techcorp.in", userId: payrollUser.id, departmentId: finDept.id, designationId: fmDesig.id, status: "active", joiningDate: "2021-11-01", gender: "female", phone: "+91-9876543215", companyId: company.id, ctc: "1500000" },
    { empId: "EMP-0007", firstName: "Priya", lastName: "Sharma", email: "priya.sharma@techcorp.in", userId: priyaUser.id, departmentId: engDept.id, designationId: sseDesig.id, status: "active", joiningDate: "2021-07-15", gender: "female", phone: "+91-9876543216", companyId: company.id, ctc: "1200000" },
    { empId: "EMP-0008", firstName: "Rahul", lastName: "Kumar", email: "rahul.kumar@techcorp.in", userId: rahulUser.id, departmentId: engDept.id, designationId: seDesig.id, status: "active", joiningDate: "2023-02-01", gender: "male", phone: "+91-9876543217", companyId: company.id, ctc: "900000" },
    { empId: "EMP-0009", firstName: "Deepa", lastName: "Nair", email: "deepa.nair@techcorp.in", userId: deepaUser.id, departmentId: desDept.id, designationId: uxDesig.id, status: "active", joiningDate: "2022-05-01", gender: "female", phone: "+91-9876543218", companyId: company.id, ctc: "1000000" },
    { empId: "EMP-0010", firstName: "Suresh", lastName: "Patel", email: "suresh.patel@techcorp.in", departmentId: saleDept.id, designationId: salesDesig.id, status: "active", joiningDate: "2023-06-01", gender: "male", phone: "+91-9876543219", companyId: company.id, ctc: "650000" },
    { empId: "EMP-0011", firstName: "Neha", lastName: "Verma", email: "neha.verma@techcorp.in", departmentId: engDept.id, designationId: seDesig.id, status: "probation", joiningDate: "2024-01-15", gender: "female", phone: "+91-9876543220", companyId: company.id, ctc: "720000" },
    { empId: "EMP-0012", firstName: "Aditya", lastName: "Sinha", email: "aditya.sinha@techcorp.in", departmentId: pmDept.id, designationId: pmDesig.id, status: "active", joiningDate: "2020-09-01", gender: "male", phone: "+91-9876543221", companyId: company.id, ctc: "1800000" },
    { empId: "EMP-0013", firstName: "Sneha", lastName: "Iyer", email: "sneha.iyer@techcorp.in", departmentId: finDept.id, designationId: accDesig.id, status: "active", joiningDate: "2021-12-01", gender: "female", phone: "+91-9876543222", companyId: company.id, ctc: "600000" },
    { empId: "EMP-0014", firstName: "Manoj", lastName: "Das", email: "manoj.das@techcorp.in", departmentId: engDept.id, designationId: seDesig.id, status: "notice_period", joiningDate: "2021-04-01", gender: "male", phone: "+91-9876543223", companyId: company.id, ctc: "850000" },
    { empId: "EMP-0015", firstName: "Pooja", lastName: "Malhotra", email: "pooja.malhotra@techcorp.in", departmentId: hrDept.id, designationId: hreDesig.id, status: "active", joiningDate: "2023-09-01", gender: "female", phone: "+91-9876543224", companyId: company.id, ctc: "550000" },
  ];
  const insertedEmps = await db.insert(employees).values(empRows as any).returning();
  console.log("✅ Employees created:", insertedEmps.length);

  // Set manager IDs — 3-level hierarchy
  // Level 1: Arjun Mehta (insertedEmps[0]) — no manager (CEO/Tech Director)
  // Level 2: Vikram, Shruti, Kavitha, Aditya — report to Arjun
  const arjunId = insertedEmps[0].id;      // EMP-0001
  const shratiId = insertedEmps[1].id;     // EMP-0002 HR Manager
  const vikramId = insertedEmps[2].id;     // EMP-0003 Engineering Manager
  const kavithaId = insertedEmps[5].id;    // EMP-0006 Finance Manager
  const adityaId = insertedEmps[11].id;    // EMP-0012 Product Manager

  // Level 2 → report to Arjun
  await db.execute(sql`UPDATE employees SET manager_id = ${arjunId} WHERE id IN (${shratiId}, ${vikramId}, ${kavithaId}, ${adityaId})`);
  // Level 3 Engineering → report to Vikram
  await db.execute(sql`UPDATE employees SET manager_id = ${vikramId} WHERE id IN (${insertedEmps[3].id}, ${insertedEmps[6].id}, ${insertedEmps[7].id}, ${insertedEmps[10].id}, ${insertedEmps[13].id})`);
  // Level 3 HR → report to Shruti
  await db.execute(sql`UPDATE employees SET manager_id = ${shratiId} WHERE id IN (${insertedEmps[4].id}, ${insertedEmps[14].id})`);
  // Level 3 Finance → report to Kavitha
  await db.execute(sql`UPDATE employees SET manager_id = ${kavithaId} WHERE id = ${insertedEmps[12].id}`);
  // Level 3 Design+Sales → report to Aditya (Product Manager)
  await db.execute(sql`UPDATE employees SET manager_id = ${adityaId} WHERE id IN (${insertedEmps[8].id}, ${insertedEmps[9].id})`);

  // ── Leave Types ───────────────────────────────────────────────────────────
  const leaveTypeData = [
    { name: "Casual Leave", code: "CL", color: "#3b82f6", daysAllowedPerYear: "12", companyId: company.id, isPaid: true, requiresApproval: true, accrualType: "upfront" },
    { name: "Sick Leave", code: "SL", color: "#ef4444", daysAllowedPerYear: "10", companyId: company.id, isPaid: true, requiresApproval: false, requiresDocument: true, accrualType: "upfront" },
    { name: "Earned Leave", code: "EL", color: "#10b981", daysAllowedPerYear: "15", carryForwardLimit: 15, encashable: true, encashLimit: 10, companyId: company.id, isPaid: true, requiresApproval: true, accrualType: "monthly" },
    { name: "Maternity Leave", code: "ML", color: "#ec4899", daysAllowedPerYear: "180", applicableGender: "female", companyId: company.id, isPaid: true, requiresApproval: true, accrualType: "upfront" },
    { name: "Paternity Leave", code: "PTL", color: "#8b5cf6", daysAllowedPerYear: "5", applicableGender: "male", companyId: company.id, isPaid: true, requiresApproval: true, accrualType: "upfront" },
    { name: "Loss of Pay", code: "LOP", color: "#f59e0b", daysAllowedPerYear: "365", companyId: company.id, isPaid: false, requiresApproval: true, accrualType: "upfront" },
    { name: "Work From Home", code: "WFH", color: "#06b6d4", daysAllowedPerYear: "24", companyId: company.id, isPaid: true, requiresApproval: true, accrualType: "monthly" },
  ];
  const insertedLeaveTypes = await db.insert(leaveTypes).values(leaveTypeData as any).returning();
  const [cl, sl, el] = insertedLeaveTypes;

  const currentYear = new Date().getFullYear();
  const balanceData: any[] = [];
  for (const emp of insertedEmps.slice(0, 9)) {
    for (const lt of insertedLeaveTypes.slice(0, 3)) {
      balanceData.push({
        employeeId: emp.id, leaveTypeId: lt.id, year: currentYear,
        openingBalance: "0",
        accrued: lt.code === "CL" ? "12" : lt.code === "SL" ? "10" : "15",
        used: String(Math.floor(Math.random() * 4)),
        total: lt.code === "CL" ? "12" : lt.code === "SL" ? "10" : "15",
        pending: "0", carriedForward: "0", lapsed: "0", pendingApproval: "0", carryForward: "0",
      });
    }
  }
  await db.insert(leaveBalances).values(balanceData);
  console.log("✅ Leave types & balances created");

  const today = new Date();
  const fmt = (d: Date) => d.toISOString().split("T")[0];
  const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };

  await db.insert(leaveRequests).values([
    { employeeId: insertedEmps[3].id, leaveTypeId: cl.id, fromDate: fmt(addDays(today, 5)), toDate: fmt(addDays(today, 7)), totalDays: "3", reason: "Personal work", status: "pending" },
    { employeeId: insertedEmps[6].id, leaveTypeId: sl.id, fromDate: fmt(addDays(today, -3)), toDate: fmt(addDays(today, -3)), totalDays: "1", reason: "Fever", status: "approved", approvedAt: new Date() },
    { employeeId: insertedEmps[7].id, leaveTypeId: cl.id, fromDate: fmt(addDays(today, 10)), toDate: fmt(addDays(today, 12)), totalDays: "3", reason: "Family vacation", status: "pending" },
    { employeeId: insertedEmps[4].id, leaveTypeId: el.id, fromDate: fmt(addDays(today, 20)), toDate: fmt(addDays(today, 26)), totalDays: "7", reason: "Annual vacation", status: "pending" },
    { employeeId: insertedEmps[8].id, leaveTypeId: sl.id, fromDate: fmt(addDays(today, -10)), toDate: fmt(addDays(today, -9)), totalDays: "2", reason: "Not feeling well", status: "approved", approvedAt: new Date() },
    { employeeId: insertedEmps[2].id, leaveTypeId: cl.id, fromDate: fmt(addDays(today, 15)), toDate: fmt(addDays(today, 15)), totalDays: "1", reason: "Personal", status: "pending" },
    { employeeId: insertedEmps[9].id, leaveTypeId: cl.id, fromDate: fmt(addDays(today, 8)), toDate: fmt(addDays(today, 9)), totalDays: "2", reason: "Travel", status: "rejected", rejectedAt: new Date(), rejectionReason: "Project deadline" },
  ] as any);
  console.log("✅ Leave requests created");

  const year = new Date().getFullYear();
  await db.insert(holidays).values([
    { companyId: company.id, name: "Republic Day", date: `${year}-01-26`, type: "national" },
    { companyId: company.id, name: "Holi", date: `${year}-03-25`, type: "national" },
    { companyId: company.id, name: "Good Friday", date: `${year}-04-18`, type: "national" },
    { companyId: company.id, name: "Independence Day", date: `${year}-08-15`, type: "national" },
    { companyId: company.id, name: "Gandhi Jayanti", date: `${year}-10-02`, type: "national" },
    { companyId: company.id, name: "Diwali", date: `${year}-10-20`, type: "national" },
    { companyId: company.id, name: "Christmas", date: `${year}-12-25`, type: "national" },
    { companyId: company.id, name: "Company Foundation Day", date: `${year}-06-15`, type: "company" },
  ] as any);

  // ── PT Slabs ──────────────────────────────────────────────────────────────
  await db.insert(statePtSlabs).values([
    { stateCode: "TS", minGross: "0", maxGross: "15000", ptAmount: "0", effectiveFrom: "2024-01-01" },
    { stateCode: "TS", minGross: "15001", maxGross: "20000", ptAmount: "150", effectiveFrom: "2024-01-01" },
    { stateCode: "TS", minGross: "20001", maxGross: null, ptAmount: "200", effectiveFrom: "2024-01-01" },
    { stateCode: "KA", minGross: "0", maxGross: "14999", ptAmount: "0", effectiveFrom: "2024-01-01" },
    { stateCode: "KA", minGross: "15000", maxGross: null, ptAmount: "200", effectiveFrom: "2024-01-01" },
  ] as any);
  console.log("✅ PT Slabs created");

  // ── Attendance ────────────────────────────────────────────────────────────
  const attendanceData: any[] = [];
  for (let i = 0; i < 30; i++) {
    const d = addDays(today, -(30 - i));
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue;
    for (const emp of insertedEmps.slice(0, 9)) {
      const rand = Math.random();
      const status = rand < 0.85 ? "present" : rand < 0.92 ? "half_day" : "absent";
      if (status !== "absent") {
        const ci = new Date(d); ci.setHours(9, Math.floor(Math.random() * 20), 0);
        const co = new Date(d); co.setHours(18, Math.floor(Math.random() * 30), 0);
        attendanceData.push({ employeeId: emp.id, date: fmt(d), checkIn: ci, checkOut: co, workingHours: "8.50", status, source: "manual", isManual: true });
      } else {
        attendanceData.push({ employeeId: emp.id, date: fmt(d), status: "absent", source: "manual", isManual: true });
      }
    }
  }
  if (attendanceData.length > 0) await db.insert(attendanceRecords).values(attendanceData);
  console.log("✅ Attendance records created");

  // ── Salary Components ─────────────────────────────────────────────────────
  await db.insert(salaryComponents).values([
    { companyId: company.id, name: "Basic", code: "BASIC", type: "earning", calcType: "flat", isTaxable: true, isPfApplicable: true, isMandatory: true, displayOrder: 1 },
    { companyId: company.id, name: "House Rent Allowance", code: "HRA", type: "earning", calcType: "percentage_of_basic", formula: "basic * 0.4", isTaxable: false, displayOrder: 2 },
    { companyId: company.id, name: "Travel Allowance", code: "TA", type: "earning", calcType: "flat", isTaxable: false, displayOrder: 3 },
    { companyId: company.id, name: "Special Allowance", code: "SA", type: "earning", calcType: "flat", isTaxable: true, displayOrder: 4 },
    { companyId: company.id, name: "PF (Employee)", code: "PF_EMP", type: "deduction", calcType: "percentage_of_basic", formula: "basic * 0.12", isPfApplicable: true, displayOrder: 5 },
    { companyId: company.id, name: "PF (Employer)", code: "PF_EMPLR", type: "employer_contribution", calcType: "percentage_of_basic", formula: "basic * 0.12", displayOrder: 6 },
    { companyId: company.id, name: "Professional Tax", code: "PT", type: "deduction", calcType: "flat", displayOrder: 7 },
    { companyId: company.id, name: "TDS", code: "TDS", type: "deduction", calcType: "flat", isTaxable: true, displayOrder: 8 },
  ] as any);
  console.log("✅ Salary components created");

  // ── Salary Structures ─────────────────────────────────────────────────────
  const salaryStructureData = empRows.map((e, i) => {
    const ctcMonthly = parseFloat(e.ctc as string) / 12;
    const basic = ctcMonthly * 0.4;
    const hra = basic * 0.4;
    const ta = 2000;
    const sa = Math.max(0, ctcMonthly - basic - hra - ta);
    const pf = basic * 0.12;
    const pt = 200;
    const gross = basic + hra + ta + sa;
    const net = gross - pf - pt;
    return {
      employeeId: insertedEmps[i].id,
      companyId: company.id,
      name: `${e.firstName} ${e.lastName} Salary`,
      basic: basic.toFixed(2),
      hra: hra.toFixed(2),
      ta: String(ta),
      specialAllowance: sa.toFixed(2),
      pfEmployee: pf.toFixed(2),
      pfEmployer: pf.toFixed(2),
      professionalTax: String(pt),
      grossSalary: gross.toFixed(2),
      netSalary: net.toFixed(2),
      effectiveFrom: "2024-01-01",
      isActive: true,
    };
  });
  await db.insert(salaryStructures).values(salaryStructureData as any);
  console.log("✅ Salary structures created");

  // ── Employee Salary Assignments ───────────────────────────────────────────
  await db.insert(employeeSalary).values(salaryStructureData.map((s, i) => ({
    employeeId: s.employeeId,
    ctcAnnual: empRows[i].ctc,
    basic: s.basic,
    effectiveFrom: "2024-01-01",
    isActive: true,
  })) as any);

  // ── Tax Declarations ──────────────────────────────────────────────────────
  await db.insert(employeeTaxDeclarations).values(insertedEmps.map(e => ({
    employeeId: e.id,
    financialYear: "2025-2026",
    regime: "new",
    status: "approved"
  })) as any);
  console.log("✅ Tax declarations created");

  // ── Payroll Run ───────────────────────────────────────────────────────────
  const prevMonth = today.getMonth() === 0 ? 12 : today.getMonth();
  const prevYear = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();
  const [payRun] = await db.insert(payrollRuns).values({
    companyId: company.id, month: prevMonth, year: prevYear,
    status: "processed", totalEmployees: insertedEmps.length,
    totalGross: "2580000.00", totalDeductions: "215000.00",
    totalNet: "2365000.00", totalEmployerContributions: "185000.00",
    processedAt: new Date(),
  } as any).returning();

  await db.insert(payslips).values(salaryStructureData.map((s, i) => ({
    payrollRunId: payRun.id, employeeId: insertedEmps[i].id,
    workingDays: 26, presentDays: 25 as any, lopDays: "1.5", paidDays: "24.5",
    grossSalary: s.grossSalary,
    totalDeductions: (parseFloat(s.pfEmployee) + parseFloat(s.professionalTax)).toFixed(2),
    netSalary: s.netSalary, status: "finalized",
    earnings: { "Basic": s.basic, "HRA": s.hra, "TA": s.ta, "Special Allowance": s.specialAllowance },
    deductions: { "PF Employee": s.pfEmployee, "Professional Tax": s.professionalTax },
    employerContributions: { "PF Employer": s.pfEmployer },
  })) as any);
  console.log("✅ Payroll run + payslips created");

  // ── Review Cycle + Goals + Reviews ────────────────────────────────────────
  const [cycle] = await db.insert(reviewCycles).values({
    companyId: company.id, name: "Annual Review 2024", year: 2024,
    frequency: "annual", startDate: "2024-11-01", endDate: "2024-12-31",
    selfReviewDeadline: "2024-11-30", managerReviewDeadline: "2024-12-20", status: "active",
  }).returning();

  await db.insert(goals).values([
    { employeeId: insertedEmps[0].id, reviewCycleId: cycle.id, title: "Deliver Cloud Migration v2.0", type: "okr", status: "in_progress", progress: "65", weightage: "30", dueDate: "2024-12-31", visibility: "manager" },
    { employeeId: insertedEmps[3].id, reviewCycleId: cycle.id, title: "Complete React Certification", type: "individual", status: "completed", progress: "100", weightage: "25", dueDate: "2024-10-31" },
    { employeeId: insertedEmps[6].id, reviewCycleId: cycle.id, title: "Reduce Bug Backlog by 50%", type: "kpi", status: "in_progress", progress: "45", weightage: "35", dueDate: "2024-12-31" },
    { employeeId: insertedEmps[2].id, reviewCycleId: cycle.id, title: "Hire 5 Senior Engineers", type: "kpi", status: "in_progress", progress: "60", weightage: "40", dueDate: "2024-12-31" },
    { employeeId: insertedEmps[1].id, reviewCycleId: cycle.id, title: "Implement HRMS system", type: "individual", status: "completed", progress: "100", weightage: "50", dueDate: "2024-09-30" },
  ] as any);

  await db.insert(reviews).values([
    { employeeId: insertedEmps[3].id, reviewerId: insertedEmps[2].id, reviewCycleId: cycle.id, selfRating: "4.2", selfComments: "I have performed well this year.", managerRating: "4.5", managerComments: "Excellent performance.", finalRating: "4.4", status: "finalized", submittedAt: new Date(), finalizedAt: new Date() },
    { employeeId: insertedEmps[6].id, reviewerId: insertedEmps[2].id, reviewCycleId: cycle.id, selfRating: "3.8", selfComments: "Good year overall.", status: "self_submitted", submittedAt: new Date() },
    { employeeId: insertedEmps[7].id, reviewerId: insertedEmps[2].id, reviewCycleId: cycle.id, status: "pending" },
  ] as any);
  console.log("✅ Reviews & goals created");

  // ── Jobs ──────────────────────────────────────────────────────────────────
  const jobsData = [
    { companyId: company.id, title: "Senior React Developer", slug: "senior-react-developer", departmentId: engDept.id, description: "Build scalable frontend applications with React 18...", requirements: "5+ years React experience, TypeScript, Node.js", responsibilities: "Design and build scalable frontend applications", employmentType: "full_time", workLocation: "hybrid", location: "Hyderabad", minExperience: 5, maxExperience: 8, minSalary: "1200000", maxSalary: "2000000", currency: "INR", skillsRequired: ["React", "TypeScript", "Node.js", "AWS"], openings: 2, visibility: "external", status: "open", postedAt: new Date(), closingDate: fmt(addDays(today, 60)) },
    { companyId: company.id, title: "HR Business Partner", slug: "hr-business-partner", departmentId: hrDept.id, description: "Partner with business leaders on HR strategy...", requirements: "MBA HR, 4+ years experience", responsibilities: "Partner with leadership on HR strategies", employmentType: "full_time", workLocation: "office", location: "Hyderabad", minExperience: 4, maxExperience: 7, minSalary: "800000", maxSalary: "1400000", currency: "INR", skillsRequired: ["HR", "HRBP", "Talent Management"], openings: 1, visibility: "external", status: "open", postedAt: new Date(), closingDate: fmt(addDays(today, 45)) },
    { companyId: company.id, title: "DevOps Engineer", slug: "devops-engineer", departmentId: engDept.id, description: "Build and maintain CI/CD pipelines and cloud infrastructure...", requirements: "3+ years DevOps, Kubernetes, AWS", responsibilities: "Maintain infrastructure and deployment pipelines", employmentType: "full_time", workLocation: "remote", location: "Remote India", minExperience: 3, maxExperience: 6, minSalary: "1000000", maxSalary: "1800000", currency: "INR", skillsRequired: ["Kubernetes", "AWS", "Docker", "CI/CD"], openings: 1, visibility: "both", status: "open", postedAt: addDays(today, -15), closingDate: fmt(addDays(today, 30)) },
    { companyId: company.id, title: "Product Manager", slug: "product-manager", departmentId: pmDept.id, description: "Lead product strategy for our enterprise platform...", requirements: "5+ years PM experience, B2B SaaS", responsibilities: "Define product roadmap and prioritize features", employmentType: "full_time", workLocation: "hybrid", location: "Hyderabad", minExperience: 5, maxExperience: 10, minSalary: "1500000", maxSalary: "2500000", currency: "INR", skillsRequired: ["Product Strategy", "Agile", "B2B SaaS"], openings: 1, visibility: "external", status: "draft" },
  ];
  const insertedJobs = await db.insert(jobs).values(jobsData as any).returning();

  const candData = [
    { companyId: company.id, jobId: insertedJobs[0].id, firstName: "Amit", lastName: "Shah", email: "amit.shah@gmail.com", phone: "+91-9000000001", currentCompany: "Infosys", currentDesignation: "Senior Developer", currentCtc: "900000", expectedCtc: "1500000", noticePeriodDays: 60, totalExperienceMonths: 72, source: "linkedin", currentStage: "interview", status: "active" },
    { companyId: company.id, jobId: insertedJobs[0].id, firstName: "Smita", lastName: "Kulkarni", email: "smita.k@yahoo.com", phone: "+91-9000000002", currentCompany: "TCS", currentDesignation: "Tech Lead", currentCtc: "1100000", expectedCtc: "1800000", noticePeriodDays: 90, totalExperienceMonths: 84, source: "naukri", currentStage: "offer", status: "active" },
    { companyId: company.id, jobId: insertedJobs[0].id, firstName: "Kartik", lastName: "Bose", email: "kartik.bose@hotmail.com", phone: "+91-9000000003", currentCompany: "Wipro", currentDesignation: "Software Engineer", currentCtc: "700000", expectedCtc: "1200000", noticePeriodDays: 30, totalExperienceMonths: 60, source: "careers_page", currentStage: "screening", status: "active" },
    { companyId: company.id, jobId: insertedJobs[1].id, firstName: "Lakshmi", lastName: "Prabhu", email: "lakshmi.p@gmail.com", phone: "+91-9000000004", currentCompany: "HCL", currentDesignation: "HR Manager", currentCtc: "800000", expectedCtc: "1200000", noticePeriodDays: 45, totalExperienceMonths: 60, source: "linkedin", currentStage: "applied", status: "active" },
    { companyId: company.id, jobId: insertedJobs[1].id, firstName: "Vivek", lastName: "Jain", email: "vivek.jain@gmail.com", phone: "+91-9000000005", currentCompany: "Accenture", currentDesignation: "HRBP", currentCtc: "950000", expectedCtc: "1400000", noticePeriodDays: 60, totalExperienceMonths: 72, source: "referral", currentStage: "interview", status: "active" },
    { companyId: company.id, jobId: insertedJobs[2].id, firstName: "Nitin", lastName: "Arora", email: "nitin.arora@gmail.com", phone: "+91-9000000006", currentCompany: "Amazon", currentDesignation: "DevOps Engineer", currentCtc: "1200000", expectedCtc: "1800000", noticePeriodDays: 30, totalExperienceMonths: 48, source: "direct", currentStage: "applied", status: "active" },
    { companyId: company.id, jobId: insertedJobs[2].id, firstName: "Geeta", lastName: "Nambiar", email: "geeta.n@gmail.com", phone: "+91-9000000007", currentCompany: "Flipkart", currentDesignation: "SRE", currentCtc: "1400000", expectedCtc: "1800000", noticePeriodDays: 60, totalExperienceMonths: 60, source: "linkedin", currentStage: "screening", status: "active" },
    { companyId: company.id, jobId: insertedJobs[0].id, firstName: "Rohit", lastName: "Pandey", email: "rohit.pandey@gmail.com", phone: "+91-9000000008", currentCompany: "Startups", currentDesignation: "Frontend Dev", currentCtc: "600000", expectedCtc: "1000000", noticePeriodDays: 15, totalExperienceMonths: 36, source: "direct", currentStage: "rejected", status: "rejected" },
    { companyId: company.id, jobId: insertedJobs[0].id, firstName: "Preethi", lastName: "Ganesh", email: "preethi.g@gmail.com", phone: "+91-9000000009", currentCompany: "Zoho", currentDesignation: "Senior Dev", currentCtc: "1000000", expectedCtc: "1600000", noticePeriodDays: 30, totalExperienceMonths: 78, source: "naukri", currentStage: "hired", status: "active" },
    { companyId: company.id, jobId: insertedJobs[2].id, firstName: "Arun", lastName: "Sharma", email: "arun.sharma@gmail.com", phone: "+91-9000000010", currentCompany: "IBM", currentDesignation: "Cloud Engineer", currentCtc: "1100000", expectedCtc: "1600000", noticePeriodDays: 45, totalExperienceMonths: 54, source: "linkedin", currentStage: "interview", status: "active" },
  ];
  const insertedCandidates = await db.insert(candidates).values(candData as any).returning();

  await db.insert(interviews).values([
    { candidateId: insertedCandidates[0].id, jobId: insertedJobs[0].id, roundNumber: 1, roundName: "HR Screening", interviewType: "hr", scheduledAt: addDays(today, 2), durationMinutes: 30, mode: "video", meetLink: "https://meet.google.com/abc-def-ghi", interviewers: [{ employeeId: insertedEmps[4].id, name: "Rohan Joshi" }], status: "scheduled" },
    { candidateId: insertedCandidates[1].id, jobId: insertedJobs[0].id, roundNumber: 2, roundName: "Technical Round", interviewType: "technical", scheduledAt: addDays(today, -5), durationMinutes: 90, mode: "video", meetLink: "https://meet.google.com/xyz-123", interviewers: [{ employeeId: insertedEmps[2].id, name: "Vikram Singh" }], status: "completed", overallRating: "4.5", recommendation: "strong_yes" },
    { candidateId: insertedCandidates[4].id, jobId: insertedJobs[1].id, roundNumber: 1, roundName: "HR Round", interviewType: "hr", scheduledAt: addDays(today, 3), durationMinutes: 45, mode: "in_person", interviewers: [{ employeeId: insertedEmps[1].id, name: "Shruti Gupta" }], status: "scheduled" },
  ] as any);
  console.log("✅ Jobs, candidates & interviews created");

  // ── Notifications ─────────────────────────────────────────────────────────
  const notifData: any[] = [];
  for (const u of [adminUser, hrUser, managerUser, empUser]) {
    notifData.push(
      { userId: u.id, companyId: company.id, type: "leave", title: "Leave Request Submitted", message: "Leave request for Dec 5-7 submitted for approval.", isRead: false, actionUrl: "/leave" },
      { userId: u.id, companyId: company.id, type: "payroll", title: "Payslip Generated", message: `Payslip for ${prevMonth}/${prevYear} is now available.`, isRead: false, actionUrl: "/payroll" },
      { userId: u.id, companyId: company.id, type: "performance", title: "Review Cycle Started", message: "Annual Review 2024 has started. Submit your self-review.", isRead: Math.random() > 0.5, actionUrl: "/performance/reviews" },
    );
  }
  await db.insert(notifications).values(notifData);
  console.log("✅ Notifications created");

  // ── Route Tables ──────────────────────────────────────────────────────────
  const routeTableData = [
    { key: "dashboard", label: "Dashboard", icon: "LayoutDashboard", path: "/dashboard", module: "dashboard", orderIndex: 1 },
    { key: "employees", label: "Employees", icon: "Users", path: "/employees", module: "employees", orderIndex: 2 },
    { key: "attendance", label: "Attendance", icon: "Clock", path: "/attendance", module: "attendance", orderIndex: 3 },
    { key: "leave", label: "Leave", icon: "CalendarOff", path: "/leave", module: "leave", orderIndex: 4, badgeType: "count", badgeSource: "/api/leave/pending-count" },
    { key: "payroll", label: "Payroll", icon: "Wallet", path: "/payroll", module: "payroll", orderIndex: 5 },
    { key: "performance", label: "Performance", icon: "TrendingUp", path: "/performance", module: "performance", orderIndex: 6 },
    { key: "recruitment", label: "Recruitment", icon: "Briefcase", path: "/recruitment", module: "recruitment", orderIndex: 7, badgeType: "count", badgeSource: "/api/recruitment/pending-count" },
    { key: "import_export", label: "Import & Export", icon: "ArrowLeftRight", path: "/import-export", module: "import_export", orderIndex: 8 },
    { key: "email_templates", label: "Email Templates", icon: "Mail", path: "/email-templates", module: "email_templates", orderIndex: 9 },
    { key: "email_logs", label: "Email Log", icon: "Mail", path: "/email-logs", module: "email_logs", orderIndex: 10 },
    { key: "careers", label: "Careers Page", icon: "Globe", path: "/careers", module: "careers", orderIndex: 11 },
    { key: "analytics", label: "Analytics", icon: "BarChart3", path: "/analytics", module: "analytics", orderIndex: 12 },
    { key: "rbac", label: "Roles & Permissions", icon: "ShieldCheck", path: "/rbac", module: "rbac", orderIndex: 13 },
    { key: "audit", label: "Audit Log", icon: "ScrollText", path: "/audit", module: "audit", orderIndex: 14 },
    { key: "offboarding", label: "Offboarding", icon: "LogOut", path: "/offboarding", module: "offboarding", orderIndex: 15 },
    { key: "settings", label: "Settings", icon: "Settings", path: "/settings", module: "settings", orderIndex: 16 },
  ];
  const insertedRoutes = await db.insert(routeTables).values(routeTableData as any).returning();
  const routeMap: Record<string, number> = {};
  for (const r of insertedRoutes) routeMap[r.key] = r.id;
  console.log("✅ Route tables created");

  const childrenData = [
    { routeTableId: routeMap.dashboard, label: "Dashboard", path: "/dashboard", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.employees, label: "All Employees", path: "/employees", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.employees, label: "Add Employee", path: "/employees/new", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.employees, label: "Org Chart", path: "/employees/org-chart", isVisibleInSidebar: true, orderIndex: 3 },
    { routeTableId: routeMap.employees, label: "Import Employees", path: "/employees/import", isVisibleInSidebar: true, orderIndex: 4 },
    { routeTableId: routeMap.employees, label: "Employee Detail", path: "/employees/:id", pathPattern: "^/employees/[^/]+$", isVisibleInSidebar: false, orderIndex: 99 },
    { routeTableId: routeMap.employees, label: "Edit Employee", path: "/employees/:id/edit", pathPattern: "^/employees/[^/]+/edit$", isVisibleInSidebar: false, orderIndex: 100 },
    { routeTableId: routeMap.attendance, label: "Live Attendance", path: "/attendance", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.attendance, label: "Attendance Report", path: "/attendance/report", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.attendance, label: "Regularization", path: "/attendance/regularize", isVisibleInSidebar: true, orderIndex: 3 },
    { routeTableId: routeMap.leave, label: "My Leave", path: "/leave", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.leave, label: "Apply Leave", path: "/leave/request", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.leave, label: "Approvals", path: "/leave/approvals", isVisibleInSidebar: true, orderIndex: 3 },
    { routeTableId: routeMap.leave, label: "Team Calendar", path: "/leave/calendar", isVisibleInSidebar: true, orderIndex: 4 },
    { routeTableId: routeMap.leave, label: "Leave Types", path: "/leave/types", isVisibleInSidebar: true, orderIndex: 5 },
    { routeTableId: routeMap.leave, label: "Leave Report", path: "/leave/report", isVisibleInSidebar: true, orderIndex: 6 },
    { routeTableId: routeMap.payroll, label: "Payroll Runs", path: "/payroll", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.payroll, label: "Run Payroll", path: "/payroll/run/new", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.payroll, label: "Salary Structures", path: "/payroll/structures", isVisibleInSidebar: true, orderIndex: 3 },
    { routeTableId: routeMap.payroll, label: "Salary Components", path: "/payroll/components", isVisibleInSidebar: true, orderIndex: 4 },
    { routeTableId: routeMap.payroll, label: "Employee Salaries", path: "/payroll/employee-salary", isVisibleInSidebar: true, orderIndex: 5 },
    { routeTableId: routeMap.payroll, label: "Payroll Report", path: "/payroll/report", isVisibleInSidebar: true, orderIndex: 6 },
    { routeTableId: routeMap.performance, label: "Overview", path: "/performance", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.performance, label: "Goals", path: "/performance/goals", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.performance, label: "Review Cycles", path: "/performance/reviews", isVisibleInSidebar: true, orderIndex: 3 },
    { routeTableId: routeMap.performance, label: "Calibration", path: "/performance/calibration", isVisibleInSidebar: true, orderIndex: 4 },
    { routeTableId: routeMap.recruitment, label: "Jobs", path: "/recruitment", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.recruitment, label: "Post a Job", path: "/recruitment/jobs/new", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.recruitment, label: "All Candidates", path: "/recruitment/candidates", isVisibleInSidebar: true, orderIndex: 3 },
    { routeTableId: routeMap.recruitment, label: "Interviews", path: "/recruitment/interviews", isVisibleInSidebar: true, orderIndex: 4 },
    { routeTableId: routeMap.recruitment, label: "Offers", path: "/recruitment/offers", isVisibleInSidebar: true, orderIndex: 5 },
    { routeTableId: routeMap.recruitment, label: "Pipeline", path: "/recruitment/jobs/:id", pathPattern: "^/recruitment/jobs/[^/]+$", isVisibleInSidebar: false, orderIndex: 99 },
    { routeTableId: routeMap.recruitment, label: "Candidate Profile", path: "/recruitment/candidates/:id", pathPattern: "^/recruitment/candidates/[^/]+$", isVisibleInSidebar: false, orderIndex: 100 },
    { routeTableId: routeMap.import_export, label: "Hub", path: "/import-export", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.import_export, label: "New Import", path: "/import-export/new", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.import_export, label: "Saved Templates", path: "/import-export/templates", isVisibleInSidebar: true, orderIndex: 3 },
    { routeTableId: routeMap.email_templates, label: "All Templates", path: "/email-templates", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.email_templates, label: "New Template", path: "/email-templates/new", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.email_templates, label: "Edit Template", path: "/email-templates/:id/edit", pathPattern: "^/email-templates/[^/]+/edit$", isVisibleInSidebar: false, orderIndex: 99 },
    { routeTableId: routeMap.email_logs, label: "Email Log", path: "/email-logs", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.careers, label: "Page Settings", path: "/careers/settings", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.careers, label: "Preview", path: "/careers/preview", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.analytics, label: "Overview", path: "/analytics", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.analytics, label: "Headcount", path: "/analytics/headcount", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.analytics, label: "Attrition", path: "/analytics/attrition", isVisibleInSidebar: true, orderIndex: 3 },
    { routeTableId: routeMap.analytics, label: "Payroll Trends", path: "/analytics/payroll", isVisibleInSidebar: true, orderIndex: 4 },
    { routeTableId: routeMap.analytics, label: "Recruitment Funnel", path: "/analytics/recruitment", isVisibleInSidebar: true, orderIndex: 5 },
    { routeTableId: routeMap.rbac, label: "Roles", path: "/rbac/roles", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.rbac, label: "Users & Access", path: "/rbac/users", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.rbac, label: "Permission Matrix", path: "/rbac/roles/:id", pathPattern: "^/rbac/roles/[^/]+$", isVisibleInSidebar: false, orderIndex: 99 },
    { routeTableId: routeMap.audit, label: "Audit Log", path: "/audit", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.offboarding, label: "Offboarding Cases", path: "/offboarding", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.offboarding, label: "Case Detail", path: "/offboarding/:id", pathPattern: "^/offboarding/[^/]+$", isVisibleInSidebar: false, orderIndex: 99 },
    { routeTableId: routeMap.settings, label: "Company Profile", path: "/settings/company", isVisibleInSidebar: true, orderIndex: 1 },
    { routeTableId: routeMap.settings, label: "Payroll Config", path: "/settings/payroll", isVisibleInSidebar: true, orderIndex: 2 },
    { routeTableId: routeMap.settings, label: "Leave Policies", path: "/settings/leave", isVisibleInSidebar: true, orderIndex: 3 },
    { routeTableId: routeMap.settings, label: "Attendance Rules", path: "/settings/attendance", isVisibleInSidebar: true, orderIndex: 4 },
    { routeTableId: routeMap.settings, label: "Notifications", path: "/settings/notifications", isVisibleInSidebar: true, orderIndex: 5 },
    { routeTableId: routeMap.settings, label: "Branding", path: "/settings/branding", isVisibleInSidebar: true, orderIndex: 6 },
  ];
  const insertedChildren = await db.insert(routeChildren).values(childrenData as any).returning();
  console.log("✅ Route children created:", insertedChildren.length);

  // ── Role Route Permissions ─────────────────────────────────────────────────
  const allRouteIds = Object.values(routeMap);
  const permRows: any[] = [];

  const managerAllowed = [routeMap.dashboard, routeMap.employees, routeMap.attendance, routeMap.leave, routeMap.performance, routeMap.recruitment, routeMap.analytics];
  const employeeAllowed = [routeMap.dashboard, routeMap.attendance, routeMap.leave, routeMap.performance, routeMap.recruitment];
  const recruiterAllowed = [routeMap.dashboard, routeMap.recruitment, routeMap.email_templates];
  const payrollAllowed = [routeMap.dashboard, routeMap.payroll, routeMap.analytics, routeMap.employees, routeMap.import_export];
  const hrDenied = [routeMap.rbac, routeMap.audit];

  for (const routeId of allRouteIds) {
    permRows.push({ roleId: superAdminRole.id, routeTableId: routeId, canAccess: true });
    permRows.push({ roleId: hrAdminRole.id, routeTableId: routeId, canAccess: !hrDenied.includes(routeId) });
    permRows.push({ roleId: managerRole.id, routeTableId: routeId, canAccess: managerAllowed.includes(routeId) });
    permRows.push({ roleId: employeeRole.id, routeTableId: routeId, canAccess: employeeAllowed.includes(routeId) });
    permRows.push({ roleId: recruiterRole.id, routeTableId: routeId, canAccess: recruiterAllowed.includes(routeId) });
    permRows.push({ roleId: payrollRole.id, routeTableId: routeId, canAccess: payrollAllowed.includes(routeId) });
  }
  await db.insert(roleRoutePermissions).values(permRows);

  const childPermRows: any[] = [];
  for (const child of insertedChildren) {
    childPermRows.push({ roleId: superAdminRole.id, routeChildId: child.id, canAccess: true });
    childPermRows.push({ roleId: hrAdminRole.id, routeChildId: child.id, canAccess: !hrDenied.includes(child.routeTableId) });
    childPermRows.push({ roleId: managerRole.id, routeChildId: child.id, canAccess: managerAllowed.includes(child.routeTableId) });
    childPermRows.push({ roleId: employeeRole.id, routeChildId: child.id, canAccess: employeeAllowed.includes(child.routeTableId) });
    childPermRows.push({ roleId: recruiterRole.id, routeChildId: child.id, canAccess: recruiterAllowed.includes(child.routeTableId) });
    childPermRows.push({ roleId: payrollRole.id, routeChildId: child.id, canAccess: payrollAllowed.includes(child.routeTableId) });
  }
  await db.insert(roleChildRoutePermissions).values(childPermRows);
  console.log("✅ Route permissions created");

  // ── Email Templates ────────────────────────────────────────────────────────
  await db.insert(emailTemplates).values([
    { name: "Welcome Email", slug: "welcome_employee", subject: "Welcome to {{company_name}}, {{employee_name}}!", bodyHtml: `<h2>Welcome, {{employee_name}}!</h2><p>We are thrilled to have you join <strong>{{company_name}}</strong> as <strong>{{designation}}</strong>.</p><p>Your Employee ID: <strong>{{emp_id}}</strong></p><p>Joining Date: <strong>{{joining_date}}</strong></p><br><p>Best regards,<br>HR Team</p>`, variables: ["employee_name", "company_name", "designation", "emp_id", "joining_date"], category: "onboarding", triggerEvent: "employee_created", isSystemTemplate: true, companyId: company.id },
    { name: "Leave Approval", slug: "leave_approved", subject: "Leave Approved: {{leave_type}} {{from_date}} to {{to_date}}", bodyHtml: `<h2>Leave Approved ✅</h2><p>Dear {{employee_name}},</p><p>Your <strong>{{leave_type}}</strong> leave for {{from_date}} to {{to_date}} ({{total_days}} days) has been <span style="color:green">approved</span>.</p><br><p>HR Team</p>`, variables: ["employee_name", "leave_type", "from_date", "to_date", "total_days"], category: "leave", triggerEvent: "leave_approved", isSystemTemplate: true, companyId: company.id },
    { name: "Leave Rejection", slug: "leave_rejected", subject: "Leave Rejected: {{leave_type}}", bodyHtml: `<h2>Leave Rejected ❌</h2><p>Dear {{employee_name}},</p><p>Your <strong>{{leave_type}}</strong> leave has been <span style="color:red">rejected</span>.</p><p>Reason: {{rejection_reason}}</p><br><p>HR Team</p>`, variables: ["employee_name", "leave_type", "rejection_reason"], category: "leave", triggerEvent: "leave_rejected", isSystemTemplate: true, companyId: company.id },
    { name: "Payslip Generated", slug: "payslip_generated", subject: "Payslip for {{month_year}} is Ready", bodyHtml: `<h2>Payslip Available 📄</h2><p>Dear {{employee_name}},</p><p>Your payslip for <strong>{{month_year}}</strong> is available.</p><ul><li>Gross: ₹{{gross_salary}}</li><li>Deductions: ₹{{total_deductions}}</li><li>Net: ₹{{net_salary}}</li></ul><p>Finance Team</p>`, variables: ["employee_name", "month_year", "gross_salary", "total_deductions", "net_salary"], category: "payroll", triggerEvent: "payslip_generated", isSystemTemplate: true, companyId: company.id },
    { name: "Interview Scheduled", slug: "interview_scheduled", subject: "Interview: {{job_title}} at {{company_name}} - {{interview_date}}", bodyHtml: `<h2>Interview Scheduled 📅</h2><p>Dear {{candidate_name}},</p><p>Your interview for <strong>{{job_title}}</strong> is scheduled:</p><ul><li>Date: {{interview_date}}</li><li>Mode: {{interview_mode}}</li><li>Link: <a href="{{meet_link}}">{{meet_link}}</a></li></ul><p>Recruitment Team</p>`, variables: ["candidate_name", "job_title", "company_name", "interview_date", "interview_mode", "meet_link"], category: "recruitment", triggerEvent: "interview_scheduled", isSystemTemplate: true, companyId: company.id },
    { name: "Offer Letter", slug: "offer_letter", subject: "Job Offer: {{job_title}} at {{company_name}}", bodyHtml: `<h2>Offer Letter 🎉</h2><p>Dear {{candidate_name}},</p><p>We are pleased to offer you <strong>{{job_title}}</strong> at {{company_name}}.</p><ul><li>CTC: ₹{{ctc}} p.a.</li><li>Joining: {{joining_date}}</li><li>Offer valid till: {{valid_till}}</li></ul><p>Please confirm your acceptance.</p><p>HR Team</p>`, variables: ["candidate_name", "job_title", "company_name", "ctc", "joining_date", "valid_till"], category: "recruitment", triggerEvent: "offer_sent", isSystemTemplate: true, companyId: company.id },
    { name: "Password Reset", slug: "password_reset", subject: "Reset Your HRNexus Password", bodyHtml: `<h2>Password Reset</h2><p>Dear {{user_name}},</p><p>Click below to reset your password:</p><p><a href="{{reset_link}}" style="background:#3b82f6;color:white;padding:10px 20px;border-radius:5px;text-decoration:none">Reset Password</a></p><p>This link expires in 1 hour.</p><p>HRNexus Team</p>`, variables: ["user_name", "reset_link"], category: "auth", triggerEvent: "password_reset", isSystemTemplate: true, companyId: company.id },
    { name: "Review Reminder", slug: "review_reminder", subject: "Action Required: Submit Self-Review by {{deadline}}", bodyHtml: `<h2>Self-Review Due ⏰</h2><p>Dear {{employee_name}},</p><p>The self-review deadline for <strong>{{cycle_name}}</strong> is <strong>{{deadline}}</strong>.</p><p><a href="{{review_link}}">Complete Self-Review →</a></p><p>HR Team</p>`, variables: ["employee_name", "cycle_name", "deadline", "review_link"], category: "performance", triggerEvent: "review_reminder", isSystemTemplate: true, companyId: company.id },
  ] as any);
  console.log("✅ Email templates created");

  // ── Career Page ───────────────────────────────────────────────────────────
  await db.insert(careerPageSettings).values({
    companyId: company.id,
    headline: "Build the Future with TechCorp",
    subHeadline: "Join a team of innovators building world-class products",
    aboutText: "TechCorp is a fast-growing technology company in Hyderabad building enterprise software.",
    cultureText: "We believe in transparency, collaboration, and continuous learning.",
    perks: [
      { icon: "💰", title: "Competitive Salary", description: "Best-in-class compensation with annual reviews" },
      { icon: "🏠", title: "Work From Home", description: "Flexible hybrid work policy" },
      { icon: "📚", title: "Learning Budget", description: "₹50,000 annual L&D budget" },
      { icon: "🏥", title: "Health Insurance", description: "Comprehensive family health coverage" },
      { icon: "🌴", title: "Generous Leave", description: "30+ days of paid time off" },
    ],
    brandColor: "#3b82f6",
    isPublished: true,
    seoTitle: "Careers at TechCorp India",
    seoDescription: "Join TechCorp India and build the future of enterprise software.",
  } as any);

  // ── Onboarding Tasks ──────────────────────────────────────────────────────
  await db.insert(onboardingTasks).values([
    { companyId: company.id, title: "Complete KYC Documents", description: "Submit Aadhaar, PAN, bank details", responsible: "employee", orderIndex: 1, isMandatory: true },
    { companyId: company.id, title: "IT Setup & Access", description: "Laptop, email, Slack, GitHub access", responsible: "hr", orderIndex: 2, isMandatory: true },
    { companyId: company.id, title: "Policy Acknowledgment", description: "Read and sign HR policies", responsible: "employee", orderIndex: 3, isMandatory: true },
    { companyId: company.id, title: "Team Introduction", description: "Meet your team and manager", responsible: "manager", orderIndex: 4, isMandatory: false },
    { companyId: company.id, title: "Background Verification", description: "BGV initiated through vendor", responsible: "hr", orderIndex: 5, isMandatory: true },
    { companyId: company.id, title: "Benefits Enrollment", description: "Health insurance and PF enrollment", responsible: "hr", orderIndex: 6, isMandatory: true },
  ] as any);

  // ── Audit Logs ────────────────────────────────────────────────────────────
  const auditData: any[] = [];
  const mods = ["employees", "leave", "payroll", "recruitment", "settings"];
  const acts = ["create", "update", "view", "export", "delete"];
  for (let i = 0; i < 30; i++) {
    auditData.push({
      companyId: company.id,
      userId: [adminUser, hrUser, managerUser][i % 3].id,
      module: mods[i % 5], action: acts[i % 5],
      recordId: Math.floor(Math.random() * 15) + 1,
      description: `${acts[i % 5]} on ${mods[i % 5]}`,
      ipAddress: `192.168.1.${Math.floor(Math.random() * 100) + 1}`,
    });
  }
  await db.insert(auditLogs).values(auditData);
  console.log("✅ Audit logs created");

  console.log("\n🎉 Database seeded successfully!");
  console.log("📝 Demo Credentials:");
  console.log("  Super Admin:    admin@hrnexus.com / admin123");
  console.log("  HR Admin:       hradmin@techcorp.in / Demo@1234");
  console.log("  Manager:        manager@techcorp.in / Demo@1234");
  console.log("  Employee:       employee@techcorp.in / Demo@1234");
  console.log("  Recruiter:      recruiter@techcorp.in / Demo@1234");
  console.log("  Payroll Mgr:    payroll@techcorp.in / Demo@1234");
}

seed().catch(e => { console.error("❌ Seed failed:", e); process.exit(1); }).finally(() => process.exit(0));
