# Indian Payroll System — Build Tasks

## Phase 1: DB + Calculation Engine (parallel)

### T001: Schema Extensions + DB Migration
- Extend `salary_components`: add `is_prorated`, `is_esi_applicable`, `is_system`, `default_value`
- Extend `salary_structure_components`: add `order_index`
- Extend `employee_salary`: add `is_active`
- Extend `payroll_runs`: add `working_days`, `cutoff_date`, `total_tds`, `total_employer_pf`, `total_employer_esi`, `total_cost_to_company`
- Extend `payslips`: add `month`, `year`, `tax_regime`, `annual_taxable_income`, `annual_tax_liability`, `tds_this_month`, `arrear_amount`, `arrear_breakup`, `bonus_amount`, `reimbursement_amount`, `total_employer_cost`, `ytd_gross`, `ytd_tds`, `ytd_pf_employee`, `updated_at`
- Add new tables: `salary_revision_history`, `employee_tax_declaration`, `employee_loans`, `salary_advances`, `state_pt_slabs`, `payroll_compliance_reports`
- Run SQL migration

### T002: Payroll Calculation Engine
- Create `server/services/payroll-engine.ts`
- Pure functions: calculatePaidDays, calculateGrossEarnings, calculatePF, calculateESI, calculatePT, calculateTDS, calculateNetSalary, processEmployeePayroll
- All statutory rules per Indian law (FY 2025-26)
- Surcharge + cess + 87A rebate logic

## Phase 2: Storage + Routes + Seed (sequential after Phase 1)

### T003: Storage Methods
- New storage methods for all new tables
- Updated methods for payroll run processing using calculation engine

### T004: API Routes
- All `/api/payroll/*` routes per spec
- Pre-flight check logic
- Process payroll end-to-end using engine
- Compliance report downloads

### T005: Seed Data
- 11 salary components (Basic, HRA, TA, Special, Medical, Employee PF/ESI, PT, TDS, Employer PF/ESI)
- State PT slabs (Telangana, Karnataka, Maharashtra, Tamil Nadu)
- 1 default salary structure
- Salary assignments for all demo employees
- 1 completed payroll run (previous month)
- Tax declarations for all employees

## Phase 3: Frontend (parallel after T004)

### T006: Payroll Runs Dashboard + Run Detail Page
- `/payroll` — runs list with status badges, financial year filter
- `/payroll/run/new` — initiate run with preflight check
- `/payroll/run/:id` — 4 tabs: Summary, Payslips, Actions, Compliance

### T007: Salary Structures + Components Pages
- `/payroll/structures` — two-panel layout, live CTC preview calculator
- `/payroll/components` — component library with system locks

### T008: Employee Salary + Tax Declarations Pages
- `/payroll/employee-salary` — assign salary with live preview
- `/payroll/tax-declarations` — HR view + employee self-serve form with regime comparison

### T009: Payroll Reports Page
- `/payroll/report` — 6 report tabs with export to CSV

### T010: Payslip PDF Generation
- Server-side HTML payslip generation
- `/api/payroll/payslips/:id/download` returns proper PDF-style HTML
