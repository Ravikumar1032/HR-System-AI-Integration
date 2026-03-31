import { 
  SalaryComponent, 
  StatePtSlab
} from "../../shared/schema";

/**
 * 1. calculatePaidDays
 * Pure function to calculate paid days, effective working days and partial month status
 */
export function calculatePaidDays({
  workingDays,
  lopDays,
  joinDate,
  exitDate,
  month,
  year
}: {
  workingDays: number;
  lopDays: number;
  joinDate?: string;
  exitDate?: string;
  month: number;
  year: number;
}) {
  const daysInMonth = new Date(year, month, 0).getDate();
  let effectiveWorkingDays = workingDays;
  let isPartialMonth = false;

  // Handle joining/exit in the middle of the month
  if (joinDate) {
    const jDate = new Date(joinDate);
    if (jDate.getFullYear() === year && jDate.getMonth() + 1 === month) {
      const activeDays = daysInMonth - jDate.getDate() + 1;
      const reductionFactor = activeDays / daysInMonth;
      effectiveWorkingDays = Math.round(workingDays * reductionFactor * 10) / 10;
      isPartialMonth = true;
    }
  }

  if (exitDate) {
    const eDate = new Date(exitDate);
    if (eDate.getFullYear() === year && eDate.getMonth() + 1 === month) {
      const activeDays = eDate.getDate();
      const reductionFactor = activeDays / daysInMonth;
      // If already partial due to join, apply further reduction
      effectiveWorkingDays = Math.round(effectiveWorkingDays * reductionFactor * 10) / 10;
      isPartialMonth = true;
    }
  }

  const paidDays = Math.max(0, effectiveWorkingDays - lopDays);

  return {
    paidDays,
    effectiveWorkingDays,
    isPartialMonth
  };
}

/**
 * 2. calculateGrossEarnings
 * Pure function to calculate earnings for all components
 */
export function calculateGrossEarnings({
  components,
  ctcAnnual,
  paidDays,
  workingDays
}: {
  components: (SalaryComponent & { value?: string | number, formulaOverride?: string })[];
  ctcAnnual: number;
  paidDays: number;
  workingDays: number;
}) {
  const ctcMonthly = ctcAnnual / 12;
  const earnings: Record<string, { name: string; amount: number; calcBasis: string }> = {};
  let grossSalary = 0;
  let basicMonthly = 0;

  // First pass: Calculate independent components (flat, ctc_annual, ctc_monthly)
  // and identify basic for percentage calculations
  
  // Sort: BASIC first, then non-formula earnings, then formula components last (they depend on others)
  const sortedComponents = [...components].sort((a, b) => {
    if (a.code === 'BASIC') return -1;
    if (b.code === 'BASIC') return 1;
    if (a.calcType === 'formula' && b.calcType !== 'formula') return 1;
    if (a.calcType !== 'formula' && b.calcType === 'formula') return -1;
    return 0;
  });

  for (const comp of sortedComponents) {
    let amount = 0;
    const value = parseFloat(comp.value?.toString() || "0");
    const calcType = comp.calcType;

    if (calcType === 'flat') {
      amount = value;
    } else if (calcType === 'percentage_of_ctc') {
      amount = (ctcMonthly * value) / 100;
    } else if (calcType === 'percentage_of_basic') {
      amount = (basicMonthly * value) / 100;
    } else if (calcType === 'formula') {
      // Build vars including all already-computed components (lowercase code = variable name)
      const componentVars: Record<string, number> = {};
      for (const [code, data] of Object.entries(earnings)) {
        componentVars[code.toLowerCase()] = data.amount;
      }
      const formula = comp.formulaOverride || comp.formula || "";
      amount = evaluateFormula(formula, {
        basic: basicMonthly,
        ctc_monthly: ctcMonthly,
        ctc_annual: ctcAnnual,
        working_days: workingDays,
        paid_days: paidDays,
        ...componentVars
      });
    }

    // Prorate if applicable
    // Assume isProrated is true by default for earnings unless specified (based on task desc)
    // Note: schema update T001 adds isProrated, but we use a fallback for now
    const isProrated = (comp as any).isProrated !== false; 
    if (isProrated && workingDays > 0) {
      amount = (amount * paidDays) / workingDays;
    }

    amount = Math.round(amount * 100) / 100;
    
    if (comp.type === 'earning') {
      earnings[comp.code] = {
        name: comp.name,
        amount,
        calcBasis: calcType
      };
      grossSalary += amount;
      if (comp.code === 'BASIC') {
        basicMonthly = amount;
      }
    }
  }

  return {
    earnings,
    grossSalary: Math.round(grossSalary * 100) / 100,
    basicMonthly: Math.round(basicMonthly * 100) / 100
  };
}

