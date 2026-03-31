# Offboarding

## Purpose

The Offboarding module manages the employee exit process — tracking resignation submissions, last working dates, exit types, clearance status, and final settlement. It provides a structured workflow to ensure all steps are completed before an employee leaves.

## Route

| Route | Page |
|---|---|
| `/offboarding` | List of exit records and offboarding management |

## Key Features

### Exit Record List
- Table of all employee exit records with: Employee Name, Exit Type, Resignation Date, Last Working Date, Status
- Status badges: `pending` (yellow), `notice_period` (yellow), `completed` (blue)
- Filter by status, search by employee name

### Create Exit Record
- "Initiate Exit" dialog: select employee, exit type, resignation date, last working date, notice period days, reason
- Exit types: `resignation`, `termination`, `retirement`, `absconding`
- Once created, the employee record status can be updated to `notice_period`

### Exit Workflow
1. HR initiates an exit record for an employee
2. Record starts with `status: pending`
3. During the notice period, status is `notice_period`
4. After all clearances (IT, Finance, Admin) are completed, HR marks status as `completed`
5. On completion, the employee's status is updated to `exited` and `exitDate` is set on the employee record

### Mark as Complete
- `PATCH /api/offboarding/:id/complete` — marks the exit record as complete and updates the employee status to `exited`

## API

| Endpoint | Description |
|---|---|
| `GET /api/offboarding` | List all exit records |
| `GET /api/offboarding/:id` | Get a single exit record |
| `POST /api/offboarding` | Create a new exit record |
| `PUT /api/offboarding/:id` | Update exit record details |
| `GET /api/exit-records` | Alias — list exit records |
| `POST /api/exit-records` | Alias — create exit record |
| `PATCH /api/exit-records/:id/complete` | Mark exit as complete, update employee status |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/offboarding.tsx` | Offboarding list and management UI |
| `server/storage.ts` — `getExitRecords()`, `createExitRecord()` | DB layer for exit records |
| `shared/schema.ts` — `exitRecords` | DB table: exit type, dates, status, reason |

## DB Schema (key fields)

| Field | Type | Description |
|---|---|---|
| `employeeId` | integer | Linked employee |
| `exitType` | text | resignation / termination / retirement / absconding |
| `resignationDate` | date | Date notice was submitted |
| `lastWorkingDate` | date | Final day of employment |
| `noticePeriodDays` | integer | Expected notice period |
| `reason` | text | Exit reason (optional) |
| `status` | text | pending / notice_period / completed |

## Important Notes

- The offboarding module does not automatically handle final payroll settlement — that must be processed manually through the Payroll module.
- Marking an exit as complete updates the employee's `status` to `exited` and sets `exitDate` on the employee record, which removes them from active headcount in Analytics and the Dashboard.
- There is no built-in clearance checklist (IT, Finance, Admin items) — the status field is used as a simple workflow indicator.
- `/api/offboarding` and `/api/exit-records` are separate route families that both exist for historical compatibility; they operate on the same underlying data.
- Once an employee is `exited`, they no longer appear in leave requests, attendance, or payroll processing but their historical records are retained.
