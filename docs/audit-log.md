# Audit Log

## Purpose

The Audit Log provides a tamper-evident, chronological record of all significant actions performed in the system — who did what, when, and on which entity. It is used by HR admins and compliance teams to track changes to sensitive records like employee data, payroll runs, leave approvals, and user account changes.

## Route

| Route | Page |
|---|---|
| `/audit` | Audit log list with search and filters |

## Key Features

- **Full-text search**: Filter by user email, module name, or action keyword
- **Entity filter**: Filter by entity type: employee, department, leave_request, payroll_run, document, user, job
- **Action filter**: Filter by action type: create, update, delete, login, logout, export, approve
- **Colour-coded badges**: Each action type has a distinct colour (create=green, update=blue, delete=red, login=purple, export=orange, approve=teal)
- **Timestamp**: Full date and time of each event
- **Detail column**: Shows the changed entity's identifier or relevant detail (e.g. employee name, run ID)

## Data Captured

Each audit log entry records:

| Field | Description |
|---|---|
| `userId` | ID of the user who performed the action |
| `userEmail` | Email of that user (joined from users table) |
| `action` | Action type: create / update / delete / login / logout / export / approve |
| `module` | Entity type affected (e.g. `employee`, `payroll_run`) |
| `entityId` | ID of the affected record |
| `details` | JSON blob with relevant context (old values, new values, or summary) |
| `ipAddress` | IP address of the request |
| `createdAt` | Timestamp of the event |

## API

| Endpoint | Description |
|---|---|
| `GET /api/audit` | List audit log entries (supports `search`, `module`, `action`, `limit` query params) |
| `GET /api/audit-logs` | Alias — same as above |

The response returns an array of audit log entries with `userEmail` joined in from the users table.

## Key Files

| File | Role |
|---|---|
| `client/src/pages/audit-log.tsx` | Audit log viewer with search and filters |
| `server/storage.ts` — `getAuditLogs()`, `createAuditLog()` | DB layer for reading and writing audit records |
| `shared/schema.ts` — `auditLogs` | DB table schema |

## How Audit Events Are Created

Audit log entries are written by the backend at the point of each significant operation. The `createAuditLog()` storage method is called within route handlers after a successful DB write. For example:

- Creating an employee → logs `{ action: 'create', module: 'employee', entityId: newEmployee.id }`
- Approving a leave request → logs `{ action: 'approve', module: 'leave_request', entityId: requestId }`
- User login → logs `{ action: 'login', module: 'user', entityId: userId }`

## Important Notes

- Audit logs are **append-only** — there is no edit or delete endpoint for log entries.
- The client-side filtering is done entirely in-browser (the API returns all logs and the page filters them); for large deployments consider adding server-side query params.
- `GET /api/audit` and `GET /api/audit-logs` are aliased routes — both return the same data.
- IP address capture is best-effort and depends on the proxy configuration (uses `req.ip` which reads `X-Forwarded-For` if behind a proxy).
- The audit log is scoped per company — users only see events from their own company.