/**
 * Helper to evaluate simple formulas
 */
function evaluateFormula(formula: string, vars: Record<string, number>): number {
  try {
    if (!formula) return 0;
    // Replace variables with values (longest keys first to avoid partial replacement)
    let evalStr = formula;
    const sortedKeys = Object.keys(vars).sort((a, b) => b.length - a.length);
    for (const key of sortedKeys) {
      evalStr = evalStr.replace(new RegExp(`\\b${key}\\b`, 'g'), vars[key].toString());
    }
    // Safety check: only allow math/ternary/comparison chars
    if (/[^0-9+\-*/().\s?:<>=!]/.test(evalStr)) return 0;
    // eslint-disable-next-line no-eval
    const result = eval(evalStr);
    return typeof result === 'number' && isFinite(result) ? result : 0;
  } catch (e) {
    console.error("Formula evaluation error:", formula, e);
    return 0;
  }
}

/**
 * 3. calculatePF
 * Pure function for Indian PF calculation
 */
export function calculatePF({
  basicMonthly,
  paidDays,
  workingDays,
  pfRegistered = true
}: {
  basicMonthly: number;
  paidDays: number;
  workingDays: number;
  pfRegistered?: boolean;
}) {
  if (!pfRegistered) {
    return { employeePf: 0, employerPf: 0, eps: 0, epfDiff: 0, pfWage: 0 };
  }

  // PF Ceiling is 15000 per month
  const pfWage = Math.min(basicMonthly, 15000);
  
  const employeePf = Math.round(pfWage * 0.12);
  const employerPf = Math.round(pfWage * 0.12);
  
  // EPS = 8.33% of wage (capped at 1250)
  const eps = Math.min(Math.round(pfWage * 0.0833), 1250);
  const epfDiff = employerPf - eps;

  return {
    employeePf,
    employerPf,
    eps,
    epfDiff,
    pfWage
  };
}

/**
 * 4. calculateESI
 * Pure function for Indian ESI calculation
 */
export function calculateESI({
  grossSalary
}: {
  grossSalary: number;
}) {
  // Applicable only if gross <= 21000
  if (grossSalary > 21000) {
    return { applicable: false, employeeEsi: 0, employerEsi: 0 };
  }

  const employeeEsi = Math.ceil(grossSalary * 0.0075); // 0.75%
  const employerEsi = Math.ceil(grossSalary * 0.0325); // 3.25%

  return {
    applicable: true,
    employeeEsi,
    employerEsi
  };
}

/**
 * 5. calculatePT
 * Pure function for Professional Tax calculation
 */
export function calculatePT({
  grossSalary,
  stateCode,
  month,
  year,
  ptSlabs
}: {
  grossSalary: number;
  stateCode: string;
  month: number;
  year: number;
  ptSlabs: StatePtSlab[];
}) {
  const stateSlabs = ptSlabs.filter(s => s.stateCode === stateCode);
  const slab = stateSlabs.find(s => 
    grossSalary >= parseFloat(s.minGross.toString()) && 
    (s.maxGross === null || grossSalary <= parseFloat(s.maxGross.toString()))
  );

  return {
    ptAmount: slab ? parseFloat(slab.ptAmount.toString()) : 0
  };
}

/**
 * 6. calculateTDS
 * Pure function for TDS calculation (Simplified Indian Income Tax)
 */
