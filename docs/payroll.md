# Payroll

## Purpose

HRNexus includes a production-grade Indian Payroll System covering salary structure management, statutory compliance (PF, ESI, PT, TDS), payroll run processing, payslip generation, and tax declaration management. All calculations follow Indian labour law and Income Tax Act (FY 2025-26).

## Routes

| Route | Page |
|---|---|
| `/payroll` | Payroll Runs — list, initiate, status tracking |
| `/payroll/run/:id` | Run Detail — payslips, actions, compliance downloads |
| `/payroll/structures` | Salary Structure Templates |
| `/payroll/components` | Component Library (earnings, deductions, employer contributions) |
| `/payroll/employee-salary` | Assign salaries to employees with live CTC preview |
| `/payroll/tax-declarations` | Form 12BB / IT declarations management |
| `/payroll/payslips` | Payslip history per employee |
| `/payroll/report` | Reports: Salary Register, PF, ESI, TDS, Variance, Cost Center |

## Key Features

### Salary Components (`/payroll/components`)
Each component has: name, code, type (`earning` / `deduction` / `employer_contribution`), calc type, and optional formula.

Supported calc types:
- `flat` — fixed amount (e.g. ₹1,600 Transport Allowance)
- `percentage_of_ctc` — e.g. Basic = 40% of monthly CTC
- `percentage_of_basic` — e.g. HRA = 40% of Basic
- `formula` — arbitrary expression using variables: `basic`, `hra`, `ta`, `medical`, `ctc_monthly`, `ctc_annual`, `working_days`, `paid_days`

System components (PF, ESI, PT, TDS) are locked — they cannot be deleted.

### Salary Structures (`/payroll/structures`)
Template-based: a structure is a reusable set of components with their values/formulas. One structure can be assigned to multiple employees.

### Employee Salary Assignment (`/payroll/employee-salary`)
- Assign a structure + annual CTC to an employee
- Live preview calculator: enter CTC → instantly see all component amounts (Basic, HRA, Gross, PF, ESI, PT, estimated TDS, Net)

### Payroll Runs (`/payroll`)
Lifecycle: `draft` → `processed` → `approved` (or `cancelled`)

1. **Initiate** — select month, year, working days
2. **Preflight** — `GET /api/payroll/runs/:id/preflight` checks for employees without salary assignments, missing declarations, suggests working days
3. **Process** — `POST /api/payroll/runs/:id/process` runs the calculation engine for all active employees
4. **Approve** — `POST /api/payroll/runs/:id/approve` locks the payroll

### Run Detail (`/payroll/run/:id`)
Four tabs:
- **Summary**: stat cards (Total Gross, Net, TDS, PF, ESI, CTC), charts
- **Payslips**: table of all employee payslips, filter by department/status, clickable drawer showing full payslip breakdown (earnings, deductions, employer contributions, net pay)
- **Actions**: process / approve / recalculate buttons based on current status
- **Compliance**: download links for PF ECR, bank transfer NEFT file

### Tax Declarations (`/payroll/tax-declarations`)
HR view of all employee IT declarations (Form 12BB equivalent):
- Tax regime selection (New vs Old)
- 80C investments: LIC, PPF, ELSS, FD, school fees, housing loan principal
- 80D: medical insurance (self and parents)
- HRA: rent paid, city type (metro/non-metro), landlord PAN
- Other deductions: housing loan interest, other income

### Payroll Calculation Engine
Located at `server/services/payroll-engine.ts`. Pure functions — no DB calls inside:

| Function | Description |
|---|---|
| `calculatePaidDays` | Handles LOP, partial months (join/exit date) |
| `calculateGrossEarnings` | Resolves all earning components; formula types run last so they can reference other components |
| `calculatePF` | PF ceiling ₹15,000/month; EPS = 8.33% capped ₹1,250/month |
| `calculateESI` | Applicable only if gross ≤ ₹21,000; employee 0.75%, employer 3.25% |
| `calculatePT` | State-based slab lookup (TS, KA, MH, TN seeded) |
| `calculateTDS` | FY2025-26 slabs, 87A rebate, 4% cess, projected annual method |
| `calculateNetSalary` | Net = Gross + Arrear + Bonus + Reimbursements − Deductions |
| `processEmployeePayroll` | Orchestrates all of the above into a full payslip object |

