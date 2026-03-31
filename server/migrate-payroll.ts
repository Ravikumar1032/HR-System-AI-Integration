import { db } from "./db";
import { sql } from "drizzle-orm";

async function migrate() {
  console.log("Starting payroll schema migration...");

  try {
    // 1. Extend salary_components
    console.log("Extending salary_components...");
    await db.execute(sql`
      ALTER TABLE salary_components 
      ADD COLUMN IF NOT EXISTS default_value DECIMAL(12, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS is_prorated BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS is_esi_applicable BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS is_system BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    // 2. Extend salary_structure_components
    console.log("Extending salary_structure_components...");
    await db.execute(sql`
      ALTER TABLE salary_structure_components 
      ADD COLUMN IF NOT EXISTS order_index INTEGER NOT NULL DEFAULT 0;
    `);

    // 3. Extend employee_salary
    console.log("Extending employee_salary...");
    await db.execute(sql`
      ALTER TABLE employee_salary 
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    `);

    // 4. Extend payroll_runs
    console.log("Extending payroll_runs...");
    await db.execute(sql`
      ALTER TABLE payroll_runs 
      ADD COLUMN IF NOT EXISTS working_days INTEGER,
      ADD COLUMN IF NOT EXISTS cutoff_date DATE,
      ADD COLUMN IF NOT EXISTS total_tds DECIMAL(14, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS total_employer_pf DECIMAL(14, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS total_employer_esi DECIMAL(14, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS total_cost_to_company DECIMAL(14, 2) DEFAULT 0;
    `);

    // 5. Extend payslips
    console.log("Extending payslips...");
    await db.execute(sql`
      ALTER TABLE payslips 
      ADD COLUMN IF NOT EXISTS month SMALLINT,
      ADD COLUMN IF NOT EXISTS year SMALLINT,
      ADD COLUMN IF NOT EXISTS tax_regime TEXT DEFAULT 'new',
      ADD COLUMN IF NOT EXISTS annual_taxable_income DECIMAL(14, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS annual_tax_liability DECIMAL(14, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS tds_this_month DECIMAL(12, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS arrear_amount DECIMAL(12, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS arrear_breakup JSONB DEFAULT '[]',
      ADD COLUMN IF NOT EXISTS bonus_amount DECIMAL(12, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS reimbursement_amount DECIMAL(12, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS total_employer_cost DECIMAL(12, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS ytd_gross DECIMAL(14, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS ytd_tds DECIMAL(14, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS ytd_pf_employee DECIMAL(14, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT now();
    `);

    // 6. Create salary_revision_history
    console.log("Creating salary_revision_history...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS salary_revision_history (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER NOT NULL,
        old_ctc DECIMAL(12, 2),
        new_ctc DECIMAL(12, 2) NOT NULL,
        effective_date DATE NOT NULL,
        reason TEXT,
        approved_by INTEGER,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    // 7. Create employee_tax_declarations
    console.log("Creating employee_tax_declarations...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS employee_tax_declarations (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER NOT NULL,
        financial_year TEXT NOT NULL,
        regime TEXT NOT NULL DEFAULT 'new',
        section_80c_lic DECIMAL(12, 2) DEFAULT 0,
        section_80c_ppf DECIMAL(12, 2) DEFAULT 0,
        section_80c_elss DECIMAL(12, 2) DEFAULT 0,
        section_80c_fd DECIMAL(12, 2) DEFAULT 0,
        section_80c_school_fees DECIMAL(12, 2) DEFAULT 0,
        section_80c_housing_principal DECIMAL(12, 2) DEFAULT 0,
        section_80c_other DECIMAL(12, 2) DEFAULT 0,
        section_80c_total DECIMAL(12, 2) DEFAULT 0,
        section_80d_medical_self DECIMAL(12, 2) DEFAULT 0,
        section_80d_medical_parents DECIMAL(12, 2) DEFAULT 0,
        section_80d_total DECIMAL(12, 2) DEFAULT 0,
        hra_rent_paid DECIMAL(12, 2) DEFAULT 0,
        hra_landlord_pan TEXT,
        hra_city_type TEXT DEFAULT 'non_metro',
        other_income DECIMAL(12, 2) DEFAULT 0,
        interest_on_housing_loan DECIMAL(12, 2) DEFAULT 0,
        professional_tax DECIMAL(12, 2) DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'draft',
        updated_at TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    // 8. Create employee_loans
    console.log("Creating employee_loans...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS employee_loans (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER NOT NULL,
        loan_amount DECIMAL(12, 2) NOT NULL,
        disbursed_date DATE NOT NULL,
        interest_rate DECIMAL(5, 2) DEFAULT 0,
        tenure_months INTEGER NOT NULL,
        emi_amount DECIMAL(12, 2) NOT NULL,
        remaining_amount DECIMAL(12, 2) NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        reason TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    // 9. Create salary_advances
    console.log("Creating salary_advances...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS salary_advances (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER NOT NULL,
        amount DECIMAL(12, 2) NOT NULL,
        request_date DATE NOT NULL,
        repayment_month SMALLINT NOT NULL,
        repayment_year SMALLINT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        reason TEXT,
        approved_by INTEGER,
        created_at TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    // 10. Create state_pt_slabs
    console.log("Creating state_pt_slabs...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS state_pt_slabs (
        id SERIAL PRIMARY KEY,
        state_code TEXT NOT NULL,
        min_gross DECIMAL(12, 2) NOT NULL,
        max_gross DECIMAL(12, 2),
        pt_amount DECIMAL(10, 2) NOT NULL,
        effective_from DATE NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      );
    `);

    // 11. Create payroll_compliance_reports
    console.log("Creating payroll_compliance_reports...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS payroll_compliance_reports (
        id SERIAL PRIMARY KEY,
        company_id INTEGER NOT NULL,
        payroll_run_id INTEGER,
        report_type TEXT NOT NULL,
        financial_year TEXT NOT NULL,
        period TEXT NOT NULL,
        file_url TEXT,
        status TEXT NOT NULL DEFAULT 'generated',
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    console.log("Payroll migration completed successfully!");
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

migrate();