export function calculateTDS({
  grossThisMonth,
  month,
  year,
  ytdGross,
  ytdTds,
  taxRegime = 'new',
  declaration,
  basicThisMonth,
  hraThisMonth,
  pfEmployeeYtd,
  ptYtd,
  arrearThisMonth = 0
}: {
  grossThisMonth: number;
  month: number;
  year: number;
  ytdGross: number;
  ytdTds: number;
  taxRegime?: string;
  declaration?: any;
  basicThisMonth: number;
  hraThisMonth: number;
  pfEmployeeYtd: number;
  ptYtd: number;
  arrearThisMonth?: number;
}) {
  // Remaining months in financial year (Apr to Mar)
  // month: 1 (Jan), 2 (Feb), 3 (Mar)... 12 (Dec)
  let remainingMonths = 0;
  if (month >= 4) {
    remainingMonths = 12 - (month - 4);
  } else {
    remainingMonths = 3 - month + 1;
  }
  
  const projectedAnnualGross = ytdGross + (grossThisMonth * remainingMonths) + arrearThisMonth;
  
  let hraExemption = 0;
  let deductions80C = 0;
  let deductions80D = 0;
  let standardDeduction = 50000;

  if (taxRegime === 'old') {
    // Basic HRA exemption calculation (simplified)
    // 1. Actual HRA
    // 2. 40/50% of Basic
    // 3. Rent paid - 10% of Basic
    const rentPaidMonthly = parseFloat(declaration?.hra_rentPaid || declaration?.rentPaid || "0");
    if (rentPaidMonthly > 0) {
      const annualBasic = basicThisMonth * 12;
      const annualHRA = hraThisMonth * 12;
      const rentPaidAnnual = rentPaidMonthly * 12;
      const cityPct = declaration?.hra_cityType === 'metro' ? 0.5 : 0.4;
      hraExemption = Math.min(annualHRA, annualBasic * cityPct, Math.max(0, rentPaidAnnual - annualBasic * 0.1));
    }
    
    const declared80C = parseFloat(declaration?.section80c_total || declaration?.investments80C || "0");
    const pfContrib = pfEmployeeYtd + (basicThisMonth * 0.12 * remainingMonths);
    deductions80C = Math.min(150000, declared80C + pfContrib);
    deductions80D = Math.min(25000, parseFloat(declaration?.section80d_total || declaration?.healthInsurance80D || "0"));
  } else {
    // New regime standard deduction increased to 75000 in latest budget but task says slabs for FY 25-26
    standardDeduction = 75000; 
  }

  const grossTaxableIncome = projectedAnnualGross - hraExemption - standardDeduction - deductions80C - deductions80D - ptYtd - (200 * remainingMonths); // estimated PT
  const netTaxableIncome = Math.max(0, grossTaxableIncome);

  let annualTax = 0;
  if (taxRegime === 'new') {
    // FY 2025-26 slabs: 0-3L:0%, 3-7L:5%, 7-10L:10%, 10-12L:15%, 12-15L:20%, >15L:30%
    if (netTaxableIncome <= 700000) {
      annualTax = 0; // Rebate 87A
    } else {
      if (netTaxableIncome > 1500000) annualTax += (netTaxableIncome - 1500000) * 0.3 + 120000; // 0+20k+30k+30k+40k = 120k? no
      // 3-7 (4L) @ 5% = 20k
      // 7-10 (3L) @ 10% = 30k
      // 10-12 (2L) @ 15% = 30k
      // 12-15 (3L) @ 20% = 60k
      // Total till 15L = 20+30+30+60 = 140k
      if (netTaxableIncome > 1500000) {
        annualTax = (netTaxableIncome - 1500000) * 0.3 + 140000;
      } else if (netTaxableIncome > 1200000) {
        annualTax = (netTaxableIncome - 1200000) * 0.2 + 80000;
      } else if (netTaxableIncome > 1000000) {
        annualTax = (netTaxableIncome - 1000000) * 0.15 + 50000;
      } else if (netTaxableIncome > 700000) {
        annualTax = (netTaxableIncome - 700000) * 0.1 + 20000;
      } else if (netTaxableIncome > 300000) {
        annualTax = (netTaxableIncome - 300000) * 0.05;
      }
    }
  } else {
    // Old Regime
    if (netTaxableIncome <= 500000) {
      annualTax = 0;
    } else {
      if (netTaxableIncome > 1000000) {
        annualTax = (netTaxableIncome - 1000000) * 0.3 + 112500;
      } else if (netTaxableIncome > 500000) {
        annualTax = (netTaxableIncome - 500000) * 0.2 + 12500;
      } else if (netTaxableIncome > 250000) {
        annualTax = (netTaxableIncome - 250000) * 0.05;
      }
    }
  }

  const surcharge = 0; // Simplified
  const cess = annualTax * 0.04;
  const totalAnnualTax = annualTax + cess;
  
  const monthlyTds = Math.max(0, Math.round((totalAnnualTax - ytdTds) / Math.max(1, remainingMonths)));

  return {
    projectedAnnualGross,
    hraExemption,
    grossTaxableIncome,
    deductions80C,
    deductions80D,
    netTaxableIncome,
    annualTax,
    surcharge,
    cess,
    totalAnnualTax,
    monthlyTds
  };
}

/**
 * 7. calculateNetSalary
 */