## API

### Payroll Runs
| Endpoint | Description |
|---|---|
| `GET /api/payroll/runs` | List all runs |
| `POST /api/payroll/runs` | Create a draft run |
| `GET /api/payroll/runs/:id` | Run details including payslips |
| `GET /api/payroll/runs/:id/preflight` | Pre-flight validation |
| `POST /api/payroll/runs/:id/process` | Run calculation engine |
| `POST /api/payroll/runs/:id/approve` | Approve the run |
| `POST /api/payroll/runs/:id/cancel` | Cancel the run |
| `GET /api/payroll/runs/:id/payslips` | Payslips for a run |

### Structures & Components
| Endpoint | Description |
|---|---|
| `GET/POST /api/payroll/components` | List / create salary components |
| `PUT /api/payroll/components/:id` | Update component |
| `DELETE /api/payroll/components/:id` | Delete component |
| `GET/POST /api/payroll/structures` | List / create structures |
| `GET/PUT/DELETE /api/payroll/structures/:id` | Manage single structure |
| `GET /api/payroll/employee-salary` | All active salary assignments |
| `GET /api/payroll/employee-salary/:employeeId` | Assignment for one employee |
| `POST /api/payroll/employee-salary` | Assign salary to employee |

### Tax & Payslips
| Endpoint | Description |
|---|---|
| `GET /api/payroll/tax-declaration/:employeeId` | Employee's tax declaration |
| `POST /api/payroll/tax-declaration` | Create / update declaration |
| `GET /api/payroll/payslips/:employeeId` | Payslip history |
| `GET /api/payroll/payslips/:id/detail` | Single payslip detail |
| `GET /api/payroll/pt-slabs` | State Professional Tax slabs |

### Analytics
| Endpoint | Description |
|---|---|
| `GET /api/payroll/analytics/monthly-trend` | Month-wise gross/net totals |
| `GET /api/payroll/analytics/cost-by-department` | Payroll cost grouped by department |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/payroll/payroll-runs.tsx` | Payroll run list and initiation |
| `client/src/pages/payroll/run-detail.tsx` | Run detail with 4 tabs |
| `client/src/pages/payroll/salary-structures.tsx` | Structure template management |
| `client/src/pages/payroll/components.tsx` | Component library |
| `client/src/pages/payroll/employee-salary.tsx` | Salary assignment with live preview |
| `client/src/pages/payroll/tax-declarations.tsx` | Tax declaration management |
| `client/src/pages/payroll/payroll-report.tsx` | Multi-tab report page |
| `client/src/pages/payroll/payslips.tsx` | Payslip history view |
| `server/services/payroll-engine.ts` | Pure calculation engine (532 lines) |
| `server/seed-payroll.ts` | Seeds components, structures, salaries, PT slabs, declarations |
| `server/migrate-payroll.ts` | SQL migration for payroll schema extensions |

## Seed Data

Run `npx tsx server/seed-payroll.ts` to seed:
- 11 salary components (Basic, HRA, TA, SPECIAL, Medical, EMP PF, EMP ESI, PT, TDS, Employer PF, Employer ESI)
- 1 Standard Structure template
- 15 employee salary assignments (CTC ₹4.8L–₹36L)
- 13 PT slabs for TS/KA/MH/TN states
- IT declarations for all employees (new regime)
- 1 approved February 2026 payroll run with 15 payslips

## Important Notes

- PF is treated as mandatory for all employees (Indian law default); can be excluded per-employee if needed.
- SPECIAL Allowance uses a formula (`ctc_monthly - basic - hra - 1600`) and always runs last so all other components are resolved first.
- TDS uses the "projected annual method" — at any month, it estimates the full-year income and calculates annual tax, then divides remaining liability by remaining months.
- The new tax regime standard deduction is ₹75,000 for FY 2025-26.
- Payroll runs for the same month/year can coexist (one will be current, others old/cancelled).
- Currency: Indian Rupees (₹). All decimal values stored as `decimal(12,2)` in PostgreSQL.
