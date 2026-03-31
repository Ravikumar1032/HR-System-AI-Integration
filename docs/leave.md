# Leave

## Purpose

The Leave module manages the full employee leave lifecycle: applying for leave, manager/HR approval, leave balance tracking, and a visual leave calendar. It also handles leave type configuration (e.g. Annual Leave, Sick Leave, Casual Leave) and the company holiday list.

## Routes

| Route | Page |
|---|---|
| `/leave` | Leave requests list (with tab for My Requests / All Requests / Approvals) |
| `/leave/request` | Shortcut to open the "New Leave Request" dialog |
| `/leave/approvals` | Filtered view of pending approvals |
| `/leave/calendar` | Month calendar view of leave |
| `/leave/types` | Leave type configuration |
| `/leave/holidays` | Company holiday list |
| `/leave/report` | Leave utilization report |

All of the above routes (`/leave`, `/leave/request`, `/leave/approvals`, `/leave/calendar`, `/leave/report`) load the same `leave-requests.tsx` component, which internally uses tabs and URL-driven state to switch views.

## Key Features

### Leave Requests
- List of all leave requests with: Employee Name, Leave Type, From–To Dates, Days, Status, Reason
- Status badges: `pending` (yellow), `approved` (green), `rejected` (red), `cancelled` (grey)
- Filter by status, employee, leave type
- Submit new request via dialog: select employee, leave type, date range, reason
- Duration auto-calculated from date range (excludes weekends and holidays)
- HR/Manager can approve or reject from the list

### Leave Calendar
- Full month calendar grid showing approved leaves for all employees
- Navigate month by month
- Color-coded by employee or leave type

### Leave Types (`/leave/types`)
- CRUD for leave type definitions: name, default days (annual balance), carry-forward allowed, paid/unpaid
- Each company can define its own set of leave types

### Holidays (`/leave/holidays`)
- List of company-wide public holidays with date and description
- Used by the leave module to skip holidays when calculating leave duration
- Used by the attendance module to mark days as `holiday`

## API

| Endpoint | Description |
|---|---|
| `GET /api/leave/requests` | List leave requests (filter by `status`, `employeeId`) |
| `POST /api/leave/requests` | Submit a new leave request |
| `PATCH /api/leave/requests/:id/approve` | Approve a leave request |
| `PATCH /api/leave/requests/:id/reject` | Reject a leave request |
| `DELETE /api/leave/requests/:id` | Delete/cancel a request |
| `GET /api/leave/balances/:employeeId` | Get leave balances for a specific employee |
| `GET /api/leave/types` | List all leave types |
| `POST /api/leave/types` | Create a leave type |
| `PUT /api/leave/types/:id` | Update a leave type |
| `DELETE /api/leave/types/:id` | Delete a leave type |
| `GET /api/leave/pending-count` | Returns count of pending requests (used by sidebar badge) |
| `GET /api/holidays` | List holidays |

Flat-path aliases also exist: `/api/leave-types`, `/api/leave-requests`, `/api/leave-requests/:id/approve`, `/api/leave-requests/:id/reject`, `/api/leave-requests/:id` (DELETE).

## Key Files

| File | Role |
|---|---|
| `client/src/pages/leave/leave-requests.tsx` | Main leave page (all tabs: list, approvals, calendar) |
| `client/src/pages/leave/leave-types.tsx` | Leave type configuration UI |
| `client/src/pages/leave/holidays.tsx` | Holiday list management |
| `server/storage.ts` — `getLeaveRequests()`, `createLeaveRequest()`, etc. | DB layer |

## Important Notes

- Leave balances are stored per-employee per-leave-type in `leave_balances` table.
- The approval flow notifies the approver but does not send an email automatically (requires email templates to be configured).
- Duration calculation respects weekends (Saturday/Sunday) and company holidays.
- A sidebar badge shows the count of pending leave requests needing approval.
- The same page component handles four different URL paths by reading `useLocation()` to switch between tabs.
- `DELETE /api/leave-requests/:id` is the canonical cancel-own-request route for employees.
