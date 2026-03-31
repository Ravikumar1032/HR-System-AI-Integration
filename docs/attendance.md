# Attendance

## Purpose

The Attendance module tracks daily employee check-in/check-out, computes working hours, and provides a monthly attendance report with export. It also supports attendance regularization (employees requesting correction of missed or incorrect punches) with an approval workflow.

## Routes

| Route | Page |
|---|---|
| `/attendance` | Live attendance view (today's data, auto-refreshes every 30s) |
| `/attendance/report` | Monthly attendance report with filters and CSV export |
| `/attendance/regularize` | Regularization requests — submit and approve |

## Key Features

### Live Attendance (`/attendance`)
- Shows today's attendance for all employees
- Columns: Employee, Department, Designation, Check-in, Check-out, Status, Working Hours
- Status badges: `present`, `absent`, `half_day`, `late`, `on_leave`
- Filters: Status, Department, Name search
- Manual check-in/check-out buttons (for admins)
- Auto-refreshes every 30 seconds

### Attendance Report (`/attendance/report`)
- Monthly view: select month → get summary for all employees
- Summary view: Present Days, Absent Days, Leave Days, Working Hours, Attendance %
- Filters: Department, Employee name search
- Export to CSV: `GET /api/attendance/export?startDate=...&endDate=...`
- Detailed view option: shows every day's check-in/check-out

### Regularization (`/attendance/regularize`)
- Employees (or HR) submit regularization requests for missed punches
- Fields: Employee, Date, Check-in Time, Check-out Time, Reason
- HR/Manager can approve or reject via PATCH endpoints
- Pending requests show a count badge on the sidebar

## API

| Endpoint | Description |
|---|---|
| `GET /api/attendance` | Get attendance records (supports `date`, `employeeId`, `month` filters) |
| `POST /api/attendance/checkin` | Mark check-in for current user/employee |
| `POST /api/attendance/checkout` | Mark check-out |
| `POST /api/attendance/manual` | HR manually creates attendance record |
| `PUT /api/attendance/:id` | Update attendance record |
| `GET /api/attendance/regularize` | List regularization requests |
| `POST /api/attendance/regularize` | Submit regularization request |
| `PATCH /api/attendance/regularize/:id/approve` | Approve a regularization request |
| `PATCH /api/attendance/regularize/:id/reject` | Reject a regularization request |
| `GET /api/attendance/export` | Export attendance CSV (requires `startDate`, `endDate`) |
| `GET /api/attendance/report` | Aggregated attendance stats per employee for a month |
| `GET /api/attendance/summary` | Summary counts for dashboard |
| `POST /api/attendance/mark` | Alias for check-in/check-out |
| `GET /api/holidays` | List holidays (affects working day count) |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/attendance/live-attendance.tsx` | Today's live attendance view |
| `client/src/pages/attendance/attendance-report.tsx` | Monthly report and CSV export |
| `client/src/pages/attendance/regularization.tsx` | Regularization request management |
| `client/src/pages/attendance/holidays.tsx` | Holiday calendar management |
| `server/storage.ts` — `getAttendanceRecords()`, `createAttendance()` | DB layer |

## Important Notes

- Attendance status options: `present`, `absent`, `half_day`, `late`, `on_leave`, `holiday`, `weekend`.
- Holidays are company-wide; they're considered when calculating present vs. absent for the report.
- The export endpoint generates a raw CSV download — it does not return JSON.
- Working hours are calculated as `checkOut - checkIn` (in hours); overtime is not automatically tracked.
- Regularization approvals use the `authenticate` middleware — only HR/managers with appropriate RBAC roles can approve.
- The payroll engine uses attendance data (LOP days) when calculating prorated salary.
