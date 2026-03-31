# Employees

## Purpose

The Employees module is the core of HRNexus. It manages the full employee record — personal info, employment details, org structure, documents, and onboarding tasks. Every other module (attendance, payroll, leave, performance) is linked back to an employee record.

## Routes

| Route | Page |
|---|---|
| `/employees` | Employee list with search, filters, export |
| `/employees/new` | Add new employee form |
| `/employees/:id` | Employee profile view |
| `/employees/:id/edit` | Edit employee details |
| `/departments` | Department management |
| `/designations` | Designation management |

## Key Features

### Employee List (`/employees`)
- Table with: Name, Employee ID (EMP-0001), Department, Designation, Status, Joining Date, Actions
- Filters: Status (active, probation, notice_period, exited), Department, Employment Type
- Search by name or email
- Export to CSV via `GET /api/employees/export`
- Quick "Add Employee" button

### Employee Profile (`/employees/:id`)
- Full profile: personal info, employment info, bank details (account, IFSC, bank name), PAN, Aadhaar, UAN, ESIC
- Documents tab: uploaded files (offer letter, ID proof, etc.) with verification status
- Onboarding checklist: tasks assigned to the employee during onboarding
- Org chart: manager hierarchy view
- AI overview: AI-generated employee summary via `GET /api/ai/employee-overview/:id`

### Add / Edit Employee
- Multi-section form: Personal → Employment → Bank & Tax → Emergency Contact
- Auto-generates Employee ID in EMP-XXXX format
- Department and Designation dropdowns (fetched from `/api/departments` and `/api/designations`)
- Employment type: `full_time`, `part_time`, `contract`, `intern`
- Work location: `office`, `remote`, `hybrid`
- Status transitions: `active` → `probation` → `notice_period` → `exited`

### Departments & Designations
- Simple CRUD for departments (with head employee assignment) and designations (with department linkage and grade/level field).

## API

| Endpoint | Description |
|---|---|
| `GET /api/employees` | List all employees (supports `status`, `departmentId`, `search` query params) |
| `GET /api/employees/search` | Quick search by name/email |
| `GET /api/employees/org-chart` | Returns manager-employee hierarchy |
| `GET /api/employees/export` | Downloads CSV of all employees |
| `GET /api/employees/:id` | Single employee with all joined data |
| `POST /api/employees` | Create employee (also creates user account) |
| `PUT /api/employees/:id` | Full update |
| `PATCH /api/employees/:id` | Partial update (e.g., status only) |
| `DELETE /api/employees/:id` | Soft-delete (sets `deletedAt`) |
| `GET /api/employees/:id/documents` | Employee documents list |
| `POST /api/employees/:id/documents` | Upload a document (multipart/form-data) |
| `GET /api/employees/:id/onboarding` | Onboarding tasks for this employee |
| `GET /api/departments` | List departments |
| `POST /api/departments` | Create department |
| `PUT /api/departments/:id` | Update department |
| `DELETE /api/departments/:id` | Delete department |
| `GET /api/designations` | List designations |
| `POST /api/designations` | Create designation |
| `PUT /api/designations/:id` | Update designation |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/employees/employee-list.tsx` | Employee list with filters and export |
| `client/src/pages/employees/employee-new.tsx` | Add new employee form |
| `client/src/pages/employees/employee-view.tsx` | Full employee profile tabs |
| `client/src/pages/employees/employee-edit.tsx` | Edit employee details |
| `client/src/pages/departments.tsx` | Department CRUD |
| `client/src/pages/designations.tsx` | Designation CRUD |
| `server/storage.ts` — `getEmployees()`, `createEmployee()` | DB layer for employee operations |

## Important Notes

- Creating an employee automatically creates a linked `users` account with a temporary password.
- `getEmployees()` returns a flat array with `departmentName` and `designationTitle` joined in — no nested objects.
- The `ctc` field on the employee record is informational only; payroll uses the `employee_salary` table for actual CTC and salary structure.
- Employee ID (`empId`) is auto-generated in the format `EMP-XXXX` (zero-padded, sequential).
- Soft-deletes are used — employees are never hard-deleted from the DB.
- The org chart uses a recursive query to build the manager hierarchy.