export function calculateNetSalary({
  gross,
  arrear = 0,
  bonus = 0,
  reimbursement = 0,
  allDeductions
}: {
  gross: number;
  arrear?: number;
  bonus?: number;
  reimbursement?: number;
  allDeductions: number;
}) {
  const netSalary = gross + arrear + bonus + reimbursement - allDeductions;
  return {
    netSalary: Math.round(netSalary * 100) / 100,
    totalEmployerCost: 0 // Will be calculated in processEmployeePayroll
  };
}

/**
 * 8. processEmployeePayroll
 * Combines all functions to produce a complete payslip object
 */
export async function processEmployeePayroll(params: {
  employee: any;
  salaryStructure: any;
  components: any[];
  month: number;
  year: number;
  workingDays: number;
  lopDays: number;
  ytdData: any;
  taxDeclaration: any;
  ptSlabs: any[];
  arrears?: number;
  bonus?: number;
  reimbursements?: number;
}) {
  const {
    employee,
    salaryStructure,
    components,
    month,
    year,
    workingDays,
    lopDays,
    ytdData,
    taxDeclaration,
    ptSlabs,
    arrears = 0,
    bonus = 0,
    reimbursements = 0
  } = params;

  // 1. Paid Days
  const paidDaysData = calculatePaidDays({
    workingDays,
    lopDays,
    joinDate: employee.joiningDate,
    exitDate: employee.exitDate,
    month,
    year
  });

  // 2. Gross Earnings
  const earningsData = calculateGrossEarnings({
    components,
    ctcAnnual: parseFloat(employee.ctc || "0"),
    paidDays: paidDaysData.paidDays,
    workingDays
  });

  // 3. Statutory Deductions - PF
  // Default pfRegistered=true: in Indian payroll PF is mandatory unless explicitly excluded
  const pfData = calculatePF({
    basicMonthly: earningsData.basicMonthly,
    paidDays: paidDaysData.paidDays,
    workingDays,
    pfRegistered: true
  });

  // 4. Statutory Deductions - ESI
  const esiData = calculateESI({
    grossSalary: earningsData.grossSalary
  });

  // 5. Statutory Deductions - PT
  const ptData = calculatePT({
    grossSalary: earningsData.grossSalary,
    stateCode: employee.state || 'TS',
    month,
    year,
    ptSlabs
  });

  // 6. TDS
  const tdsData = calculateTDS({
    grossThisMonth: earningsData.grossSalary,
    month,
    year,
    ytdGross: parseFloat(ytdData.gross || "0"),
    ytdTds: parseFloat(ytdData.tds || "0"),
    taxRegime: (taxDeclaration as any)?.regime || taxDeclaration?.taxRegime || 'new',
    declaration: taxDeclaration,
    basicThisMonth: earningsData.basicMonthly,
    hraThisMonth: earningsData.earnings['HRA']?.amount || 0,
    pfEmployeeYtd: parseFloat(ytdData.pfEmployee || "0"),
    ptYtd: parseFloat(ytdData.pt || "0"),
    arrearThisMonth: arrears
  });

  const totalDeductions = pfData.employeePf + esiData.employeeEsi + ptData.ptAmount + tdsData.monthlyTds;
  
  // 7. Net Salary
  const netSalaryData = calculateNetSalary({
    gross: earningsData.grossSalary,
    arrear: arrears,
    bonus: bonus,
    reimbursement: reimbursements,
    allDeductions: totalDeductions
  });

  const totalEmployerCost = earningsData.grossSalary + pfData.employerPf + esiData.employerEsi + bonus + arrears + reimbursements;

  return {
    employeeId: employee.id,
    month,
    year,
    workingDays,
    paidDays: paidDaysData.paidDays,
    lopDays,
    earnings: earningsData.earnings,
    deductions: {
      PF: { name: 'Provident Fund', amount: pfData.employeePf },
      ESI: { name: 'ESI', amount: esiData.employeeEsi },
      PT: { name: 'Professional Tax', amount: ptData.ptAmount },
      TDS: { name: 'Income Tax (TDS)', amount: tdsData.monthlyTds }
    },
    employerContributions: {
      PF: { name: 'Employer PF', amount: pfData.employerPf },
      ESI: { name: 'Employer ESI', amount: esiData.employerEsi },
      EPS: { name: 'EPS', amount: pfData.eps }
    },
    grossSalary: earningsData.grossSalary,
    totalDeductions,
    netSalary: netSalaryData.netSalary,
    tdsAmount: tdsData.monthlyTds,
    totalEmployerCost,
    taxRegime: (taxDeclaration as any)?.regime || taxDeclaration?.taxRegime || 'new',
    annualTaxableIncome: tdsData.netTaxableIncome,
    annualTaxLiability: tdsData.totalAnnualTax
  };
}
