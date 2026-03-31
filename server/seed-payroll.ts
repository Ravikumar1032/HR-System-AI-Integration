/**
 * Seed script for production-grade payroll system
 * Sets up: salary components, structures, structure-components, employee salaries, PT slabs, tax declarations
 */
import { db } from "./db";
import { sql } from "drizzle-orm";
import {
  salaryComponents, salaryStructures, salaryStructureComponents,
  employeeSalary, employeeTaxDeclarations, statePtSlabs, payrollRuns, payslips, employees
} from "../shared/schema";
import { eq, and } from "drizzle-orm";

async function seedPayroll() {
  console.log("🌱 Starting payroll seed...");

  // 1. Check if already seeded (idempotent)
  const existingComponents = await db.select().from(salaryComponents).where(eq(salaryComponents.isSystem, true));
  const allEmployees = await db.select().from(employees);

  if (allEmployees.length === 0) {
    console.log("No employees found. Aborting.");
    return;
  }

  // ── SALARY COMPONENTS ────────────────────────────────────────────────────
  console.log("Creating salary components...");

  const componentDefs = [
    {
      name: "Basic Salary", code: "BASIC", type: "earning", calcType: "percentage_of_ctc",
      defaultValue: "40", formula: null, isTaxable: true, isPfApplicable: true,
      isEsiApplicable: true, isProrated: true, isSystem: true, displayOrder: 1,
    },
    {
      name: "House Rent Allowance", code: "HRA", type: "earning", calcType: "percentage_of_basic",
      defaultValue: "40", formula: null, isTaxable: false, isPfApplicable: false,
      isEsiApplicable: true, isProrated: true, isSystem: true, displayOrder: 2,
    },
    {
      name: "Transport Allowance", code: "TA", type: "earning", calcType: "flat",
      defaultValue: "1600", formula: null, isTaxable: false, isPfApplicable: false,
      isEsiApplicable: true, isProrated: true, isSystem: false, displayOrder: 3,
    },
    {
      name: "Special Allowance", code: "SPECIAL", type: "earning", calcType: "formula",
      defaultValue: "0", formula: "ctc_monthly - basic - hra - 1600", isTaxable: true,
      isPfApplicable: false, isEsiApplicable: true, isProrated: true, isSystem: false, displayOrder: 4,
    },
    {
      name: "Medical Reimbursement", code: "MEDICAL", type: "earning", calcType: "flat",
      defaultValue: "1250", formula: null, isTaxable: false, isPfApplicable: false,
      isEsiApplicable: false, isProrated: true, isSystem: false, displayOrder: 5,
    },
    {
      name: "Employee PF", code: "EMP_PF", type: "deduction", calcType: "formula",
      defaultValue: "0", formula: "min(basic, 15000) * 0.12", isTaxable: false,
      isPfApplicable: false, isEsiApplicable: false, isProrated: true, isSystem: true, displayOrder: 6,
    },
    {
      name: "Employee ESI", code: "EMP_ESI", type: "deduction", calcType: "formula",
      defaultValue: "0", formula: "gross <= 21000 ? gross * 0.0075 : 0", isTaxable: false,
      isPfApplicable: false, isEsiApplicable: false, isProrated: false, isSystem: true, displayOrder: 7,
    },
    {
      name: "Professional Tax", code: "PT", type: "deduction", calcType: "formula",
      defaultValue: "200", formula: null, isTaxable: false, isPfApplicable: false,
      isEsiApplicable: false, isProrated: false, isSystem: true, displayOrder: 8,
    },
    {
      name: "Income Tax (TDS)", code: "TDS", type: "deduction", calcType: "formula",
      defaultValue: "0", formula: null, isTaxable: false, isPfApplicable: false,
      isEsiApplicable: false, isProrated: false, isSystem: true, displayOrder: 9,
    },
    {
      name: "Employer PF", code: "EMP_R_PF", type: "employer_contribution", calcType: "formula",
      defaultValue: "0", formula: "min(basic, 15000) * 0.12", isTaxable: false,
      isPfApplicable: false, isEsiApplicable: false, isProrated: true, isSystem: true, displayOrder: 10,
    },
    {
      name: "Employer ESI", code: "EMP_R_ESI", type: "employer_contribution", calcType: "formula",
      defaultValue: "0", formula: "gross <= 21000 ? gross * 0.0325 : 0", isTaxable: false,
      isPfApplicable: false, isEsiApplicable: false, isProrated: false, isSystem: true, displayOrder: 11,
    },
  ];

  // Delete and recreate system components
  await db.delete(salaryComponents).where(eq(salaryComponents.isSystem, true));
  const insertedComponents: any[] = [];
  for (const def of componentDefs) {
    const [c] = await db.insert(salaryComponents).values({
      companyId: 1,
      ...def,
      defaultValue: def.defaultValue,
      isActive: true,
      isMandatory: def.isSystem,
    } as any).returning();
    insertedComponents.push(c);
    console.log(`  ✓ Component: ${c.name}`);
  }

  const basicComp = insertedComponents.find(c => c.code === "BASIC")!;
  const hraComp = insertedComponents.find(c => c.code === "HRA")!;
  const taComp = insertedComponents.find(c => c.code === "TA")!;
  const specialComp = insertedComponents.find(c => c.code === "SPECIAL")!;
  const medicalComp = insertedComponents.find(c => c.code === "MEDICAL")!;

  // ── SALARY STRUCTURE TEMPLATE ─────────────────────────────────────────────
  console.log("Creating salary structure template...");

  // Create a proper template structure (not per-employee)
  const [stdStructure] = await db.insert(salaryStructures).values({
    companyId: 1,
    employeeId: null as any,
    name: "Standard Structure",
    description: "Default template: Basic 40% of CTC, HRA 40% of Basic, TA ₹1600 flat, Special Allowance balance",
    isDefault: true,
    isActive: true,
    basic: "0",
    hra: "0",
    ta: "0",
    specialAllowance: "0",
    grossSalary: "0",
    netSalary: "0",
    effectiveFrom: "2024-01-01",
  } as any).returning();

  console.log(`  ✓ Structure: ${stdStructure.name} (id: ${stdStructure.id})`);

  // Link components to the structure
  await db.delete(salaryStructureComponents).where(eq(salaryStructureComponents.structureId, stdStructure.id));

  const structCompDefs = [
    { componentId: basicComp.id, value: "40", orderIndex: 1 },   // 40% of CTC monthly
    { componentId: hraComp.id, value: "40", orderIndex: 2 },     // 40% of basic
    { componentId: taComp.id, value: "1600", orderIndex: 3 },    // flat 1600
    { componentId: specialComp.id, value: null, orderIndex: 4 }, // formula
    { componentId: medicalComp.id, value: "1250", orderIndex: 5 },
  ];

  for (const sc of structCompDefs) {
    await db.insert(salaryStructureComponents).values({
      structureId: stdStructure.id,
      componentId: sc.componentId,
      value: sc.value,
      orderIndex: sc.orderIndex,
    } as any);
  }

  console.log("  ✓ Structure components linked");

  // ── EMPLOYEE SALARY ASSIGNMENTS ───────────────────────────────────────────
  console.log("Assigning salaries to employees...");

  // CTC values for demo employees (varied: junior to senior)
  const ctcMap: Record<number, number> = {};
  const ctcValues = [
    1200000, 1800000, 2400000, 3000000, 1500000,
    900000,  1200000, 600000,  720000,  480000,
    1800000, 3600000, 2100000, 780000,  960000,
  ];

  // Clear existing employee_salary assignments
  await db.execute(sql`DELETE FROM employee_salary`);

  for (let i = 0; i < allEmployees.length; i++) {
    const emp = allEmployees[i];
    const ctcAnnual = ctcValues[i] || 600000;
    ctcMap[emp.id] = ctcAnnual;
    const ctcMonthly = ctcAnnual / 12;
    const basicMonthly = ctcMonthly * 0.40;

    await db.insert(employeeSalary).values({
      employeeId: emp.id,
      structureId: stdStructure.id,
      ctcAnnual: ctcAnnual.toFixed(2),
      basic: basicMonthly.toFixed(2),
      effectiveFrom: "2024-01-01",
      isActive: true,
    } as any);
    console.log(`  ✓ ${emp.firstName} ${emp.lastName}: CTC ₹${(ctcAnnual/100000).toFixed(1)}L`);
  }

  // ── STATE PT SLABS ────────────────────────────────────────────────────────
  console.log("Seeding state PT slabs...");
  await db.execute(sql`DELETE FROM state_pt_slabs`);

  const ptSlabs = [
    // Telangana / Andhra Pradesh
    { stateCode: "TS", minGross: "0", maxGross: "14999", ptAmount: "0", effectiveFrom: "2024-04-01", isActive: true },
    { stateCode: "TS", minGross: "15000", maxGross: "19999", ptAmount: "150", effectiveFrom: "2024-04-01", isActive: true },
    { stateCode: "TS", minGross: "20000", maxGross: null, ptAmount: "200", effectiveFrom: "2024-04-01", isActive: true },
    // Karnataka
    { stateCode: "KA", minGross: "0", maxGross: "14999", ptAmount: "0", effectiveFrom: "2024-04-01", isActive: true },
    { stateCode: "KA", minGross: "15000", maxGross: null, ptAmount: "200", effectiveFrom: "2024-04-01", isActive: true },
    // Maharashtra
    { stateCode: "MH", minGross: "0", maxGross: "7499", ptAmount: "0", effectiveFrom: "2024-04-01", isActive: true },
    { stateCode: "MH", minGross: "7500", maxGross: "9999", ptAmount: "175", effectiveFrom: "2024-04-01", isActive: true },
    { stateCode: "MH", minGross: "10000", maxGross: "24999", ptAmount: "200", effectiveFrom: "2024-04-01", isActive: true },
    { stateCode: "MH", minGross: "25000", maxGross: null, ptAmount: "300", effectiveFrom: "2024-04-01", isActive: true },
    // Tamil Nadu
    { stateCode: "TN", minGross: "0", maxGross: "3500", ptAmount: "0", effectiveFrom: "2024-04-01", isActive: true },
    { stateCode: "TN", minGross: "3501", maxGross: "5000", ptAmount: "22", effectiveFrom: "2024-04-01", isActive: true },
    { stateCode: "TN", minGross: "5001", maxGross: "10000", ptAmount: "57", effectiveFrom: "2024-04-01", isActive: true },
    { stateCode: "TN", minGross: "10001", maxGross: null, ptAmount: "208", effectiveFrom: "2024-04-01", isActive: true },
  ];

  for (const slab of ptSlabs) {
    await db.insert(statePtSlabs).values(slab as any);
  }
  console.log(`  ✓ ${ptSlabs.length} PT slabs seeded`);

  // ── TAX DECLARATIONS ──────────────────────────────────────────────────────
  console.log("Creating tax declarations...");
  await db.execute(sql`DELETE FROM employee_tax_declarations`);

  for (const emp of allEmployees) {
    const ctc = ctcMap[emp.id] || 600000;
    await db.insert(employeeTaxDeclarations).values({
      employeeId: emp.id,
      financialYear: "2025-26",
      regime: "new",
      section80c_elss: (ctc > 1500000 ? 50000 : (ctc > 800000 ? 30000 : 0)).toFixed(2),
      section80c_lic: "0",
      section80c_ppf: "0",
      section80c_fixedDeposit: "0",
      section80c_schoolFees: "0",
      section80c_housingLoanPrincipal: "0",
      section80c_other: "0",
      section80c_total: (ctc > 1500000 ? 50000 : (ctc > 800000 ? 30000 : 0)).toFixed(2),
      section80d_medicalSelf: (ctc > 1000000 ? 25000 : 15000).toFixed(2),
      section80d_medicalParents: "0",
      section80d_total: (ctc > 1000000 ? 25000 : 15000).toFixed(2),
      hra_rentPaid: "0",
      hra_cityType: "non_metro",
      otherIncome: "0",
      interestOnHousingLoan: "0",
      professionalTax: "0",
      status: "submitted",
    } as any);
  }
  console.log(`  ✓ ${allEmployees.length} tax declarations created`);

  // ── COMPLETED PAYROLL RUN (February 2026) ─────────────────────────────────
  console.log("Creating February 2026 payroll run with payslips...");

  // Delete existing payslips for run 1, and reset run 1
  await db.execute(sql`DELETE FROM payslips WHERE payroll_run_id = 1`);
  await db.execute(sql`DELETE FROM payroll_runs WHERE id = 1`);

  const [run] = await db.insert(payrollRuns).values({
    companyId: 1,
    month: 2,
    year: 2026,
    status: "approved",
    workingDays: 20,
    totalEmployees: allEmployees.length,
    processedAt: new Date("2026-02-28"),
    approvedAt: new Date("2026-02-28"),
    notes: "February 2026 payroll - processed and approved",
  } as any).returning();

  console.log(`  ✓ Payroll run created (id: ${run.id})`);

  // Generate payslips for all employees
  let totalGross = 0, totalNet = 0, totalTds = 0, totalEmpPf = 0, totalEmpEsi = 0;

  for (const emp of allEmployees) {
    const ctcAnnual = ctcMap[emp.id] || 600000;
    const ctcMonthly = ctcAnnual / 12;
    const basicMonthly = Math.round(ctcMonthly * 0.40);
    const hraMonthly = Math.round(basicMonthly * 0.40);
    const taMonthly = 1600;
    const specialMonthly = Math.max(0, Math.round(ctcMonthly - basicMonthly - hraMonthly - taMonthly - 1250));
    const medicalMonthly = 1250;
    const grossSalary = basicMonthly + hraMonthly + taMonthly + specialMonthly + medicalMonthly;

    // PF
    const pfWage = Math.min(basicMonthly, 15000);
    const empPf = Math.round(pfWage * 0.12);
    const empRPf = Math.round(pfWage * 0.12);
    const eps = Math.min(Math.round(pfWage * 0.0833), 1250);
    const epf = empRPf - eps;

    // ESI (only if gross <= 21000)
    const esiApplicable = grossSalary <= 21000;
    const empEsi = esiApplicable ? Math.round(grossSalary * 0.0075) : 0;
    const empREsi = esiApplicable ? Math.round(grossSalary * 0.0325) : 0;

    // PT
    const ptAmount = grossSalary < 15000 ? 0 : 200;

    // TDS (simplified for seed - actual engine handles this)
    const annualGross = grossSalary * 12;
    const standardDeduction = 75000;
    const taxable = Math.max(0, annualGross - standardDeduction);
    let annualTax = 0;
    if (taxable > 1500000) annualTax = 150000 + (taxable - 1500000) * 0.30;
    else if (taxable > 1200000) annualTax = 90000 + (taxable - 1200000) * 0.20;
    else if (taxable > 1000000) annualTax = 60000 + (taxable - 1000000) * 0.15;
    else if (taxable > 700000) annualTax = 45000 + (taxable - 700000) * 0.10;
    else if (taxable > 300000) annualTax = (taxable - 300000) * 0.05;
    if (taxable <= 700000) annualTax = 0; // 87A rebate
    annualTax = Math.round(annualTax * 1.04); // +4% cess
    const monthlyTds = Math.round(annualTax / 12);

    const totalDeductions = empPf + empEsi + ptAmount + monthlyTds;
    const netSalary = grossSalary - totalDeductions;

    totalGross += grossSalary;
    totalNet += netSalary;
    totalTds += monthlyTds;
    totalEmpPf += empRPf;
    totalEmpEsi += empREsi;

    await db.insert(payslips).values({
      payrollRunId: run.id,
      employeeId: emp.id,
      month: 2,
      year: 2026,
      workingDays: 20,
      paidDays: "20",
      lopDays: "0",
      presentDays: "20",
      earnings: {
        BASIC: { name: "Basic Salary", amount: basicMonthly, calcBasis: "percentage_of_ctc" },
        HRA: { name: "House Rent Allowance", amount: hraMonthly, calcBasis: "percentage_of_basic" },
        TA: { name: "Transport Allowance", amount: taMonthly, calcBasis: "flat" },
        SPECIAL: { name: "Special Allowance", amount: specialMonthly, calcBasis: "formula" },
        MEDICAL: { name: "Medical Reimbursement", amount: medicalMonthly, calcBasis: "flat" },
      },
      deductions: {
        PF: { name: "Provident Fund", amount: empPf },
        ESI: { name: "Employee ESI", amount: empEsi },
        PT: { name: "Professional Tax", amount: ptAmount },
        TDS: { name: "Income Tax (TDS)", amount: monthlyTds },
      },
      employerContributions: {
        PF: { name: "Employer PF", amount: empRPf, eps, epf },
        ESI: { name: "Employer ESI", amount: empREsi },
      },
      grossSalary: grossSalary.toFixed(2),
      totalDeductions: totalDeductions.toFixed(2),
      netSalary: netSalary.toFixed(2),
      totalEmployerCost: (grossSalary + empRPf + empREsi).toFixed(2),
      taxRegime: "new",
      annualTaxableIncome: taxable.toFixed(2),
      annualTaxLiability: annualTax.toFixed(2),
      tdsThisMonth: monthlyTds.toFixed(2),
      tdsAmount: monthlyTds.toFixed(2),
      ytdGross: (grossSalary * 11).toFixed(2), // Approximate YTD
      ytdTds: (monthlyTds * 11).toFixed(2),
      ytdPfEmployee: (empPf * 11).toFixed(2),
      arrearAmount: "0",
      bonusAmount: "0",
      reimbursementAmount: "0",
      status: "finalized",
    } as any);
  }

  // Update payroll run totals
  await db.execute(sql`
    UPDATE payroll_runs SET
      total_gross = ${totalGross.toFixed(2)},
      total_net = ${totalNet.toFixed(2)},
      total_tds = ${totalTds.toFixed(2)},
      total_employer_pf = ${totalEmpPf.toFixed(2)},
      total_employer_esi = ${totalEmpEsi.toFixed(2)},
      total_cost_to_company = ${(totalGross + totalEmpPf + totalEmpEsi).toFixed(2)},
      total_deductions = ${(totalTds + totalEmpPf).toFixed(2)},
      total_employer_contributions = ${(totalEmpPf + totalEmpEsi).toFixed(2)}
    WHERE id = ${run.id}
  `);

  console.log(`  ✓ ${allEmployees.length} payslips created`);
  console.log(`  Total Gross: ₹${(totalGross/100).toFixed(0)} | Net: ₹${(totalNet/100).toFixed(0)} | TDS: ₹${(totalTds/100).toFixed(0)}`);

  console.log("\n✅ Payroll seed completed successfully!");
}

seedPayroll().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
